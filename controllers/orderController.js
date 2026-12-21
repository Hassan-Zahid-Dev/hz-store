// controllers/orderController.js - Enterprise Order Processing & Integrity
const mongoose = require('mongoose');
const Order = require('../models/Order');
const Cart = require('../models/Cart');
const Product = require('../models/Product');
const User = require('../models/User');

// Valid status transitions state machine
const ALLOWED_STATUS_TRANSITIONS = {
  Pending: ['Processing', 'Cancelled'],
  Processing: ['Shipped', 'Cancelled'],
  Shipped: ['Delivered'],
  Delivered: [], // Terminal state
  Cancelled: []  // Terminal state
};

// @desc    Create new order using MongoDB transaction and atomic stock checks
// @route   POST /api/orders
// @access  Protected (Logged-in customer)
const createOrder = async (req, res) => {
  const { shippingAddress } = req.body;

  // 1. Validate shipping address fields
  if (
    !shippingAddress ||
    !shippingAddress.fullName ||
    !shippingAddress.address ||
    !shippingAddress.city ||
    !shippingAddress.phone
  ) {
    return res.status(400).json({
      success: false,
      message: 'Please provide all required shipping details: full name, address, city, and phone number'
    });
  }

  // 2. Fetch user's cart
  const cart = await Cart.findOne({ userId: req.user._id });
  if (!cart || !cart.items || cart.items.length === 0) {
    return res.status(400).json({
      success: false,
      message: 'Your cart is empty. Add products before placing an order.'
    });
  }

  // 3. Start MongoDB session for atomic transaction
  let session;
  try {
    session = await mongoose.startSession();
  } catch (sessErr) {
    return res.status(500).json({
      success: false,
      message: `Failed to initialize database session: ${sessErr.message}`
    });
  }

  try {
    session.startTransaction();

    const orderItems = [];
    let itemsPrice = 0;

    // 4. Atomically verify stock and prepare snapshot prices from DB
    for (const item of cart.items) {
      const prodId = item.productId;
      const requestedQty = Number(item.quantity);

      if (!requestedQty || requestedQty < 1) {
        throw new Error('Invalid item quantity in cart.');
      }

      // Atomically decrement stock ONLY IF stock >= requestedQty
      const updatedProduct = await Product.findOneAndUpdate(
        { _id: prodId, stock: { $gte: requestedQty } },
        { $inc: { stock: -requestedQty } },
        { session, new: true }
      );

      if (!updatedProduct) {
        // Find product to give descriptive error
        const existingProd = await Product.findById(prodId).session(session);
        if (!existingProd) {
          throw new Error('One or more products in your cart are no longer available.');
        } else {
          throw new Error(
            `Insufficient stock for "${existingProd.title}". Only ${existingProd.stock} available in stock.`
          );
        }
      }

      // Snapshot real DB product data (never trusting frontend price)
      orderItems.push({
        productId: updatedProduct._id,
        title: updatedProduct.title,
        image: updatedProduct.image || 'images/products/placeholder.svg',
        price: updatedProduct.price,
        quantity: requestedQty
      });

      itemsPrice += updatedProduct.price * requestedQty;
    }

    // 5. Calculate prices
    itemsPrice = Math.round(itemsPrice * 100) / 100;
    const shippingPrice = itemsPrice >= 35 ? 0 : 4.99; // Free shipping over $35
    const totalPrice = Math.round((itemsPrice + shippingPrice) * 100) / 100;

    // 6. Create Order document inside the transaction
    const [order] = await Order.create(
      [
        {
          userId: req.user._id,
          items: orderItems,
          shippingAddress: {
            fullName: shippingAddress.fullName.trim(),
            address: shippingAddress.address.trim(),
            city: shippingAddress.city.trim(),
            postalCode: (shippingAddress.postalCode || '').trim(),
            phone: shippingAddress.phone.trim()
          },
          paymentMethod: 'Cash on Delivery',
          itemsPrice,
          shippingPrice,
          totalPrice,
          status: 'Pending'
        }
      ],
      { session }
    );

    // 7. Clear user's cart inside transaction
    cart.items = [];
    await cart.save({ session });

    // 8. Commit the transaction atomically
    await session.commitTransaction();

    res.status(201).json({
      success: true,
      message: 'Order placed successfully!',
      order
    });
  } catch (error) {
    if (session) {
      await session.abortTransaction().catch(() => {});
    }

    // Check if error is due to unsupported transactions
    if (error.message.includes('replica set member or mongos')) {
      return res.status(500).json({
        success: false,
        message: 'MongoDB transactions are unsupported on this standalone database. A replica set or MongoDB Atlas cluster is required.'
      });
    }

    res.status(400).json({
      success: false,
      message: error.message || 'Failed to place order'
    });
  } finally {
    if (session) {
      session.endSession().catch(() => {});
    }
  }
};

