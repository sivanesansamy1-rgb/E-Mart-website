/**
 * Pure pricing functions (no database access) so they are easy to unit test.
 * All money values are in INR. The server is the only place totals are calculated.
 */
const config = require('../config/env');

const round2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;

/** Sale price in whole rupees from MRP and a discount percentage. */
const calculateSalePrice = (mrp, discountPercent = 0) => {
  const price = Math.round(Number(mrp) * (1 - Number(discountPercent || 0) / 100));
  return Math.max(1, price);
};

/**
 * lines: [{ productId, name, mrp, salePrice, quantity }]
 * Returns the priced lines plus subtotal / MRP total / product discount.
 */
const priceLines = (lines) => {
  const items = lines.map((line) => ({
    ...line,
    unitPrice: line.salePrice,
    lineTotal: line.salePrice * line.quantity,
    lineMrp: line.mrp * line.quantity,
  }));
  const subtotal = items.reduce((sum, i) => sum + i.lineTotal, 0);
  const mrpTotal = items.reduce((sum, i) => sum + i.lineMrp, 0);
  return { items, subtotal, mrpTotal, productDiscount: mrpTotal - subtotal, itemCount: items.reduce((s, i) => s + i.quantity, 0) };
};

/**
 * Decide whether a coupon can be used and how much it saves.
 * coupon: Coupon document (or plain object). Returns { valid, discount, reason }.
 */
const evaluateCoupon = (coupon, { subtotal, now = new Date(), userUsageCount = 0 }) => {
  const fail = (reason) => ({ valid: false, discount: 0, reason });
  if (!coupon) return fail('This coupon code is not valid');
  if (!coupon.isActive) return fail('This coupon is no longer active');
  if (coupon.startsAt && new Date(coupon.startsAt) > now) return fail('This coupon is not active yet');
  if (coupon.expiresAt && new Date(coupon.expiresAt) < now) return fail('This coupon has expired');
  if (coupon.usageLimit > 0 && coupon.usedCount >= coupon.usageLimit) return fail('This coupon has reached its usage limit');
  if (coupon.perUserLimit > 0 && userUsageCount >= coupon.perUserLimit) return fail('You have already used this coupon');
  if (subtotal < coupon.minOrderValue) return fail(`Add items worth ₹${coupon.minOrderValue - subtotal} more to use this coupon (minimum order ₹${coupon.minOrderValue})`);

  let discount = coupon.type === 'percent' ? Math.floor((subtotal * coupon.value) / 100) : coupon.value;
  if (coupon.type === 'percent' && coupon.maxDiscount > 0) discount = Math.min(discount, coupon.maxDiscount);
  discount = Math.max(0, Math.min(discount, subtotal)); // never more than the cart value
  return { valid: true, discount, reason: '' };
};

const calculateShipping = (amountAfterDiscount, { freeShippingThreshold, shippingFee } = config.store) => {
  if (amountAfterDiscount <= 0) return 0;
  return amountAfterDiscount >= freeShippingThreshold ? 0 : shippingFee;
};

/**
 * Prices in India are GST-inclusive, so tax is *included* in the total, not added on top.
 * taxIncluded is shown to the customer for transparency.
 */
const calculateIncludedTax = (total, gstRate = config.store.gstRate) => round2((total * gstRate) / (100 + gstRate));

/**
 * Full price breakdown for a cart.
 * Returns the pricing object stored on orders and shown in the cart / checkout.
 */
const calculateTotals = ({ lines, coupon = null, userUsageCount = 0, now = new Date(), storeConfig = config.store }) => {
  const priced = priceLines(lines);
  const couponResult = coupon ? evaluateCoupon(coupon, { subtotal: priced.subtotal, now, userUsageCount }) : { valid: false, discount: 0, reason: '' };
  const couponDiscount = couponResult.valid ? couponResult.discount : 0;
  const afterCoupon = priced.subtotal - couponDiscount;
  const shipping = calculateShipping(afterCoupon, storeConfig);
  const total = afterCoupon + shipping;

  return {
    items: priced.items,
    itemCount: priced.itemCount,
    coupon: { code: coupon ? coupon.code : '', applied: couponResult.valid, error: coupon && !couponResult.valid ? couponResult.reason : '' },
    pricing: {
      subtotal: priced.subtotal,
      mrpTotal: priced.mrpTotal,
      productDiscount: priced.productDiscount,
      couponCode: couponResult.valid ? coupon.code : '',
      couponDiscount,
      shipping,
      taxIncluded: calculateIncludedTax(total, storeConfig.gstRate),
      total,
      totalSavings: priced.productDiscount + couponDiscount,
      freeShippingThreshold: storeConfig.freeShippingThreshold,
      amountToFreeShipping: shipping > 0 ? Math.max(0, storeConfig.freeShippingThreshold - afterCoupon) : 0,
    },
  };
};

module.exports = { round2, calculateSalePrice, priceLines, evaluateCoupon, calculateShipping, calculateIncludedTax, calculateTotals };
