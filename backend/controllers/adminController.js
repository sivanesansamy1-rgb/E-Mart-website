/**
 * Admin-only handlers. The router that mounts these applies `protect` + `restrictTo('admin')`
 * to every route, so authorization is enforced on the server, not by hiding buttons.
 */
const Product = require('../models/Product');
const Category = require('../models/Category');
const Order = require('../models/Order');
const User = require('../models/User');
const Coupon = require('../models/Coupon');
const Banner = require('../models/Banner');
const Review = require('../models/Review');
const Cart = require('../models/Cart');
const Wishlist = require('../models/Wishlist');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const config = require('../config/env');
const { sendSuccess, buildPagination } = require('../utils/apiResponse');
const { escapeRegex, toCsv } = require('../utils/helpers');
const { getDashboardStats } = require('../services/analyticsService');
const orderService = require('../services/orderService');
const { recalculateProductRating } = require('../services/reviewService');
const { nextStatuses, REVENUE_STATUSES } = require('../services/orderStateMachine');

const pageOf = (query) => ({ page: query.page, limit: query.limit, skip: (query.page - 1) * query.limit });

/* ============ dashboard ============ */
exports.dashboard = asyncHandler(async (req, res) => sendSuccess(res, await getDashboardStats(req.query.days)));

/* ============ products ============ */
exports.listProducts = asyncHandler(async (req, res) => {
  const { page, limit, skip } = pageOf(req.query);
  const filter = {};
  if (req.query.q) {
    const rx = new RegExp(escapeRegex(req.query.q), 'i');
    filter.$or = [{ name: rx }, { brand: rx }];
  }
  if (req.query.category) filter.category = req.query.category;
  if (req.query.lowStock) filter.stock = { $lte: config.store.lowStockThreshold };
  if (req.query.status === 'active') filter.isActive = true;
  if (req.query.status === 'inactive') filter.isActive = false;
  const [items, total] = await Promise.all([
    Product.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).populate('category', 'name slug'),
    Product.countDocuments(filter),
  ]);
  sendSuccess(res, { items, lowStockThreshold: config.store.lowStockThreshold }, { pagination: buildPagination(page, limit, total) });
});

exports.getProduct = asyncHandler(async (req, res) => {
  const product = await Product.findById(req.params.id);
  if (!product) throw AppError.notFound('Product not found');
  sendSuccess(res, { product });
});

const normalizeImages = (images) => {
  if (!Array.isArray(images)) return images;
  return images
    .flatMap((img) => (typeof img === 'string' ? img.split(/[\r\n]+|,\s*(?=https?:\/\/|\/)/i).map((s) => s.replace(/^[,\s]+|[,\s]+$/g, '').trim()) : img))
    .filter(Boolean);
};