// @desc    Get logged in user's orders (isolated to requesting user)
// @route   GET /api/orders/myorders
// @access  Protected
const getMyOrders = async (req, res) => {
  try {
    const orders = await Order.find({ userId: req.user._id }).sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      count: orders.length,
      orders
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to fetch your orders',
      error: error.message
    });
  }
};

// @desc    Get single order by ID (Private to owner or admin)
// @route   GET /api/orders/:id
// @access  Protected
const getOrderById = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid order ID format'
      });
    }

    const order = await Order.findById(id).populate('userId', 'name email');
    if (!order) {
      return res.status(404).json({
        success: false,
        message: 'Order not found'
      });
    }

    // Customer isolation check
    const isOwner = order.userId._id.toString() === req.user._id.toString();
    const isAdmin = req.user.role === 'admin';

    if (!isOwner && !isAdmin) {
      return res.status(403).json({
        success: false,
        message: 'Access denied: You are not authorized to view this order'
      });
    }

    res.status(200).json({
      success: true,
      order
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to fetch order',
      error: error.message
    });
  }
};

// @desc    Cancel order (Restores stock safely inside an atomic transaction, prevents double restoration)
// @route   PUT /api/orders/:id/cancel
// @access  Protected
const cancelOrder = async (req, res) => {
  const { id } = req.params;

  if (!mongoose.Types.ObjectId.isValid(id)) {
    return res.status(400).json({
      success: false,
      message: 'Invalid order ID format'
    });
  }

  let session;
  try {
    session = await mongoose.startSession();
  } catch (sessErr) {
    return res.status(500).json({
      success: false,
      message: `Failed to initialize database session: ${sessErr.message}`
    });
  }

  try {
    session.startTransaction();

    const existingOrder = await Order.findById(id).session(session);
    if (!existingOrder) {
      await session.abortTransaction();
      return res.status(404).json({
        success: false,
        message: 'Order not found'
      });
    }

    // Authorization check
    const isOwner = existingOrder.userId.toString() === req.user._id.toString();
    const isAdmin = req.user.role === 'admin';
    if (!isOwner && !isAdmin) {
      await session.abortTransaction();
      return res.status(403).json({
        success: false,
        message: 'Access denied: You are not authorized to cancel this order'
      });
    }

    // Prevent double cancellation or cancelling shipped/delivered orders
    if (existingOrder.status === 'Cancelled') {
      await session.abortTransaction();
      return res.status(400).json({
        success: false,
        message: 'This order is already cancelled. Stock cannot be restored again.'
      });
    }

    if (existingOrder.status !== 'Pending' && existingOrder.status !== 'Processing') {
      await session.abortTransaction();
      return res.status(400).json({
        success: false,
        message: `Cannot cancel an order with status "${existingOrder.status}". Only Pending or Processing orders can be cancelled.`
      });
    }

    // Atomically transition status to Cancelled within the transaction session
    const updatedOrder = await Order.findOneAndUpdate(
      { _id: id, status: { $in: ['Pending', 'Processing'] } },
      { status: 'Cancelled' },
      { session, new: true }
    );

    if (!updatedOrder) {
      await session.abortTransaction();
      return res.status(400).json({
        success: false,
        message: 'Order could not be cancelled. Status may have changed concurrently.'
      });
    }

    // Restore stock for all products inside the same transaction session
    for (const item of updatedOrder.items) {
      await Product.findByIdAndUpdate(
        item.productId,
        { $inc: { stock: item.quantity } },
        { session }
      );
    }

    // Commit all changes atomically
    await session.commitTransaction();

    res.status(200).json({
      success: true,
      message: 'Order has been cancelled and product stock restored.',
      order: updatedOrder
    });
  } catch (error) {
    if (session) {
      await session.abortTransaction().catch(() => {});
    }

    if (error.message && error.message.includes('replica set member or mongos')) {
      return res.status(500).json({
        success: false,
        message: 'MongoDB transactions are unsupported on this standalone database. A replica set or MongoDB Atlas cluster is required.'
      });
    }

    res.status(500).json({
      success: false,
      message: 'Failed to cancel order',
      error: error.message
    });
  } finally {
    if (session) {
      session.endSession().catch(() => {});
    }
  }
};

