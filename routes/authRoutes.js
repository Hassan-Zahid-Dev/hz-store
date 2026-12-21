// routes/authRoutes.js - Authentication API endpoints
const express = require('express');
const router = express.Router();
const {
  registerUser,
  loginUser,
  getMe,
  getAllCustomers
} = require('../controllers/authController');
const { protect, adminOnly } = require('../middleware/authMiddleware');

// Public auth routes
router.post('/register', registerUser);
router.post('/login', loginUser);

// Protected auth route (for testing JWT verification)
router.get('/me', protect, getMe);

// Admin-only customer management route
router.get('/users', protect, adminOnly, getAllCustomers);

module.exports = router;

