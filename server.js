// server.js - Express server entry point
const express = require('express');
const cors = require('cors');
const dotenv = require('dotenv');
const path = require('path');
const mongoose = require('mongoose');
const connectDB = require('./config/db');
const productRoutes = require('./routes/productRoutes');
const authRoutes = require('./routes/authRoutes');
const cartRoutes = require('./routes/cartRoutes');
const orderRoutes = require('./routes/orderRoutes');

// Load environment variables from .env file
dotenv.config();

// Critical Security Check: Ensure JWT_SECRET is configured
if (!process.env.JWT_SECRET || process.env.JWT_SECRET.trim().length === 0) {
  console.error('❌ FATAL SECURITY ERROR: JWT_SECRET is not defined in your environment (.env).');
  console.error('   The server cannot start safely without a defined JWT_SECRET.');
  process.exit(1);
}

// Connect to MongoDB
connectDB();

// Initialize Express app
const app = express();

// Middleware: CORS and JSON request body parsing
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Serve static frontend files exclusively from the 'public' folder.
// This ensures that backend files (server.js, package.json, config/, .env) are never exposed.
app.use(express.static(path.join(__dirname, 'public')));

// Health check API route (reports server & database connection status)
app.get('/api/health', (req, res) => {
  const isDbConnected = mongoose.connection.readyState === 1;
  res.json({
    status: 'ok',
    message: 'HZ Store Server is running smoothly!',
    database: isDbConnected ? 'Connected' : 'Disconnected'
  });
});

// Authentication API routes (Stage 3)
app.use('/api/auth', authRoutes);

// Product API routes (Stage 2)
app.use('/api/products', productRoutes);

// Shopping Cart API routes (Stage 4)
app.use('/api/cart', cartRoutes);

// Order & Checkout API routes (Stage 5)
app.use('/api/orders', orderRoutes);

// Catch-all 404 handler for unknown API routes (JSON response)
app.all('/api/*', (req, res) => {
  res.status(404).json({
    success: false,
    message: `API endpoint not found: ${req.method} ${req.originalUrl}`
  });
});

// Global Express Error Handling Middleware (4 arguments)
app.use((err, req, res, next) => {
  console.error('Unhandled Server Error:', err.message || err);
  const statusCode = err.status || err.statusCode || 500;
  res.status(statusCode).json({
    success: false,
    message: err.message || 'Internal Server Error'
  });
});

// Start the server
const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`🚀 HZ Store Server is running at http://localhost:${PORT}`);
  console.log(`🌐 Open http://localhost:${PORT} in your browser to view the HZ Store homepage.`);
  console.log(`🔍 Test API health at http://localhost:${PORT}/api/health`);
  console.log(`🔐 Auth API available at http://localhost:${PORT}/api/auth`);
  console.log(`📦 Product API available at http://localhost:${PORT}/api/products`);
  console.log(`🛒 Cart API available at http://localhost:${PORT}/api/cart`);
  console.log(`📋 Orders API available at http://localhost:${PORT}/api/orders`);
});
