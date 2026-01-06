const logger = require('../logger');
const APIResponse = require('../utils/response');

const errorHandler = (err, req, res, next) => {
  logger.error('Error:', {
    message: err.message,
    stack: err.stack,
    path: req.path,
    method: req.method
  });

  // Validation errors
  if (err.name === 'ValidationError') {
    const errors = Object.values(err.errors).map(e => e.message);
    return APIResponse.error(res, 'Validation error', 400, errors);
  }

  // Cast errors (invalid ObjectId, etc.)
  if (err.name === 'CastError') {
    return APIResponse.error(res, 'Invalid ID format', 400);
  }

  // Duplicate key errors
  if (err.code === 11000) {
    const field = Object.keys(err.keyPattern)[0];
    return APIResponse.error(res, `${field} already exists`, 400);
  }

  // JWT errors
  if (err.name === 'JsonWebTokenError') {
    return APIResponse.error(res, 'Invalid token', 401);
  }

  if (err.name === 'TokenExpiredError') {
    return APIResponse.error(res, 'Token expired', 401);
  }

  // Operational errors (custom errors)
  if (err.isOperational) {
    return APIResponse.error(res, err.message, err.statusCode);
  }

  // Unknown errors
  return APIResponse.error(
    res,
    process.env.NODE_ENV === 'production' ? 'Internal server error' : err.message,
    500
  );
};

module.exports = errorHandler;

