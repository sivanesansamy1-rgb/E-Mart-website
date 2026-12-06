const mongoose = require('mongoose');
const { slugify } = require('../utils/helpers');
const { calculateSalePrice } = require('../services/pricingService');

const productSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 160 },
    slug: { type: String, unique: true, index: true },
    description: { type: String, required: true, trim: true, maxlength: 4000 },
    highlights: [{ type: String, trim: true, maxlength: 200 }],
    specifications: [{ _id: false, key: { type: String, trim: true, maxlength: 60 }, value: { type: String, trim: true, maxlength: 200 } }],
    brand: { type: String, required: true, trim: true, maxlength: 60, index: true },
    category: { type: mongoose.Schema.Types.ObjectId, ref: 'Category', required: true, index: true },
    tags: [{ type: String, trim: true, lowercase: true, maxlength: 40 }],

    // mrp = printed price. salePrice is calculated server-side from mrp and discountPercent.
    mrp: { type: Number, required: true, min: 1, max: 10000000 },
    discountPercent: { type: Number, default: 0, min: 0, max: 90 },
    salePrice: { type: Number, min: 1, index: true },

    stock: { type: Number, required: true, min: 0, default: 0 },
    images: [{ type: String, trim: true }],
    colors: [
      {
        _id: false,
        name: { type: String, trim: true, maxlength: 60 },
        code: { type: String, trim: true, maxlength: 30 },
        image: { type: String, trim: true },
      },
    ],
    sizes: [
      {
        _id: false,
        name: { type: String, required: true, trim: true, maxlength: 40 },
        mrp: { type: Number, min: 1 },
        discountPercent: { type: Number, min: 0, max: 90 },
        salePrice: { type: Number, min: 1 },
        stock: { type: Number, min: 0 },
      },
    ],

    featured: { type: Boolean, default: false, index: true },
    isActive: { type: Boolean, default: true, index: true },

    ratingAverage: { type: Number, default: 0, min: 0, max: 5 },
    ratingCount: { type: Number, default: 0, min: 0 },
    soldCount: { type: Number, default: 0, min: 0 },
  },
  { timestamps: true }
);

productSchema.index({ name: 'text', brand: 'text', tags: 'text' });
productSchema.index({ category: 1, salePrice: 1 });
productSchema.index({ soldCount: -1 });

productSchema.pre('validate', function derivedFields() {
  this.salePrice = calculateSalePrice(this.mrp, this.discountPercent || 0);

  if (Array.isArray(this.sizes) && this.sizes.length > 0) {
    this.sizes.forEach((s) => {
      if (!s.mrp) s.mrp = this.mrp;
      if (s.discountPercent === undefined || s.discountPercent === null) {
        s.discountPercent = this.discountPercent || 0;
      }
      if (!s.salePrice) {
        s.salePrice = calculateSalePrice(s.mrp, s.discountPercent);
      } else if (s.mrp && s.salePrice && (s.discountPercent === undefined || s.discountPercent === null)) {
        s.discountPercent = Math.max(0, Math.round(((s.mrp - s.salePrice) / s.mrp) * 100));
      }
    });
  }

  if (this.isModified('name') || !this.slug) {
    // A short random suffix keeps slugs unique even when names repeat.
    this.slug = `${slugify(this.name)}-${Math.random().toString(36).slice(2, 7)}`;
  }
});

module.exports = mongoose.model('Product', productSchema);
