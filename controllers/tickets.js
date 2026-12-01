const mongoose = require('mongoose');
const Ticket = require('../models/ticket');
const { getAttemptModel } = require('../db/postgres');
const { gradeTicket } = require('../services/exam');
const { syncCount, normalizeQuestion, applyQuestion } = require('../services/tickets');
const { sendError } = require('../utils/http');

function notify(req, action, ticket) {
  const io = req.app.get('io');
  if (!io || !ticket) return;
  io.emit('tickets:changed', { action, ticketId: ticket.id || String(ticket._id) });
}

const escapeRegex = (value) => String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function toListItem(ticket) {
  const json = ticket.toJSON();
  json.questionsCount = (json.questions || []).length;
  delete json.questions;
  return json;
}

async function stats(req, res) {
  try {
    const rows = await Ticket.aggregate([
      {
        $group: {
          _id: '$category',
          tickets: { $sum: 1 },
          avgTimeLimit: { $avg: '$timeLimitMinutes' },
          totalQuestions: { $sum: '$questionsCount' },
        },
      },
      { $sort: { _id: 1 } },
      {
        $project: {
          _id: 0,
          category: '$_id',
          tickets: 1,
          avgTimeLimit: { $round: ['$avgTimeLimit', 1] },
          totalQuestions: 1,
        },
      },
    ]);
    res.json(rows);
  } catch (error) {
    sendError(res, error, 'Ошибка при подсчете статистики');
  }
}

async function list(req, res) {
  try {
    const { category, search, tag } = req.query;
    const filter = {};
    if (category) filter.category = category;
    if (tag) filter.tags = tag;
    if (search) filter.title = { $regex: escapeRegex(search), $options: 'i' };
    const tickets = await Ticket.find(filter).sort({ createdAt: 1 });
    res.json(tickets.map(toListItem));
  } catch (error) {
    sendError(res, error, 'Ошибка при получении билетов');
  }
}

async function getOne(req, res) {
  try {
    const ticket = await Ticket.findById(req.params.id);
    if (!ticket) return res.status(404).json({ error: 'Билет не найден' });
    res.json(ticket.toPublic());
  } catch (error) {
    sendError(res, error, 'Ошибка сервера');
  }
}

async function manage(req, res) {
  try {
    const ticket = await Ticket.findById(req.params.id);
    if (!ticket) return res.status(404).json({ error: 'Билет не найден' });
    res.json(ticket.toJSON());
  } catch (error) {
    sendError(res, error, 'Ошибка сервера');
  }
}

async function submit(req, res) {
  try {
    const ticket = await Ticket.findById(req.params.id);
    if (!ticket) return res.status(404).json({ error: 'Билет не найден' });
    if (!ticket.questions.length) {
      return res.status(400).json({ error: 'В билете нет вопросов' });
    }

    const durationSeconds = Math.max(0, Number(req.body.durationSeconds) || 0);
    const result = gradeTicket(ticket, req.body.answers);
    ticket.markModified('questions');
    await ticket.save();

    const { Attempt, ready } = getAttemptModel();
    let attempt = null;
    if (ready) {
      attempt = await Attempt.create({
        userId: req.user.id,
        userEmail: req.user.email,
        ticketId: ticket.id,
        ticketTitle: ticket.title,
        score: result.score,
        total: result.total,
        passed: result.passed,
        durationSeconds,
      });
    }

    res.json({ ...result, storedInPostgres: Boolean(attempt), attempt });
  } catch (error) {
    sendError(res, error, 'Ошибка при проверке билета');
  }
}

async function create(req, res) {
  try {
    const { title, category, description, timeLimitMinutes, tags } = req.body;
    const questions = Array.isArray(req.body.questions) ? req.body.questions.map(normalizeQuestion) : [];
    const ticket = await Ticket.create({
      title,
      category,
      description,
      timeLimitMinutes,
      tags,
      questions,
      questionsCount: questions.length,
    });
    notify(req, 'create', ticket);
    res.status(201).json(toListItem(ticket));
  } catch (error) {
    sendError(res, error, 'Ошибка при создании билета');
  }
}

