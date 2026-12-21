// utils/seedProducts.js - Safe idempotent seeder for 30 unique products
const mongoose = require('mongoose');
const dotenv = require('dotenv');
const path = require('path');
const Product = require('../models/Product');

dotenv.config({ path: path.join(__dirname, '..', '.env') });

const catalogProducts = [
  // ── Existing 8 Core Products (Preserved untouched if already in DB) ──────────
  {
    title: "Men's Classic Regular-Fit Oxford Shirt",
    description: "100% breathable cotton button-down shirt with chest pocket and standard collar. Perfect for formal and casual wear.",
    price: 29.99,
    category: "Clothes",
    image: "images/products/oxford-shirt.jpg",
    stock: 25,
    rating: 4.6
  },
  {
    title: "Oral-B Pro 1000 Electric Toothbrush",
    description: "Clinically proven superior cleaning with 3D oscillating, rotating, and pulsating bristles to remove plaque efficiently.",
    price: 39.99,
    category: "Health & Personal Care",
    image: "images/products/oral-b-toothbrush.jpg",
    stock: 30,
    rating: 4.7
  },
  {
    title: "Ergonomic High-Back Mesh Office Chair",
    description: "Adjustable headrest, lumbar support, flip-up 3D armrests, and breathable high-density mesh for all-day comfort.",
    price: 149.99,
    category: "Furniture",
    image: "images/products/office-chair.jpg",
    stock: 12,
    rating: 4.5
  },
  {
    title: "Echo Dot (5th Gen) Smart Speaker with Alexa",
    description: "Vibrant sound smart speaker for any room. Ask Alexa to play music, check the weather, set timers, and control smart home devices.",
    price: 49.99,
    category: "Electronics",
    image: "images/products/echo-dot.jpg",
    stock: 40,
    rating: 4.8
  },
  {
    title: "CeraVe Hydrating Facial Cleanser (16 oz)",
    description: "Formulated with hyaluronic acid, ceramides, and glycerin to hydrate skin without stripping moisture. Dermatologist recommended.",
    price: 15.99,
    category: "Beauty Picks",
    image: "images/products/cerave-cleanser.jpg",
    stock: 50,
    rating: 4.7
  },
  {
    title: "Orthopedic Memory Foam Pet Bed",
    description: "Therapeutic joint support memory foam dog bed with removable, machine-washable waterproof cover and non-skid bottom.",
    price: 45.99,
    category: "Pet Care",
    image: "images/products/pet-bed.jpg",
    stock: 20,
    rating: 4.6
  },
  {
    title: "LEGO Star Wars Building Set (New Arrival)",
    description: "Exciting building set featuring iconic minifigures and interactive elements for imaginative space play.",
    price: 89.99,
    category: "Toys",
    image: "images/products/lego-star-wars.png",
    stock: 15,
    rating: 4.9
  },
  {
    title: "Classic Aviator Sunglasses - UV400 Protection",
    description: "Timeless gold-frame aviator sunglasses with crystal green lenses and 100% UV radiation filtering.",
    price: 34.99,
    category: "Fashion",
    image: "images/products/aviator-sunglasses.svg",
    stock: 22,
    rating: 4.7
  },

  // ── 22 New Products Across Electronics, Mobiles, Laptops, Fashion, Home & Kitchen, Gaming, Accessories ──

  // Electronics (3)
  {
    title: "Apple AirPods Max Wireless Over-Ear Headphones (Silver)",
    description: "High-fidelity audio with Active Noise Cancellation, Transparency mode, personalized Spatial Audio, and knit-mesh canopy comfort.",
    price: 479.00,
    category: "Electronics",
    image: "images/products/airpods-max.webp",
    stock: 14,
    rating: 4.8
  },
  {
    title: "Samsung Galaxy Tab S8 Plus 12.4\" AMOLED Tablet",
    description: "Ultra-large 120Hz Super AMOLED display with included low-latency S Pen, Snapdragon processor, and all-day battery life.",
    price: 699.99,
    category: "Electronics",
    image: "images/products/galaxy-tab-s8.webp",
    stock: 10,
    rating: 4.7
  },
  {
    title: "Apple HomePod Mini Smart Speaker (Space Gray)",
    description: "Compact smart speaker engineered for rich 360-degree room-filling sound, Siri voice control, and smart home automation.",
    price: 99.00,
    category: "Electronics",
    image: "images/products/homepod-mini.webp",
    stock: 28,
    rating: 4.6
  },

  // Mobiles (3)
  {
    title: "Apple iPhone 13 Pro (128GB, Sierra Blue - Unlocked)",
    description: "6.1-inch Super Retina XDR display with ProMotion 120Hz, A15 Bionic chip, and pro triple-camera system with Cinematic mode.",
    price: 799.00,
    category: "Mobiles",
    image: "images/products/iphone-13-pro.webp",
    stock: 18,
    rating: 4.8
  },
  {
    title: "Samsung Galaxy S10 5G Unlocked Smartphone (128GB)",
    description: "Edge-to-edge Dynamic AMOLED display, ultrasonic fingerprint sensor, pro-grade triple rear camera, and wireless power sharing.",
    price: 449.99,
    category: "Mobiles",
    image: "images/products/galaxy-s10.webp",
    stock: 24,
    rating: 4.5
  },
  {
    title: "Oppo F19 Pro+ 5G AMOLED Smartphone (128GB)",
    description: "Ultra-slim 5G smartphone featuring AI Highlight Portrait Video, 50W Flash Charge, and vivid 6.4-inch Super AMOLED screen.",
    price: 329.00,
    category: "Mobiles",
    image: "images/products/oppo-f19-pro.webp",
    stock: 19,
    rating: 4.4
  },

  // Laptops (3)
  {
    title: "Apple MacBook Pro 14-Inch (M3 Pro, 16GB RAM, 512GB SSD)",
    description: "Liquid Retina XDR display, blazing-fast Apple Silicon performance, up to 18 hours battery life, and studio-quality mics.",
    price: 1799.00,
    category: "Laptops",
    image: "images/products/macbook-pro-14.webp",
    stock: 9,
    rating: 4.9
  },
  {
    title: "Dell XPS 13 Ultra-Slim Laptop (Intel Core i7, 16GB, 512GB)",
    description: "Precision-crafted aluminum chassis with 13.4-inch InfinityEdge display, responsive keyboard, and Thunderbolt connectivity.",
    price: 1199.99,
    category: "Laptops",
    image: "images/products/dell-xps-13.webp",
    stock: 11,
    rating: 4.6
  },
  {
    title: "ASUS ZenBook Pro Duo Dual-Screen OLED Laptop (RTX Graphics)",
    description: "4K OLED touchscreen paired with full-width ScreenPad Plus secondary display built for creators, coders, and multitaskers.",
    price: 1599.00,
    category: "Laptops",
    image: "images/products/asus-zenbook-duo.webp",
    stock: 4,
    rating: 4.7
  },

  // Fashion (3)
  {
    title: "Nike Air Jordan 1 High-Top Sneakers (Red & Black)",
    description: "Iconic leather high-top basketball sneakers featuring encapsulated Air-Sole cushioning and classic Chicago colorway styling.",
    price: 179.99,
    category: "Fashion",
    image: "images/products/nike-jordan-1.webp",
    stock: 15,
    rating: 4.8
  },
  {
    title: "Men's Classic Plaid Flannel Button-Down Shirt",
    description: "Soft brushed-cotton flannel shirt with buttoned cuffs and dual chest pockets. Ideal for layering in cool weather.",
    price: 38.99,
    category: "Fashion",
    image: "images/products/plaid-flannel-shirt.webp",
    stock: 26,
    rating: 4.5
  },
  {
    title: "Puma Future Rider Classic Casual Sneakers",
    description: "Lightweight retro-inspired trainers with shock-absorbing Federbein outsole and ultra-comfortable Rider Foam midsole.",
    price: 84.99,
    category: "Fashion",
    image: "images/products/puma-future-rider.webp",
    stock: 21,
    rating: 4.4
  },

  // Home & Kitchen (4)
  {
    title: "Stainless Steel Countertop Microwave Oven (900W)",
    description: "0.9 cu. ft. digital countertop microwave with 10 power levels, express cooking presets, glass turntable, and child safety lock.",
    price: 139.99,
    category: "Home & Kitchen",
    image: "images/products/microwave-oven.webp",
    stock: 13,
    rating: 4.5
  },
  {
    title: "ProBlend High-Speed Countertop Kitchen Blender (1000W)",
    description: "Powerful 1000W motor crushes ice and frozen fruit effortlessly with stainless steel blades and BPA-free 72 oz pitcher.",
    price: 79.99,
    category: "Home & Kitchen",
    image: "images/products/kitchen-blender.webp",
    stock: 22,
    rating: 4.6
  },
  {
    title: "Carbon Steel Non-Stick Chef Stir-Fry Wok (12-Inch)",
    description: "Heavy-gauge flat-bottom wok designed for even heat distribution on induction, gas, and electric stovetops.",
    price: 42.50,
    category: "Home & Kitchen",
    image: "images/products/carbon-steel-wok.webp",
    stock: 32,
    rating: 4.7
  },
  {
    title: "Modern Warm LED Bedside Table Lamp",
    description: "Minimalist fabric-shade desk and nightstand lamp casting warm ambient illumination for bedrooms, offices, and reading nooks.",
    price: 36.99,
    category: "Home & Kitchen",
    image: "images/products/bedside-lamp.webp",
    stock: 27,
    rating: 4.6
  },

  // Gaming (3)
  {
    title: "Sony PlayStation 5 DualSense Wireless Gaming Controller",
    description: "Immersive haptic feedback, dynamic adaptive triggers, built-in microphone, and ergonomic grip for PS5 and PC gaming.",
    price: 69.99,
    category: "Gaming",
    image: "images/products/ps5-dualsense.jpg",
    stock: 17,
    rating: 4.8
  },
  {
    title: "RGB Backlit Mechanical Gaming Keyboard (Tactile Switches)",
    description: "Full anti-ghosting mechanical keyboard with responsive tactile switches, customizable RGB lighting, and durable aluminum top plate.",
    price: 89.99,
    category: "Gaming",
    image: "images/products/mechanical-keyboard.jpg",
    stock: 14,
    rating: 4.7
  },
  {
    title: "Gigabyte AORUS Pro Gaming Cotton Graphic T-Shirt",
    description: "Breathable 100% combed cotton esports apparel featuring official AORUS emblem print and relaxed gaming-session fit.",
    price: 24.99,
    category: "Gaming",
    image: "images/products/aorus-gaming-tshirt.webp",
    stock: 35,
    rating: 4.4
  },

  // Accessories (3)
  {
    title: "Minimalist Faux Leather Travel & Laptop Backpack",
    description: "Water-resistant daily commuter backpack with padded 15.6-inch laptop sleeve, organizer pockets, and ergonomic shoulder straps.",
    price: 69.95,
    category: "Accessories",
    image: "images/products/leather-backpack.webp",
    stock: 20,
    rating: 4.7
  },
  {
    title: "Apple AirPods Wireless Earbuds with Charging Case",
    description: "Effortless wireless setup, quick access to Siri, crisp voice calling, and more than 24 hours of total listening time.",
    price: 129.00,
    category: "Accessories",
    image: "images/products/apple-airpods.webp",
    stock: 30,
    rating: 4.7
  },
  {
    title: "Brown Leather Strap Chronograph Analog Wristwatch",
    description: "Classic stainless steel case paired with genuine stitched brown leather strap, quartz movement, and scratch-resistant dial glass.",
    price: 74.99,
    category: "Accessories",
    image: "images/products/leather-watch.webp",
    stock: 19,
    rating: 4.5
  }
];

