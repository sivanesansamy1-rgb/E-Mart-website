const Order = require('../models/Order');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/apiResponse');
const payments = require('../services/paymentService');
const orderService = require('../services/orderService');

const loadOwnOnlineOrder = async (orderId, userId) => {
  const order = await Order.findOne({ _id: orderId, user: userId });
  if (!order) throw AppError.notFound('Order not found');
  if (order.payment.method !== 'razorpay') throw AppError.badRequest('This order is not an online payment order');
  return order;
};

exports.getConfig = (req, res) => sendSuccess(res, payments.getPublicConfig());

/** Called by the browser after Razorpay checkout succeeds. The signature is verified with our secret key. */
exports.verifyRazorpay = asyncHandler(async (req, res) => {
  const { orderId, razorpay_order_id: razorpayOrderId, razorpay_payment_id: razorpayPaymentId, razorpay_signature: signature } = req.body;
  const order = await loadOwnOnlineOrder(orderId, req.user._id);

  if (order.payment.razorpayOrderId !== razorpayOrderId) throw AppError.badRequest('Payment does not match this order');
  if (!payments.verifySignature({ razorpayOrderId, razorpayPaymentId, signature })) {
    throw AppError.badRequest('Payment verification failed. If money was deducted, it will be refunded automatically.');
  }
  const { order: confirmed, alreadyProcessed } = await orderService.confirmOnlinePayment({ order, razorpayPaymentId });
  sendSuccess(res, { order: orderService.toClientOrder(confirmed), alreadyProcessed }, { message: 'Payment successful - your order is confirmed' });
});

/** Called when the payment fails or the customer closes the payment window. */
exports.paymentFailed = asyncHandler(async (req, res) => {
  const order = await loadOwnOnlineOrder(req.body.orderId, req.user._id);
  const result = await orderService.handlePaymentFailure(order, req.body.reason);
  const confirmedAnyway = result.payment?.status === 'paid';
  sendSuccess(res, { order: orderService.toClientOrder(result), paid: confirmedAnyway }, {
    message: confirmedAnyway ? 'Your payment was received - order confirmed' : 'Payment was not completed. Your cart is saved so you can try again.',
  });
});

/**
 * DEVELOPMENT ONLY. Works only when Razorpay keys are missing and NODE_ENV is not "production".
 * It marks the order as paid and flags it as "dev simulated" - it never claims a real payment happened.
 */
exports.devConfirm = asyncHandler(async (req, res) => {
  if (payments.getPaymentMode() !== 'dev') throw AppError.forbidden('Simulated payments are disabled');
  const order = await loadOwnOnlineOrder(req.body.orderId, req.user._id);
  if (!String(order.payment.razorpayOrderId).startsWith('dev_order_')) throw AppError.badRequest('This order was not created in development payment mode');
  const { order: confirmed } = await orderService.confirmOnlinePayment({ order, razorpayPaymentId: `dev_pay_${Date.now()}`, isDevSimulated: true });
  sendSuccess(res, { order: orderService.toClientOrder(confirmed) }, { message: 'DEV MODE: simulated payment recorded' });
});
