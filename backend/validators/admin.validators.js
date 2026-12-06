const { Joi, objectId } = require('./common');
const { ORDER_STATUS } = require('../services/orderStateMachine');

const imageUrl = Joi.string().trim().max(500).pattern(/^(https?:\/\/|\/uploads\/|\/assets\/)/).messages({ 'string.pattern.base': 'Image must be an http(s) URL or an uploaded file' });

const product = Joi.object({
  name: Joi.string().trim().min(3).max(160).required(),
  description: Joi.string().trim().min(10).max(4000).required(),
  highlights: Joi.array().items(Joi.string().trim().max(200)).max(10).default([]),
  specifications: Joi.array().items(Joi.object({ key: Joi.string().trim().max(60).required(), value: Joi.string().trim().max(200).required() })).max(20).default([]),
  brand: Joi.string().trim().min(1).max(60).required(),
  category: objectId.required(),
  tags: Joi.array().items(Joi.string().trim().max(40)).max(15).default([]),
  mrp: Joi.number().integer().min(1).max(10000000).required(),
  discountPercent: Joi.number().min(0).max(90).default(0),
  stock: Joi.number().integer().min(0).max(1000000).required(),
  images: Joi.array().items(imageUrl).max(8).default([]),
  colors: Joi.array().items(Joi.object({
    name: Joi.string().trim().max(60).required(),
    code: Joi.string().trim().max(30).allow('').default(''),
    image: imageUrl.allow('').default(''),
  })).max(12).default([]),
  sizes: Joi.array().items(Joi.object({
    name: Joi.string().trim().max(40).required(),
    mrp: Joi.number().integer().min(1).max(10000000).optional(),
    discountPercent: Joi.number().min(0).max(90).optional(),
    salePrice: Joi.number().min(1).max(10000000).optional(),
    stock: Joi.number().integer().min(0).max(1000000).optional(),
  })).max(20).default([]),
  featured: Joi.boolean().default(false),
  isActive: Joi.boolean().default(true),
});

const stockUpdate = Joi.object({
  stock: Joi.number().integer().min(0).max(1000000),
  adjustment: Joi.number().integer().min(-1000000).max(1000000),
}).xor('stock', 'adjustment');

const category = Joi.object({
  name: Joi.string().trim().min(2).max(60).required(),
  description: Joi.string().trim().max(300).allow('').default(''),
  image: imageUrl.allow(''),
  icon: Joi.string().trim().max(4).allow('').default(''),
  sortOrder: Joi.number().integer().min(0).max(999).default(0),
  isActive: Joi.boolean().default(true),
});

const brandRename = Joi.object({ from: Joi.string().trim().min(1).max(60).required(), to: Joi.string().trim().min(1).max(60).required() });

const coupon = Joi.object({
  code: Joi.string().trim().uppercase().pattern(/^[A-Z0-9_-]{3,20}$/).required(),
  description: Joi.string().trim().max(200).allow('').default(''),
  type: Joi.string().valid('percent', 'flat').required(),
  value: Joi.number().integer().min(1).max(100000).required(),
  maxDiscount: Joi.number().integer().min(0).default(0),
  minOrderValue: Joi.number().integer().min(0).default(0),
  startsAt: Joi.date().iso().allow(null),
  expiresAt: Joi.date().iso().allow(null),
  usageLimit: Joi.number().integer().min(0).default(0),
  perUserLimit: Joi.number().integer().min(0).default(1),
  isPublic: Joi.boolean().default(true),
  isActive: Joi.boolean().default(true),
});

const banner = Joi.object({
  title: Joi.string().trim().min(2).max(100).required(),
  subtitle: Joi.string().trim().max(200).allow('').default(''),
  imageUrl: imageUrl.allow('').default(''),
  linkUrl: Joi.string().trim().max(300).pattern(/^(\/|https?:\/\/)/).default('/pages/products.html'),
  ctaText: Joi.string().trim().max(30).default('Shop now'),
  bgColor: Joi.string().pattern(/^#[0-9a-fA-F]{6}$/).default('#0e6f78'),
  sortOrder: Joi.number().integer().min(0).max(999).default(0),
  isActive: Joi.boolean().default(true),
});

const orderStatusUpdate = Joi.object({
  status: Joi.string().valid(...Object.values(ORDER_STATUS)).required(),
  note: Joi.string().trim().max(200).allow('').default(''),
  carrier: Joi.string().trim().max(60).allow(''),
  trackingId: Joi.string().trim().max(60).allow(''),
});

const customerStatus = Joi.object({ isActive: Joi.boolean().required() });
const reviewVisibility = Joi.object({ isVisible: Joi.boolean().required() });

const listQuery = Joi.object({
  q: Joi.string().trim().max(100).allow(''),
  status: Joi.string().trim().max(30).allow(''),
  category: objectId.allow(''),
  lowStock: Joi.boolean(),
  page: Joi.number().integer().min(1).default(1),
  limit: Joi.number().integer().min(1).max(100).default(15),
});

const dashboardQuery = Joi.object({ days: Joi.number().integer().valid(7, 14, 30, 60, 90).default(30) });
const reportQuery = Joi.object({
  from: Joi.date().iso().required(),
  to: Joi.date().iso().min(Joi.ref('from')).required(),
  format: Joi.string().valid('json', 'csv').default('json'),
});

module.exports = { product, stockUpdate, category, brandRename, coupon, banner, orderStatusUpdate, customerStatus, reviewVisibility, listQuery, dashboardQuery, reportQuery };
