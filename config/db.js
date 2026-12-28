// config/db.js - Serverless-friendly MongoDB connection with caching and safe retries
const mongoose = require('mongoose');

// Reuse the connection cache across warm serverless invocations.
let cached = global.mongooseCache;

if (!cached) {
  cached = {
    conn: null,
    promise: null,
    listenersAttached: false
  };
  global.mongooseCache = cached;
}

const sanitizeErrorMessage = (message) => {
  return String(message || 'Unknown database error').replace(
    /(mongodb(?:\+srv)?:\/\/)([^:@\s]+):([^@\s]+)@/gi,
    '$1***:***@'
  );
};

const attachConnectionListeners = () => {
  if (cached.listenersAttached) {
    return;
  }

  cached.listenersAttached = true;

  mongoose.connection.on('disconnected', () => {
    cached.conn = null;
    console.warn('⚠️ MongoDB connection disconnected.');
  });

  mongoose.connection.on('error', (err) => {
    cached.conn = null;
    console.error(`❌ MongoDB runtime error: ${sanitizeErrorMessage(err.message)}`);
  });
};

const connectDB = async () => {
  const uri = process.env.MONGO_URI;

  if (!uri || !uri.trim()) {
    throw new Error('MONGO_URI is not configured.');
  }

  if (uri.includes('<username>') || uri.includes('<password>')) {
    throw new Error('MONGO_URI still contains placeholder credentials.');
  }

  attachConnectionListeners();

  // Reuse an already-established, healthy connection.
  if (mongoose.connection.readyState === 1) {
    cached.conn = mongoose.connection;
    return cached.conn;
  }

  // Share an in-flight connection attempt across concurrent requests.
  if (cached.promise) {
    return cached.promise;
  }

  // If Mongoose is already connecting outside this helper, attach to its promise.
  if (mongoose.connection.readyState === 2) {
    cached.promise = mongoose.connection
      .asPromise()
      .then(() => {
        cached.conn = mongoose.connection;
        cached.promise = null;
        return cached.conn;
      })
      .catch((error) => {
        cached.conn = null;
        cached.promise = null;
        const safeMsg = sanitizeErrorMessage(error.message);
        console.error('❌ MongoDB Connection Failed:', safeMsg);
        throw new Error(safeMsg);
      });

    return cached.promise;
  }

  // Clean up disconnecting state and establish a new connection under one shared promise.
  cached.promise = (async () => {
    try {
      if (mongoose.connection.readyState === 3) {
        await mongoose.disconnect().catch(() => {});
      }

      const mongooseInstance = await mongoose.connect(uri, {
        serverSelectionTimeoutMS: 8000,
        connectTimeoutMS: 8000,
        socketTimeoutMS: 45000,
        maxPoolSize: 10,
        minPoolSize: 0
      });

      cached.conn = mongooseInstance.connection;
      cached.promise = null;

      console.log(`✅ MongoDB Connected: ${mongooseInstance.connection.host}`);
      console.log(`📁 Database Name: ${mongooseInstance.connection.name}`);

      return cached.conn;
    } catch (error) {
      cached.conn = null;
      cached.promise = null;

      const safeMsg = sanitizeErrorMessage(error.message);
      console.error('❌ MongoDB Connection Failed:', safeMsg);
      throw new Error(safeMsg);
    }
  })();

  return cached.promise;
};

module.exports = connectDB;
