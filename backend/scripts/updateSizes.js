const mongoose = require('mongoose');
const config = require('../config/env');
const Product = require('../models/Product');
const Category = require('../models/Category');
const { categoryDefaultSizes } = require('./productSizesMap');

async function run() {
  await mongoose.connect(config.mongoUri, { serverSelectionTimeoutMS: 8000 });
  console.log('Connected to MongoDB. Updating product sizes...');

  const products = await Product.find({}).populate('category', 'name slug');
  let updatedCount = 0;

  for (const p of products) {
    const catName = (p.category?.name || '').toLowerCase();
    const sizeFn = categoryDefaultSizes[catName];
    if (sizeFn && (!p.sizes || p.sizes.length === 0)) {
      p.sizes = sizeFn(p.mrp, p.salePrice);
      await p.save();
      updatedCount++;
    }
  }

  console.log(`Successfully updated ${updatedCount} products with varying sizes and prices!`);
}

run()
  .catch((err) => { console.error('Failed to update product sizes:', err.message); process.exitCode = 1; })
  .finally(() => mongoose.disconnect());
