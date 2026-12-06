/**
 * Loads demo categories, products, banners and coupons.
 *   npm run seed          -> only seeds an empty database
 *   npm run seed:reset    -> clears categories, products, banners, coupons, carts, wishlists, reviews, then seeds
 * Users and orders are never deleted by this script.
 */
const mongoose = require('mongoose');
const config = require('../config/env');
const Category = require('../models/Category');
const Product = require('../models/Product');
const Banner = require('../models/Banner');
const Coupon = require('../models/Coupon');
const Cart = require('../models/Cart');
const Wishlist = require('../models/Wishlist');
const Review = require('../models/Review');
const data = require('./seedData');
const { productImageMap, categoryFallbacks } = require('./productImageMap');
const { categoryDefaultColors } = require('./productColorsMap');
const { categoryDefaultSizes } = require('./productSizesMap');

// Small deterministic random generator so every seed run produces the same ratings.
const makeRandom = (seed) => () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
const random = makeRandom(42);

async function run() {
  const reset = process.argv.includes('--reset');
  await mongoose.connect(config.mongoUri, { serverSelectionTimeoutMS: 8000 });

  if (reset) {
    await Promise.all([Category, Product, Banner, Coupon, Cart, Wishlist, Review].map((m) => m.deleteMany({})));
    console.log('Cleared existing catalogue data.');
  } else if (await Category.countDocuments()) {
    console.log('Database already has categories. Run "npm run seed:reset" to replace the catalogue.');
    return;
  }

  const createdCategories = await Category.create(data.categories);
  const byName = new Map(createdCategories.map((c) => [c.name, c]));

  let imageCounter = 1;
  const docs = [];
  for (const [categoryName, items] of Object.entries(data.products)) {
    const category = byName.get(categoryName);
    items.forEach((p) => {
      const ratingCount = Math.round(30 + random() * 2800);
      const images = productImageMap[p.n] || categoryFallbacks[categoryName.toLowerCase()] || [0, 1, 2].map(() => `https://images.unsplash.com/photo-1505740420928-5e560c06d30e?auto=format&fit=crop&w=800&q=80`);
      const rawColors = productColorsMap[p.n] || categoryDefaultColors[categoryName.toLowerCase()] || [
        { name: 'Classic Black', code: '#18181b' },
        { name: 'Silver Frost', code: '#cbd5e1' },
      ];
      const colors = rawColors.map((col, idx) => ({
        name: col.name,
        code: col.code,
        image: col.image || (images && images[idx % images.length]) || '',
      }));
      docs.push({
        name: p.n, brand: p.b, category: category._id, description: p.e, highlights: p.h,
        specifications: (p.sp || []).map(([key, value]) => ({ key, value })),
        tags: [categoryName.toLowerCase(), ...p.k.split(','), p.b.toLowerCase()],
        mrp: p.m, discountPercent: p.d, stock: p.s, featured: Boolean(p.f),
        images,
        colors,
        sizes: categoryDefaultSizes[categoryName.toLowerCase()] ? categoryDefaultSizes[categoryName.toLowerCase()](p.m, Math.max(1, Math.round(p.m * (1 - p.d / 100)))) : [],
        ratingAverage: Math.round((3.8 + random() * 0.9) * 10) / 10, ratingCount, soldCount: Math.round(ratingCount * (2 + random() * 3)),
      });
    });
  }
  await Product.create(docs);
  await Banner.create(data.banners);
  await Coupon.create(data.coupons);

  console.log(`Seeded ${createdCategories.length} categories, ${docs.length} products, ${data.banners.length} banners, ${data.coupons.length} coupons.`);
  console.log('Next: npm run create-admin');
}

run()
  .catch((err) => { console.error('Seeding failed:', err.message); process.exitCode = 1; })
  .finally(() => mongoose.disconnect());
