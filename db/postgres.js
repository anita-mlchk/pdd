const { Sequelize, DataTypes } = require('sequelize');

let sequelize = null;
let Attempt = null;
let ready = false;

function buildSequelize() {
  if (process.env.DATABASE_URL) {
    return new Sequelize(process.env.DATABASE_URL, {
      dialect: 'postgres',
      logging: false,
    });
  }

  return new Sequelize({
    dialect: 'postgres',
    host: process.env.PG_HOST || '127.0.0.1',
    port: Number(process.env.PG_PORT || 5432),
    database: process.env.PG_DATABASE || 'pdd_db',
    username: process.env.PG_USER || 'postgres',
    password: process.env.PG_PASSWORD || '',
    logging: false,
  });
}

async function connectPostgres() {
  sequelize = buildSequelize();

  Attempt = sequelize.define(
    'Attempt',
    {
      userId: { type: DataTypes.STRING, allowNull: false },
      userEmail: { type: DataTypes.STRING, allowNull: false },
      ticketId: { type: DataTypes.STRING, allowNull: false },
      ticketTitle: { type: DataTypes.STRING, allowNull: false },
      score: { type: DataTypes.INTEGER, allowNull: false },
      total: { type: DataTypes.INTEGER, allowNull: false },
      passed: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
      durationSeconds: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    },
    { tableName: 'Attempts' }
  );

  try {
    await sequelize.authenticate();
    await Attempt.sync({ alter: true });
    ready = true;
    console.log('PostgreSQL connected:', sequelize.getDatabaseName());
  } catch (err) {
    ready = false;
    console.error('PostgreSQL connection error:', err.message);
    console.error('История попыток (PostgreSQL) недоступна, пока база не запущена.');
  }
}

function getAttemptModel() {
  return { Attempt, ready };
}

module.exports = { connectPostgres, getAttemptModel };
