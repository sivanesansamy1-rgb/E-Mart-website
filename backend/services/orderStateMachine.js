/**
 * Order state machine. An order can only move along the arrows below.
 *
 *  pending_payment -> placed -> processing -> shipped -> out_for_delivery -> delivered -> refunded
 *        |               |           |
 *        +---------------+-----------+--> cancelled
 *
 * "shipped" may also jump straight to "delivered".
 */
const ORDER_STATUS = Object.freeze({
  PENDING_PAYMENT: 'pending_payment',
  PLACED: 'placed',
  PROCESSING: 'processing',
  SHIPPED: 'shipped',
  OUT_FOR_DELIVERY: 'out_for_delivery',
  DELIVERED: 'delivered',
  CANCELLED: 'cancelled',
  REFUNDED: 'refunded',
});

const S = ORDER_STATUS;

const TRANSITIONS = Object.freeze({
  [S.PENDING_PAYMENT]: [S.PLACED, S.CANCELLED],
  [S.PLACED]: [S.PROCESSING, S.CANCELLED],
  [S.PROCESSING]: [S.SHIPPED, S.CANCELLED],
  [S.SHIPPED]: [S.OUT_FOR_DELIVERY, S.DELIVERED],
  [S.OUT_FOR_DELIVERY]: [S.DELIVERED],
  [S.DELIVERED]: [S.REFUNDED],
  [S.CANCELLED]: [],
  [S.REFUNDED]: [],
});

/** Statuses from which a customer may cancel their own order. */
const CUSTOMER_CANCELLABLE = Object.freeze([S.PENDING_PAYMENT, S.PLACED, S.PROCESSING]);

/** Entering these statuses puts stock (and coupon use) back. */
const RESTORES_STOCK = Object.freeze([S.CANCELLED, S.REFUNDED]);

/** Statuses that count towards revenue. */
const REVENUE_STATUSES = Object.freeze([S.PLACED, S.PROCESSING, S.SHIPPED, S.OUT_FOR_DELIVERY, S.DELIVERED]);

const canTransition = (from, to) => (TRANSITIONS[from] || []).includes(to);
const nextStatuses = (from) => [...(TRANSITIONS[from] || [])];
const isTerminal = (status) => (TRANSITIONS[status] || []).length === 0;

const STATUS_LABELS = Object.freeze({
  [S.PENDING_PAYMENT]: 'Awaiting payment',
  [S.PLACED]: 'Order placed',
  [S.PROCESSING]: 'Processing',
  [S.SHIPPED]: 'Shipped',
  [S.OUT_FOR_DELIVERY]: 'Out for delivery',
  [S.DELIVERED]: 'Delivered',
  [S.CANCELLED]: 'Cancelled',
  [S.REFUNDED]: 'Refunded',
});

module.exports = { ORDER_STATUS, TRANSITIONS, CUSTOMER_CANCELLABLE, RESTORES_STOCK, REVENUE_STATUSES, STATUS_LABELS, canTransition, nextStatuses, isTerminal };
