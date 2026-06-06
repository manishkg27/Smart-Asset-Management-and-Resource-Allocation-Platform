'use strict';

const mongoose = require('mongoose');
const { ZodError } = require('zod');
const { StatusCodes } = require('http-status-codes');

const env = require('../config/env');
const logger = require('../config/logger');
const ApiError = require('../utils/ApiError');

/**
 * Global Express error-handling middleware.
 * Normalizes all errors into a single JSON shape:
 *   { success:false, statusCode, message, errors?, requestId, timestamp, path, stack? }
 */
// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, _next) {
  // ---------- 1. Zod errors (in case anyone throws raw ZodError) ----------
  if (err instanceof ZodError) {
    const fields = err.issues.map((i) => ({ field: i.path.join('.'), message: i.message }));
    err = ApiError.validation(fields, 'Validation failed');
  }

  // ---------- 2. Mongoose validation errors ----------
  if (err instanceof mongoose.Error.ValidationError) {
    const fields = Object.values(err.errors).map((e) => ({
      field: e.path,
      message: e.message,
    }));
    err = ApiError.validation(fields, 'Database validation failed');
  }

  // ---------- 3. Mongoose duplicate key (11000) ----------
  if (err && err.code === 11000) {
    const dup = Object.keys(err.keyValue || {})[0] || 'field';
    err = ApiError.conflict(`Duplicate value for '${dup}'`, [
      { field: dup, message: 'This value already exists' },
    ]);
  }

  // ---------- 4. Mongoose CastError (bad ObjectId, etc.) ----------
  if (err instanceof mongoose.Error.CastError) {
    err = ApiError.badRequest(`Invalid value for '${err.path}': ${err.value}`);
  }

  // ---------- 5. Non-ApiError — treat as 500 ----------
  if (!(err instanceof ApiError)) {
    logger.error(
      { err: { message: err.message, stack: err.stack }, requestId: req.requestId },
      'Unhandled error',
    );
    const wrapped = ApiError.internal(
      env.IS_PRODUCTION ? 'Something went wrong' : err.message,
    );
    wrapped.cause = err;
    // Keep the original stack so we can see where it came from
    wrapped.originalStack = err.stack;
    err = wrapped;
  }


  // ---------- 6. Build the response ----------
  const status = err.statusCode || StatusCodes.INTERNAL_SERVER_ERROR;
  const body = {
    success: false,
    statusCode: status,
    message: err.message,
    requestId: req.requestId,
    timestamp: new Date().toISOString(),
    path: req.originalUrl,
  };
  if (err.errors && err.errors.length) body.errors = err.errors;

  // Stack only in non-production and only for non-operational errors
  if (!env.IS_PRODUCTION && err.stack) {
    body.stack = err.stack.split('\n').slice(0, 8);
  }

  if (status >= 500) {
    logger.error(
      { requestId: req.requestId, method: req.method, url: req.originalUrl, message: err.message, originalStack: err.originalStack },
      'Request failed with server error',
    );
  } else {
    logger.warn(
      { requestId: req.requestId, method: req.method, url: req.originalUrl, status, message: err.message },
      'Request failed',
    );
  }

  res.status(status).json(body);
}

module.exports = errorHandler;
