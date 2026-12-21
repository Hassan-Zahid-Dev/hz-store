// routes/orderRoutes.js - Order Management Endpoints
const express = require('express');
const router = express.Router();
const {
  createOrder,
  getMyOrders,
  getOrderById,
  cancelOrder,
  getAllOrders,
  updateOrderStatus,
  getAdminStats
} = require('../controllers/orderController');
const { protect, adminOnly } = require('../middleware/authMiddleware');

// All order routes require authentication
router.use(protect);

// Customer endpoints
router.post('/', createOrder);
router.get('/myorders', getMyOrders);

// Admin endpoints (MUST come before /:id)
router.get('/stats/summary', adminOnly, getAdminStats);
router.get('/', adminOnly, getAllOrders);

// Parameterized order endpoints
router.get('/:id', getOrderById);
router.put('/:id/cancel', cancelOrder);
router.put('/:id/status', adminOnly, updateOrderStatus);

module.exports = router;

