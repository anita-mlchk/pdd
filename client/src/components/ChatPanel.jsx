import { useState, useEffect, useRef } from 'react';

const formatTime = (iso) =>
  new Date(iso).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });

export default function ChatPanel({ socket, connected, user, online, chat, onOpen, onClose, onGeneral }) {
  const [messages, setMessages] = useState([]);
  const [members, setMembers] = useState([]);
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);
  const [joining, setJoining] = useState(false);
  const [typing, setTyping] = useState([]);
  const [toUserId, setToUserId] = useState('');
  const [privateText, setPrivateText] = useState('');
  const [privateLog, setPrivateLog] = useState([]);
  const endRef = useRef(null);
  const typingTimer = useRef(null);

  useEffect(() => {
    if (!chat.open || !connected) return undefined;

    const room = chat.room;
    setMessages([]);
    setMembers([]);
    setError('');
    setTyping([]);
    setJoining(true);

    const onMessage = (message) => {
      if (message.room !== room) return;
      setMessages((prev) => (prev.some((item) => item.id === message.id) ? prev : [...prev, message]));
    };
    const onMembers = (payload) => {
      if (payload.room === room) setMembers(payload.users);
    };
    const onTyping = (payload) => {
      if (payload.room !== room || payload.email === user.email) return;
      setTyping((prev) => {
        const next = prev.filter((email) => email !== payload.email);
        return payload.isTyping ? [...next, payload.email] : next;
      });
    };
    const onPrivate = (payload) => {
      setPrivateLog((prev) => [...prev, payload]);
    };

    socket.on('chat:message', onMessage);
    socket.on('room:members', onMembers);
    socket.on('chat:typing', onTyping);
    socket.on('private:message', onPrivate);
    socket.timeout(5000).emit('room:join', room, (err, res) => {
      setJoining(false);
      if (err) return setError('Сервер не ответил');
      if (!res.ok) return setError(res.error);
      setMessages((prev) => {
        const ids = new Set(res.messages.map((message) => message.id));
        return [...res.messages, ...prev.filter((message) => !ids.has(message.id))];
      });
    });

    return () => {
      socket.off('chat:message', onMessage);
      socket.off('room:members', onMembers);
      socket.off('chat:typing', onTyping);
      socket.off('private:message', onPrivate);
      if (socket.connected) socket.emit('room:leave', room);
    };
  }, [socket, connected, chat.open, chat.room, user.email]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, privateLog, chat.open]);

  const emitTyping = (isTyping) => {
    if (!connected || !chat.open) return;
    socket.emit('chat:typing', { room: chat.room, isTyping });
  };

  const handleChange = (e) => {
    setText(e.target.value);
    emitTyping(true);
    clearTimeout(typingTimer.current);
    typingTimer.current = setTimeout(() => emitTyping(false), 1500);
  };

  const handleSend = (e) => {
    e.preventDefault();
    const value = text.trim();
    if (!value || sending || !connected) return;
    setSending(true);
    setError('');
    emitTyping(false);
    socket.timeout(5000).emit('chat:message', { room: chat.room, text: value }, (err, res) => {
      setSending(false);
      if (err) return setError('Сервер не ответил, попробуйте ещё раз');
      if (!res.ok) return setError(res.error);
      setText('');
    });
  };

  const handlePrivate = (e) => {
    e.preventDefault();
    const value = privateText.trim();
    if (!value || !toUserId || !connected) return;
    socket.timeout(5000).emit('private:message', { toUserId, text: value }, (err, res) => {
      if (err) return setError('Сервер не ответил');
      if (!res?.ok) return setError(res?.error || 'Не удалось отправить');
      const target = online.find((person) => person.id === toUserId);
      setPrivateLog((prev) => [...prev, { fromEmail: 'вы', text: `→ ${target?.email || 'пользователь'}: ${value}`, at: Date.now() }]);
      setPrivateText('');
    });
  };

  const others = online.filter((person) => person.id !== user.id);
  const dot = <span className={connected ? 'dot dot-on' : 'dot dot-off'} />;

  if (!chat.open) {
    return (
      <button className="chat-fab" onClick={onOpen}>
        {dot}Чат · онлайн: {online.length}
      </button>
    );
  }

  return (
    <div className="chat-panel">
      <div className="chat-head">
        <div className="chat-title">{dot}{chat.title}</div>
        <button className="chat-close" onClick={onClose}>✕</button>
      </div>
      {chat.room !== 'general' && (
        <button className="chat-switch" onClick={onGeneral}>← В общий чат</button>
      )}
      <div className="chat-meta">
        <div>В комнате: {members.length ? members.join(', ') : '—'}</div>
        <div>Онлайн: {online.length ? online.map((person) => person.email).join(', ') : '—'}</div>
      </div>
      <div className="chat-log">
        {joining && <p className="muted small">Загрузка истории...</p>}
        {!joining && messages.length === 0 && !error && (
          <p className="muted small">Сообщений пока нет. Задайте вопрос по билету.</p>
        )}
        {messages.map((message) => {
          const mine = message.userId === user.id;
          return (
            <div key={message.id} className={mine ? 'chat-row chat-row-mine' : 'chat-row chat-row-other'}>
              <div className={mine ? 'bubble bubble-mine' : 'bubble bubble-other'}>
                {!mine && <div className="small" style={{ fontWeight: 700 }}>{message.userEmail}</div>}
                <div>{message.text}</div>
                <div className="bubble-time">{formatTime(message.createdAt)}</div>
              </div>
            </div>
          );
        })}
        {privateLog.map((item, index) => (
          <p className="small muted" key={`${item.at}-${index}`}>Личное: {item.fromEmail}: {item.text}</p>
        ))}
        <div ref={endRef} />
      </div>
      {typing.length > 0 && <div className="small muted" style={{ padding: '0 12px 4px' }}>{typing.join(', ')} печатает...</div>}
      {error && <div className="small" style={{ color: '#dc2626', padding: '0 12px 4px' }}>{error}</div>}
      {!connected && <div className="small" style={{ color: '#dc2626', padding: '0 12px 4px' }}>Нет соединения. Переподключение...</div>}
      <form className="private-form" onSubmit={handlePrivate}>
        <select value={toUserId} onChange={(e) => setToUserId(e.target.value)} disabled={!others.length}>
          <option value="">Личное сообщение</option>
          {others.map((person) => <option key={person.id} value={person.id}>{person.email}</option>)}
        </select>
        <input value={privateText} onChange={(e) => setPrivateText(e.target.value)} maxLength={500} placeholder="Только сейчас онлайн" disabled={!toUserId} />
        <button className="btn btn-sm" type="submit" disabled={!toUserId || !privateText.trim()}>ЛС</button>
      </form>
      <form className="chat-form" onSubmit={handleSend}>
        <input type="text" value={text} onChange={handleChange} disabled={!connected || joining} maxLength={500} placeholder="Сообщение..." />
        <button className="btn btn-sm btn-success" type="submit" disabled={!connected || joining || sending || !text.trim()}>
          {sending ? '...' : '➤'}
        </button>
      </form>
    </div>
  );
}
