const AppError = require('../utils/AppError');

/**
 * validate(schema, 'body' | 'query' | 'params')
 * Unknown fields are removed (stripUnknown), so clients cannot sneak in fields like "role" or "price".
 */
const validate = (schema, source = 'body') => (req, res, next) => {
  const { value, error } = schema.validate(req[source], { abortEarly: false, stripUnknown: true, convert: true });
  if (error) {
    const details = error.details.map((d) => ({ field: d.path.join('.'), message: d.message.replace(/"/g, '') }));
    return next(new AppError(details[0].message, 400, details));
  }
  if (source === 'query') {
    for (const key of Object.keys(req.query)) delete req.query[key];
    Object.assign(req.query, value);
  } else {
    req[source] = value;
  }
  next();
};

module.exports = validate;
