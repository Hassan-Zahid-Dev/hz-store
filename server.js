// server.js - Express server entry point
const express = require('express');
const cors = require('cors');
const dotenv = require('dotenv');
const path = require('path');
const mongoose = require('mongoose');
const connectDB = require('./config/db');
const productRoutes = require('./routes/productRoutes');
const authRoutes = require('./routes/authRoutes');

// Load environment variables from .env file
dotenv.config();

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
    message: 'Amazon Clone Server is running smoothly!',
    database: isDbConnected ? 'Connected' : 'Disconnected'
  });
});

// Authentication API routes (Stage 3)
app.use('/api/auth', authRoutes);

// Product API routes (Stage 2)
app.use('/api/products', productRoutes);

// Start the server
const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`🚀 Amazon Clone Server is running at http://localhost:${PORT}`);
  console.log(`🌐 Open http://localhost:${PORT} in your browser to view your Amazon homepage.`);
  console.log(`🔍 Test API health at http://localhost:${PORT}/api/health`);
  console.log(`🔐 Auth API available at http://localhost:${PORT}/api/auth`);
  console.log(`📦 Product API available at http://localhost:${PORT}/api/products`);
});
