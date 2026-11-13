// utils/seedProducts.js - Seed initial products matching the 8 homepage categories
const mongoose = require('mongoose');
const dotenv = require('dotenv');
const Product = require('../models/Product');

dotenv.config();

const initialProducts = [
  {
    title: "Men's Classic Regular-Fit Oxford Shirt",
    description: "100% breathable cotton button-down shirt with chest pocket and standard collar. Perfect for formal and casual wear.",
    price: 29.99,
    category: "Clothes",
    image: "box1_image.jpg",
    stock: 25,
    rating: 4.6
  },
  {
    title: "Oral-B Pro 1000 Electric Toothbrush",
    description: "Clinically proven superior cleaning with 3D oscillating, rotating, and pulsating bristles to remove plaque efficiently.",
    price: 39.99,
    category: "Health & Personal Care",
    image: "box2_image.jpg",
    stock: 30,
    rating: 4.7
  },
  {
    title: "Ergonomic High-Back Mesh Office Chair",
    description: "Adjustable headrest, lumbar support, flip-up 3D armrests, and breathable high-density mesh for all-day comfort.",
    price: 149.99,
    category: "Furniture",
    image: "box3_image.jpg",
    stock: 12,
    rating: 4.5
  },
  {
    title: "Echo Dot (5th Gen) Smart Speaker with Alexa",
    description: "Vibrant sound smart speaker for any room. Ask Alexa to play music, check the weather, set timers, and control smart home devices.",
    price: 49.99,
    category: "Electronics",
    image: "box4_image.jpg",
    stock: 40,
    rating: 4.8
  },
  {
    title: "CeraVe Hydrating Facial Cleanser (16 oz)",
    description: "Formulated with hyaluronic acid, ceramides, and glycerin to hydrate skin without stripping moisture. Dermatologist recommended.",
    price: 15.99,
    category: "Beauty Picks",
    image: "box5_image.jpg",
    stock: 50,
    rating: 4.7
  },
  {
    title: "Orthopedic Memory Foam Pet Bed",
    description: "Therapeutic joint support memory foam dog bed with removable, machine-washable waterproof cover and non-skid bottom.",
    price: 45.99,
    category: "Pet Care",
    image: "box6_image.jpg",
    stock: 20,
    rating: 4.6
  },
  {
    title: "LEGO Star Wars Building Set (New Arrival)",
    description: "Exciting building set featuring iconic minifigures and interactive elements for imaginative space play.",
    price: 89.99,
    category: "Toys",
    image: "box7_image.jpg",
    stock: 15,
    rating: 4.9
  },
  {
    title: "Classic Aviator Sunglasses - UV400 Protection",
    description: "Timeless gold-frame aviator sunglasses with crystal green lenses and 100% UV radiation filtering.",
    price: 34.99,
    category: "Fashion",
    image: "box8_image.jpg",
    stock: 22,
    rating: 4.7
  }
];

const seedProducts = async () => {
  try {
    await mongoose.connect(process.env.MONGO_URI);
    console.log('✅ Connected to MongoDB Atlas for seeding');

    // Remove existing products
    await Product.deleteMany();
    console.log('🗑️  Cleared existing products');

    // Insert the 8 products matching the homepage boxes
    const created = await Product.insertMany(initialProducts);
    console.log(`🎉 Successfully seeded ${created.length} products matching the 8 homepage categories!`);

    process.exit(0);
  } catch (error) {
    console.error('❌ Error seeding products:', error.message);
    process.exit(1);
  }
};

seedProducts();

