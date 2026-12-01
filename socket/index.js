const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const Ticket = require('../models/ticket');
const Message = require('../models/message');

const MAX_TEXT = 500;
const RATE_WINDOW_MS = 10000;
const RATE_MAX = 8;

function initSocket(io) {
  io.use((socket, next) => {
    const token = socket.handshake.auth?.token;
    if (!token) return next(new Error('Токен не передан'));
    try {
      const user = jwt.verify(token, process.env.JWT_SECRET);
      socket.user = user;
      socket.data.user = user;
      next();
    } catch {
      next(new Error('Недействительный токен'));
    }
  });

  function onlineUsers() {
    const seen = new Map();
    for (const s of io.sockets.sockets.values()) {
      if (s.user && !seen.has(s.user.id)) {
        seen.set(s.user.id, { id: s.user.id, email: s.user.email, role: s.user.role });
      }
    }
    return [...seen.values()];
  }

  function roomMembers(room) {
    const emails = new Set();
    const ids = io.sockets.adapter.rooms.get(room) || new Set();
    for (const sid of ids) {
      const s = io.sockets.sockets.get(sid);
      if (s?.user) emails.add(s.user.email);
    }
    return [...emails];
  }

  function canJoinRoom(room) {
    if (room === 'general') return true;
    if (typeof room === 'string' && room.startsWith('ticket:')) {
      return mongoose.isValidObjectId(room.slice('ticket:'.length));
    }
    return false;
  }

  io.on('connection', (socket) => {
    const { id, email } = socket.user;
    socket.join(`user:${id}`);
    console.log('User connected', socket.id, email);

    socket.broadcast.emit('notification', {
      type: 'connect',
      text: `${email} подключился`,
      at: Date.now(),
    });
    io.emit('presence:list', onlineUsers());

    socket.on('presence:get', (ack) => {
      if (typeof ack === 'function') ack(onlineUsers());
    });

    socket.on('room:join', async (room, ack) => {
      const reply = (payload) => typeof ack === 'function' && ack(payload);
      try {
        if (!canJoinRoom(room)) {
          return reply({ ok: false, error: 'Нет доступа к комнате' });
        }
        if (room.startsWith('ticket:')) {
          const ticket = await Ticket.findById(room.slice('ticket:'.length)).select('title');
          if (!ticket) return reply({ ok: false, error: 'Билет не найден' });
        }

        socket.join(room);
        const history = await Message.find({ room }).sort({ createdAt: -1 }).limit(50);
        history.reverse();
        io.to(room).emit('room:members', { room, users: roomMembers(room) });
        reply({ ok: true, messages: history.map((m) => m.toJSON()) });
      } catch (err) {
        console.error(err);
        reply({ ok: false, error: 'Не удалось войти в комнату' });
      }
    });

    socket.on('room:leave', (room) => {
      if (!room) return;
      socket.leave(room);
      io.to(room).emit('room:members', { room, users: roomMembers(room) });
    });

    socket.on('chat:message', async (payload, ack) => {
      const reply = (p) => typeof ack === 'function' && ack(p);
      try {
        const room = payload?.room;
        const text = String(payload?.text || '').trim();
        if (!room || !socket.rooms.has(room)) {
          return reply({ ok: false, error: 'Сначала войдите в комнату' });
        }
        if (!text) return reply({ ok: false, error: 'Пустое сообщение' });
        if (text.length > MAX_TEXT) {
          return reply({ ok: false, error: `Максимум ${MAX_TEXT} символов` });
        }

        const now = Date.now();
        socket.data.stamps = (socket.data.stamps || []).filter((t) => now - t < RATE_WINDOW_MS);
        if (socket.data.stamps.length >= RATE_MAX) {
          return reply({ ok: false, error: 'Слишком часто. Подождите несколько секунд' });
        }
        socket.data.stamps.push(now);

        const saved = await Message.create({ room, text, userId: id, userEmail: email });
        const message = saved.toJSON();
        io.to(room).emit('chat:message', message);
        reply({ ok: true, message });
      } catch (err) {
        console.error(err);
        reply({ ok: false, error: 'Не удалось отправить сообщение' });
      }
    });

    socket.on('chat:typing', ({ room, isTyping } = {}) => {
      if (!room || !socket.rooms.has(room)) return;
      socket.to(room).emit('chat:typing', { room, email, isTyping: !!isTyping });
    });

    socket.on('private:message', ({ toUserId, text } = {}, ack) => {
      const reply = (p) => typeof ack === 'function' && ack(p);
      const body = String(text || '').trim();
      if (!toUserId || !body) return reply({ ok: false, error: 'Нужны toUserId и text' });
      if (String(toUserId) === String(id)) return reply({ ok: false, error: 'Нельзя написать самому себе' });
      if (body.length > MAX_TEXT) return reply({ ok: false, error: `Максимум ${MAX_TEXT} символов` });
      io.to(`user:${toUserId}`).emit('private:message', {
        from: id,
        fromEmail: email,
        text: body,
        at: Date.now(),
      });
      reply({ ok: true });
    });

    socket.on('disconnect', (reason) => {
      console.log('User disconnected', socket.id, reason);
      socket.broadcast.emit('notification', {
        type: 'disconnect',
        text: `${email} отключился`,
        at: Date.now(),
      });
      io.emit('presence:list', onlineUsers());
    });
  });
}

module.exports = { initSocket };
