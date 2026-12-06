const Wishlist = require('../models/Wishlist');
const Product = require('../models/Product');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/apiResponse');
const { addToCart } = require('../services/cartService');

const getOrCreate = async (userId) => (await Wishlist.findOne({ user: userId })) || Wishlist.create({ user: userId, products: [] });

const respond = async (res, wishlist, message) => {
  const products = await Product.find({ _id: { $in: wishlist.products }, isActive: true })
    .select('name slug brand mrp discountPercent salePrice stock images ratingAverage ratingCount');
  const byId = new Map(products.map((p) => [p._id.toString(), p]));
  // newest additions first
  const items = [...wishlist.products].reverse().map((id) => byId.get(id.toString())).filter(Boolean);
  sendSuccess(res, { items, ids: items.map((p) => p._id) }, { message });
};

exports.getWishlist = asyncHandler(async (req, res) => respond(res, await getOrCreate(req.user._id)));

exports.add = asyncHandler(async (req, res) => {
  if (!(await Product.exists({ _id: req.params.productId, isActive: true }))) throw AppError.notFound('Product not found');
  const wishlist = await Wishlist.findOneAndUpdate({ user: req.user._id }, { $addToSet: { products: req.params.productId } }, { upsert: true, returnDocument: 'after' });
  await respond(res, wishlist, 'Saved to your wishlist');
});

exports.remove = asyncHandler(async (req, res) => {
  const wishlist = await Wishlist.findOneAndUpdate({ user: req.user._id }, { $pull: { products: req.params.productId } }, { upsert: true, returnDocument: 'after' });
  await respond(res, wishlist, 'Removed from your wishlist');
});

exports.moveToCart = asyncHandler(async (req, res) => {
  await addToCart(req.user._id, req.params.productId, 1);
  const wishlist = await Wishlist.findOneAndUpdate({ user: req.user._id }, { $pull: { products: req.params.productId } }, { upsert: true, returnDocument: 'after' });
  await respond(res, wishlist, 'Moved to your cart');
});
