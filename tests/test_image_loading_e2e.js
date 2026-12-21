// tests/test_image_loading_e2e.js - Verify all 30 DB product images over HTTP and test frontend fallback/loop safety
const assert = require('assert');
const express = require('express');
const fs = require('fs');
const vm = require('vm');
const path = require('path');
const mongoose = require('mongoose');

const ROOT_DIR = path.resolve(__dirname, '..');
require('dotenv').config({ path: path.join(ROOT_DIR, '.env') });

const productRoutes = require('../routes/productRoutes');

async function run() {
  // 1. Unit test frontend getSafeImageSrc & handleImageError from api.js
  const apiSrc = fs.readFileSync(path.join(ROOT_DIR, 'public/js/api.js'), 'utf8');
  const sandbox = {
    localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} },
    window: { location: { href: '' } },
    document: { getElementById: () => null, createElement: () => ({ style: {}, appendChild: () => {} }), body: { appendChild: () => {} } },
    fetch: async () => ({ ok: true, status: 200, json: async () => ({}) })
  };
  vm.createContext(sandbox);
  vm.runInContext(apiSrc, sandbox);

  assert.strictEqual(sandbox.getSafeImageSrc(null), 'images/products/placeholder.svg');
  assert.strictEqual(sandbox.getSafeImageSrc('   '), 'images/products/placeholder.svg');
  assert.strictEqual(sandbox.getSafeImageSrc('javascript:alert(1)'), 'images/products/placeholder.svg');
  assert.strictEqual(sandbox.getSafeImageSrc('data:image/svg+xml;base64,PHN2Zz4='), 'images/products/placeholder.svg');
  assert.strictEqual(sandbox.getSafeImageSrc('images/products/ps5-dualsense.jpg'), 'images/products/ps5-dualsense.jpg');

  // Test anti-infinite-loop handler
  let currentSrc = 'images/products/nonexistent.jpg';
  const mockImg = {
    onerror: () => {},
    getAttribute: (attr) => (attr === 'src' ? currentSrc : null),
    set src(val) { currentSrc = val; }
  };
  sandbox.handleImageError(mockImg);
  assert.strictEqual(mockImg.onerror, null, 'handleImageError must clear img.onerror to prevent infinite loops');
  assert.strictEqual(currentSrc, 'images/products/placeholder.svg');

  // Calling handleImageError when already on placeholder.svg must be a no-op
  sandbox.handleImageError(mockImg);
  assert.strictEqual(currentSrc, 'images/products/placeholder.svg');
  console.log('✅ [PASS] Frontend getSafeImageSrc & single-shot handleImageError anti-loop verified');

  // 2. Live Express + Atlas HTTP check for all 30 products, filters, search, details, and placeholder
  await mongoose.connect(process.env.MONGO_URI, { serverSelectionTimeoutMS: 10000 });
  const app = express();
  app.use(express.static(path.join(ROOT_DIR, 'public')));
  app.use('/api/products', productRoutes);
  const srv = await new Promise(r => { const s = app.listen(0, '127.0.0.1', () => r(s)); });
  const base = `http://127.0.0.1:${srv.address().port}`;

  try {
    const allRes = await fetch(`${base}/api/products`);
    assert.strictEqual(allRes.status, 200);
    const allJson = await allRes.json();
    assert.strictEqual(allJson.count, 30);

    let imgPassed = 0;
    for (const p of allJson.data) {
      const imgUrl = `${base}/${p.image.replace(/^\/+/, '')}`;
      const r = await fetch(imgUrl);
      const ct = r.headers.get('content-type') || '';
      const buf = await r.arrayBuffer();
      assert.strictEqual(r.status, 200, `Expected 200 for ${imgUrl}, got ${r.status}`);
      assert.ok(ct.startsWith('image/'), `Expected image/* content-type for ${imgUrl}, got ${ct}`);
      assert.ok(buf.byteLength > 500, `Image too small (${buf.byteLength} bytes) for ${imgUrl}`);
      imgPassed++;
    }
    console.log(`✅ [PASS] All ${imgPassed}/30 product images served HTTP 200 (image/*) via Express`);

    // Placeholder check
    const phRes = await fetch(`${base}/images/products/placeholder.svg`);
    assert.strictEqual(phRes.status, 200);
    assert.ok((phRes.headers.get('content-type') || '').includes('svg'));
    console.log('✅ [PASS] Fallback placeholder.svg served HTTP 200 (image/svg+xml)');

    // Category filter check
    const catRes = await fetch(`${base}/api/products?category=Gaming`).then(r => r.json());
    assert.ok(catRes.count >= 3 && catRes.data.every(d => d.image.startsWith('images/products/')));
    console.log('✅ [PASS] Category filter (Gaming) returns products with valid local image paths');

    // Search check
    const srchRes = await fetch(`${base}/api/products?search=AirPods`).then(r => r.json());
    assert.ok(srchRes.count >= 2 && srchRes.data.every(d => d.image.startsWith('images/products/')));
    console.log('✅ [PASS] Search results (AirPods) return products with valid local image paths');

    // Single product details check
    const detRes = await fetch(`${base}/api/products/${allJson.data[0]._id}`).then(r => r.json());
    assert.strictEqual(detRes.success, true);
    assert.ok(detRes.data.image.startsWith('images/products/'));
    console.log('✅ [PASS] Product details API returns valid local image path');
  } finally {
    await new Promise(r => srv.close(r));
    await mongoose.disconnect();
  }
}

run().catch(err => {
  console.error('❌ Image verification failed:', err);
  process.exit(1);
});
