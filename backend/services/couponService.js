const Coupon = require('../models/Coupon');
const Order = require('../models/Order');
const { ORDER_STATUS } = require('./orderStateMachine');

const findCouponByCode = (code) => (code ? Coupon.findOne({ code: String(code).trim().toUpperCase() }) : null);

/** How many times this customer already used a coupon (cancelled / refunded orders do not count). */
const countUserCouponUses = (userId, code) =>
  Order.countDocuments({
    user: userId,
    'pricing.couponCode': code,
    status: { $nin: [ORDER_STATUS.CANCELLED, ORDER_STATUS.REFUNDED] },
  });

/**
 * Atomically increases usedCount, but only while the usage limit has not been reached.
 * Returns true when the coupon use was recorded.
 */
async function consumeCoupon(code) {
  const result = await Coupon.updateOne(
    { code, isActive: true, $or: [{ usageLimit: 0 }, { $expr: { $lt: ['$usedCount', '$usageLimit'] } }] },
    { $inc: { usedCount: 1 } }
  );
  return result.modifiedCount === 1;
}

async function releaseCoupon(code) {
  if (!code) return;
  await Coupon.updateOne({ code, usedCount: { $gt: 0 } }, { $inc: { usedCount: -1 } });
}

module.exports = { findCouponByCode, countUserCouponUses, consumeCoupon, releaseCoupon };
