/**
 * All order business rules live here: placing orders, payment confirmation,
 * cancellation, refunds and status changes. Controllers only call these functions.
 *
 * Stock policy: stock is reserved the moment an order is created (for both COD and online payment)
 * using an atomic conditional update. For online payments the order stays "pending_payment" until the
 * payment signature is verified. If payment fails, is cancelled, or times out, the stock is released.
 */
const Order = require('../models/Order');
const Address = require('../models/Address');
const Cart = require('../models/Cart');
const config = require('../config/env');
const AppError = require('../utils/AppError');
const { generateOrderNumber } = require('../utils/helpers');
const { ORDER_STATUS: S, STATUS_LABELS, CUSTOMER_CANCELLABLE, canTransition } = require('./orderStateMachine');
const { buildCartSummary, clearCart } = require('./cartService');
const { reserveStock, releaseStock } = require('./inventoryService');
const { consumeCoupon, releaseCoupon } = require('./couponService');
const payments = require('./paymentService');
const { sendOrderConfirmationEmail } = require('./emailService');

/** Remove internal bookkeeping fields before sending an order to the browser. */
const toClientOrder = (order) => {
  const obj = typeof order.toObject === 'function' ? order.toObject() : { ...order };
  delete obj.idempotencyKey;
  delete obj.stockReserved;
  delete obj.couponConsumed;
  delete obj.__v;
  obj.statusLabel = STATUS_LABELS[obj.status];
  obj.cancellable = CUSTOMER_CANCELLABLE.includes(obj.status);
  return obj;
};

/** Compare-and-set status change: succeeds only if the order is still in the status we read. */
async function applyTransition(order, to, { note = '', by = null, set = {} } = {}) {
  if (!canTransition(order.status, to)) {
    throw AppError.conflict(`An order that is "${STATUS_LABELS[order.status]}" cannot be changed to "${STATUS_LABELS[to]}"`);
  }
  const updated = await Order.findOneAndUpdate(
    { _id: order._id, status: order.status },
    { $set: { status: to, ...set }, $push: { statusHistory: { status: to, note, by, at: new Date() } } },
    { returnDocument: 'after' }
  );
  if (!updated) throw AppError.conflict('This order was just updated elsewhere. Please refresh and try again.');
  return updated;
}

/** Put stock and coupon use back exactly once (guarded by flags flipped atomically). */
async function restoreOrderResources(order) {
  const stockFlip = await Order.updateOne({ _id: order._id, stockReserved: true }, { $set: { stockReserved: false } });
  if (stockFlip.modifiedCount === 1) {
    await releaseStock(order.items.map((i) => ({ productId: i.product, quantity: i.quantity })));
  }
  const couponFlip = await Order.updateOne({ _id: order._id, couponConsumed: true }, { $set: { couponConsumed: false } });
  if (couponFlip.modifiedCount === 1) await releaseCoupon(order.pricing.couponCode);
}

/**
 * Refund the customer's money for an order. Safe to call twice: the first call moves the payment to
 * "refund_pending" atomically, so a second call does nothing.
 */
async function refundOrderPayment(order) {
  const claimed = await Order.findOneAndUpdate(
    { _id: order._id, 'payment.status': { $in: ['paid', 'refund_failed'] } },
    { $set: { 'payment.status': 'refund_pending' } },
    { returnDocument: 'after' }
  );
  if (!claimed) return Order.findById(order._id);

  // Cash on delivery: money was handed over in person, so the refund is handled manually.
  if (claimed.payment.method === 'cod') {
    return Order.findByIdAndUpdate(order._id, { $set: { 'payment.status': 'refunded' } }, { returnDocument: 'after' });
  }
  try {
    const refund = await payments.refundPayment({
      paymentId: claimed.payment.razorpayPaymentId,
      amountRupees: claimed.pricing.total,
      isDevSimulated: claimed.payment.isDevSimulated,
    });
    return Order.findByIdAndUpdate(order._id, { $set: { 'payment.status': 'refunded', 'payment.refundId': refund.id } }, { returnDocument: 'after' });
  } catch (err) {
    await Order.updateOne({ _id: order._id }, { $set: { 'payment.status': 'refund_failed' } });
    throw err;
  }
}

