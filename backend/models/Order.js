const mongoose = require('mongoose');
const { ORDER_STATUS } = require('../services/orderStateMachine');

const orderItemSchema = new mongoose.Schema(
  {
    _id: false,
    product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
    // Snapshot of product data at purchase time so history never changes later.
    name: { type: String, required: true },
    brand: String,
    image: String,
    size: { type: String, trim: true, default: '' },
    color: { type: String, trim: true, default: '' },
    unitPrice: { type: Number, required: true },
    mrp: { type: Number, required: true },
    quantity: { type: Number, required: true, min: 1 },
    lineTotal: { type: Number, required: true },
  }
);

const orderSchema = new mongoose.Schema(
  {
    orderNumber: { type: String, required: true, unique: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    items: { type: [orderItemSchema], validate: (v) => v.length > 0 },
    shippingAddress: {
      fullName: String, phone: String, pincode: String, line1: String,
      line2: String, landmark: String, city: String, state: String,
    },
    pricing: {
      subtotal: Number,
      mrpTotal: Number,
      productDiscount: Number,
      couponCode: { type: String, default: '' },
      couponDiscount: { type: Number, default: 0 },
      shipping: Number,
      taxIncluded: Number,
      total: Number,
    },
    payment: {
      method: { type: String, enum: ['cod', 'razorpay'], required: true },
      status: { type: String, enum: ['pending', 'paid', 'failed', 'refund_pending', 'refunded', 'refund_failed'], default: 'pending' },
      isDevSimulated: { type: Boolean, default: false },
      razorpayOrderId: { type: String, index: true, sparse: true },
      razorpayPaymentId: { type: String },
      refundId: { type: String },
      failureReason: { type: String },
      paidAt: Date,
    },
    status: { type: String, enum: Object.values(ORDER_STATUS), default: ORDER_STATUS.PENDING_PAYMENT, index: true },
    statusHistory: [
      { _id: false, status: String, note: String, by: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }, at: { type: Date, default: Date.now } },
    ],
    shipment: { carrier: String, trackingId: String, shippedAt: Date, deliveredAt: Date },
    cancelReason: String,

    // Internal bookkeeping flags that make stock/coupon restoration happen exactly once.
    stockReserved: { type: Boolean, default: true },
    couponConsumed: { type: Boolean, default: false },
    idempotencyKey: { type: String },
  },
  { timestamps: true }
);

orderSchema.index({ createdAt: -1 });
// Same customer + same key = same order (protects against double clicks / retries).
orderSchema.index({ user: 1, idempotencyKey: 1 }, { unique: true, partialFilterExpression: { idempotencyKey: { $type: 'string' } } });

module.exports = mongoose.model('Order', orderSchema);
