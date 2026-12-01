function sendError(res, error, fallbackMessage) {
  if (error.status) {
    return res.status(error.status).json({ error: error.message });
  }
  if (error.name === 'ValidationError') {
    const message = Object.values(error.errors).map((item) => item.message).join('; ');
    return res.status(400).json({ error: message });
  }
  console.error(error);
  return res.status(500).json({ error: fallbackMessage });
}

module.exports = { sendError };