const HEX_COLOR_RE = /^#(?:[0-9a-f]{3}|[0-9a-f]{4}|[0-9a-f]{6}|[0-9a-f]{8})$/i;
const COLOR_NAMES_MAP = {
  'black': '#18181b', 'matte black': '#18181b', 'jet black': '#0a0a0a', 'charcoal': '#334155', 'charcoal black': '#18181b', 'carbon black': '#0f172a', 'cosmic black': '#0f172a', 'phantom black': '#18181b', 'stealth black': '#1e1e24', 'classic black': '#18181b', 'obsidian black': '#111827', 'midnight black': '#18181b',
  'white': '#ffffff', 'pure white': '#ffffff', 'arctic white': '#f8fafc', 'retro white': '#f1f5f9', 'off white': '#fef9c3', 'warm white': '#fff8e7', 'cool daylight': '#e0f2fe', 'ivory': '#fffff0', 'cream': '#fffdd0',
  'gray': '#6b7280', 'grey': '#6b7280', 'silver': '#cbd5e1', 'silver frost': '#cbd5e1', 'platinum silver': '#e2e8f0', 'starlight silver': '#e2e8f0', 'space gray': '#4b5563', 'space grey': '#4b5563', 'titanium grey': '#334155', 'slate': '#475569', 'slate grey': '#475569', 'slate gray': '#475569', 'corsair': '#3b4652', 'pantone corsair': '#3b4652',
  'blue': '#2563eb', 'navy': '#1e3a8a', 'navy blue': '#1e3a8a', 'midnight blue': '#1e3a5f', 'midnight navy': '#1e3a8a', 'royal blue': '#1d4ed8', 'electric blue': '#2563eb', 'sky blue': '#38bdf8', 'baby blue': '#7dd3fc', 'ocean blue': '#0284c7', 'ocean teal': '#0e7490', 'teal': '#0f766e', 'cyan': '#06b6d4', 'celestial blue': '#1e40af', 'mystic blue': '#1e293b', 'deep blue': '#172554', 'fluidity': '#8ec8dc', 'pantone fluidity': '#8ec8dc', 'regatta': '#3668a6', 'pantone regatta': '#3668a6',
  'red': '#dc2626', 'carbon red': '#dc2626', 'crimson': '#991b1b', 'crimson red': '#991b1b', 'ruby': '#e11d48', 'ruby red': '#e11d48', 'cherry': '#be123c', 'cherry red': '#be123c', 'wine': '#831843', 'burgundy': '#831843', 'maroon': '#800000',
  'pink': '#ec4899', 'rose': '#f43f5e', 'rose gold': '#b76e79', 'coral': '#f97316', 'sunset coral': '#f97316', 'blush': '#fbcfe8', 'blush pink': '#fbcfe8', 'hot pink': '#ec4899', 'salmon': '#fa8072',
  'green': '#16a34a', 'forest green': '#166534', 'emerald': '#059669', 'emerald green': '#059669', 'aurora emerald': '#065f46', 'mint': '#6ee7b7', 'mint green': '#6ee7b7', 'sage': '#84a98c', 'sage green': '#84a98c', 'olive': '#65a30d', 'olive green': '#4d7c0f', 'army green': '#4b5320', 'lime': '#84cc16', 'lime green': '#84cc16', 'khaki': '#c3b091',
  'yellow': '#eab308', 'mustard': '#ca8a04', 'mustard yellow': '#ca8a04', 'gold': '#d97706', 'titanium gold': '#d97706', 'amber': '#f59e0b', 'orange': '#f97316', 'tangerine': '#ea580c', 'peach': '#ffdab9',
  'purple': '#9333ea', 'twilight purple': '#581c87', 'deep purple': '#581c87', 'violet': '#7c3aed', 'lavender': '#c084fc', 'lilac': '#c8a2c8', 'indigo': '#4f46e5', 'magenta': '#d946ef', 'neon': '#6366f1', 'cyber neon': '#6366f1', 'rgb ambient': '#8b5cf6',
  'brown': '#78350f', 'tan': '#d2b48c', 'beige': '#f5f5dc', 'sand': '#e6c280', 'caramel': '#c68642', 'chocolate': '#7b3f00', 'espresso': '#3d2314', 'copper': '#b87333', 'bronze': '#cd7f32',
};
const COLOR_MAP_KEYS = Object.keys(COLOR_NAMES_MAP).sort((a, b) => b.length - a.length);
const FALLBACK_SWATCHES = ['#334155', '#2563eb', '#0f766e', '#7c3aed', '#b45309', '#be123c', '#059669', '#4f46e5'];

const resolveColorCode = (name = '') => {
  const clean = String(name || '').toLowerCase().trim().replace(/\s+/g, ' ');
  if (!clean) return '#4b5563';
  if (COLOR_NAMES_MAP[clean]) return COLOR_NAMES_MAP[clean];
  const words = new Set(clean.split(/[\s\-_/]+/));
  const wordMatch = COLOR_MAP_KEYS.find((k) => (k.includes(' ') ? clean.includes(k) : words.has(k)));
  if (wordMatch) return COLOR_NAMES_MAP[wordMatch];
  let hash = 0;
  for (let i = 0; i < clean.length; i += 1) hash = (hash * 31 + clean.charCodeAt(i)) | 0;
  return FALLBACK_SWATCHES[Math.abs(hash) % FALLBACK_SWATCHES.length];
};

