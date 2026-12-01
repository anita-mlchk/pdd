export function maxMistakes(total) {
  if (!total) return 0;
  return total < 10 ? 1 : 2;
}

export function passLabel(total) {
  if (!total) return 'нет вопросов — сдать нельзя';
  const limit = maxMistakes(total);
  const word = limit === 1 ? 'ошибки' : 'ошибок';
  return `зачёт: не больше ${limit} ${word}`;
}
