const mongoose = require('mongoose');

const bannerSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 100 },
    subtitle: { type: String, trim: true, maxlength: 200, default: '' },
    imageUrl: { type: String, trim: true, default: '' },
    linkUrl: { type: String, trim: true, default: '/pages/products.html' },
    ctaText: { type: String, trim: true, maxlength: 30, default: 'Shop now' },
    bgColor: { type: String, trim: true, match: /^#[0-9a-fA-F]{6}$/, default: '#0e6f78' },
    sortOrder: { type: Number, default: 0 },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Banner', bannerSchema);
