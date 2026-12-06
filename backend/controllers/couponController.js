const Coupon = require('../models/Coupon');
const Cart = require('../models/Cart');
const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/apiResponse');
const { findCouponByCode, countUserCouponUses } = require('../services/couponService');
const { buildCartSummary } = require('../services/cartService');
const { evaluateCoupon } = require('../services/pricingService');

/** Public list of offers that can be advertised. */
exports.available = asyncHandler(async (req, res) => {
  const now = new Date();
  const coupons = await Coupon.find({
    isActive: true,
    isPublic: true,
    $and: [
      { $or: [{ expiresAt: null }, { expiresAt: { $gt: now } }] },
      { $or: [{ startsAt: null }, { startsAt: { $lte: now } }] },
    ],
  })
    .select('code description type value maxDiscount minOrderValue expiresAt').sort({ createdAt: -1 }).limit(10);
  sendSuccess(res, { coupons });
});

/** Check a coupon against the current cart without applying it. */
exports.validate = asyncHandler(async (req, res) => {
  const cart = (await Cart.findOne({ user: req.user._id })) || { items: [] };
  const summary = await buildCartSummary(cart, req.user._id);
  const coupon = await findCouponByCode(req.body.code);
  const uses = coupon ? await countUserCouponUses(req.user._id, coupon.code) : 0;
  const result = evaluateCoupon(coupon, { subtotal: summary.pricing.subtotal, userUsageCount: uses });
  sendSuccess(res, { valid: result.valid, discount: result.discount, message: result.valid ? `You would save ₹${result.discount}` : result.reason });
});
