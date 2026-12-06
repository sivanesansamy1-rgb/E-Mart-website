const { Joi, objectId, phone, pincode } = require('./common');

const address = Joi.object({
  fullName: Joi.string().trim().min(2).max(80).required(),
  phone: phone.required(),
  pincode: pincode.required(),
  line1: Joi.string().trim().min(3).max(150).required().label('Address line 1'),
  line2: Joi.string().trim().max(150).allow(''),
  landmark: Joi.string().trim().max(100).allow(''),
  city: Joi.string().trim().min(2).max(60).required(),
  state: Joi.string().trim().min(2).max(60).required(),
  type: Joi.string().valid('home', 'work', 'other').default('home'),
  isDefault: Joi.boolean().default(false),
});

const productQuery = Joi.object({
  q: Joi.string().trim().max(100).allow(''),
  category: Joi.string().trim().max(80).allow(''),
  brand: Joi.string().trim().max(300).allow(''),            // comma separated
  minPrice: Joi.number().min(0),
  maxPrice: Joi.number().min(0),
  minRating: Joi.number().min(0).max(5),
  inStock: Joi.boolean(),
  featured: Joi.boolean(),
  onSale: Joi.boolean(),
  sort: Joi.string().valid('relevance', 'price_asc', 'price_desc', 'popularity', 'rating', 'newest', 'discount').default('relevance'),
  page: Joi.number().integer().min(1).default(1),
  limit: Joi.number().integer().min(1).max(60).default(12),
});

const addCartItem = Joi.object({
  productId: objectId.required(),
  quantity: Joi.number().integer().min(1).max(100).default(1),
  size: Joi.string().trim().max(40).allow('').default(''),
  color: Joi.string().trim().max(60).allow('').default(''),
});
const updateCartItem = Joi.object({
  quantity: Joi.number().integer().min(1).max(100).required(),
  size: Joi.string().trim().max(40).allow(''),
  color: Joi.string().trim().max(60).allow(''),
});
const couponCode = Joi.object({ code: Joi.string().trim().uppercase().pattern(/^[A-Z0-9_-]{3,20}$/).required().messages({ 'string.pattern.base': 'Enter a valid coupon code' }) });

const checkout = Joi.object({
  addressId: objectId.required(),
  paymentMethod: Joi.string().valid('cod', 'razorpay').required(),
  idempotencyKey: Joi.string().trim().min(8).max(80),
});
const cancelOrder = Joi.object({ reason: Joi.string().trim().max(200).allow('').default('') });

const verifyPayment = Joi.object({
  orderId: objectId.required(),
  razorpay_order_id: Joi.string().max(100).required(),
  razorpay_payment_id: Joi.string().max(100).required(),
  razorpay_signature: Joi.string().max(200).required(),
});
const paymentFailed = Joi.object({ orderId: objectId.required(), reason: Joi.string().trim().max(200).allow('').default('Payment was not completed') });
const devConfirm = Joi.object({ orderId: objectId.required() });

const review = Joi.object({
  rating: Joi.number().integer().min(1).max(5).required(),
  title: Joi.string().trim().max(100).allow('').default(''),
  comment: Joi.string().trim().max(1500).allow('').default(''),
});

const newsletter = Joi.object({ email: Joi.string().trim().lowercase().email().required() });
const pincodeQuery = Joi.object({ pincode: pincode.required() });
const idsQuery = Joi.object({ ids: Joi.string().pattern(/^[a-f0-9]{24}(,[a-f0-9]{24}){0,19}$/i).required() });
const suggestQuery = Joi.object({ q: Joi.string().trim().min(1).max(60).required() });

module.exports = { address, productQuery, addCartItem, updateCartItem, couponCode, checkout, cancelOrder, verifyPayment, paymentFailed, devConfirm, review, newsletter, pincodeQuery, idsQuery, suggestQuery };
