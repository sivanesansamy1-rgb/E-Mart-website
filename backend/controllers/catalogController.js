const mongoose = require('mongoose');
const Product = require('../models/Product');
const Category = require('../models/Category');
const Banner = require('../models/Banner');
const Subscriber = require('../models/Subscriber');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess, buildPagination } = require('../utils/apiResponse');
const { escapeRegex } = require('../utils/helpers');

const CARD_FIELDS = 'name slug brand category mrp discountPercent salePrice stock images colors sizes ratingAverage ratingCount featured soldCount createdAt';

const SORTS = {
  relevance: { featured: -1, soldCount: -1, _id: 1 },
  price_asc: { salePrice: 1, _id: 1 },
  price_desc: { salePrice: -1, _id: 1 },
  popularity: { soldCount: -1, _id: 1 },
  rating: { ratingAverage: -1, ratingCount: -1, _id: 1 },
  newest: { createdAt: -1, _id: 1 },
  discount: { discountPercent: -1, _id: 1 },
};

/** Builds the MongoDB filter from the validated query string. */
async function buildProductFilter(query) {
  const filter = { isActive: true };

  if (query.q) {
    // Every word must match the name, brand, a tag, or the category name.
    const terms = query.q.split(/\s+/).filter(Boolean).slice(0, 5);
    filter.$and = [];
    for (const term of terms) {
      const rx = new RegExp(escapeRegex(term), 'i');
      const matchingCategories = await Category.find({ name: rx }).select('_id');
      filter.$and.push({ $or: [{ name: rx }, { brand: rx }, { tags: rx }, { category: { $in: matchingCategories.map((c) => c._id) } }] });
    }
  }
  if (query.category) {
    const category = await Category.findOne({ slug: query.category, isActive: true }).select('_id');
    filter.category = category ? category._id : new mongoose.Types.ObjectId(); // unknown slug -> no results
  }
  if (query.brand) filter.brand = { $in: query.brand.split(',').map((b) => b.trim()).filter(Boolean).slice(0, 20) };
  if (query.minPrice !== undefined || query.maxPrice !== undefined) {
    filter.salePrice = {};
    if (query.minPrice !== undefined) filter.salePrice.$gte = query.minPrice;
    if (query.maxPrice !== undefined) filter.salePrice.$lte = query.maxPrice;
  }
  if (query.minRating) filter.ratingAverage = { $gte: query.minRating };
  if (query.inStock) filter.stock = { $gt: 0 };
  if (query.featured) filter.featured = true;
  if (query.onSale) filter.discountPercent = { $gt: 0 };
  return filter;
}

exports.listProducts = asyncHandler(async (req, res) => {
  const { page, limit, sort } = req.query;
  const filter = await buildProductFilter(req.query);
  const [items, total] = await Promise.all([
    Product.find(filter).sort(SORTS[sort]).skip((page - 1) * limit).limit(limit).select(CARD_FIELDS).populate('category', 'name slug'),
    Product.countDocuments(filter),
  ]);
  sendSuccess(res, { items }, { pagination: buildPagination(page, limit, total) });
});

exports.homeSections = asyncHandler(async (req, res) => {
  const base = { isActive: true };
  const find = (filter, sort, limit = 8) => Product.find({ ...base, ...filter }).sort(sort).limit(limit).select(CARD_FIELDS).populate('category', 'name slug');
  const [trending, bestSellers, recommended, offers, newArrivals] = await Promise.all([
    find({ featured: true }, { soldCount: -1, _id: 1 }),
    find({}, { soldCount: -1, _id: 1 }),
    find({ ratingAverage: { $gte: 4.2 } }, { ratingCount: -1, _id: 1 }),
    find({ discountPercent: { $gt: 0 } }, { discountPercent: -1, _id: 1 }),
    find({}, { createdAt: -1, _id: 1 }),
  ]);
  sendSuccess(res, { trending, bestSellers, recommended, offers, newArrivals });
});

exports.getProduct = asyncHandler(async (req, res) => {
  const { idOrSlug } = req.params;
  const filter = mongoose.isValidObjectId(idOrSlug) ? { _id: idOrSlug } : { slug: idOrSlug };
  const product = await Product.findOne({ ...filter, isActive: true }).populate('category', 'name slug');
  if (!product) throw AppError.notFound('Product not found');
  sendSuccess(res, { product });
});

