const User = require('../models/User');
const Address = require('../models/Address');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/apiResponse');
const { signAuthToken, setAuthCookie } = require('../utils/tokens');

const MAX_ADDRESSES = 10;

exports.getProfile = (req, res) => sendSuccess(res, { user: req.user.toSafeObject() });

exports.updateProfile = asyncHandler(async (req, res) => {
  const { name, phone } = req.body;
  if (name !== undefined) req.user.name = name;
  if (phone !== undefined) req.user.phone = phone || undefined;
  await req.user.save({ validateModifiedOnly: true });
  sendSuccess(res, { user: req.user.toSafeObject() }, { message: 'Profile updated' });
});

exports.changePassword = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id).select('+password');
  if (!(await user.comparePassword(req.body.currentPassword))) throw AppError.badRequest('Your current password is incorrect');
  user.password = req.body.newPassword;
  user.tokenVersion += 1; // all other sessions are signed out
  await user.save();
  setAuthCookie(res, signAuthToken(user)); // keep this session alive
  sendSuccess(res, null, { message: 'Password changed. Other devices have been signed out.' });
});

/* ---------------- addresses ---------------- */

exports.listAddresses = asyncHandler(async (req, res) => {
  const addresses = await Address.find({ user: req.user._id }).sort({ isDefault: -1, updatedAt: -1 });
  sendSuccess(res, { addresses });
});

exports.createAddress = asyncHandler(async (req, res) => {
  const count = await Address.countDocuments({ user: req.user._id });
  if (count >= MAX_ADDRESSES) throw AppError.badRequest(`You can save up to ${MAX_ADDRESSES} addresses`);
  const makeDefault = req.body.isDefault || count === 0;
  if (makeDefault) await Address.updateMany({ user: req.user._id }, { isDefault: false });
  const address = await Address.create({ ...req.body, isDefault: makeDefault, user: req.user._id });
  sendSuccess(res, { address }, { status: 201, message: 'Address saved' });
});

exports.updateAddress = asyncHandler(async (req, res) => {
  const address = await Address.findOne({ _id: req.params.id, user: req.user._id });
  if (!address) throw AppError.notFound('Address not found');
  if (req.body.isDefault) await Address.updateMany({ user: req.user._id }, { isDefault: false });
  address.set({ ...req.body, isDefault: req.body.isDefault || address.isDefault });
  await address.save();
  sendSuccess(res, { address }, { message: 'Address updated' });
});

exports.deleteAddress = asyncHandler(async (req, res) => {
  const address = await Address.findOneAndDelete({ _id: req.params.id, user: req.user._id });
  if (!address) throw AppError.notFound('Address not found');
  if (address.isDefault) {
    const next = await Address.findOne({ user: req.user._id }).sort({ updatedAt: -1 });
    if (next) await Address.updateOne({ _id: next._id }, { isDefault: true });
  }
  sendSuccess(res, null, { message: 'Address removed' });
});

exports.setDefaultAddress = asyncHandler(async (req, res) => {
  const address = await Address.findOne({ _id: req.params.id, user: req.user._id });
  if (!address) throw AppError.notFound('Address not found');
  await Address.updateMany({ user: req.user._id }, { isDefault: false });
  address.isDefault = true;
  await address.save();
  sendSuccess(res, { address }, { message: 'Default address updated' });
});
