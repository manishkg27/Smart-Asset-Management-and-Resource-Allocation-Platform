'use strict';

const env = require('../config/env');

const REFRESH_COOKIE_NAME = 'rt';

const REFRESH_COOKIE_OPTIONS = Object.freeze({
  httpOnly: true,
  secure: env.COOKIE_SECURE,
  sameSite: 'strict',
  path: '/api/v1/auth',
  // ms; express reads this from maxAge directly
  maxAge: msFromExpires(env.JWT_REFRESH_EXPIRES_IN),
  domain: env.COOKIE_DOMAIN || undefined,
});

function msFromExpires(exp) {
  // Naive: parse "7d", "15m", "1h". Falls back to 7d.
  const m = String(exp).match(/^(\d+)\s*([smhd])$/i);
  if (!m) return 7 * 24 * 60 * 60 * 1000;
  const n = parseInt(m[1], 10);
  const mult = { s: 1000, m: 60_000, h: 3_600_000, d: 86_400_000 }[m[2].toLowerCase()];
  return n * mult;
}

function setRefreshCookie(res, token) {
  res.cookie(REFRESH_COOKIE_NAME, token, REFRESH_COOKIE_OPTIONS);
}

function clearRefreshCookie(res) {
  res.clearCookie(REFRESH_COOKIE_NAME, { path: REFRESH_COOKIE_OPTIONS.path });
}

module.exports = {
  REFRESH_COOKIE_NAME,
  REFRESH_COOKIE_OPTIONS,
  setRefreshCookie,
  clearRefreshCookie,
};
