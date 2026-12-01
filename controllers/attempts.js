const { getAttemptModel } = require('../db/postgres');

function unavailable(res) {
  return res.status(503).json({ error: 'PostgreSQL недоступна. История попыток временно выключена.' });
}

async function list(req, res) {
  const { Attempt, ready } = getAttemptModel();
  if (!ready) return unavailable(res);

  try {
    const where = req.user.role === 'admin' && req.query.all === '1' ? {} : { userId: req.user.id };
    const attempts = await Attempt.findAll({ where, order: [['createdAt', 'DESC']], limit: 100 });
    res.json(attempts);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Ошибка при получении попыток' });
  }
}

async function stats(req, res) {
  const { Attempt, ready } = getAttemptModel();
  if (!ready) return unavailable(res);

  try {
    const total = await Attempt.count();
    const passed = await Attempt.count({ where: { passed: true } });
    res.json({ total, passed });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Ошибка статистики попыток' });
  }
}

module.exports = { list, stats };
