require('dotenv').config();
const mongoose = require('mongoose');

async function main() {
  if (!process.env.MONGO_URI) {
    console.error('MONGO_URI не задан');
    process.exit(1);
  }
  await mongoose.connect(process.env.MONGO_URI);
  const count = await mongoose.connection.collection('users').countDocuments();
  await mongoose.disconnect();
  if (count === 0) {
    console.log('База пустая, будет выполнено начальное заполнение');
    process.exit(0);
  }
  console.log('Пользователи уже есть, заполнение пропущено');
  process.exit(2);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
