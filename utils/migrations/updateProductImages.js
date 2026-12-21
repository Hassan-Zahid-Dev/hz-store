/**
 * utils/migrations/updateProductImages.js
 * ─────────────────────────────────────────────────────────────────────────────
 * SAFE IMAGE-ONLY UPDATE SCRIPT
 *
 * Requirements & Guarantees:
 *   1. DRY RUN mode by default. Must pass `--apply` flag to modify MongoDB.
 *   2. Validates all 8 image files exist in public/images/products before connecting.
 *   3. Verifies every exact product title matches exactly one document in DB.
 *      Aborts before writing if any title is missing or duplicated.
 *   4. Preserves the exact 8 product-to-image mappings.
 *   5. During --apply, updates ONLY `image` using $set (findOneAndUpdate).
 *      Never deletes, recreates, reseeds or replaces documents.
 *   6. Verifies all 8 image values and unchanged product count after updating.
 *   7. Reports updated, unchanged, missing, and failed counts.
 *   8. Never exposes MONGO_URI or credentials. Always disconnects.
 *   9. Clean, readable UTF-8 console output.
 *
 * Usage:
 *   Dry Run (default):  node utils/migrations/updateProductImages.js
 *   Apply Changes:      node utils/migrations/updateProductImages.js --apply
 * ─────────────────────────────────────────────────────────────────────────────
 */

'use strict';

const fs = require('fs');
const path = require('path');

const ROOT_DIR = path.resolve(__dirname, '../..');

// Load .env from project root
require('dotenv').config({ path: path.join(ROOT_DIR, '.env') });

const mongoose = require('mongoose');
const Product = require('../../models/Product');

// ── Check CLI Flags ───────────────────────────────────────────────────────────
const isApply = process.argv.slice(2).includes('--apply');

// ── Image map: exact DB titles → correct image paths ──────────────────────────
const IMAGE_MAP = [
  {
    title: "Men's Classic Regular-Fit Oxford Shirt",
    image: 'images/products/oxford-shirt.jpg'
  },
  {
    title: 'Oral-B Pro 1000 Electric Toothbrush',
    image: 'images/products/oral-b-toothbrush.jpg'
  },
  {
    title: 'Ergonomic High-Back Mesh Office Chair',
    image: 'images/products/office-chair.jpg'
  },
  {
    title: 'Echo Dot (5th Gen) Smart Speaker with Alexa',
    image: 'images/products/echo-dot.jpg'
  },
  {
    title: 'CeraVe Hydrating Facial Cleanser (16 oz)',
    image: 'images/products/cerave-cleanser.jpg'
  },
  {
    title: 'Orthopedic Memory Foam Pet Bed',
    image: 'images/products/pet-bed.jpg'
  },
  {
    title: 'LEGO Star Wars Building Set (New Arrival)',
    image: 'images/products/lego-star-wars.png'
  },
  {
    title: 'Classic Aviator Sunglasses - UV400 Protection',
    image: 'images/products/aviator-sunglasses.svg'
  }
];

// ── Step 1: Pre-validation of local image files before connecting ─────────────
function validateLocalImageFiles() {
  console.log('🔍 [Step 1/5] Validating local image files on disk...');
  const missingFiles = [];

  for (const entry of IMAGE_MAP) {
    const fullPath = path.join(ROOT_DIR, 'public', entry.image);
    if (!fs.existsSync(fullPath)) {
      missingFiles.push({ image: entry.image, fullPath });
    }
  }

  if (missingFiles.length > 0) {
    console.error('\n❌ Local image validation failed! Missing file(s):');
    missingFiles.forEach(f => console.error(`   - ${f.image} (expected at: ${f.fullPath})`));
    console.error('\nAborting before connecting to database.');
    process.exit(1);
  }

  console.log(`✅ All ${IMAGE_MAP.length} local product images verified in public/images/products/\n`);
}

