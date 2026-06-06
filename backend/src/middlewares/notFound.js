'use strict';

const ApiError = require('../utils/ApiError');

/**
 * 404 handler — placed after all routes.
 */
function notFound(req, _res, next) {
  next(ApiError.notFound(`Route ${req.method} ${req.originalUrl} not found`));
}

module.exports = notFound;