exports.relatedProducts = asyncHandler(async (req, res) => {
  const product = await Product.findById(req.params.id).select('category brand');
  if (!product) throw AppError.notFound('Product not found');
  const items = await Product.find({ isActive: true, category: product.category, _id: { $ne: product._id } })
    .sort({ ratingAverage: -1, soldCount: -1 }).limit(8).select(CARD_FIELDS).populate('category', 'name slug');
  sendSuccess(res, { items });
});

exports.productsByIds = asyncHandler(async (req, res) => {
  const ids = req.query.ids.split(',');
  const found = await Product.find({ _id: { $in: ids }, isActive: true }).select(CARD_FIELDS).populate('category', 'name slug');
  const byId = new Map(found.map((p) => [p._id.toString(), p]));
  sendSuccess(res, { items: ids.map((id) => byId.get(id)).filter(Boolean) }); // keep the requested order
});

exports.brands = asyncHandler(async (req, res) => {
  const match = { isActive: true };
  if (req.query.category) {
    const category = await Category.findOne({ slug: String(req.query.category) }).select('_id');
    if (category) match.category = category._id;
  }
  const brands = await Product.aggregate([{ $match: match }, { $group: { _id: '$brand', count: { $sum: 1 } } }, { $sort: { _id: 1 } }]);
  sendSuccess(res, { brands: brands.map((b) => ({ name: b._id, count: b.count })) });
});

exports.suggest = asyncHandler(async (req, res) => {
  const rx = new RegExp(escapeRegex(req.query.q), 'i');
  const startsWith = new RegExp(`^${escapeRegex(req.query.q)}`, 'i');
  const [products, brands, categories] = await Promise.all([
    Product.find({ isActive: true, $or: [{ name: rx }, { tags: rx }] }).sort({ soldCount: -1 }).limit(5).select('name slug images salePrice'),
    Product.distinct('brand', { isActive: true, brand: startsWith }),
    Category.find({ isActive: true, name: rx }).limit(3).select('name slug'),
  ]);
  sendSuccess(res, {
    products: products.map((p) => ({ name: p.name, slug: p.slug, image: p.images[0] || '', price: p.salePrice })),
    brands: brands.slice(0, 3),
    categories,
  });
});

/**
 * Delivery estimate. This is a *simulated* rule so the feature works without a courier API:
 * pincodes starting with 9 (Army Post Offices) are not serviceable; others get 2-6 days by region.
 */
exports.deliveryCheck = asyncHandler(async (req, res) => {
  const { pincode } = req.query;
  if (pincode.startsWith('9')) return sendSuccess(res, { serviceable: false, message: 'Sorry, we do not deliver to this pincode yet.' });
  const days = 2 + (Number(pincode[0]) % 5);
  const eta = new Date(Date.now() + days * 24 * 60 * 60 * 1000);
  sendSuccess(res, { serviceable: true, days, eta, message: `Delivery in ${days} days` });
});

/* ---------------- categories ---------------- */

exports.listCategories = asyncHandler(async (req, res) => {
  const [categories, counts] = await Promise.all([
    Category.find({ isActive: true }).sort({ sortOrder: 1, name: 1 }),
    Product.aggregate([{ $match: { isActive: true } }, { $group: { _id: '$category', count: { $sum: 1 } } }]),
  ]);
  const countMap = new Map(counts.map((c) => [c._id.toString(), c.count]));
  sendSuccess(res, { categories: categories.map((c) => ({ ...c.toObject(), productCount: countMap.get(c._id.toString()) || 0 })) });
});

exports.getCategory = asyncHandler(async (req, res) => {
  const category = await Category.findOne({ slug: req.params.slug, isActive: true });
  if (!category) throw AppError.notFound('Category not found');
  sendSuccess(res, { category });
});

/* ---------------- banners & newsletter ---------------- */

exports.listBanners = asyncHandler(async (req, res) => {
  const banners = await Banner.find({ isActive: true }).sort({ sortOrder: 1, createdAt: -1 });
  sendSuccess(res, { banners });
});

exports.subscribeNewsletter = asyncHandler(async (req, res) => {
  await Subscriber.updateOne({ email: req.body.email }, { $setOnInsert: { email: req.body.email } }, { upsert: true });
  sendSuccess(res, null, { message: 'Thanks for subscribing! Watch your inbox for offers.' });
});
