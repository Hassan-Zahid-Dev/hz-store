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

// Route: /api/products
// GET: Fetch all products (supports ?category= and ?search=)
// POST: Add a new product
router.route('/')
  .get(getProducts)
  .post(createProduct);

// Route: /api/products/:id
// GET: Fetch single product by ID
// PUT: Update product by ID
// DELETE: Delete product by ID
router.route('/:id')
  .get(getProductById)
  .put(updateProduct)
  .delete(deleteProduct);

module.exports = router;