/**
 * Place an order from the customer's cart.
 * Returns { order, payment } where payment is only present for online payments.
 */
async function placeOrder({ user, addressId, paymentMethod, idempotencyKey }) {
  // 1. Same key = same order. Protects against double-clicks and network retries.
  if (idempotencyKey) {
    const existing = await Order.findOne({ user: user._id, idempotencyKey });
    if (existing) return { order: existing, payment: await describePendingPayment(existing), duplicate: true };
  }

  const address = await Address.findOne({ _id: addressId, user: user._id });
  if (!address) throw AppError.notFound('Delivery address not found');

  if (paymentMethod === 'razorpay' && payments.getPaymentMode() === 'disabled') {
    throw new AppError('Online payments are not available right now. Please choose Cash on Delivery.', 503);
  }

  // 2. Re-price the cart from the database. Nothing from the browser is trusted.
  const cart = await Cart.findOne({ user: user._id });
  if (!cart || cart.items.length === 0) throw AppError.badRequest('Your cart is empty');
  const summary = await buildCartSummary(cart, user._id);
  if (!summary.canCheckout) {
    throw AppError.conflict('Some items in your cart are unavailable or have limited stock. Please review your cart.', summary.issues);
  }
  const pricedItems = summary.items.map((i) => ({ productId: i.productId, quantity: i.quantity, name: i.name }));

  // 3. Reserve stock atomically (throws if anything sold out in the meantime).
  await reserveStock(pricedItems);

  // 4. Record coupon use atomically.
  let couponConsumed = false;
  if (summary.pricing.couponCode) {
    couponConsumed = await consumeCoupon(summary.pricing.couponCode);
    if (!couponConsumed) {
      await releaseStock(pricedItems);
      throw AppError.conflict('This coupon has just reached its usage limit. Remove it and try again.');
    }
  }

  // 5. Create the order.
  const isCod = paymentMethod === 'cod';
  const now = new Date();
  let order;
  try {
    order = await Order.create({
      orderNumber: generateOrderNumber(now),
      user: user._id,
      items: summary.items.map((i) => ({
        product: i.productId, name: i.name, brand: i.brand, image: i.image,
        size: i.size || '', color: i.color || '',
        unitPrice: i.unitPrice, mrp: i.mrp, quantity: i.quantity, lineTotal: i.lineTotal,
      })),
      shippingAddress: {
        fullName: address.fullName, phone: address.phone, pincode: address.pincode, line1: address.line1,
        line2: address.line2, landmark: address.landmark, city: address.city, state: address.state,
      },
      pricing: summary.pricing,
      payment: { method: paymentMethod, status: 'pending' },
      status: isCod ? S.PLACED : S.PENDING_PAYMENT,
      statusHistory: [{ status: isCod ? S.PLACED : S.PENDING_PAYMENT, note: isCod ? 'Order placed (Cash on Delivery)' : 'Waiting for payment', by: user._id, at: now }],
      stockReserved: true,
      couponConsumed,
      idempotencyKey: idempotencyKey || undefined,
    });
  } catch (err) {
    await releaseStock(pricedItems);
    if (couponConsumed) await releaseCoupon(summary.pricing.couponCode);
    if (err.code === 11000 && idempotencyKey) {
      // A parallel request with the same key won the race - return its order.
      const existing = await Order.findOne({ user: user._id, idempotencyKey });
      if (existing) return { order: existing, payment: await describePendingPayment(existing), duplicate: true };
    }
    throw err;
  }

  // 6. Cash on delivery is confirmed immediately.
  if (isCod) {
    await clearCart(user._id);
    sendOrderConfirmationEmail(user, order).catch(() => {});
    return { order, payment: null };
  }

  // 7. Online payment: create the provider order for the server-calculated total.
  try {
    const providerOrder = await payments.createProviderOrder({
      amountRupees: order.pricing.total,
      receipt: order.orderNumber,
      notes: { orderId: order._id.toString() },
    });
    order = await Order.findByIdAndUpdate(order._id, { $set: { 'payment.razorpayOrderId': providerOrder.id, 'payment.isDevSimulated': providerOrder.isDev } }, { returnDocument: 'after' });
  } catch (err) {
    await cancelOrder(order, { by: user._id, reason: 'Payment could not be started' }).catch(() => {});
    throw err;
  }
  return { order, payment: await describePendingPayment(order) };
}

