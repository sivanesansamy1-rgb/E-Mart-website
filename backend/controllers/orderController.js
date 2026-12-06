const Order = require('../models/Order');
const Address = require('../models/Address');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess, buildPagination, parsePagination } = require('../utils/apiResponse');
const { getOrCreateCart, buildCartSummary } = require('../services/cartService');
const orderService = require('../services/orderService');
const payments = require('../services/paymentService');
const { nextStatuses } = require('../services/orderStateMachine');

/* ---------------- checkout ---------------- */

exports.checkoutSummary = asyncHandler(async (req, res) => {
  const [cart, addresses] = await Promise.all([getOrCreateCart(req.user._id), Address.find({ user: req.user._id }).sort({ isDefault: -1, updatedAt: -1 })]);
  const summary = await buildCartSummary(cart, req.user._id);
  sendSuccess(res, { cart: summary, addresses, payment: payments.getPublicConfig() });
});

exports.placeOrder = asyncHandler(async (req, res) => {
  const { order, payment, duplicate } = await orderService.placeOrder({
    user: req.user,
    addressId: req.body.addressId,
    paymentMethod: req.body.paymentMethod,
    idempotencyKey: req.body.idempotencyKey,
  });
  sendSuccess(res, { order: orderService.toClientOrder(order), payment }, {
    status: duplicate ? 200 : 201,
    message: order.payment.method === 'cod' ? 'Your order has been placed' : 'Order created - complete the payment to confirm it',
  });
});

/* ---------------- customer order history ---------------- */

exports.myOrders = asyncHandler(async (req, res) => {
  const { page, limit, skip } = parsePagination(req.query, { defaultLimit: 10, maxLimit: 30 });
  const filter = { user: req.user._id };
  if (req.query.status && typeof req.query.status === 'string') filter.status = req.query.status;
  const [orders, total] = await Promise.all([
    Order.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
    Order.countDocuments(filter),
  ]);
  sendSuccess(res, { orders: orders.map(orderService.toClientOrder) }, { pagination: buildPagination(page, limit, total) });
});

exports.getMyOrder = asyncHandler(async (req, res) => {
  const order = await Order.findOne({ _id: req.params.id, user: req.user._id });
  if (!order) throw AppError.notFound('Order not found');
  sendSuccess(res, { order: orderService.toClientOrder(order), nextStatuses: nextStatuses(order.status) });
});

exports.cancelMyOrder = asyncHandler(async (req, res) => {
  const order = await Order.findOne({ _id: req.params.id, user: req.user._id });
  if (!order) throw AppError.notFound('Order not found');
  const updated = await orderService.cancelOrder(order, { by: req.user._id, reason: req.body.reason });
  sendSuccess(res, { order: orderService.toClientOrder(updated) }, { message: 'Your order has been cancelled' });
});
