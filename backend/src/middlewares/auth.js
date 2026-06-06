'use strict';

const User = require('../models/User.model');
const { verifyAccessToken } = require('../utils/token');
const ApiError = require('../utils/ApiError');

/**
 * Verify JWT access token from Authorization header.
 * Populates `req.user` with the persisted user document.
 */
async function verifyJWT(req, res, next) {
  try {
    const header = req.headers.authorization || '';
    if (!header.startsWith('Bearer ')) {
      throw ApiError.unauthorized('Missing or malformed Authorization header');
    }
    const token = header.slice(7).trim();
    if (!token) throw ApiError.unauthorized('Access token is required');

    let decoded;
    try {
      decoded = verifyAccessToken(token);
    } catch (err) {
      throw err;
    }

    const user = await User.findById(decoded.sub).select(
      '_id name email role avatar phone department isActive tokenVersion passwordChangedAt',
    );
    if (!user) throw ApiError.unauthorized('User no longer exists');
    if (!user.isActive) throw ApiError.forbidden('Your account has been deactivated');

    // Invalidate tokens issued before password change
    if (user.passwordChangedAt) {
      const changedAtSec = Math.floor(user.passwordChangedAt.getTime() / 1000);
      if (decoded.iat && decoded.iat < changedAtSec) {
        throw ApiError.unauthorized('Password was changed — please log in again');
      }
    }

    // tokenVersion-based session kill-switch
    if (typeof decoded.tv === 'number' && decoded.tv !== user.tokenVersion) {
      throw ApiError.unauthorized('Session invalidated. Please log in again.');
    }

    req.user = user;
    next();
  } catch (err) {
    next(err);
  }
}

/**
 * Restrict a route to one or more roles. Use AFTER verifyJWT.
 *  router.get('/admin', verifyJWT, restrictTo('admin'), handler)
 */
function restrictTo(...allowedRoles) {
  return (req, _res, next) => {
    if (!req.user) return next(ApiError.unauthorized());
    if (!allowedRoles.includes(req.user.role)) {
      return next(ApiError.forbidden('You do not have permission to access this resource'));
    }
    next();
  };
}

/**
 * Allow access if the user is the resource owner OR has the admin role.
 * Use AFTER verifyJWT and a route that includes the resource id in params.
 * Caller must verify resource ownership in the service layer for full safety.
 */
function ownerOrAdmin(getOwnerId) {
  return async (req, _res, next) => {
    try {
      if (!req.user) throw ApiError.unauthorized();
      if (req.user.role === 'admin') return next();
      const ownerId = await getOwnerId(req);
      if (!ownerId || String(ownerId) !== String(req.user._id)) {
        throw ApiError.forbidden('You can only access your own resources');
      }
      next();
    } catch (err) {
      next(err);
    }
  };
}

module.exports = { verifyJWT, restrictTo, ownerOrAdmin };
