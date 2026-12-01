const express = require('express');
const { authenticateToken, isAdmin } = require('../middleware/auth');
const users = require('../controllers/users');

const router = express.Router();

router.get('/profile', authenticateToken, users.profile);
router.get('/admin/users', authenticateToken, isAdmin, users.list);

module.exports = router;
