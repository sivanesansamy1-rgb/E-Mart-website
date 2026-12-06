const User = require('../models/User');
const config = require('../config/env');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/apiResponse');
const { signAuthToken, setAuthCookie, clearAuthCookie } = require('../utils/tokens');
const { sha256 } = require('../utils/helpers');
const { sendPasswordResetEmail } = require('../services/emailService');

// Used to keep login timing similar whether or not the email exists.
const DUMMY_HASH = '$2b$12$C6UzMDM.H6dfI/f/IKcEeO5vQ0VzCqQ9o8o8o8o8o8o8o8o8o8o8u';

exports.register = asyncHandler(async (req, res) => {
  const { name, email, phone, password } = req.body;
  if (await User.exists({ email })) throw AppError.conflict('An account with this email already exists. Try logging in instead.');

  // Only whitelisted fields are used. "role" can never come from the client.
  const user = await User.create({ name, email, phone: phone || undefined, password });
  setAuthCookie(res, signAuthToken(user));
  sendSuccess(res, { user: user.toSafeObject() }, { status: 201, message: 'Welcome to E-Mart! Your account is ready.' });
});

exports.login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  const user = await User.findOne({ email }).select('+password');
  const passwordOk = user ? await user.comparePassword(password) : await require('bcrypt').compare(password, DUMMY_HASH).catch(() => false);
  if (!user || !passwordOk) throw AppError.unauthorized('Incorrect email or password');
  if (!user.isActive) throw AppError.forbidden('This account has been deactivated. Please contact support.');

  user.lastLoginAt = new Date();
  await user.save({ validateModifiedOnly: true });
  setAuthCookie(res, signAuthToken(user));
  sendSuccess(res, { user: user.toSafeObject() }, { message: 'Logged in successfully' });
});

exports.logout = (req, res) => {
  clearAuthCookie(res);
  sendSuccess(res, null, { message: 'You have been logged out' });
};

exports.me = (req, res) => sendSuccess(res, { user: req.user.toSafeObject() });

/** Always answers the same way so attackers cannot discover which emails are registered. */
exports.forgotPassword = asyncHandler(async (req, res) => {
  const user = await User.findOne({ email: req.body.email, isActive: true });
  if (user) {
    const rawToken = user.createPasswordResetToken();
    await user.save({ validateBeforeSave: false });
    const resetUrl = `${config.clientUrl}/pages/reset-password.html?token=${rawToken}`;
    await sendPasswordResetEmail(user, resetUrl);
  }
  sendSuccess(res, null, { message: 'If an account exists for that email, a password reset link has been sent.' });
});

exports.resetPassword = asyncHandler(async (req, res) => {
  const hashed = sha256(req.params.token);
  const user = await User.findOne({ passwordResetToken: hashed, passwordResetExpires: { $gt: new Date() } }).select('+passwordResetToken +passwordResetExpires');
  if (!user) throw AppError.badRequest('This reset link is invalid or has expired. Please request a new one.');

  user.password = req.body.password;
  user.passwordResetToken = undefined;
  user.passwordResetExpires = undefined;
  user.tokenVersion += 1; // signs the user out everywhere else
  await user.save();

  setAuthCookie(res, signAuthToken(user));
  sendSuccess(res, { user: user.toSafeObject() }, { message: 'Your password has been updated' });
});
