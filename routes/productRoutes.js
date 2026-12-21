// routes/productRoutes.js - Product API endpoints
const express = require('express');
const router = express.Router();
const {
  getProducts,
  getProductById,
  createProduct,
  updateProduct,
  deleteProduct
} = require('../controllers/productController');
const { protect, adminOnly } = require('../middleware/authMiddleware');

// Route: /api/products
// GET: Fetch all products (Public)
// POST: Add a new product (Admin Only)
router.route('/')
  .get(getProducts)
  .post(protect, adminOnly, createProduct);

// Route: /api/products/:id
// GET: Fetch single product by ID (Public)
// PUT: Update product by ID (Admin Only)
// DELETE: Delete product by ID (Admin Only)
router.route('/:id')
  .get(getProductById)
  .put(protect, adminOnly, updateProduct)
  .delete(protect, adminOnly, deleteProduct);

module.exports = router;
