'use strict';

const rateLimit = require('express-rate-limit');
const env = require('../config/env');
const ApiError = require('../utils/ApiError');

/**
 * Global rate limiter applied to all /api routes.
 */
const globalLimiter = rateLimit({
  windowMs: env.RATE_LIMIT_WINDOW_MS,
  max: env.RATE_LIMIT_MAX,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many requests, please slow down' },
  statusCode: 429,
  handler: (_req, _res, next) => next(ApiError.tooManyRequests()),
});

/**
 * Stricter limiter for login attempts.
 */
const loginLimiter = rateLimit({
  windowMs: env.RATE_LIMIT_WINDOW_MS,
  max: env.LOGIN_RATE_LIMIT_MAX,
  standardHeaders: true,
  legacyHeaders: false,
  skipSuccessfulRequests: true,
  keyGenerator: (req) => `${req.ip}|${(req.body && req.body.email) || ''}`,
  handler: (_req, _res, next) =>
    next(ApiError.tooManyRequests('Too many login attempts. Please try again later.')),
});

/**
 * Limiter for refresh-token endpoint (helps mitigate refresh-storm abuse).
 */
const refreshLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: env.REFRESH_RATE_LIMIT_MAX,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => req.ip,
  handler: (_req, _res, next) =>
    next(ApiError.tooManyRequests('Too many refresh attempts. Please slow down.')),
});

module.exports = { globalLimiter, loginLimiter, refreshLimiter };
