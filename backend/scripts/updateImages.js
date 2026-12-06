const mongoose = require('mongoose');
const config = require('../config/env');
const Product = require('../models/Product');
const Banner = require('../models/Banner');
const Category = require('../models/Category');
const { productImageMap, categoryFallbacks, bannerImages } = require('./productImageMap');

async function updateAllImages() {
  console.log('Connecting to database...');
  await mongoose.connect(config.mongoUri, { serverSelectionTimeoutMS: 10000 });
  console.log('Connected to MongoDB.');

  // Load all categories for fallback mapping
  const categories = await Category.find({}).lean();
  const categoryMap = new Map(categories.map((c) => [c._id.toString(), c.name.toLowerCase()]));

  const products = await Product.find({});
  console.log(`Found ${products.length} products to check...`);

  let updatedProductsCount = 0;
  for (const product of products) {
    const hasBrokenImage =
      !product.images ||
      product.images.length === 0 ||
      product.images.some((img) => img.includes('loremflickr.com'));

    if (hasBrokenImage) {
      let newImages = productImageMap[product.name];

      if (!newImages) {
        // Try partial match
        const matchingKey = Object.keys(productImageMap).find((k) =>
          product.name.toLowerCase().includes(k.toLowerCase()) ||
          k.toLowerCase().includes(product.name.toLowerCase())
        );
        if (matchingKey) {
          newImages = productImageMap[matchingKey];
        }
      }

      if (!newImages && product.category) {
        const catName = categoryMap.get(product.category.toString());
        if (catName && categoryFallbacks[catName]) {
          newImages = categoryFallbacks[catName];
        }
      }

      if (!newImages) {
        newImages = categoryFallbacks['electronics'];
      }

      product.images = newImages;
      await product.save();
      updatedProductsCount++;
      console.log(`Updated images for: "${product.name}"`);
    }
  }

  console.log(`\nUpdated ${updatedProductsCount} products with high-resolution Unsplash photos.`);

  // Update banners
  const banners = await Banner.find({});
  let updatedBannersCount = 0;
  for (let i = 0; i < banners.length; i++) {
    const banner = banners[i];
    const isBroken =
      !banner.imageUrl ||
      banner.imageUrl.includes('loremflickr.com') ||
      !banner.imageUrl.match(/\.(jpeg|jpg|png|webp|svg)|images\.unsplash\.com/i);

    if (isBroken) {
      banner.imageUrl = bannerImages[i % bannerImages.length];
      await banner.save();
      updatedBannersCount++;
      console.log(`Updated banner: "${banner.title}" -> ${banner.imageUrl}`);
    }
  }

  console.log(`Updated ${updatedBannersCount} banners.`);
  console.log('Image update completed successfully!');
}

updateAllImages()
  .catch((err) => {
    console.error('Update failed:', err);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
