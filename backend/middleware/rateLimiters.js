const rateLimit = require('express-rate-limit');
const config = require('../config/env');

const make = (windowMinutes, max, message) =>
  rateLimit({
    windowMs: windowMinutes * 60 * 1000,
    max,
    standardHeaders: true,
    legacyHeaders: false,
    skip: () => config.isTest,
    message: { success: false, message },
  });

/** Applied to the whole API. */
const apiLimiter = make(15, 600, 'Too many requests. Please slow down and try again shortly.');
/** Login / registration / password reset: slows down password guessing. */
const authLimiter = make(15, 20, 'Too many attempts. Please wait 15 minutes and try again.');
/** Payment endpoints. */
const paymentLimiter = make(15, 40, 'Too many payment requests. Please wait and try again.');

module.exports = { apiLimiter, authLimiter, paymentLimiter };
