// utils/generateToken.js - Helper function to generate JWT tokens
const jwt = require('jsonwebtoken');

const generateToken = (id, role = 'user') => {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new Error('FATAL: JWT_SECRET environment variable is missing.');
  }

  return jwt.sign(
    { id, role },
    secret,
    {
      expiresIn: process.env.JWT_EXPIRE || '30d'
    }
  );
};

module.exports = generateToken;

