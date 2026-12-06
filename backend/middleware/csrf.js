/**
 * CSRF protection using the "double-submit cookie" pattern.
 *  - GET /api/csrf-token sets a random token in a cookie and returns the same value in JSON.
 *  - Every POST/PUT/PATCH/DELETE must send that value in the X-CSRF-Token header.
 * A malicious site can make the browser *send* the cookie, but cannot read it to copy it into the header.
 * Combined with SameSite cookies this blocks cross-site request forgery.
 */
const { CSRF_COOKIE, generateCsrfToken, baseCookieOptions } = require('../utils/tokens');
const { safeEqual } = require('../utils/helpers');
const AppError = require('../utils/AppError');

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

const issueCsrfToken = (req, res) => {
  const token = generateCsrfToken();
  res.cookie(CSRF_COOKIE, token, { ...baseCookieOptions(), httpOnly: false, maxAge: 24 * 60 * 60 * 1000 });
  res.json({ success: true, data: { csrfToken: token } });
};

const verifyCsrf = (req, res, next) => {
  if (SAFE_METHODS.has(req.method)) return next();
  const cookieToken = req.cookies?.[CSRF_COOKIE];
  const headerToken = req.get('x-csrf-token');
  if (!cookieToken || !headerToken || !safeEqual(cookieToken, headerToken)) {
    return next(new AppError('Security check failed. Please refresh the page and try again.', 403, { code: 'CSRF' }));
  }
  next();
};

module.exports = { issueCsrfToken, verifyCsrf };
