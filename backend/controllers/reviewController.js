const mongoose = require('mongoose');
const Review = require('../models/Review');
const Order = require('../models/Order');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess, buildPagination, parsePagination } = require('../utils/apiResponse');
const { recalculateProductRating } = require('../services/reviewService');
const { ORDER_STATUS } = require('../services/orderStateMachine');

/** A customer may review a product only after receiving it, and only once. */
async function checkEligibility(userId, productId) {
  if (await Review.exists({ user: userId, product: productId })) return { canReview: false, reason: 'You have already reviewed this product' };
  const order = await Order.findOne({ user: userId, status: ORDER_STATUS.DELIVERED, 'items.product': productId }).sort({ createdAt: -1 }).select('_id');
  if (!order) return { canReview: false, reason: 'You can review this product after it has been delivered to you' };
  return { canReview: true, orderId: order._id };
}

exports.listForProduct = asyncHandler(async (req, res) => {
  const { page, limit, skip } = parsePagination(req.query, { defaultLimit: 6, maxLimit: 20 });
  const productId = new mongoose.Types.ObjectId(req.params.productId);
  const filter = { product: productId, isVisible: true };
  const [reviews, total, distribution] = await Promise.all([
    Review.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).populate('user', 'name').select('rating title comment verifiedPurchase createdAt user'),
    Review.countDocuments(filter),
    Review.aggregate([{ $match: filter }, { $group: { _id: '$rating', count: { $sum: 1 } } }]),
  ]);
  const dist = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  distribution.forEach((d) => { dist[d._id] = d.count; });
  sendSuccess(res, {
    reviews: reviews.map((r) => ({
      id: r._id, rating: r.rating, title: r.title, comment: r.comment, verifiedPurchase: r.verifiedPurchase, createdAt: r.createdAt,
      // Show first name + initial only, for privacy.
      author: r.user ? r.user.name.split(' ').map((part, i) => (i === 0 ? part : `${part[0]}.`)).slice(0, 2).join(' ') : 'Customer',
    })),
    distribution: dist,
  }, { pagination: buildPagination(page, limit, total) });
});

exports.eligibility = asyncHandler(async (req, res) => sendSuccess(res, await checkEligibility(req.user._id, req.params.productId)));

exports.create = asyncHandler(async (req, res) => {
  const eligibility = await checkEligibility(req.user._id, req.params.productId);
  if (!eligibility.canReview) throw AppError.forbidden(eligibility.reason);
  try {
    await Review.create({ ...req.body, user: req.user._id, product: req.params.productId, order: eligibility.orderId, verifiedPurchase: true });
  } catch (err) {
    if (err.code === 11000) throw AppError.conflict('You have already reviewed this product');
    throw err;
  }
  await recalculateProductRating(req.params.productId);
  sendSuccess(res, null, { status: 201, message: 'Thanks for your review!' });
});

exports.removeOwn = asyncHandler(async (req, res) => {
  const review = await Review.findOneAndDelete({ _id: req.params.id, user: req.user._id });
  if (!review) throw AppError.notFound('Review not found');
  await recalculateProductRating(review.product);
  sendSuccess(res, null, { message: 'Your review was deleted' });
});
