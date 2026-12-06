const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const config = require('../config/env');

const AUTH_COOKIE = 'haat_token';
const CSRF_COOKIE = 'haat_csrf';

const signAuthToken = (user) =>
  jwt.sign({ id: user._id.toString(), v: user.tokenVersion || 0 }, config.jwt.secret, {
    expiresIn: `${config.jwt.expiresDays}d`,
  });

const verifyAuthToken = (token) => jwt.verify(token, config.jwt.secret);

const baseCookieOptions = () => ({
  secure: config.isProduction || config.cookieSameSite === 'none',
  sameSite: config.cookieSameSite,
  path: '/',
});

/** The auth cookie is HTTP-only so JavaScript (and therefore XSS) can never read it. */
const setAuthCookie = (res, token) => {
  res.cookie(AUTH_COOKIE, token, {
    ...baseCookieOptions(),
    httpOnly: true,
    maxAge: config.jwt.expiresDays * 24 * 60 * 60 * 1000,
  });
};

const clearAuthCookie = (res) => {
  res.clearCookie(AUTH_COOKIE, { ...baseCookieOptions(), httpOnly: true });
};

const generateCsrfToken = () => crypto.randomBytes(24).toString('hex');

module.exports = {
  AUTH_COOKIE,
  CSRF_COOKIE,
  signAuthToken,
  verifyAuthToken,
  setAuthCookie,
  clearAuthCookie,
  generateCsrfToken,
  baseCookieOptions,
};
