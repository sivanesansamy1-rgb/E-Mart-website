const Product = require('../models/Product');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const config = require('../config/env');
const { sendSuccess } = require('../utils/apiResponse');
const { getOrCreateCart, buildCartSummary, addToCart, clearCart } = require('../services/cartService');
const { findCouponByCode, countUserCouponUses } = require('../services/couponService');
const { evaluateCoupon } = require('../services/pricingService');

const respondWithCart = async (res, cart, userId, message) => sendSuccess(res, await buildCartSummary(cart, userId), { message });

exports.getCart = asyncHandler(async (req, res) => {
  const cart = await getOrCreateCart(req.user._id);
  await respondWithCart(res, cart, req.user._id);
});

exports.addItem = asyncHandler(async (req, res) => {
  const cart = await addToCart(req.user._id, req.body.productId, req.body.quantity, req.body.size, req.body.color);
  await respondWithCart(res, cart, req.user._id, 'Added to cart');
});

exports.updateItem = asyncHandler(async (req, res) => {
  const { productId } = req.params;
  const product = await Product.findOne({ _id: productId, isActive: true }).select('stock name');
  if (!product) throw AppError.notFound('This product is not available');
  const limit = Math.min(product.stock, config.store.maxQtyPerItem);
  if (req.body.quantity > limit) {
    throw AppError.conflict(limit === product.stock ? `Only ${product.stock} in stock` : `You can buy at most ${config.store.maxQtyPerItem} of this item`);
  }
  const cart = await getOrCreateCart(req.user._id);
  const size = req.body.size;
  const color = req.body.color;
  const item = cart.items.find((i) => i.product.toString() === productId && (size !== undefined ? (i.size || '') === size : true) && (color !== undefined ? (i.color || '') === color : true))
    || cart.items.find((i) => i.product.toString() === productId);
  if (!item) throw AppError.notFound('This item is not in your cart');
  item.quantity = req.body.quantity;
  await cart.save();
  await respondWithCart(res, cart, req.user._id);
});

exports.removeItem = asyncHandler(async (req, res) => {
  const cart = await getOrCreateCart(req.user._id);
  const size = req.query.size !== undefined ? req.query.size : req.body?.size;
  const color = req.query.color !== undefined ? req.query.color : req.body?.color;
  if (size !== undefined || color !== undefined) {
    cart.items = cart.items.filter((i) => !(i.product.toString() === req.params.productId && (size !== undefined ? (i.size || '') === size : true) && (color !== undefined ? (i.color || '') === color : true)));
  } else {
    cart.items = cart.items.filter((i) => i.product.toString() !== req.params.productId);
  }
  if (cart.items.length === 0) cart.couponCode = '';
  await cart.save();
  await respondWithCart(res, cart, req.user._id, 'Item removed');
});

exports.clear = asyncHandler(async (req, res) => {
  await clearCart(req.user._id);
  await respondWithCart(res, await getOrCreateCart(req.user._id), req.user._id, 'Cart cleared');
});

exports.applyCoupon = asyncHandler(async (req, res) => {
  const cart = await getOrCreateCart(req.user._id);
  if (cart.items.length === 0) throw AppError.badRequest('Add something to your cart before applying a coupon');
  const coupon = await findCouponByCode(req.body.code);
  const summary = await buildCartSummary(cart, req.user._id);
  const userUses = coupon ? await countUserCouponUses(req.user._id, coupon.code) : 0;
  const result = evaluateCoupon(coupon, { subtotal: summary.pricing.subtotal, userUsageCount: userUses });
  if (!result.valid) throw AppError.badRequest(result.reason);

  cart.couponCode = coupon.code;
  await cart.save();
  await respondWithCart(res, cart, req.user._id, `Coupon ${coupon.code} applied - you save ₹${result.discount}`);
});

exports.removeCoupon = asyncHandler(async (req, res) => {
  const cart = await getOrCreateCart(req.user._id);
  cart.couponCode = '';
  await cart.save();
  await respondWithCart(res, cart, req.user._id, 'Coupon removed');
});

