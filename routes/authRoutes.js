// routes/authRoutes.js - Authentication API endpoints
const express = require('express');
const router = express.Router();
const {
  registerUser,
  loginUser,
  getMe
} = require('../controllers/authController');
const { protect } = require('../middleware/authMiddleware');

// Public auth routes
router.post('/register', registerUser);
router.post('/login', loginUser);

// Protected auth route (for testing JWT verification)
router.get('/me', protect, getMe);

module.exports = router;

