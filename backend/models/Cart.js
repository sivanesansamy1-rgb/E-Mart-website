const mongoose = require('mongoose');

const cartSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    items: [
      {
        _id: false,
        product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
        size: { type: String, trim: true, default: '' },
        color: { type: String, trim: true, default: '' },
        quantity: { type: Number, required: true, min: 1, max: 100 },
        addedAt: { type: Date, default: Date.now },
      },
    ],
    couponCode: { type: String, uppercase: true, trim: true, default: '' },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Cart', cartSchema);
