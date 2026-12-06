const multer = require('multer');
const config = require('../config/env');
const AppError = require('../utils/AppError');

const notFound = (req, res, next) => {
  if (req.originalUrl.startsWith('/api')) return next(AppError.notFound(`Route not found: ${req.method} ${req.originalUrl}`));
  next(AppError.notFound('Page not found'));
};

/** Turn known library errors into friendly AppErrors. */
const normalizeError = (err) => {
  if (err instanceof AppError) return err;
  if (err instanceof multer.MulterError) {
    const message = err.code === 'LIMIT_FILE_SIZE' ? 'Image is too large (maximum 2 MB each)' : 'Invalid file upload';
    return new AppError(message, 400);
  }
  if (err.name === 'ValidationError' && err.errors) {
    const details = Object.values(err.errors).map((e) => ({ field: e.path, message: e.message }));
    return new AppError(details[0]?.message || 'Validation failed', 400, details);
  }
  if (err.name === 'CastError') return new AppError('Invalid identifier supplied', 400);
  if (err.code === 11000) {
    const field = Object.keys(err.keyPattern || {})[0] || 'value';
    return new AppError(`That ${field} is already in use`, 409);
  }
  if (err.type === 'entity.parse.failed') return new AppError('Request body is not valid JSON', 400);
  if (err.type === 'entity.too.large') return new AppError('Request body is too large', 413);
  return null;
};

// eslint-disable-next-line no-unused-vars
const errorHandler = (err, req, res, next) => {
  const known = normalizeError(err);
  if (known) {
    const body = { success: false, message: known.message };
    if (known.details) body.errors = known.details;
    return res.status(known.statusCode).json(body);
  }
  // Unknown error: log everything, show nothing sensitive.
  console.error('Unhandled error:', err);
  const body = { success: false, message: 'Something went wrong on our side. Please try again.' };
  if (!config.isProduction) body.debug = err.message;
  res.status(500).json(body);
};

module.exports = { notFound, errorHandler };
