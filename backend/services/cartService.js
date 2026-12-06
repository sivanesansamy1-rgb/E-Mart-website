const Cart = require('../models/Cart');
const Product = require('../models/Product');
const config = require('../config/env');
const { calculateTotals } = require('./pricingService');
const AppError = require('../utils/AppError');
const { findCouponByCode, countUserCouponUses } = require('./couponService');

const getOrCreateCart = async (userId) => {
  let cart = await Cart.findOne({ user: userId });
  if (!cart) cart = await Cart.create({ user: userId, items: [] });
  return cart;
};

const clearCart = (userId) => Cart.updateOne({ user: userId }, { $set: { items: [], couponCode: '' } });

/**
 * Turns a cart document into everything the UI needs, using *current* database prices and stock.
 * `canCheckout` is false when any line is unavailable, so the client can never check out stale data.
 */
async function buildCartSummary(cart, userId) {
  const productIds = cart.items.map((i) => i.product);
  const products = await Product.find({ _id: { $in: productIds } }).select('name slug brand images mrp discountPercent salePrice stock colors sizes isActive');
  const productMap = new Map(products.map((p) => [p._id.toString(), p]));

  const pricedLines = [];
  const flags = new Map(); // itemKey -> { issue, maxQuantity, stock }
  const unavailableItems = [];

  for (let idx = 0; idx < cart.items.length; idx++) {
    const item = cart.items[idx];
    const key = item.product.toString();
    const itemKey = `${key}_${item.size || ''}_${item.color || ''}`;
    const product = productMap.get(key);

    if (!product || !product.isActive) {
      unavailableItems.push({ productId: key, name: 'This product is no longer available', size: item.size || '', color: item.color || '', quantity: item.quantity, issue: 'unavailable', available: false });
      continue;
    }
    let issue = null;
    if (product.stock === 0) issue = 'out_of_stock';
    else if (item.quantity > product.stock) issue = 'insufficient_stock';
    const maxQuantity = Math.min(product.stock, config.store.maxQtyPerItem);
    flags.set(itemKey, { issue, maxQuantity, stock: product.stock });

    let lineMrp = product.mrp;
    let lineSalePrice = product.salePrice;
    let lineDiscountPercent = product.discountPercent;

    if (item.size && Array.isArray(product.sizes) && product.sizes.length > 0) {
      const matchedSize = product.sizes.find((s) => s.name.toLowerCase() === item.size.toLowerCase());
      if (matchedSize) {
        lineMrp = matchedSize.mrp || product.mrp;
        lineSalePrice = matchedSize.salePrice || product.salePrice;
        lineDiscountPercent = matchedSize.discountPercent !== undefined ? matchedSize.discountPercent : product.discountPercent;
      }
    }

    let lineImage = product.images?.[0] || '';
    if (item.color && Array.isArray(product.colors)) {
      const matchedColor = product.colors.find((c) => c.name.toLowerCase() === item.color.toLowerCase());
      if (matchedColor?.image) lineImage = matchedColor.image;
    }

    pricedLines.push({
      productId: key,
      itemKey,
      name: product.name,
      slug: product.slug,
      brand: product.brand,
      image: lineImage,
      size: item.size || '',
      color: item.color || '',
      mrp: lineMrp,
      salePrice: lineSalePrice,
      discountPercent: lineDiscountPercent,
      quantity: item.quantity,
    });
  }

  let coupon = null;
  let userUsageCount = 0;
  if (cart.couponCode) {
    coupon = await findCouponByCode(cart.couponCode);
    if (coupon) userUsageCount = await countUserCouponUses(userId, coupon.code);
    else coupon = { code: cart.couponCode, isActive: false }; // unknown code -> evaluateCoupon reports it
  }

  const totals = calculateTotals({ lines: pricedLines, coupon, userUsageCount });

  const items = totals.items.map((line) => {
    const flag = flags.get(line.itemKey) || { issue: null, maxQuantity: 10, stock: 10 };
    return {
      productId: line.productId,
      name: line.name,
      slug: line.slug,
      brand: line.brand,
      image: line.image,
      size: line.size || '',
      color: line.color || '',
      mrp: line.mrp,
      unitPrice: line.unitPrice,
      discountPercent: line.discountPercent,
      quantity: line.quantity,
      lineTotal: line.lineTotal,
      available: !flag.issue,
      ...flag,
    };
  });

  const allItems = [...items, ...unavailableItems];
  const issues = allItems.filter((i) => i.issue).map((i) => ({ productId: i.productId, name: i.name, issue: i.issue }));

  return {
    items: allItems,
    itemCount: totals.itemCount,
    pricing: totals.pricing,
    coupon: totals.coupon,
    issues,
    canCheckout: allItems.length > 0 && issues.length === 0,
  };
}

/**
 * Add a product to the cart, or increase its quantity. Never exceeds available stock
 * or the per-item limit. Used by the cart and by "move to cart" from the wishlist.
 */
async function addToCart(userId, productId, quantity = 1, size = '', color = '') {
  const product = await Product.findOne({ _id: productId, isActive: true }).select('name stock sizes colors');
  if (!product) throw AppError.notFound('This product is not available');
  if (product.stock === 0) throw AppError.conflict(`"${product.name}" is out of stock`);

  const cart = await getOrCreateCart(userId);
  const cleanSize = (size || '').trim();
  const cleanColor = (color || '').trim();

  const existing = cart.items.find(
    (i) => i.product.toString() === productId.toString() && (i.size || '').trim() === cleanSize && (i.color || '').trim() === cleanColor
  );

  const newQuantity = (existing ? existing.quantity : 0) + quantity;
  const limit = Math.min(product.stock, config.store.maxQtyPerItem);
  if (newQuantity > limit) {
    const reason = limit === product.stock ? `Only ${product.stock} in stock` : `You can buy at most ${config.store.maxQtyPerItem} of this item at a time`;
    throw AppError.conflict(reason);
  }
  if (existing) {
    existing.quantity = newQuantity;
  } else {
    cart.items.push({ product: productId, quantity: newQuantity, size: cleanSize, color: cleanColor });
  }
  await cart.save();
  return cart;
}

module.exports = { getOrCreateCart, clearCart, buildCartSummary, addToCart };
