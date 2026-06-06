'use strict';

const env = require('./env');

/**
 * Build CORS options. Accepts a single origin string or
 * a comma-separated list of origins in env (CORS_ORIGIN).
 */
function buildCorsOptions() {
  const raw = env.CORS_ORIGIN || '';
  const origins = raw
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  return {
    origin(origin, callback) {
      // Allow server-to-server (no Origin header) and configured origins
      if (!origin || origins.length === 0 || origins.includes('*') || origins.includes(origin)) {
        return callback(null, true);
      }
      return callback(new Error(`CORS: origin '${origin}' not allowed`));
    },
    credentials: true,
    methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Request-Id'],
    exposedHeaders: ['X-Request-Id'],
    maxAge: 86400,
  };
}

module.exports = buildCorsOptions;
