const express = require('express');
const { authenticateToken, isAdmin } = require('../middleware/auth');
const attempts = require('../controllers/attempts');

const router = express.Router();

router.get('/stats', authenticateToken, isAdmin, attempts.stats);
router.get('/', authenticateToken, attempts.list);

module.exports = router;
