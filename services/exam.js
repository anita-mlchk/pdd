// Зачёт: не больше 2 ошибок, на билете короче 10 вопросов — не больше 1.
// Все ответы неверные зачётом не считаются, пустой билет тоже.
function maxAllowedMistakes(total) {
  if (total < 10) return 1;
  return 2;
}

function isPassed(score, total) {
  if (total <= 0) return false;
  const mistakes = total - score;
  return mistakes <= maxAllowedMistakes(total) && mistakes < total;
}

function gradeTicket(ticket, answers) {
  const list = Array.isArray(answers) ? answers : [];
  const details = [];
  let score = 0;

  for (const question of ticket.questions) {
    const given = list.find((a) => String(a.questionId) === String(question.id));
    const correct = question.options.find((o) => o.isCorrect);
    const picked = given?.optionId ? question.options.id(given.optionId) : null;
    const correctAnswer = Boolean(picked && picked.isCorrect);
    if (correctAnswer) score += 1;

    details.push({
      questionId: String(question.id),
      isCorrect: correctAnswer,
      selectedOptionId: picked ? String(picked.id) : null,
      correctOptionId: correct ? String(correct.id) : null,
      explanation: question.explanation || '',
    });

    question.timesAnswered += 1;
    if (correctAnswer) question.timesCorrect += 1;
  }

  const total = ticket.questions.length;
  return {
    score,
    total,
    passed: isPassed(score, total),
    maxMistakes: total > 0 ? maxAllowedMistakes(total) : 0,
    details,
  };
}

module.exports = { gradeTicket, isPassed, maxAllowedMistakes };
