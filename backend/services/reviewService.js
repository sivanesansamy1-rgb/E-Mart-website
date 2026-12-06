const mongoose = require('mongoose');
const Review = require('../models/Review');
const Product = require('../models/Product');

/** Recalculate a product's average rating from all visible reviews. */
async function recalculateProductRating(productId) {
  const [stats] = await Review.aggregate([
    { $match: { product: new mongoose.Types.ObjectId(productId), isVisible: true } },
    { $group: { _id: '$product', average: { $avg: '$rating' }, count: { $sum: 1 } } },
  ]);
  await Product.updateOne(
    { _id: productId },
    { ratingAverage: stats ? Math.round(stats.average * 10) / 10 : 0, ratingCount: stats ? stats.count : 0 }
  );
}

module.exports = { recalculateProductRating };
