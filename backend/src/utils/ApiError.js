'use strict';

const { StatusCodes } = require('http-status-codes');

/**
 * Operational error class.
 * `isOperational = true` means we EXPECT this error (validation, conflict, etc.).
 * `isOperational = false` means it's a programmer/system bug — surfaces a 500.
 */
class ApiError extends Error {
  constructor(statusCode, message, { errors, isOperational = true, cause } = {}) {
    super(message);
    this.name = 'ApiError';
    this.statusCode = statusCode;
    this.errors = errors;
    this.isOperational = isOperational;
    if (cause) this.cause = cause;
    Error.captureStackTrace?.(this, this.constructor);
  }

  static badRequest(message = 'Bad request', errors) {
    return new ApiError(StatusCodes.BAD_REQUEST, message, { errors });
  }

  static unauthorized(message = 'Authentication required') {
    return new ApiError(StatusCodes.UNAUTHORIZED, message);
  }

  static forbidden(message = 'You do not have permission to perform this action') {
    return new ApiError(StatusCodes.FORBIDDEN, message);
  }

  static notFound(message = 'Resource not found') {
    return new ApiError(StatusCodes.NOT_FOUND, message);
  }

  static conflict(message = 'Resource conflict', errors) {
    return new ApiError(StatusCodes.CONFLICT, message, { errors });
  }

  static validation(errors, message = 'Validation failed') {
    return new ApiError(StatusCodes.UNPROCESSABLE_ENTITY, message, { errors });
  }

  static tooManyRequests(message = 'Too many requests, please try again later') {
    return new ApiError(StatusCodes.TOO_MANY_REQUESTS, message);
  }

  static internal(message = 'Internal server error') {
    return new ApiError(StatusCodes.INTERNAL_SERVER_ERROR, message, { isOperational: false });
  }
}

// Default export is the class itself (so `const ApiError = require('./ApiError')` works),
// but we also expose a named property so `const { ApiError } = require('./ApiError')` works.
module.exports = ApiError;
module.exports.ApiError = ApiError;
