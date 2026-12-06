/**
 * Razorpay wrapper. Three modes:
 *  - "razorpay": real test/live keys are configured.
 *  - "dev":      no keys, not production, ALLOW_DEV_PAYMENTS=true -> a clearly labelled fake payment.
 *  - "disabled": no keys and dev mode not allowed -> online payments are unavailable (COD still works).
 * Card numbers or CVVs never touch this server: Razorpay's hosted checkout collects them.
 */
const crypto = require('crypto');
const Razorpay = require('razorpay');
const config = require('../config/env');
const AppError = require('../utils/AppError');
const { safeEqual } = require('../utils/helpers');

let client = null;
const getClient = () => {
  if (!client) client = new Razorpay({ key_id: config.razorpay.keyId, key_secret: config.razorpay.keySecret });
  return client;
};

const isRazorpayConfigured = () => Boolean(config.razorpay.keyId && config.razorpay.keySecret);
const isDevPaymentMode = () => !isRazorpayConfigured() && !config.isProduction && config.allowDevPayments;

const getPaymentMode = () => {
  if (isRazorpayConfigured()) return 'razorpay';
  if (isDevPaymentMode()) return 'dev';
  return 'disabled';
};

const getPublicConfig = () => ({
  mode: getPaymentMode(),
  keyId: isRazorpayConfigured() ? config.razorpay.keyId : null, // key id is public by design; the secret never leaves the server
  methods: { cod: true, online: getPaymentMode() !== 'disabled' },
});

/** Creates the provider-side order. Amount is always taken from the server-calculated total. */
async function createProviderOrder({ amountRupees, receipt, notes = {} }) {
  const mode = getPaymentMode();
  if (mode === 'disabled') throw new AppError('Online payments are not available right now. Please choose Cash on Delivery.', 503);
  if (mode === 'dev') return { id: `dev_order_${crypto.randomBytes(8).toString('hex')}`, amount: amountRupees * 100, currency: 'INR', isDev: true };

  try {
    const order = await getClient().orders.create({ amount: Math.round(amountRupees * 100), currency: 'INR', receipt, notes });
    return { id: order.id, amount: order.amount, currency: order.currency, isDev: false };
  } catch (err) {
    console.error('Razorpay order creation failed:', err?.error?.description || err.message);
    throw new AppError('Could not start the payment. Please try again or choose Cash on Delivery.', 502);
  }
}

/** Razorpay signature = HMAC_SHA256(razorpay_order_id + "|" + razorpay_payment_id, key_secret). */
function verifySignature({ razorpayOrderId, razorpayPaymentId, signature }) {
  if (!isRazorpayConfigured() || !razorpayOrderId || !razorpayPaymentId || !signature) return false;
  const expected = crypto
    .createHmac('sha256', config.razorpay.keySecret)
    .update(`${razorpayOrderId}|${razorpayPaymentId}`)
    .digest('hex');
  return safeEqual(expected, signature);
}

/** Asks Razorpay whether any payment for this order was actually captured (used before cancelling). */
async function findCapturedPayment(razorpayOrderId) {
  if (!isRazorpayConfigured()) return null;
  try {
    const result = await getClient().orders.fetchPayments(razorpayOrderId);
    return (result.items || []).find((p) => p.status === 'captured') || null;
  } catch (err) {
    console.error('Could not fetch Razorpay payments:', err?.error?.description || err.message);
    throw new AppError('Could not confirm the payment status with the payment provider. Please try again shortly.', 502);
  }
}

/** Refunds a captured payment in full. Returns the refund id. */
async function refundPayment({ paymentId, amountRupees, isDevSimulated }) {
  if (isDevSimulated) return { id: `dev_refund_${crypto.randomBytes(6).toString('hex')}` };
  if (!isRazorpayConfigured()) throw new AppError('Payment provider is not configured, cannot refund', 503);
  try {
    const refund = await getClient().payments.refund(paymentId, { amount: Math.round(amountRupees * 100), speed: 'normal' });
    return { id: refund.id };
  } catch (err) {
    console.error('Razorpay refund failed:', err?.error?.description || err.message);
    throw new AppError('The payment provider could not process the refund', 502);
  }
}

module.exports = { isRazorpayConfigured, isDevPaymentMode, getPaymentMode, getPublicConfig, createProviderOrder, verifySignature, findCapturedPayment, refundPayment };
