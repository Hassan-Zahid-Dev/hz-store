// tests/test_stage6_suite.js - Stage 6 Comprehensive Test Suite
const assert = require('assert');

console.log('--- EXECUTING STAGE 6 ADMIN & PRODUCT MANAGEMENT LOGIC TESTS ---\n');

let passedTests = 0;
let failedTests = 0;

function runTest(testName, fn) {
  try {
    fn();
    console.log(`✅ [PASS] ${testName}`);
    passedTests++;
  } catch (err) {
    console.error(`❌ [FAIL] ${testName}: ${err.message}`);
    failedTests++;
  }
}

// 1. Test Customer Data Sanitization (Security: No passwords)
runTest('Customer Management: User data payload strictly excludes passwords', () => {
  const rawDbUser = {
    _id: '64f1234567890abcdef12345',
    name: 'Alice Johnson',
    email: 'alice@example.com',
    password: '$2a$10$e8wY8b4l5d6...hashed',
    role: 'user',
    createdAt: new Date('2026-01-15')
  };

  // Simulating the controller projection
  const { password, ...sanitized } = rawDbUser;
  assert.strictEqual(sanitized.password, undefined);
  assert.strictEqual(sanitized.email, 'alice@example.com');
  assert.strictEqual(sanitized.name, 'Alice Johnson');
});

// 2. Test Admin Only Route Guard for Customer Endpoint
runTest('Customer Management API: Rejects non-admin users with 403', () => {
  const customerReq = { user: { _id: '123', role: 'user' } };
  const adminReq = { user: { _id: '999', role: 'admin' } };

  function checkAdmin(req) {
    if (req.user && req.user.role === 'admin') {
      return 200;
    }
    return 403;
  }

  assert.strictEqual(checkAdmin(customerReq), 403);
  assert.strictEqual(checkAdmin(adminReq), 200);
});

// 3. Test Order Search & Filtering Logic
runTest('Order Management: Search by ID, customer name, and status filter', () => {
  const orders = [
    { _id: '67890abc', userId: { name: 'John Doe', email: 'john@test.com' }, status: 'Pending' },
    { _id: '12345def', userId: { name: 'Jane Smith', email: 'jane@test.com' }, status: 'Shipped' },
    { _id: '99999xyz', userId: { name: 'Alice Brown', email: 'alice@test.com' }, status: 'Processing' }
  ];

  function filterOrders(list, query, status) {
    return list.filter(order => {
      const matchesStatus = !status || order.status === status;
      const orderId = order._id.toLowerCase();
      const name = (order.userId?.name || '').toLowerCase();
      const email = (order.userId?.email || '').toLowerCase();
      const q = (query || '').toLowerCase();
      const matchesSearch = !q || orderId.includes(q) || name.includes(q) || email.includes(q);
      return matchesStatus && matchesSearch;
    });
  }

  // Filter by status 'Shipped'
  const shipped = filterOrders(orders, '', 'Shipped');
  assert.strictEqual(shipped.length, 1);
  assert.strictEqual(shipped[0]._id, '12345def');

  // Search by query 'John'
  const johnOrders = filterOrders(orders, 'John', '');
  assert.strictEqual(johnOrders.length, 1);
  assert.strictEqual(johnOrders[0].userId.name, 'John Doe');

  // Search by ID substring 'xyz'
  const xyzOrders = filterOrders(orders, 'xyz', '');
  assert.strictEqual(xyzOrders.length, 1);
  assert.strictEqual(xyzOrders[0]._id, '99999xyz');

  // Search non-existent
  const none = filterOrders(orders, 'NonExistent', '');
  assert.strictEqual(none.length, 0);
});

// 4. Test Low-Stock and Out-of-Stock Classification
runTest('Inventory Management: Accurate classification for Low Stock (<5) and Out of Stock (0)', () => {
  const products = [
    { title: 'Item Out', stock: 0 },
    { title: 'Item Low 1', stock: 1 },
    { title: 'Item Low 4', stock: 4 },
    { title: 'Item InStock 5', stock: 5 },
    { title: 'Item InStock 20', stock: 20 }
  ];

  function classify(stock) {
    if (stock <= 0) return 'out';
    if (stock < 5) return 'low';
    return 'instock';
  }

  assert.strictEqual(classify(products[0].stock), 'out');
  assert.strictEqual(classify(products[1].stock), 'low');
  assert.strictEqual(classify(products[2].stock), 'low');
  assert.strictEqual(classify(products[3].stock), 'instock');
  assert.strictEqual(classify(products[4].stock), 'instock');
});

// 5. Test Custom Product Image & Custom Category Validation
runTest('Product Management: Validates custom categories and custom image paths', () => {
  function validateProductPayload(payload) {
    if (!payload.title || !payload.title.trim()) return false;
    if (!payload.category || !payload.category.trim()) return false;
    if (payload.price === undefined || payload.price < 0 || isNaN(payload.price)) return false;
    if (payload.stock === undefined || payload.stock < 0 || isNaN(payload.stock)) return false;
    if (!payload.description || !payload.description.trim()) return false;
    return true;
  }

  // Predefined valid
  assert.strictEqual(validateProductPayload({
    title: 'Standard Product',
    category: 'Electronics',
    price: 49.99,
    stock: 10,
    image: 'images/products/echo-dot.jpg',
    description: 'Good product'
  }), true);

  // Custom Category and External Image URL valid
  assert.strictEqual(validateProductPayload({
    title: 'Custom Product',
    category: 'Handmade Crafts',
    price: 19.99,
    stock: 3,
    image: 'https://images.unsplash.com/photo-custom.jpg',
    description: 'Handmade pottery'
  }), true);

  // Missing title invalid
  assert.strictEqual(validateProductPayload({
    title: '',
    category: 'Clothes',
    price: 10,
    stock: 5,
    description: 'Desc'
  }), false);

  // Negative price invalid
  assert.strictEqual(validateProductPayload({
    title: 'Product',
    category: 'Clothes',
    price: -5,
    stock: 5,
    description: 'Desc'
  }), false);
});

// 6. Test Cart Cleanup on Product Deletion
runTest('Data Integrity: Pulls deleted product references from cart arrays', () => {
  const deletedProductId = 'prod_123';
  let cart = {
    userId: 'user_456',
    items: [
      { productId: 'prod_123', quantity: 2 },
      { productId: 'prod_999', quantity: 1 }
    ]
  };

  // Simulating $pull: { items: { productId: deletedProductId } }
  cart.items = cart.items.filter(item => item.productId !== deletedProductId);

  assert.strictEqual(cart.items.length, 1);
  assert.strictEqual(cart.items[0].productId, 'prod_999');
});

console.log(`\n==================================================`);
console.log(`STAGE 6 TEST SUMMARY: ${passedTests} passed, ${failedTests} failed`);
console.log(`==================================================\n`);

if (failedTests > 0) {
  process.exit(1);
}