/** What the browser needs to open the Razorpay checkout (or the dev-mode fake payment). */
async function describePendingPayment(order) {
  if (order.payment.method !== 'razorpay' || order.status !== S.PENDING_PAYMENT) return null;
  const publicConfig = payments.getPublicConfig();
  return {
    mode: publicConfig.mode,
    keyId: publicConfig.keyId,
    razorpayOrderId: order.payment.razorpayOrderId,
    amount: Math.round(order.pricing.total * 100),
    currency: 'INR',
    orderId: order._id,
    orderNumber: order.orderNumber,
  };
}

/**
 * Mark an online order as paid. Called only after the signature was verified (or in dev mode).
 * The update is atomic and only matches orders that are still waiting for payment,
 * so a payment can never be processed twice.
 */
async function confirmOnlinePayment({ order, razorpayPaymentId, isDevSimulated = false }) {
  const now = new Date();
  const updated = await Order.findOneAndUpdate(
    { _id: order._id, status: S.PENDING_PAYMENT, 'payment.status': 'pending' },
    {
      $set: {
        status: S.PLACED,
        'payment.status': 'paid',
        'payment.razorpayPaymentId': razorpayPaymentId,
        'payment.paidAt': now,
        'payment.isDevSimulated': isDevSimulated,
      },
      $push: { statusHistory: { status: S.PLACED, note: isDevSimulated ? 'Payment received (DEV simulated)' : 'Payment verified', at: now } },
    },
    { returnDocument: 'after' }
  );

  if (updated) {
    await clearCart(updated.user);
    const User = require('../models/User');
    const user = await User.findById(updated.user);
    if (user) sendOrderConfirmationEmail(user, updated).catch(() => {});
    return { order: updated, alreadyProcessed: false };
  }

  const fresh = await Order.findById(order._id);
  if (fresh && fresh.payment.status === 'paid' && fresh.payment.razorpayPaymentId === razorpayPaymentId) {
    return { order: fresh, alreadyProcessed: true }; // duplicate verification request
  }
  if (fresh && fresh.status === S.CANCELLED && fresh.payment.status !== 'paid') {
    // The customer paid after the order expired. Record the payment, then give the money back.
    await Order.updateOne({ _id: fresh._id }, { $set: { 'payment.status': 'paid', 'payment.razorpayPaymentId': razorpayPaymentId, 'payment.paidAt': now } });
    await refundOrderPayment(fresh).catch((e) => console.error('Late-payment refund failed:', e.message));
    throw AppError.conflict('This order had already expired, so your payment is being refunded to your original payment method.');
  }
  throw AppError.conflict('This order can no longer accept a payment');
}

/** The customer closed the payment window or the payment failed. */
async function handlePaymentFailure(order, reason = 'Payment was not completed') {
  if (order.status !== S.PENDING_PAYMENT) return order; // already handled
  if (order.payment.razorpayOrderId && payments.isRazorpayConfigured()) {
    // Never cancel an order whose money was actually captured.
    const captured = await payments.findCapturedPayment(order.payment.razorpayOrderId);
    if (captured) return (await confirmOnlinePayment({ order, razorpayPaymentId: captured.id })).order;
  }
  await Order.updateOne({ _id: order._id, 'payment.status': 'pending' }, { $set: { 'payment.status': 'failed', 'payment.failureReason': reason } });
  return cancelOrder(await Order.findById(order._id), { by: order.user, reason });
}