const normalizeColors = (colors) => {
  if (!Array.isArray(colors)) return colors;
  return colors
    .map((c) => {
      if (!c) return null;
      const name = (c.name || '').trim();
      if (!name) return null;
      const rawCode = (c.code || '').trim();
      const code = HEX_COLOR_RE.test(rawCode) ? rawCode : resolveColorCode(name);
      return { name, code, image: (c.image || '').trim() };
    })
    .filter(Boolean);
};

const normalizeSizes = (sizes) => {
  if (!Array.isArray(sizes)) return sizes;
  return sizes
    .map((s) => {
      if (!s) return null;
      const name = (s.name || '').trim();
      if (!name) return null;
      const res = { name };
      if (s.mrp) res.mrp = Number(s.mrp);
      if (s.salePrice) res.salePrice = Number(s.salePrice);
      if (s.discountPercent !== undefined && s.discountPercent !== null) res.discountPercent = Number(s.discountPercent);
      if (s.stock !== undefined && s.stock !== null) res.stock = Number(s.stock);
      return res;
    })
    .filter(Boolean);
};

exports.createProduct = asyncHandler(async (req, res) => {
  if (!(await Category.exists({ _id: req.body.category }))) throw AppError.badRequest('Choose a valid category');
  if (req.body.images) req.body.images = normalizeImages(req.body.images);
  if (req.body.colors) req.body.colors = normalizeColors(req.body.colors);
  if (req.body.sizes) req.body.sizes = normalizeSizes(req.body.sizes);
  const product = await Product.create(req.body);
  sendSuccess(res, { product }, { status: 201, message: 'Product created' });
});

exports.updateProduct = asyncHandler(async (req, res) => {
  const product = await Product.findById(req.params.id);
  if (!product) throw AppError.notFound('Product not found');
  if (!(await Category.exists({ _id: req.body.category }))) throw AppError.badRequest('Choose a valid category');
  if (req.body.images) req.body.images = normalizeImages(req.body.images);
  if (req.body.colors) req.body.colors = normalizeColors(req.body.colors);
  if (req.body.sizes) req.body.sizes = normalizeSizes(req.body.sizes);
  product.set(req.body); // salePrice is recalculated by the model's pre-validate hook
  await product.save();
  sendSuccess(res, { product }, { message: 'Product updated' });
});

exports.deleteProduct = asyncHandler(async (req, res) => {
  const product = await Product.findByIdAndDelete(req.params.id);
  if (!product) throw AppError.notFound('Product not found');
  // Past orders keep their own snapshot, so history is not affected.
  await Promise.all([
    Cart.updateMany({}, { $pull: { items: { product: product._id } } }),
    Wishlist.updateMany({}, { $pull: { products: product._id } }),
    Review.deleteMany({ product: product._id }),
  ]);
  sendSuccess(res, null, { message: 'Product deleted' });
});

/** Set stock to an exact number, or add/subtract (never below zero). */
exports.updateStock = asyncHandler(async (req, res) => {
  const { stock, adjustment } = req.body;
  let result;
  if (stock !== undefined) result = await Product.updateOne({ _id: req.params.id }, { $set: { stock } });
  else result = await Product.updateOne({ _id: req.params.id, stock: { $gte: adjustment < 0 ? -adjustment : 0 } }, { $inc: { stock: adjustment } });
  if (result.matchedCount === 0) {
    if (!(await Product.exists({ _id: req.params.id }))) throw AppError.notFound('Product not found');
    throw AppError.conflict('Stock cannot go below zero');
  }
  sendSuccess(res, { product: await Product.findById(req.params.id) }, { message: 'Stock updated' });
});

