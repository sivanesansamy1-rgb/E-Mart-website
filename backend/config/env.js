/**
 * Central place for configuration. Every other file imports from here
 * instead of reading process.env directly, so defaults live in one spot.
 */
const path = require('path');
const dns = require('dns');
try {
  dns.setServers(['8.8.8.8', '8.8.4.4', '1.1.1.1']);
} catch {}
require('dotenv').config({ path: path.join(__dirname, '..', '..', '.env'), quiet: true });

const toNumber = (value, fallback) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
};

const env = process.env.NODE_ENV || 'development';
const isProduction = env === 'production';
const isTest = env === 'test';

const config = {
  env,
  isProduction,
  isTest,
  port: toNumber(process.env.PORT, 5000),
  clientUrl: (process.env.CLIENT_URL || 'http://localhost:5000').replace(/\/$/, ''),
  mongoUri: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/haat',

  jwt: {
    // A fixed fallback is allowed only in dev/test; production refuses to start without a real secret.
    secret: process.env.JWT_SECRET || (isProduction ? '' : 'dev-only-insecure-secret-change-me'),
    expiresDays: toNumber(process.env.JWT_EXPIRES_DAYS, 7),
  },
  bcryptRounds: isTest ? 4 : toNumber(process.env.BCRYPT_ROUNDS, 12),
  cookieSameSite: (process.env.COOKIE_SAMESITE || 'lax').toLowerCase(),

  store: {
    freeShippingThreshold: toNumber(process.env.FREE_SHIPPING_THRESHOLD, 499),
    shippingFee: toNumber(process.env.SHIPPING_FEE, 40),
    gstRate: toNumber(process.env.GST_RATE, 18),
    lowStockThreshold: toNumber(process.env.LOW_STOCK_THRESHOLD, 10),
    maxQtyPerItem: toNumber(process.env.MAX_QTY_PER_ITEM, 10),
    pendingPaymentTimeoutMinutes: toNumber(process.env.PENDING_PAYMENT_TIMEOUT_MINUTES, 30),
  },

  razorpay: {
    keyId: process.env.RAZORPAY_KEY_ID || '',
    keySecret: process.env.RAZORPAY_KEY_SECRET || '',
  },
  allowDevPayments: (process.env.ALLOW_DEV_PAYMENTS || 'true') === 'true',

  email: {
    host: process.env.SMTP_HOST || '',
    port: toNumber(process.env.SMTP_PORT, 587),
    user: process.env.SMTP_USER || '',
    pass: process.env.SMTP_PASS || '',
    from: process.env.EMAIL_FROM || 'E-Mart <no-reply@e-mart.example>',
  },

  uploads: {
    dir: path.join(__dirname, '..', 'uploads'),
    maxFileSizeBytes: 2 * 1024 * 1024, // 2 MB
    maxFiles: 6,
  },
};

/** Fail fast on unsafe production configuration. */
config.assertProductionReady = () => {
  if (!config.isProduction) return;
  const problems = [];
  if (!config.jwt.secret || config.jwt.secret.length < 32) problems.push('JWT_SECRET must be set to a random string of 32+ characters');
  if (!process.env.MONGODB_URI) problems.push('MONGODB_URI must be set');
  if (config.cookieSameSite === 'none' && !config.clientUrl.startsWith('https')) problems.push('COOKIE_SAMESITE=none requires an https CLIENT_URL');
  if (problems.length) {
    throw new Error(`Unsafe production configuration:\n - ${problems.join('\n - ')}`);
  }
};

module.exports = config;
