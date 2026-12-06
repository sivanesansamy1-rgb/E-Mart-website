const User = require('../models/User');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { AUTH_COOKIE, verifyAuthToken } = require('../utils/tokens');

/** Look up the logged-in user from the HTTP-only cookie (or a Bearer header for API clients). */
const loadUserFromRequest = async (req) => {
  let token = req.cookies?.[AUTH_COOKIE];
  const header = req.get('authorization');
  if (!token && header?.startsWith('Bearer ')) token = header.slice(7);
  if (!token) return null;

  let payload;
  try { payload = verifyAuthToken(token); } catch { return null; }

  const user = await User.findById(payload.id);
  if (!user || !user.isActive || (user.tokenVersion || 0) !== payload.v) return null;
  return user;
};

/** Requires a valid login. Role is always read from the database, never from the token or request. */
const protect = asyncHandler(async (req, res, next) => {
  const user = await loadUserFromRequest(req);
  if (!user) throw AppError.unauthorized();
  req.user = user;
  next();
});

/** Attaches req.user when logged in but does not fail for guests. */
const optionalAuth = asyncHandler(async (req, res, next) => {
  req.user = await loadUserFromRequest(req);
  next();
});

/** Usage: router.use(protect, restrictTo('admin')) */
const restrictTo = (...roles) => (req, res, next) => {
  if (!req.user || !roles.includes(req.user.role)) return next(AppError.forbidden());
  next();
};

module.exports = { protect, optionalAuth, restrictTo };