/** Cancel an order, put stock back and refund any money already collected. */
async function cancelOrder(order, { by = null, reason = '', isAdmin = false } = {}) {
  if (!isAdmin && !CUSTOMER_CANCELLABLE.includes(order.status)) {
    throw AppError.badRequest('This order can no longer be cancelled because it has already been shipped');
  }
  const wasPaid = order.payment.status === 'paid';
  const updated = await applyTransition(order, S.CANCELLED, {
    note: reason ? `Cancelled: ${reason}` : 'Cancelled',
    by,
    set: reason ? { cancelReason: reason } : {},
  });
  await restoreOrderResources(updated);

  if (wasPaid) {
    try { return await refundOrderPayment(updated); }
    catch (err) { console.error(`Refund failed for ${updated.orderNumber}:`, err.message); }
  }
  return Order.findById(updated._id);
}

/** Admin: delivered order returned -> refunded, stock goes back on the shelf. */
async function refundDeliveredOrder(order, { by, note = 'Refunded' }) {
  const updated = await applyTransition(order, S.REFUNDED, { note, by });
  await restoreOrderResources(updated);
  try { return await refundOrderPayment(updated); }
  catch (err) { console.error(`Refund failed for ${updated.orderNumber}:`, err.message); return Order.findById(updated._id); }
}

/** Admin: normal forward status changes (processing, shipped, delivered, ...). */
async function updateStatusAsAdmin(order, to, { note = '', carrier, trackingId, by }) {
  if (to === S.CANCELLED) return cancelOrder(order, { by, reason: note || 'Cancelled by store', isAdmin: true });
  if (to === S.REFUNDED) return refundDeliveredOrder(order, { by, note: note || 'Refunded' });
  if (order.status === S.PENDING_PAYMENT) {
    throw AppError.badRequest('This order is waiting for payment and cannot be fulfilled yet');
  }

  const set = {};
  if (to === S.SHIPPED) {
    set['shipment.shippedAt'] = new Date();
    if (carrier) set['shipment.carrier'] = carrier;
    if (trackingId) set['shipment.trackingId'] = trackingId;
  }
  if (to === S.DELIVERED) {
    set['shipment.deliveredAt'] = new Date();
    if (order.payment.method === 'cod') { set['payment.status'] = 'paid'; set['payment.paidAt'] = new Date(); } // cash collected
  }
  return applyTransition(order, to, { note, by, set });
}

/** Admin: retry a refund that failed earlier. */
async function retryRefund(order) {
  if (![S.CANCELLED, S.REFUNDED].includes(order.status) || order.payment.status !== 'refund_failed') {
    throw AppError.badRequest('There is no failed refund to retry for this order');
  }
  return refundOrderPayment(order);
}

/** Cancel online orders that were never paid within the timeout, freeing their stock. */
async function expireStalePendingOrders() {
  const cutoff = new Date(Date.now() - config.store.pendingPaymentTimeoutMinutes * 60 * 1000);
  const stale = await Order.find({ status: S.PENDING_PAYMENT, createdAt: { $lt: cutoff } }).limit(50);
  let expired = 0;
  for (const order of stale) {
    try {
      const result = await handlePaymentFailure(order, 'Payment not completed in time');
      if (result.status === S.CANCELLED) expired += 1;
    } catch (err) {
      console.error(`Could not expire order ${order.orderNumber}:`, err.message);
    }
  }
  return expired;
}

module.exports = {
  toClientOrder, placeOrder, describePendingPayment, confirmOnlinePayment, handlePaymentFailure,
  cancelOrder, refundDeliveredOrder, updateStatusAsAdmin, retryRefund, expireStalePendingOrders,
};
