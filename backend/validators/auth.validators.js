const { Joi, password, phone } = require('./common');

const register = Joi.object({
  name: Joi.string().trim().min(2).max(80).required(),
  email: Joi.string().trim().lowercase().email().max(254).required(),
  phone: phone.required().messages({
    'any.required': 'Mobile number is required',
    'string.empty': 'Mobile number is required',
  }),
  password: password.required(),
});

const login = Joi.object({
  email: Joi.string().trim().lowercase().email().required(),
  password: Joi.string().max(72).required(),
});

const forgotPassword = Joi.object({ email: Joi.string().trim().lowercase().email().required() });

const resetPassword = Joi.object({ password: password.required() });

const changePassword = Joi.object({
  currentPassword: Joi.string().max(72).required(),
  newPassword: password.required(),
});

const updateProfile = Joi.object({
  name: Joi.string().trim().min(2).max(80),
  phone: phone.allow('', null),
}).min(1);

module.exports = { register, login, forgotPassword, resetPassword, changePassword, updateProfile };
