const { calculateSalePrice, evaluateCoupon, calculateShipping, calculateIncludedTax, calculateTotals } = require('../backend/services/pricingService');

const store = { freeShippingThreshold: 499, shippingFee: 40, gstRate: 18 };
const line = (price, qty, mrp = price) => ({ productId: 'p', name: 'x', mrp, salePrice: price, quantity: qty });

describe('sale price', () => {
  test('applies discount percentage and rounds to whole rupees', () => {
    expect(calculateSalePrice(1000, 15)).toBe(850);
    expect(calculateSalePrice(999, 33)).toBe(669);
  });
  test('never goes below 1', () => expect(calculateSalePrice(1, 90)).toBe(1));
});

describe('coupons', () => {
  const base = { code: 'T', isActive: true, type: 'percent', value: 10, maxDiscount: 150, minOrderValue: 500, usageLimit: 0, usedCount: 0, perUserLimit: 1 };
  test('percent coupon with cap', () => {
    expect(evaluateCoupon(base, { subtotal: 5000 })).toMatchObject({ valid: true, discount: 150 });
    expect(evaluateCoupon(base, { subtotal: 600 })).toMatchObject({ valid: true, discount: 60 });
  });
  test('flat coupon never exceeds the cart value', () => {
    expect(evaluateCoupon({ ...base, type: 'flat', value: 900, minOrderValue: 0 }, { subtotal: 700 }).discount).toBe(700);
  });
  test.each([
    ['inactive', { isActive: false }, {}],
    ['expired', { expiresAt: new Date(Date.now() - 1000) }, {}],
    ['not started', { startsAt: new Date(Date.now() + 100000) }, {}],
    ['usage limit reached', { usageLimit: 5, usedCount: 5 }, {}],
    ['per-user limit reached', {}, { userUsageCount: 1 }],
    ['below minimum order', {}, { subtotal: 100 }],
  ])('rejects: %s', (_name, couponChanges, ctx) => {
    expect(evaluateCoupon({ ...base, ...couponChanges }, { subtotal: 1000, ...ctx }).valid).toBe(false);
  });
  test('unknown coupon is invalid', () => expect(evaluateCoupon(null, { subtotal: 1000 }).valid).toBe(false));
});

describe('shipping and tax', () => {
  test('free shipping at or above threshold', () => {
    expect(calculateShipping(498, store)).toBe(40);
    expect(calculateShipping(499, store)).toBe(0);
    expect(calculateShipping(0, store)).toBe(0);
  });
  test('GST is included in the total', () => expect(calculateIncludedTax(1180, 18)).toBe(180));
});

describe('calculateTotals', () => {
  test('combines items, coupon, shipping and savings', () => {
    const coupon = { code: 'SAVE', isActive: true, type: 'flat', value: 100, minOrderValue: 0, perUserLimit: 0 };
    const r = calculateTotals({ lines: [line(300, 2, 500), line(150, 1, 200)], coupon, storeConfig: store });
    expect(r.pricing.subtotal).toBe(750);
    expect(r.pricing.mrpTotal).toBe(1200);
    expect(r.pricing.productDiscount).toBe(450);
    expect(r.pricing.couponDiscount).toBe(100);
    expect(r.pricing.shipping).toBe(0);             // 650 after coupon is above the free-shipping threshold
    expect(r.pricing.total).toBe(650);
    expect(r.pricing.totalSavings).toBe(550);
  });
  test('adds shipping below the threshold and reports an invalid coupon without discounting', () => {
    const coupon = { code: 'BIG', isActive: true, type: 'flat', value: 100, minOrderValue: 5000, perUserLimit: 0 };
    const r = calculateTotals({ lines: [line(200, 1)], coupon, storeConfig: store });
    expect(r.coupon.applied).toBe(false);
    expect(r.coupon.error).toMatch(/minimum order/);
    expect(r.pricing.couponDiscount).toBe(0);
    expect(r.pricing.shipping).toBe(40);
    expect(r.pricing.total).toBe(240);
    expect(r.pricing.amountToFreeShipping).toBe(299);  });
});