exports.uploadImages = (req, res) => {
  if (!req.files?.length) throw AppError.badRequest('Choose at least one image');
  sendSuccess(res, { urls: req.files.map((f) => `/uploads/products/${f.filename}`) }, { status: 201, message: 'Images uploaded' });
};

/* ============ categories & brands ============ */
exports.listCategories = asyncHandler(async (req, res) => {
  const [categories, counts] = await Promise.all([
    Category.find().sort({ sortOrder: 1, name: 1 }),
    Product.aggregate([{ $group: { _id: '$category', count: { $sum: 1 } } }]),
  ]);
  const map = new Map(counts.map((c) => [c._id.toString(), c.count]));
  sendSuccess(res, { categories: categories.map((c) => ({ ...c.toObject(), productCount: map.get(c._id.toString()) || 0 })) });
});

exports.createCategory = asyncHandler(async (req, res) => sendSuccess(res, { category: await Category.create(req.body) }, { status: 201, message: 'Category created' }));

exports.updateCategory = asyncHandler(async (req, res) => {
  const category = await Category.findById(req.params.id);
  if (!category) throw AppError.notFound('Category not found');
  category.set(req.body);
  await category.save();
  sendSuccess(res, { category }, { message: 'Category updated' });
});

exports.deleteCategory = asyncHandler(async (req, res) => {
  if (await Product.exists({ category: req.params.id })) throw AppError.conflict('This category still has products. Move or delete them first.');
  const category = await Category.findByIdAndDelete(req.params.id);
  if (!category) throw AppError.notFound('Category not found');
  sendSuccess(res, null, { message: 'Category deleted' });
});

exports.listBrands = asyncHandler(async (req, res) => {
  const brands = await Product.aggregate([{ $group: { _id: '$brand', count: { $sum: 1 } } }, { $sort: { _id: 1 } }]);
  sendSuccess(res, { brands: brands.map((b) => ({ name: b._id, count: b.count })) });
});

exports.renameBrand = asyncHandler(async (req, res) => {
  const result = await Product.updateMany({ brand: req.body.from }, { $set: { brand: req.body.to } });
  if (result.matchedCount === 0) throw AppError.notFound('No products use that brand');
  sendSuccess(res, { updated: result.modifiedCount }, { message: `Brand renamed on ${result.modifiedCount} products` });
});

/* ============ orders ============ */
exports.listOrders = asyncHandler(async (req, res) => {
  const { page, limit, skip } = pageOf(req.query);
  const filter = {};
  if (req.query.status) filter.status = req.query.status;
  if (req.query.q) {
    const rx = new RegExp(escapeRegex(req.query.q), 'i');
    const users = await User.find({ $or: [{ name: rx }, { email: rx }] }).select('_id').limit(50);
    filter.$or = [{ orderNumber: rx }, { user: { $in: users.map((u) => u._id) } }];
  }
  const [orders, total] = await Promise.all([
    Order.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).populate('user', 'name email'),
    Order.countDocuments(filter),
  ]);
  sendSuccess(res, { orders: orders.map(orderService.toClientOrder) }, { pagination: buildPagination(page, limit, total) });
});

exports.getOrder = asyncHandler(async (req, res) => {
  const order = await Order.findById(req.params.id).populate('user', 'name email phone');
  if (!order) throw AppError.notFound('Order not found');
  sendSuccess(res, { order: orderService.toClientOrder(order), nextStatuses: nextStatuses(order.status) });
});

exports.updateOrderStatus = asyncHandler(async (req, res) => {
  const order = await Order.findById(req.params.id);
  if (!order) throw AppError.notFound('Order not found');
  const updated = await orderService.updateStatusAsAdmin(order, req.body.status, { ...req.body, by: req.user._id });
  const populated = await Order.findById(updated._id).populate('user', 'name email phone');
  sendSuccess(res, { order: orderService.toClientOrder(populated), nextStatuses: nextStatuses(populated.status) }, { message: 'Order updated' });
});

