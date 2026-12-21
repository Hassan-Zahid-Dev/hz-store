// controllers/cartController.js - Shopping Cart Logic & Database Operations
const mongoose = require('mongoose');
const Cart = require('../models/Cart');
const Product = require('../models/Product');

// Helper to format and calculate totals using real database product prices
const formatCartResponse = (cart) => {
  let subtotal = 0;
  let totalItems = 0;

  const validItems = cart.items.filter(item => item.productId != null);

  validItems.forEach(item => {
    totalItems += item.quantity;
    const price = item.productId.price || 0;
    subtotal += price * item.quantity;
  });

  return {
    _id: cart._id,
    userId: cart.userId,
    items: validItems,
    totalItems,
    subtotal: Math.round(subtotal * 100) / 100
  };
};

// @desc    Get current user's cart
// @route   GET /api/cart
// @access  Protected
const getCart = async (req, res) => {
  try {
    let cart = await Cart.findOne({ userId: req.user._id }).populate('items.productId');

    if (!cart) {
      return res.status(200).json({
        success: true,
        cart: {
          items: [],
          totalItems: 0,
          subtotal: 0
        }
      });
    }

    // Filter out items whose product might have been deleted from DB
    const initialCount = cart.items.length;
    cart.items = cart.items.filter(item => item.productId != null);
    if (cart.items.length !== initialCount) {
      await cart.save();
    }

    res.status(200).json({
      success: true,
      cart: formatCartResponse(cart)
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to fetch cart',
      error: error.message
    });
  }
};

// @desc    Add product to cart (or increment quantity)
// @route   POST /api/cart
// @access  Protected
const addToCart = async (req, res) => {
  try {
    const { productId, quantity } = req.body;

    // Validate productId format
    if (!productId || !mongoose.Types.ObjectId.isValid(productId)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid or missing product ID'
      });
    }

    const qty = Number(quantity) || 1;
    if (qty < 1) {
      return res.status(400).json({
        success: false,
        message: 'Quantity must be at least 1'
      });
    }

    // Fetch product to verify existence and check stock
    const product = await Product.findById(productId);
    if (!product) {
      return res.status(404).json({
        success: false,
        message: 'Product not found'
      });
    }

    // Find or create cart for logged-in user
    let cart = await Cart.findOne({ userId: req.user._id });
    if (!cart) {
      cart = new Cart({ userId: req.user._id, items: [] });
    }

    // Check if product is already in cart
    const existingIndex = cart.items.findIndex(
      item => item.productId.toString() === productId.toString()
    );

    if (existingIndex > -1) {
      const newTotalQty = cart.items[existingIndex].quantity + qty;
      if (newTotalQty > product.stock) {
        return res.status(400).json({
          success: false,
          message: `Cannot add more. Available stock is ${product.stock} (you already have ${cart.items[existingIndex].quantity} in cart)`
        });
      }
      cart.items[existingIndex].quantity = newTotalQty;
    } else {
      if (qty > product.stock) {
        return res.status(400).json({
          success: false,
          message: `Requested quantity exceeds available stock (${product.stock})`
        });
      }
      cart.items.push({ productId, quantity: qty });
    }

    await cart.save();
    const populated = await Cart.findById(cart._id).populate('items.productId');

    res.status(200).json({
      success: true,
      message: 'Product added to cart',
      cart: formatCartResponse(populated)
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to add product to cart',
      error: error.message
    });
  }
};

// @desc    Update quantity of specific product in cart
// @route   PUT /api/cart/:productId
// @access  Protected
const updateCartItem = async (req, res) => {
  try {
    const { productId } = req.params;
    const { quantity } = req.body;

    if (!mongoose.Types.ObjectId.isValid(productId)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid product ID format'
      });
    }

    const qty = Number(quantity);
    if (isNaN(qty)) {
      return res.status(400).json({
        success: false,
        message: 'Quantity must be a number'
      });
    }

    const cart = await Cart.findOne({ userId: req.user._id });
    if (!cart) {
      return res.status(404).json({
        success: false,
        message: 'Cart not found'
      });
    }

    const itemIndex = cart.items.findIndex(
      item => item.productId.toString() === productId.toString()
    );

    if (itemIndex === -1) {
      return res.status(404).json({
        success: false,
        message: 'Product is not in your cart'
      });
    }

    // If quantity is 0 or less, remove item
    if (qty <= 0) {
      cart.items.splice(itemIndex, 1);
    } else {
      // Check available stock
      const product = await Product.findById(productId);
      if (!product) {
        cart.items.splice(itemIndex, 1);
      } else {
        if (qty > product.stock) {
          return res.status(400).json({
            success: false,
            message: `Cannot update quantity. Available stock is ${product.stock}`
          });
        }
        cart.items[itemIndex].quantity = qty;
      }
    }

    await cart.save();
    const populated = await Cart.findById(cart._id).populate('items.productId');

    res.status(200).json({
      success: true,
      message: 'Cart updated successfully',
      cart: formatCartResponse(populated)
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to update cart',
      error: error.message
    });
  }
};

// @desc    Remove single product from cart
// @route   DELETE /api/cart/:productId
// @access  Protected
const removeFromCart = async (req, res) => {
  try {
    const { productId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(productId)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid product ID format'
      });
    }

    const cart = await Cart.findOne({ userId: req.user._id });
    if (!cart) {
      return res.status(404).json({
        success: false,
        message: 'Cart not found'
      });
    }

    const initialLength = cart.items.length;
    cart.items = cart.items.filter(
      item => item.productId.toString() !== productId.toString()
    );

    if (cart.items.length === initialLength) {
      return res.status(404).json({
        success: false,
        message: 'Product was not in your cart'
      });
    }

    await cart.save();
    const populated = await Cart.findById(cart._id).populate('items.productId');

    res.status(200).json({
      success: true,
      message: 'Item removed from cart',
      cart: formatCartResponse(populated)
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to remove item from cart',
      error: error.message
    });
  }
};

// @desc    Clear entire cart
// @route   DELETE /api/cart
// @access  Protected
const clearCart = async (req, res) => {
  try {
    const cart = await Cart.findOne({ userId: req.user._id });

    if (cart) {
      cart.items = [];
      await cart.save();
    }

    res.status(200).json({
      success: true,
      message: 'Cart cleared successfully',
      cart: {
        items: [],
        totalItems: 0,
        subtotal: 0
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to clear cart',
      error: error.message
    });
  }
};

module.exports = {
  getCart,
  addToCart,
  updateCartItem,
  removeFromCart,
  clearCart
};

