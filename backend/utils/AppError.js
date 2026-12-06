/** An error with an HTTP status code that is safe to show to the client. */
class AppError extends Error {
  constructor(message, statusCode = 500, details = undefined) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.details = details;
    this.isOperational = true;
    Error.captureStackTrace?.(this, this.constructor);
  }
  static badRequest(msg, details) { return new AppError(msg, 400, details); }
  static unauthorized(msg = 'Please log in to continue') { return new AppError(msg, 401); }
  static forbidden(msg = 'You do not have permission to do this') { return new AppError(msg, 403); }
  static notFound(msg = 'Resource not found') { return new AppError(msg, 404); }
  static conflict(msg, details) { return new AppError(msg, 409, details); }
}
module.exports = AppError;