exports.retryRefund = asyncHandler(async (req, res) => {
  const order = await Order.findById(req.params.id);
  if (!order) throw AppError.notFound('Order not found');
  const updated = await orderService.retryRefund(order);
  sendSuccess(res, { order: orderService.toClientOrder(updated) }, { message: 'Refund processed' });
});

/* ============ customers ============ */
exports.listCustomers = asyncHandler(async (req, res) => {
  const { page, limit, skip } = pageOf(req.query);
  const filter = { role: 'customer' };
  if (req.query.q) {
    const rx = new RegExp(escapeRegex(req.query.q), 'i');
    filter.$or = [{ name: rx }, { email: rx }, { phone: rx }];
  }
  if (req.query.status === 'active') filter.isActive = true;
  if (req.query.status === 'inactive') filter.isActive = false;
  const [users, total] = await Promise.all([User.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit), User.countDocuments(filter)]);
  const stats = await Order.aggregate([
    { $match: { user: { $in: users.map((u) => u._id) }, status: { $in: REVENUE_STATUSES } } },
    { $group: { _id: '$user', orders: { $sum: 1 }, spent: { $sum: '$pricing.total' } } },
  ]);
  const statMap = new Map(stats.map((s) => [s._id.toString(), s]));
  sendSuccess(res, {
    customers: users.map((u) => ({
      id: u._id, name: u.name, email: u.email, phone: u.phone || '', isActive: u.isActive, createdAt: u.createdAt, lastLoginAt: u.lastLoginAt,
      orders: statMap.get(u._id.toString())?.orders || 0, spent: statMap.get(u._id.toString())?.spent || 0,
    })),
  }, { pagination: buildPagination(page, limit, total) });
});

exports.setCustomerStatus = asyncHandler(async (req, res) => {
  const user = await User.findById(req.params.id);
  if (!user) throw AppError.notFound('Customer not found');
  if (user.role !== 'customer') throw AppError.forbidden('Administrator accounts cannot be changed here');
  if (user._id.equals(req.user._id)) throw AppError.forbidden('You cannot change your own account');
  user.isActive = req.body.isActive;
  if (!user.isActive) user.tokenVersion += 1; // end their active sessions immediately
  await user.save({ validateModifiedOnly: true });
  sendSuccess(res, { id: user._id, isActive: user.isActive }, { message: user.isActive ? 'Account activated' : 'Account deactivated' });
});

exports.deleteCustomer = asyncHandler(async (req, res) => {
  const user = await User.findById(req.params.id);
  if (!user) throw AppError.notFound('Customer not found');
  if (user.role !== 'customer') throw AppError.forbidden('Administrator accounts cannot be deleted here');
  if (user._id.equals(req.user._id)) throw AppError.forbidden('You cannot delete your own account');

  await Promise.all([
    Cart.deleteMany({ user: user._id }),
    Wishlist.deleteMany({ user: user._id }),
    User.findByIdAndDelete(user._id),
  ]);

  sendSuccess(res, { id: user._id }, { message: 'Customer account removed completely' });
});


/* ============ coupons ============ */
exports.listCoupons = asyncHandler(async (req, res) => sendSuccess(res, { coupons: await Coupon.find().sort({ createdAt: -1 }) }));
exports.createCoupon = asyncHandler(async (req, res) => sendSuccess(res, { coupon: await Coupon.create(req.body) }, { status: 201, message: 'Coupon created' }));
exports.updateCoupon = asyncHandler(async (req, res) => {
  const coupon = await Coupon.findById(req.params.id);
  if (!coupon) throw AppError.notFound('Coupon not found');
  coupon.set(req.body);
  await coupon.save();
  sendSuccess(res, { coupon }, { message: 'Coupon updated' });
});
exports.deleteCoupon = asyncHandler(async (req, res) => {
  if (!(await Coupon.findByIdAndDelete(req.params.id))) throw AppError.notFound('Coupon not found');
  sendSuccess(res, null, { message: 'Coupon deleted' });
});

