const mongoose = require('mongoose');

const couponSchema = new mongoose.Schema(
  {
    code: { type: String, required: true, unique: true, uppercase: true, trim: true, match: /^[A-Z0-9_-]{3,20}$/ },
    description: { type: String, trim: true, maxlength: 200, default: '' },
    type: { type: String, enum: ['percent', 'flat'], required: true },
    value: { type: Number, required: true, min: 1 },
    maxDiscount: { type: Number, min: 0, default: 0 },       // cap for percent coupons (0 = no cap)
    minOrderValue: { type: Number, min: 0, default: 0 },
    startsAt: { type: Date, default: Date.now },
    expiresAt: { type: Date },
    usageLimit: { type: Number, min: 0, default: 0 },        // total uses (0 = unlimited)
    usedCount: { type: Number, min: 0, default: 0 },
    perUserLimit: { type: Number, min: 0, default: 1 },      // uses per customer (0 = unlimited)
    isPublic: { type: Boolean, default: true },              // shown in "available offers"
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

couponSchema.pre('validate', function checkPercent() {
  if (this.type === 'percent' && this.value > 90) this.invalidate('value', 'Percent coupons cannot exceed 90%');
});

module.exports = mongoose.model('Coupon', couponSchema);