// @desc    Get all orders across all customers (Admin Only)
// @route   GET /api/orders
// @access  Admin Only
const getAllOrders = async (req, res) => {
  try {
    const orders = await Order.find()
      .populate('userId', 'name email')
      .sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      count: orders.length,
      orders
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to fetch all orders',
      error: error.message
    });
  }
};

// @desc    Update order status with safe transition checks (Admin Only)
// @route   PUT /api/orders/:id/status
// @access  Admin Only
const updateOrderStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid order ID format'
      });
    }

    const order = await Order.findById(id);
    if (!order) {
      return res.status(404).json({
        success: false,
        message: 'Order not found'
      });
    }

    const currentStatus = order.status;
    const allowedNextStatuses = ALLOWED_STATUS_TRANSITIONS[currentStatus] || [];

    if (!status || !['Pending', 'Processing', 'Shipped', 'Delivered', 'Cancelled'].includes(status)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid status value provided'
      });
    }

    // Disallow invalid transition
    if (status !== currentStatus && !allowedNextStatuses.includes(status)) {
      return res.status(400).json({
        success: false,
        message: `Cannot transition order status from "${currentStatus}" to "${status}". Allowed transitions: ${allowedNextStatuses.length > 0 ? allowedNextStatuses.join(', ') : 'None (Terminal state)'}`
      });
    }

    // If transitioning to Cancelled, restore stock
    if (status === 'Cancelled' && currentStatus !== 'Cancelled') {
      let session;
      try {
        session = await mongoose.startSession();
        session.startTransaction();

        for (const item of order.items) {
          await Product.findByIdAndUpdate(
            item.productId,
            { $inc: { stock: item.quantity } },
            { session }
          );
        }

        order.status = status;
        await order.save({ session });
        await session.commitTransaction();
      } catch (transErr) {
        if (session) await session.abortTransaction().catch(() => {});
        throw transErr;
      } finally {
        if (session) session.endSession().catch(() => {});
      }
    } else {
      if (status === 'Delivered') {
        order.deliveredAt = new Date();
      }
      order.status = status;
      await order.save();
    }

    res.status(200).json({
      success: true,
      message: `Order status updated to "${status}"`,
      order
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to update order status',
      error: error.message
    });
  }
};

// @desc    Get Admin Dashboard Overview Stats
// @route   GET /api/orders/stats/summary
// @access  Admin Only
const getAdminStats = async (req, res) => {
  try {
    const totalOrders = await Order.countDocuments();
    const totalProducts = await Product.countDocuments();
    const totalUsers = await User.countDocuments();

    // Calculate total sales from non-cancelled orders
    const nonCancelledOrders = await Order.find({ status: { $ne: 'Cancelled' } });
    const totalSales = nonCancelledOrders.reduce((sum, order) => sum + (order.totalPrice || 0), 0);

    const recentOrders = await Order.find()
      .populate('userId', 'name email')
      .sort({ createdAt: -1 })
      .limit(5);

    res.status(200).json({
      success: true,
      stats: {
        totalSales: Math.round(totalSales * 100) / 100,
        totalOrders,
        totalProducts,
        totalUsers,
        recentOrders
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to load admin metrics',
      error: error.message
    });
  }
};

module.exports = {
  createOrder,
  getMyOrders,
  getOrderById,
  cancelOrder,
  getAllOrders,
  updateOrderStatus,
  getAdminStats
};