const seedProducts = async () => {
  let isConnected = false;
  try {
    await mongoose.connect(process.env.MONGO_URI, { serverSelectionTimeoutMS: 10000 });
    isConnected = true;
    console.log('✅ Connected to MongoDB Atlas for idempotent seeding');

    // Fetch existing product titles so we NEVER delete, overwrite, or duplicate existing products
    const existingDocs = await Product.find({}, 'title').lean();
    const existingTitles = new Set(existingDocs.map(doc => doc.title.trim().toLowerCase()));

    console.log(`📊 Existing products in database before seed: ${existingDocs.length}`);

    const productsToInsert = catalogProducts.filter(
      item => !existingTitles.has(item.title.trim().toLowerCase())
    );

    if (productsToInsert.length === 0) {
      console.log('ℹ️  All catalog products already exist in MongoDB. Zero duplicates inserted.');
    } else {
      const inserted = await Product.insertMany(productsToInsert);
      console.log(`🎉 Successfully inserted ${inserted.length} new unique product(s)!`);
    }

    const finalCount = await Product.countDocuments();
    console.log(`📦 Final total product count in MongoDB: ${finalCount}`);
  } catch (error) {
    console.error('❌ Error seeding products:', error.message);
    process.exit(1);
  } finally {
    if (isConnected || mongoose.connection.readyState !== 0) {
      await mongoose.disconnect().catch(() => {});
      console.log('🔒 Database connection closed cleanly.');
    }
  }
};

seedProducts();
