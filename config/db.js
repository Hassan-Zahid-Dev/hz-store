// config/db.js - Mongoose connection with clear error diagnostics
const mongoose = require('mongoose');

const connectDB = async () => {
  const uri = process.env.MONGO_URI;

  // 1. Check if MONGO_URI is set
  if (!uri) {
    console.warn('⚠️ Warning: MONGO_URI is not defined in your .env file.');
    console.warn('   Please set MONGO_URI in .env to connect to your database.');
    return;
  }

  // 2. Check if user forgot to replace placeholders
  if (uri.includes('<username>') || uri.includes('<password>')) {
    console.warn('\n⚠️ Warning: Your MONGO_URI still contains "<username>" or "<password>".');
    console.warn('   Please replace them in .env with your actual MongoDB Atlas credentials.\n');
    return;
  }

  // 3. Listen to connection events
  mongoose.connection.on('disconnected', () => {
    console.warn('⚠️ MongoDB connection lost. Attempting to reconnect...');
  });

  mongoose.connection.on('error', (err) => {
    console.error(`❌ MongoDB runtime error: ${err.message}`);
  });

  // 4. Connect with timeout and clear error messages
  try {
    const conn = await mongoose.connect(uri, {
      serverSelectionTimeoutMS: 5000 // Timeout after 5 seconds instead of hanging
    });

    console.log(`✅ MongoDB Connected: ${conn.connection.host}`);
    console.log(`📁 Database Name: ${conn.connection.name}`);
  } catch (error) {
    console.error(`\n❌ MongoDB Connection Failed: ${error.message}`);

    if (error.message.includes('bad auth') || error.message.includes('Authentication failed')) {
      console.error('👉 Cause: Invalid username or password in MONGO_URI.');
    } else if (error.message.includes('querySrv') || error.message.includes('ENOTFOUND')) {
      console.error('👉 Cause: Cluster hostname not found. Check your Atlas connection string.');
    } else if (error.message.includes('timed out') || error.message.includes('buffering timed out')) {
      console.error('👉 Cause: Connection timed out. Ensure your IP address is whitelisted in Atlas (Network Access -> 0.0.0.0/0).');
    }

    console.log('💡 Tip: Once you update your .env file, restart the server to reconnect.\n');
  }
};

module.exports = connectDB;
