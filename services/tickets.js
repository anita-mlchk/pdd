function httpError(status, message) {
  const error = new Error(message);
  error.status = status;
  return error;
}

function syncCount(ticket) {
  ticket.questionsCount = ticket.questions.length;
}

function normalizeQuestion(body) {
  const text = String(body?.text || '').trim();
  const explanation = String(body?.explanation || '').trim();
  const source = Array.isArray(body?.options) ? body.options : [];

  if (!text) throw httpError(400, 'Текст вопроса обязателен');

  const options = source
    .map((option) => ({
      text: String(option?.text || '').trim(),
      isCorrect: Boolean(option?.isCorrect),
    }))
    .filter((option) => option.text);

  if (options.length < 2) throw httpError(400, 'Нужно минимум 2 варианта ответа');
  if (options.filter((option) => option.isCorrect).length !== 1) {
    throw httpError(400, 'Должен быть ровно один верный вариант');
  }

  return { text, explanation, options };
}

function applyQuestion(question, normalized) {
  question.text = normalized.text;
  question.explanation = normalized.explanation;
  question.options = normalized.options;
}

module.exports = { httpError, syncCount, normalizeQuestion, applyQuestion };