// ── Step 2: Main Routine ─────────────────────────────────────────────────────
async function main() {
  validateLocalImageFiles();

  if (!process.env.MONGO_URI) {
    console.error('❌ MONGO_URI is not set. Ensure .env exists with valid configuration.');
    process.exit(1);
  }

  console.log(`⚙️  Execution Mode: ${isApply ? '🚀 APPLY (Live Database Write)' : '🛡️  DRY RUN (Preview Only - No DB Writes)'}`);
  if (!isApply) {
    console.log('   (To execute live changes against MongoDB, run with the --apply flag)\n');
  } else {
    console.log('   (Live changes will be committed to MongoDB Atlas)\n');
  }

  let updatedCount = 0;
  let unchangedCount = 0;
  let missingCount = 0;
  let failedCount = 0;

  try {
    // Connect without exposing connection strings
    console.log('🔌 Connecting to MongoDB Atlas...');
    await mongoose.connect(process.env.MONGO_URI, {
      serverSelectionTimeoutMS: 12000
    });
    console.log('✅ Connected to MongoDB Atlas\n');

    // Snapshot initial database records
    const initialProducts = await Product.find({}, 'title image').lean();
    const initialCount = initialProducts.length;
    console.log(`📊 [Step 2/5] Initial database check: Found ${initialCount} total product(s) in catalog.\n`);

    // ── Pre-flight DB Check: Verify exact matching for all 8 titles ───────────
    console.log('🔎 [Step 3/5] Verifying product title mapping and document uniqueness...');
    const validationIssues = [];
    const matchedProducts = new Map();

    for (const entry of IMAGE_MAP) {
      const docs = await Product.find({ title: entry.title }, '_id title image').lean();
      if (docs.length === 0) {
        validationIssues.push(`Missing document: No product found matching title "${entry.title}"`);
        missingCount++;
      } else if (docs.length > 1) {
        validationIssues.push(`Duplicate documents: Found ${docs.length} products matching title "${entry.title}"`);
      } else {
        matchedProducts.set(entry.title, docs[0]);
      }
    }

    if (validationIssues.length > 0) {
      console.error('\n🚨 Pre-flight DB validation failed! Aborting before any modifications:');
      validationIssues.forEach(issue => console.error(`   - ${issue}`));
      process.exitCode = 1;
      return;
    }

    console.log(`✅ All ${IMAGE_MAP.length} products matched exactly 1 document each. Zero duplicates. Zero missing.\n`);

    // ── Preview or Apply Updates ──────────────────────────────────────────────
    console.log(`📋 [Step 4/5] ${isApply ? 'Applying updates to MongoDB ($set image ONLY)...' : 'Simulating image updates (DRY RUN)...'}\n`);
    console.log('─'.repeat(78));

    for (const entry of IMAGE_MAP) {
      const currentDoc = matchedProducts.get(entry.title);
      const isAlreadyCurrent = currentDoc.image === entry.image;

      if (isAlreadyCurrent) {
        console.log(`⏭️  UNCHANGED: "${entry.title}"`);
        console.log(`    Current: ${currentDoc.image}`);
        unchangedCount++;
      } else {
        if (!isApply) {
          // Dry run preview
          console.log(`🔄 WOULD UPDATE: "${entry.title}"`);
          console.log(`    From: ${currentDoc.image}`);
          console.log(`    To:   ${entry.image}`);
          updatedCount++;
        } else {
          // Live atomic update of ONLY image field via $set
          try {
            const updatedDoc = await Product.findOneAndUpdate(
              { _id: currentDoc._id },
              { $set: { image: entry.image } },
              { new: true, runValidators: true, select: '_id title image' }
            ).lean();

            console.log(`✅ UPDATED: "${updatedDoc.title}"`);
            console.log(`    From: ${currentDoc.image}`);
            console.log(`    To:   ${updatedDoc.image}`);
            updatedCount++;
          } catch (writeErr) {
            console.error(`❌ FAILED: "${entry.title}": ${writeErr.message}`);
            failedCount++;
          }
        }
      }
      console.log('─'.repeat(78));
    }

    // ── Post-update verification ──────────────────────────────────────────────
    console.log(`\n🔍 [Step 5/5] Post-operation verification...`);
    const finalProducts = await Product.find({}, 'title image').lean();
    const finalCount = finalProducts.length;

    // Check count integrity
    if (finalCount !== initialCount) {
      console.error(`🚨 INTEGRITY ERROR: Product count changed! Initial: ${initialCount}, Final: ${finalCount}`);
      failedCount++;
    } else {
      console.log(`✅ Product count preserved: Exactly ${finalCount} products in DB (Unchanged)`);
    }

    // If applied, verify all 8 products now hold the exact desired images in DB
    if (isApply && failedCount === 0) {
      console.log('🔎 Verifying all 8 image values in database...');
      let mismatch = false;
      for (const entry of IMAGE_MAP) {
        const doc = await Product.findOne({ title: entry.title }, 'title image').lean();
        if (!doc || doc.image !== entry.image) {
          console.error(`❌ Verification mismatch for "${entry.title}". Expected: ${entry.image}, Found: ${doc ? doc.image : 'null'}`);
          mismatch = true;
        }
      }
      if (!mismatch) {
        console.log('✅ All 8 products verified with correct target image paths in MongoDB.');
      } else {
        failedCount++;
      }
    }

    // ── Final Report Summary ──────────────────────────────────────────────────
    console.log('\n' + '═'.repeat(78));
    console.log(`SUMMARY REPORT (${isApply ? 'APPLY MODE' : 'DRY RUN MODE'})`);
    console.log('═'.repeat(78));
    console.log(`  Target Products    : ${IMAGE_MAP.length}`);
    console.log(`  Updated            : ${updatedCount} ${!isApply ? '(simulated)' : ''}`);
    console.log(`  Unchanged          : ${unchangedCount}`);
    console.log(`  Missing            : ${missingCount}`);
    console.log(`  Failed             : ${failedCount}`);
    console.log(`  DB Document Count  : ${finalCount} (Before: ${initialCount})`);
    console.log('═'.repeat(78));

    if (failedCount > 0 || missingCount > 0) {
      console.log('\n⚠️ Completed with errors or missing records. Check output details above.');
      process.exitCode = 1;
    } else {
      if (!isApply) {
        console.log('\n✨ Dry run completed successfully with zero errors.');
        console.log('👉 To apply these changes to MongoDB Atlas, execute:');
        console.log('   node utils/migrations/updateProductImages.js --apply\n');
      } else {
        console.log('\n🎉 Successfully updated product images in MongoDB Atlas with zero errors!\n');
      }
    }

  } catch (err) {
    console.error('\n❌ Fatal execution error:', err.message);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect().catch(() => {});
    console.log('🔒 Disconnected from MongoDB cleanly.\n');
  }
}

main();
