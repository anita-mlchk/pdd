const express = require('express');
const mongoose = require('mongoose');
const { authenticateToken, isAdmin } = require('../middleware/auth');
const tickets = require('../controllers/tickets');

const router = express.Router();

function checkId(req, res, next, value) {
  if (!mongoose.isValidObjectId(value)) {
    return res.status(400).json({ error: 'Некорректный идентификатор' });
  }
  next();
}

router.param('id', checkId);
router.param('questionId', checkId);

router.get('/stats', authenticateToken, tickets.stats);
router.get('/', tickets.list);
router.get('/:id/manage', authenticateToken, isAdmin, tickets.manage);
router.get('/:id', authenticateToken, tickets.getOne);
router.post('/:id/submit', authenticateToken, tickets.submit);
router.post('/', authenticateToken, isAdmin, tickets.create);
router.put('/:id', authenticateToken, isAdmin, tickets.update);
router.delete('/:id', authenticateToken, isAdmin, tickets.remove);
router.post('/:id/questions', authenticateToken, isAdmin, tickets.addQuestion);
router.put('/:id/questions/:questionId', authenticateToken, isAdmin, tickets.updateQuestion);
router.delete('/:id/questions/:questionId', authenticateToken, isAdmin, tickets.removeQuestion);
router.post('/:id/questions/:questionId/answer', authenticateToken, tickets.answerOne);
router.post('/:id/tags', authenticateToken, isAdmin, tickets.addTag);

module.exports = router;
