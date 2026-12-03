const express = require('express');
const {
  getCurrentUser,
  login
} = require('../controllers/authController');
const { authenticateToken } = require('../middleware/authMiddleware');

const router = express.Router();

router.post('/login', login);
router.get('/me', authenticateToken, getCurrentUser);

module.exports = router;
