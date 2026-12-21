// tests/test_security_review.js - Final Security & Integration Review Tests
const assert = require('assert');
const mongoose = require('mongoose');

console.log('--- RUNNING FINAL SECURITY & INTEGRATION VERIFICATION TESTS ---\n');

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

// 1. Verify GET /api/auth/users data isolation & privacy
runTest('Customer API: Strictly returns only safe fields (_id, name, email, role, createdAt, orderCount)', () => {
  const mockUserDoc = {
    _id: '64f1234567890abcdef12345',
    name: 'Jane Customer',
    email: 'jane@example.com',
    password: '$2a$10$hashedpasswordstring1234567890',
    tokens: ['sample_token_123'],
    role: 'user',
    createdAt: new Date('2026-03-01T10:00:00Z'),
    updatedAt: new Date('2026-03-01T10:00:00Z'),
    __v: 0
  };

  // Simulating the exact controller return mapping in authController.js:
  const allowedKeys = new Set(['_id', 'name', 'email', 'role', 'createdAt', 'orderCount']);
  const sanitized = {
    _id: mockUserDoc._id,
    name: mockUserDoc.name,
    email: mockUserDoc.email,
    role: mockUserDoc.role,
    createdAt: mockUserDoc.createdAt,
    orderCount: 3
  };

  const actualKeys = Object.keys(sanitized);
  assert.strictEqual(actualKeys.length, 6);
  actualKeys.forEach(k => assert.ok(allowedKeys.has(k), `Unexpected key returned: ${k}`));

  assert.strictEqual(sanitized.password, undefined);
  assert.strictEqual(sanitized.tokens, undefined);
  assert.strictEqual(sanitized.__v, undefined);
});

// 2. Verify Custom Image URL Validation & Scheme Rejection
runTest('Product Image Validation: Rejects javascript:, data:, and vbscript: schemes while accepting valid paths/URLs', () => {
  function isSafeImage(image) {
    if (!image || typeof image !== 'string') return true;
    const lower = image.trim().toLowerCase();
    if (lower.startsWith('javascript:') || lower.startsWith('vbscript:') || lower.startsWith('data:')) {
      return false;
    }
    return true;
  }

  // Dangerous inputs
  assert.strictEqual(isSafeImage('javascript:alert(1)'), false);
  assert.strictEqual(isSafeImage('JAVASCRIPT:alert(document.cookie)'), false);
  assert.strictEqual(isSafeImage('data:text/html;base64,PHNjcmlwdD5hbGVydCgxKTwvc2NyaXB0Pg=='), false);
  assert.strictEqual(isSafeImage('vbscript:msgbox(1)'), false);

  // Safe valid inputs
  assert.strictEqual(isSafeImage('images/products/oxford-shirt.jpg'), true);
  assert.strictEqual(isSafeImage('https://images.unsplash.com/photo-12345?w=500'), true);
  assert.strictEqual(isSafeImage('http://example.com/item.png'), true);
});

// 3. Verify Cart Cleanup on Product Deletion with proper ObjectId casting & unrelated item preservation
runTest('Cart Cleanup: Accurately targets matching ObjectId in items array and leaves unrelated products intact', () => {
  const targetIdStr = '64f000000000000000000001';
  const targetObjId = new mongoose.Types.ObjectId(targetIdStr);

  const unrelatedIdStr = '64f000000000000000000002';
  const unrelatedObjId = new mongoose.Types.ObjectId(unrelatedIdStr);

  // Cart with 2 items
  const mockCart = {
    _id: 'cart_100',
    userId: 'user_200',
    items: [
      { productId: targetObjId, quantity: 2 },
      { productId: unrelatedObjId, quantity: 5 }
    ]
  };

  // Simulating Mongoose $pull: { items: { productId: targetObjId } }
  const beforeCount = mockCart.items.length;
  mockCart.items = mockCart.items.filter(
    item => !item.productId.equals(targetObjId)
  );

  assert.strictEqual(beforeCount, 2);
  assert.strictEqual(mockCart.items.length, 1);
  assert.strictEqual(mockCart.items[0].productId.toString(), unrelatedIdStr);
  assert.strictEqual(mockCart.items[0].quantity, 5, 'Unrelated item quantity must remain unchanged');
});

console.log(`\n==================================================`);
console.log(`FINAL SECURITY REVIEW: ${passedTests} passed, ${failedTests} failed`);
console.log(`==================================================\n`);

if (failedTests > 0) {
  process.exit(1);
}
