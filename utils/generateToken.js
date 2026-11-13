// utils/generateToken.js - Helper function to generate JWT tokens
const jwt = require('jsonwebtoken');

const generateToken = (id, role = 'user') => {
  return jwt.sign(
    { id, role },
    process.env.JWT_SECRET || 'amazon_clone_super_secret_jwt_key_2026_xyz',
    {
      expiresIn: process.env.JWT_EXPIRE || '30d'
    }
  );
};

module.exports = generateToken;

