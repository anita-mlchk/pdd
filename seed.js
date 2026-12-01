require('dotenv').config();
const bcrypt = require('bcrypt');
const connectDB = require('./db/mongo');
const Ticket = require('./models/ticket');
const User = require('./models/user');

const tickets = [
  {
    title: 'Билет №1',
    category: 'B',
    description: 'Общие положения и обязанности водителей',
    timeLimitMinutes: 20,
    tags: ['обязанности', 'тормоза'],
    questions: [
      {
        text: 'Разрешается ли эксплуатация легкового автомобиля при неисправности рабочей тормозной системы?',
        explanation: 'Пункт 7.1 Перечня неисправностей запрещает эксплуатацию при неисправных тормозах.',
        options: [
          { text: 'Разрешается', isCorrect: false },
          { text: 'Запрещается', isCorrect: true },
          { text: 'Разрешается только до места стоянки', isCorrect: false },
        ],
      },
      {
        text: 'Кто имеет преимущество на нерегулируемом перекрёстке равнозначных дорог?',
        explanation: 'Нужно уступить транспортному средству, приближающемуся справа.',
        options: [
          { text: 'Транспортное средство слева', isCorrect: false },
          { text: 'Транспортное средство справа', isCorrect: true },
        ],
      },
    ],
  },
  {
    title: 'Билет №2',
    category: 'B',
    description: 'Дорожные знаки',
    timeLimitMinutes: 20,
    tags: ['знаки', 'приоритет'],
    questions: [
      {
        text: 'Что обозначает знак «Уступите дорогу»?',
        explanation: 'Треугольник вершиной вниз обязывает уступить дорогу.',
        options: [
          { text: 'Главная дорога', isCorrect: false },
          { text: 'Уступите дорогу', isCorrect: true },
          { text: 'Движение без остановки запрещено', isCorrect: false },
        ],
      },
      {
        text: 'Какой знак отменяет все ограничения, введённые ранее запрещающими знаками?',
        explanation: 'Это знак «Конец зоны всех ограничений».',
        options: [
          { text: 'Конец зоны всех ограничений', isCorrect: true },
          { text: 'Конец зоны ограничения скорости', isCorrect: false },
        ],
      },
      {
        text: 'Разрешён ли обгон на пешеходном переходе?',
        explanation: 'Обгон на пешеходном переходе запрещён.',
        options: [
          { text: 'Разрешён', isCorrect: false },
          { text: 'Запрещён', isCorrect: true },
        ],
      },
    ],
  },
  {
    title: 'Билет №3',
    category: 'B',
    description: 'Скоростной режим',
    timeLimitMinutes: 15,
    tags: ['скорость'],
    questions: [
      {
        text: 'Какова максимальная скорость в населённом пункте?',
        explanation: 'В населённых пунктах разрешено не более 60 км/ч, если знаки не предписывают иное.',
        options: [
          { text: '50 км/ч', isCorrect: false },
          { text: '60 км/ч', isCorrect: true },
          { text: '90 км/ч', isCorrect: false },
        ],
      },
      {
        text: 'Какова максимальная скорость легкового автомобиля на автомагистрали?',
        explanation: 'На автомагистрали для легковых автомобилей — не более 110 км/ч.',
        options: [
          { text: '90 км/ч', isCorrect: false },
          { text: '110 км/ч', isCorrect: true },
        ],
      },
    ],
  },
  {
    title: 'Билет №4',
    category: 'A',
    description: 'Остановка и стоянка',
    timeLimitMinutes: 15,
    tags: ['парковка'],
    questions: [
      {
        text: 'На каком расстоянии от пешеходного перехода разрешается остановка?',
        explanation: 'Остановка запрещена ближе 5 метров перед пешеходным переходом.',
        options: [
          { text: 'Непосредственно перед переходом', isCorrect: false },
          { text: 'Не ближе 5 метров', isCorrect: true },
        ],
      },
      {
        text: 'Разрешается ли стоянка на мосту?',
        explanation: 'Стоянка на мостах запрещена.',
        options: [
          { text: 'Разрешается', isCorrect: false },
          { text: 'Запрещается', isCorrect: true },
          { text: 'Разрешается, если есть обочина', isCorrect: false },
        ],
      },
    ],
  },
  {
    title: 'Билет №5',
    category: 'C',
    description: 'Сигналы светофора',
    timeLimitMinutes: 10,
    tags: ['светофор'],
    questions: [
      {
        text: 'Что означает жёлтый мигающий сигнал светофора?',
        explanation: 'Он разрешает движение и предупреждает о нерегулируемом перекрёстке.',
        options: [
          { text: 'Запрещает движение', isCorrect: false },
          { text: 'Разрешает движение и предупреждает о нерегулируемом перекрёстке', isCorrect: true },
        ],
      },
      {
        text: 'Как действовать на красный сигнал?',
        explanation: 'Красный сигнал запрещает движение.',
        options: [
          { text: 'Остановиться', isCorrect: true },
          { text: 'Проехать, если нет пешеходов', isCorrect: false },
        ],
      },
    ],
  },
].map((ticket) => ({ ...ticket, questionsCount: ticket.questions.length }));

async function seedDB() {
  await connectDB();
  await Ticket.deleteMany({});
  await User.deleteMany({});

  const passwordHash = await bcrypt.hash('123456', 10);
  await User.create({ email: 'admin@test.com', passwordHash, role: 'admin' });
  await User.create({ email: 'user@test.com', passwordHash, role: 'user' });
  await Ticket.insertMany(tickets);

  console.log('Созданы пользователи admin@test.com и user@test.com (пароль 123456) и 5 билетов.');
  process.exit(0);
}

seedDB().catch((err) => {
  console.error('Ошибка при заполнении базы:', err);
  process.exit(1);
});
