const mongoose = require('mongoose');
const config = require('../config/env');
const Product = require('../models/Product');
const Category = require('../models/Category');
const { productColorsMap, categoryDefaultColors } = require('./productColorsMap');

async function run() {
  await mongoose.connect(config.mongoUri, { serverSelectionTimeoutMS: 8000 });
  console.log('Connected to MongoDB. Updating product colors...');

  const categories = await Category.find({});
  const catMap = new Map(categories.map((c) => [c._id.toString(), c.name.toLowerCase()]));

  const products = await Product.find({});
  let updatedCount = 0;

  for (const product of products) {
    const catName = catMap.get(product.category?.toString()) || '';
    const rawColors = productColorsMap[product.name] || categoryDefaultColors[catName] || [
      { name: 'Classic Black', code: '#18181b' },
      { name: 'Silver Frost', code: '#cbd5e1' },
      { name: 'Midnight Navy', code: '#1e3a8a' },
    ];

    product.colors = rawColors.map((col, idx) => ({
      name: col.name,
      code: col.code,
      image: col.image || (product.images && product.images[idx % product.images.length]) || '',
    }));
    await product.save({ validateBeforeSave: false });
    updatedCount++;
  }

  console.log(`Successfully updated colors for ${updatedCount} products.`);
  await mongoose.disconnect();
}

run().catch((err) => {
  console.error('Update failed:', err);
  process.exit(1);
});
