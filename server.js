require('dotenv').config();
const http = require('http');
const express = require('express');
const cors = require('cors');
const { Server } = require('socket.io');
const connectDB = require('./db/mongo');
const { connectPostgres } = require('./db/postgres');
const { initSocket } = require('./socket');

if (!process.env.JWT_SECRET) {
  console.error('Ошибка: не задан JWT_SECRET. Проверьте файл .env в корне проекта.');
  process.exit(1);
}

const app = express();
const server = http.createServer(app);

const clientOrigin = process.env.CLIENT_URL;
const io = new Server(server, {
  cors: {
    origin: clientOrigin
      ? [clientOrigin, /^http:\/\/localhost:\d+$/]
      : /^http:\/\/localhost:\d+$/,
    methods: ['GET', 'POST'],
  },
});

app.set('io', io);
initSocket(io);

app.use(cors({ origin: true }));
app.use(express.json());

app.get('/health', (req, res) => {
  res.json({ ok: true });
});

app.use('/auth', require('./routes/auth'));
app.use('/', require('./routes/users'));
app.use('/tickets', require('./routes/tickets'));
app.use('/attempts', require('./routes/attempts'));

app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ error: 'Внутренняя ошибка сервера' });
});

const PORT = process.env.PORT || 3000;

async function start() {
  await connectDB();
  await connectPostgres();
  server.listen(PORT, () => {
    console.log(`Сервер запущен на порту ${PORT} (HTTP + WebSocket)`);
  });
}

start();
