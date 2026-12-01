const https = require('https');
const mongoose = require('mongoose');

function lookupDns(name, type) {
  const url = `https://dns.google/resolve?name=${encodeURIComponent(name)}&type=${type}`;
  return new Promise((resolve, reject) => {
    https.get(url, (res) => {
      let body = '';
      res.on('data', (chunk) => { body += chunk; });
      res.on('end', () => {
        try {
          const data = JSON.parse(body);
          if (data.Status !== 0) reject(new Error(`DNS-over-HTTPS вернул статус ${data.Status}`));
          else resolve(data.Answer || []);
        } catch (err) {
          reject(err);
        }
      });
    }).on('error', reject);
  });
}

// mongodb+srv сначала спрашивает DNS-запись SRV. Местный DNS (10.255.255.1)
// такие запросы отклоняет, хотя обычные A-записи Atlas открываются.
async function directUri(srvUri) {
  const parsed = new URL(srvUri);
  const host = parsed.hostname;
  const srv = await lookupDns(`_mongodb._tcp.${host}`, 'SRV');
  const hosts = srv
    .filter((row) => row.type === 33)
    .map((row) => {
      const [, , port, name] = row.data.split(' ');
      return `${name.replace(/\.$/, '')}:${port}`;
    });
  if (!hosts.length) throw new Error('DNS-over-HTTPS не вернул узлы кластера');

  const txt = await lookupDns(host, 'TXT');
  const record = String(txt.find((row) => row.type === 16)?.data || '').replace(/"/g, '');
  const extra = new URLSearchParams(record);
  const search = new URLSearchParams(parsed.search);
  search.set('ssl', 'true');
  search.set('authSource', extra.get('authSource') || 'admin');
  if (extra.get('replicaSet')) search.set('replicaSet', extra.get('replicaSet'));

  const user = encodeURIComponent(decodeURIComponent(parsed.username));
  const password = encodeURIComponent(decodeURIComponent(parsed.password));
  return `mongodb://${user}:${password}@${hosts.join(',')}${parsed.pathname}?${search.toString()}`;
}

async function connectDB() {
  if (!process.env.MONGO_URI) {
    console.error('Ошибка: не задан MONGO_URI. Проверьте файл .env в корне проекта.');
    process.exit(1);
  }

  const uri = process.env.MONGO_URI;
  try {
    await mongoose.connect(uri);
  } catch (err) {
    const srvBlocked = uri.startsWith('mongodb+srv://') && /querySrv|EREFUSED|ENOTFOUND/.test(err.message);
    if (!srvBlocked) {
      console.error('MongoDB connection error:', err.message);
      process.exit(1);
    }
    console.error('Локальный DNS отклонил SRV-запрос Atlas. Повторяю подключение через DNS-over-HTTPS.');
    try {
      await mongoose.connect(await directUri(uri));
    } catch (fallbackErr) {
      console.error('MongoDB connection error:', fallbackErr.message);
      process.exit(1);
    }
  }

  console.log('MongoDB connected:', mongoose.connection.name);
}

module.exports = connectDB;
