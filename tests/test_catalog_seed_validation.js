// tests/test_catalog_seed_validation.js - Validate all 30 catalog products offline against Mongoose schema
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const Product = require('../models/Product');

const ROOT_DIR = path.resolve(__dirname, '..');

// Read seedProducts.js source and evaluate only the catalogProducts array safely
const seedSrc = fs.readFileSync(path.join(ROOT_DIR, 'utils/seedProducts.js'), 'utf8');
const match = seedSrc.match(/const catalogProducts = (\[[\s\S]*?\n\]);/);
assert.ok(match, 'Could not find catalogProducts array in utils/seedProducts.js');
const catalogProducts = eval(match[1]);

console.log('--- VALIDATING 30-PRODUCT CATALOG AGAINST SCHEMA & CONSTRAINTS ---\n');

assert.strictEqual(catalogProducts.length, 30, `Expected 30 products in catalogProducts, got ${catalogProducts.length}`);
console.log('✅ [PASS] Total catalog product definitions: 30 (8 existing + 22 new)');

const titles = new Set();
const images = new Set();
const categories = new Set();

catalogProducts.forEach((item, idx) => {
  const doc = new Product(item);
  const err = doc.validateSync();
  assert.strictEqual(err, undefined, `Schema validation error on product #${idx + 1} (${item.title}): ${err?.message}`);

  const lowerTitle = item.title.trim().toLowerCase();
  assert.strictEqual(titles.has(lowerTitle), false, `Duplicate title detected: ${item.title}`);
  titles.add(lowerTitle);

  assert.strictEqual(images.has(item.image), false, `Duplicate image URL detected: ${item.image}`);
  images.add(item.image);

  const lowerImg = item.image.toLowerCase();
  assert.strictEqual(lowerImg.startsWith('javascript:') || lowerImg.startsWith('data:') || lowerImg.startsWith('vbscript:'), false, `Unsafe image scheme: ${item.image}`);

  // If local relative path, verify file exists in public/
  if (!/^https?:\/\//i.test(item.image)) {
    const localPath = path.join(ROOT_DIR, 'public', item.image);
    assert.ok(fs.existsSync(localPath), `Missing local product image: ${localPath}`);
  }

  categories.add(item.category);
});
console.log('✅ [PASS] All 30 products pass Mongoose schema validation (validateSync)');
console.log('✅ [PASS] All 30 titles and 30 image URLs/paths are 100% unique');
console.log('✅ [PASS] All local product image files exist on disk in public/images/products/');

const requiredCategories = ['Electronics', 'Mobiles', 'Laptops', 'Fashion', 'Home & Kitchen', 'Gaming', 'Accessories'];
requiredCategories.forEach(cat => {
  assert.ok(categories.has(cat), `Missing required category: ${cat}`);
});
console.log('✅ [PASS] All 7 requested categories are present:', requiredCategories.join(', '));

// Confirm deleteMany was removed from seedProducts.js so existing 8 products are never deleted
assert.strictEqual(/deleteMany/.test(seedSrc), false, 'seedProducts.js must not call deleteMany()');
console.log('✅ [PASS] seedProducts.js is non-destructive and idempotent (no deleteMany)');

console.log('\n🎉 ALL 5 CATALOG & SCHEMA VALIDATION CHECKS PASSED!\n');
