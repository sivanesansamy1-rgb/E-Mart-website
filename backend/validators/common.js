const Joi = require('joi');

const objectId = Joi.string().hex().length(24).messages({ 'string.length': 'Invalid id', 'string.hex': 'Invalid id' });
const password = Joi.string()
  .min(8).max(72)
  .pattern(/[A-Za-z]/, 'letter').pattern(/\d/, 'number')
  .messages({
    'string.min': 'Password must be at least 8 characters',
    'string.max': 'Password must be at most 72 characters',
    'string.pattern.name': 'Password must include at least one letter and one number',
  });
const phone = Joi.string().pattern(/^[6-9]\d{9}$/).messages({ 'string.pattern.base': 'Enter a valid 10-digit mobile number' });
const pincode = Joi.string().pattern(/^[1-9]\d{5}$/).messages({ 'string.pattern.base': 'Enter a valid 6-digit pincode' });
const idParam = Joi.object({ id: objectId.required() });

module.exports = { Joi, objectId, password, phone, pincode, idParam };