/* ============ banners ============ */
exports.listBanners = asyncHandler(async (req, res) => sendSuccess(res, { banners: await Banner.find().sort({ sortOrder: 1, createdAt: -1 }) }));
exports.createBanner = asyncHandler(async (req, res) => sendSuccess(res, { banner: await Banner.create(req.body) }, { status: 201, message: 'Banner created' }));
exports.updateBanner = asyncHandler(async (req, res) => {
  const banner = await Banner.findById(req.params.id);
  if (!banner) throw AppError.notFound('Banner not found');
  banner.set(req.body);
  await banner.save();
  sendSuccess(res, { banner }, { message: 'Banner updated' });
});
exports.deleteBanner = asyncHandler(async (req, res) => {
  if (!(await Banner.findByIdAndDelete(req.params.id))) throw AppError.notFound('Banner not found');
  sendSuccess(res, null, { message: 'Banner deleted' });
});

/* ============ reviews ============ */
exports.listReviews = asyncHandler(async (req, res) => {
  const { page, limit, skip } = pageOf(req.query);
  const [reviews, total] = await Promise.all([
    Review.find().sort({ createdAt: -1 }).skip(skip).limit(limit).populate('user', 'name email').populate('product', 'name slug'),
    Review.countDocuments(),
  ]);
  sendSuccess(res, { reviews }, { pagination: buildPagination(page, limit, total) });
});

exports.setReviewVisibility = asyncHandler(async (req, res) => {
  const review = await Review.findByIdAndUpdate(req.params.id, { isVisible: req.body.isVisible }, { returnDocument: 'after' });
  if (!review) throw AppError.notFound('Review not found');
  await recalculateProductRating(review.product);
  sendSuccess(res, { review }, { message: review.isVisible ? 'Review is now visible' : 'Review hidden' });
});

exports.deleteReview = asyncHandler(async (req, res) => {
  const review = await Review.findByIdAndDelete(req.params.id);
  if (!review) throw AppError.notFound('Review not found');
  await recalculateProductRating(review.product);
  sendSuccess(res, null, { message: 'Review deleted' });
});

/* ============ reports ============ */
exports.salesReport = asyncHandler(async (req, res) => {
  const from = new Date(req.query.from);
  const to = new Date(req.query.to);
  to.setHours(23, 59, 59, 999);
  const orders = await Order.find({ status: { $in: REVENUE_STATUSES }, createdAt: { $gte: from, $lte: to } })
    .sort({ createdAt: 1 }).limit(5000).populate('user', 'name email');

  const summary = orders.reduce((acc, o) => {
    acc.orders += 1;
    acc.revenue += o.pricing.total;
    acc.discounts += (o.pricing.productDiscount || 0) + (o.pricing.couponDiscount || 0);
    acc.shipping += o.pricing.shipping || 0;
    acc.units += o.items.reduce((s, i) => s + i.quantity, 0);
    return acc;
  }, { orders: 0, revenue: 0, discounts: 0, shipping: 0, units: 0 });
  summary.averageOrderValue = summary.orders ? Math.round(summary.revenue / summary.orders) : 0;

  const headers = ['Date', 'Order number', 'Customer', 'Email', 'Items', 'Subtotal', 'Coupon discount', 'Shipping', 'Total', 'Payment', 'Status'];
  const rows = orders.map((o) => [
    o.createdAt.toISOString().slice(0, 10), o.orderNumber, o.user?.name || '', o.user?.email || '',
    o.items.reduce((s, i) => s + i.quantity, 0), o.pricing.subtotal, o.pricing.couponDiscount, o.pricing.shipping, o.pricing.total,
    o.payment.method.toUpperCase(), o.status,
  ]);

  if (req.query.format === 'csv') {
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="sales-report-${req.query.from.toISOString().slice(0, 10)}-to-${req.query.to.toISOString().slice(0, 10)}.csv"`);
    return res.send(toCsv(headers, rows));
  }
  sendSuccess(res, { summary, headers, rows });
});