async function update(req, res) {
  try {
    const patch = {};
    ['title', 'category', 'description', 'timeLimitMinutes', 'tags'].forEach((key) => {
      if (req.body[key] !== undefined) patch[key] = req.body[key];
    });

    const ticket = await Ticket.findByIdAndUpdate(req.params.id, patch, {
      new: true,
      runValidators: true,
    });
    if (!ticket) return res.status(404).json({ error: 'Билет не найден' });
    notify(req, 'update', ticket);
    res.json(toListItem(ticket));
  } catch (error) {
    sendError(res, error, 'Ошибка при обновлении билета');
  }
}

async function remove(req, res) {
  try {
    const ticket = await Ticket.findByIdAndDelete(req.params.id);
    if (!ticket) return res.status(404).json({ error: 'Билет не найден' });
    notify(req, 'delete', ticket);
    res.json({ message: 'Билет удален', ticket });
  } catch (error) {
    sendError(res, error, 'Ошибка при удалении билета');
  }
}

async function loadTicket(id) {
  return Ticket.findById(id);
}

async function addQuestion(req, res) {
  try {
    const ticket = await loadTicket(req.params.id);
    if (!ticket) return res.status(404).json({ error: 'Билет не найден' });
    ticket.questions.push(normalizeQuestion(req.body));
    syncCount(ticket);
    await ticket.save();
    notify(req, 'update', ticket);
    res.status(201).json(ticket);
  } catch (error) {
    sendError(res, error, 'Ошибка при добавлении вопроса');
  }
}

async function updateQuestion(req, res) {
  try {
    const ticket = await loadTicket(req.params.id);
    if (!ticket) return res.status(404).json({ error: 'Билет не найден' });
    const question = ticket.questions.id(req.params.questionId);
    if (!question) return res.status(404).json({ error: 'Вопрос не найден' });
    applyQuestion(question, normalizeQuestion(req.body));
    syncCount(ticket);
    ticket.markModified('questions');
    await ticket.save();
    notify(req, 'update', ticket);
    res.json(ticket);
  } catch (error) {
    sendError(res, error, 'Ошибка при изменении вопроса');
  }
}

async function removeQuestion(req, res) {
  try {
    const ticket = await loadTicket(req.params.id);
    if (!ticket) return res.status(404).json({ error: 'Билет не найден' });
    const before = ticket.questions.length;
    ticket.questions.pull(req.params.questionId);
    if (ticket.questions.length === before) {
      return res.status(404).json({ error: 'Вопрос не найден' });
    }
    syncCount(ticket);
    await ticket.save();
    notify(req, 'update', ticket);
    res.json(ticket);
  } catch (error) {
    sendError(res, error, 'Ошибка при удалении вопроса');
  }
}

async function answerOne(req, res) {
  try {
    const { optionId } = req.body;
    if (!mongoose.isValidObjectId(optionId)) {
      return res.status(400).json({ error: 'Передайте корректный optionId' });
    }

    const ticket = await Ticket.findOne(
      { _id: req.params.id, 'questions._id': req.params.questionId },
      { 'questions.$': 1 }
    );
    if (!ticket) return res.status(404).json({ error: 'Билет или вопрос не найден' });

    const question = ticket.questions[0];
    const option = question.options.id(optionId);
    if (!option) return res.status(400).json({ error: 'Такого варианта ответа нет в вопросе' });

    await Ticket.updateOne(
      { _id: req.params.id, 'questions._id': req.params.questionId },
      { $inc: { 'questions.$.timesAnswered': 1, 'questions.$.timesCorrect': option.isCorrect ? 1 : 0 } }
    );

    const correct = question.options.find((item) => item.isCorrect);
    res.json({
      isCorrect: option.isCorrect,
      correctOptionId: correct ? correct.id : null,
      explanation: question.explanation,
    });
  } catch (error) {
    sendError(res, error, 'Ошибка при проверке ответа');
  }
}

async function addTag(req, res) {
  try {
    const tag = String(req.body.tag || '').trim();
    if (!tag) return res.status(400).json({ error: 'Передайте непустой tag' });
    const ticket = await Ticket.findByIdAndUpdate(
      req.params.id,
      { $addToSet: { tags: tag } },
      { new: true }
    );
    if (!ticket) return res.status(404).json({ error: 'Билет не найден' });
    res.json(ticket);
  } catch (error) {
    sendError(res, error, 'Ошибка при добавлении тега');
  }
}

module.exports = {
  stats,
  list,
  getOne,
  manage,
  submit,
  create,
  update,
  remove,
  addQuestion,
  updateQuestion,
  removeQuestion,
  answerOne,
  addTag,
};
