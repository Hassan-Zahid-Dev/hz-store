// utils/makeAdmin.js - Safe CLI utility to promote an authorized user to Admin role
const mongoose = require('mongoose');
const dotenv = require('dotenv');
const User = require('../models/User');

dotenv.config();

const email = process.argv[2];

if (!email) {
  console.log('❌ Error: Please provide an email address.');
  console.log('👉 Usage: node utils/makeAdmin.js <user-email>');
  process.exit(1);
}

const promoteUser = async () => {
  let isConnected = false;
  try {
    await mongoose.connect(process.env.MONGO_URI, { serverSelectionTimeoutMS: 8000 });
    isConnected = true;
    console.log('✅ Connected to MongoDB Atlas');

    const user = await User.findOne({ email: email.toLowerCase().trim() });

    if (!user) {
      console.log(`❌ User with email "${email}" not found.`);
      return process.exit(1);
    }

    if (user.role === 'admin') {
      console.log(`ℹ️  User "${user.name}" (${user.email}) is already an Administrator.`);
      return process.exit(0);
    }

    user.role = 'admin';
    await user.save();

    console.log(`🎉 SUCCESS: User "${user.name}" (${user.email}) has been granted Administrator privileges!`);
    console.log('👉 They can now access the Admin Dashboard at http://localhost:5000/admin.html');
  } catch (error) {
    console.error('❌ Error promoting user:', error.message);
    process.exit(1);
  } finally {
    if (isConnected || mongoose.connection.readyState !== 0) {
      await mongoose.disconnect().catch(() => {});
      console.log('🔒 Database connection closed cleanly.');
    }
  }
};

promoteUser();
