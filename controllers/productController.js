// controllers/productController.js - Product logic and database operations
const mongoose = require('mongoose');
const Product = require('../models/Product');

// @desc    Fetch all products (supports category filter & title search)
// @route   GET /api/products
// @access  Public
const getProducts = async (req, res) => {
  try {
    const { category, search } = req.query;
    const filter = {};

    // Filter by category if query param exists (case-insensitive)
    if (category && category.trim() !== '') {
      filter.category = { $regex: new RegExp(`^${category.trim()}$`, 'i') };
    }

    // Search by title if search param exists (case-insensitive substring match)
    if (search && search.trim() !== '') {
      filter.title = { $regex: search.trim(), $options: 'i' };
    }

    const products = await Product.find(filter).sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      count: products.length,
      data: products
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Server error while fetching products',
      error: error.message
    });
  }
};

// @desc    Fetch single product by MongoDB ID
// @route   GET /api/products/:id
// @access  Public
const getProductById = async (req, res) => {
  try {
    const { id } = req.params;

    // Check if provided ID is a valid MongoDB ObjectId
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid product ID format'
      });
    }

    const product = await Product.findById(id);

    if (!product) {
      return res.status(404).json({
        success: false,
        message: 'Product not found'
      });
    }

    res.status(200).json({
      success: true,
      data: product
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Server error while fetching product',
      error: error.message
    });
  }
};

// @desc    Add a new product
// @route   POST /api/products
// @access  Public (Will be protected for admin in Stage 3)
const createProduct = async (req, res) => {
  try {
    const { title, description, price, image, category, stock, rating } = req.body;

    // Validate required fields
    if (!title || !description || price === undefined || !category) {
      return res.status(400).json({
        success: false,
        message: 'Please provide all required fields: title, description, price, and category'
      });
    }

    // Validate price is not negative
    if (Number(price) < 0) {
      return res.status(400).json({
        success: false,
        message: 'Price cannot be negative'
      });
    }

    // Validate and sanitize image URL/path (reject dangerous schemes like javascript:, data:, vbscript:)
    let safeImage = 'images/products/placeholder.svg';
    if (image && typeof image === 'string' && image.trim() !== '') {
      const trimmedImg = image.trim();
      const lower = trimmedImg.toLowerCase();
      if (lower.startsWith('javascript:') || lower.startsWith('vbscript:') || lower.startsWith('data:')) {
        return res.status(400).json({
          success: false,
          message: 'Invalid image URL scheme. Dangerous schemes like javascript: or data: are not permitted.'
        });
      }
      safeImage = trimmedImg;
    }

    // Create and save new product document in MongoDB
    const product = await Product.create({
      title: title.trim(),
      description: description.trim(),
      price: Number(price),
      image: safeImage,
      category: category.trim(),
      stock: stock !== undefined ? Number(stock) : 0,
      rating: rating !== undefined ? Number(rating) : 0
    });

    res.status(201).json({
      success: true,
      message: 'Product created successfully',
      data: product
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      message: 'Failed to create product',
      error: error.message
    });
  }
};

// @desc    Update an existing product by ID
// @route   PUT /api/products/:id
// @access  Public (Will be protected for admin in Stage 3)
const updateProduct = async (req, res) => {
  try {
    const { id } = req.params;

    // Validate ObjectId format
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid product ID format'
      });
    }

    // Sanitize image if provided in update payload
    if (req.body.image && typeof req.body.image === 'string') {
      const lower = req.body.image.trim().toLowerCase();
      if (lower.startsWith('javascript:') || lower.startsWith('vbscript:') || lower.startsWith('data:')) {
        return res.status(400).json({
          success: false,
          message: 'Invalid image URL scheme. Dangerous schemes like javascript: or data: are not permitted.'
        });
      }
    }

    const product = await Product.findByIdAndUpdate(id, req.body, {
      new: true, // Returns the updated document
      runValidators: true // Enforces schema rules during update
    });

    if (!product) {
      return res.status(404).json({
        success: false,
        message: 'Product not found'
      });
    }

    res.status(200).json({
      success: true,
      message: 'Product updated successfully',
      data: product
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      message: 'Failed to update product',
      error: error.message
    });
  }
};

// @desc    Delete a product by ID
// @route   DELETE /api/products/:id
// @access  Public (Will be protected for admin in Stage 3)
const deleteProduct = async (req, res) => {
  try {
    const { id } = req.params;

    // Validate ObjectId format
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid product ID format'
      });
    }

    const product = await Product.findByIdAndDelete(id);

    if (!product) {
      return res.status(404).json({
        success: false,
        message: 'Product not found'
      });
    }

    // Clean up referencing cart items from customer shopping carts
    try {
      const Cart = require('../models/Cart');
      const targetObjId = new mongoose.Types.ObjectId(id);
      await Cart.updateMany(
        { 'items.productId': targetObjId },
        { $pull: { items: { productId: targetObjId } } }
      );
    } catch (cartCleanupErr) {
      console.warn('Cart cleanup after product delete warning:', cartCleanupErr.message);
    }

    res.status(200).json({
      success: true,
      message: 'Product deleted successfully'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Server error while deleting product',
      error: error.message
    });
  }
};

module.exports = {
  getProducts,
  getProductById,
  createProduct,
  updateProduct,
  deleteProduct
};

