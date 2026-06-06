'use strict';

const User = require('../models/User.model');
const ApiError = require('../utils/ApiError');
const tokenUtil = require('../utils/token');
const { AUDIT_ACTIONS } = require('../constants/auditActions');
const audit = require('./audit.service');

function issueTokens(user) {
  const payload = { sub: String(user._id), role: user.role, tv: user.tokenVersion };
  return {
    accessToken: tokenUtil.signAccessToken(payload),
    refreshToken: tokenUtil.signRefreshToken(payload),
  };
}

function publicUser(user) {
  return user.toSafeJSON();
}

async function register({ name, email, password, department, phone, ip, userAgent, requestId }) {
  const exists = await User.findOne({ email }).lean();
  if (exists) {
    throw ApiError.conflict('An account with this email already exists', [
      { field: 'email', message: 'Email is already registered' },
    ]);
  }

  const user = await User.create({ name, email, password, department, phone });

  audit.logAction({
    action: AUDIT_ACTIONS.USER_REGISTERED,
    entity: 'User',
    entityId: user._id,
    performedBy: user._id,
    after: { email: user.email, role: user.role },
    ipAddress: ip,
    userAgent,
    requestId,
  });

  const { accessToken, refreshToken } = issueTokens(user);
  return { user: publicUser(user), accessToken, refreshToken };
}

async function login({ email, password, ip, userAgent, requestId }) {
  const user = await User.findOne({ email }).select('+password');
  if (!user) throw ApiError.unauthorized('Invalid email or password');
  if (!user.isActive) throw ApiError.forbidden('Your account has been deactivated');

  const ok = await user.comparePassword(password);
  if (!ok) throw ApiError.unauthorized('Invalid email or password');

  user.lastLoginAt = new Date();
  await user.save({ validateBeforeSave: false });

  audit.logAction({
    action: AUDIT_ACTIONS.USER_LOGIN,
    entity: 'User',
    entityId: user._id,
    performedBy: user._id,
    ipAddress: ip,
    userAgent,
    requestId,
  });

  const { accessToken, refreshToken } = issueTokens(user);
  return { user: publicUser(user), accessToken, refreshToken };
}

async function logout({ user, ip, userAgent, requestId }) {
  if (user) {
    await user.bumpTokenVersion();
    audit.logAction({
      action: AUDIT_ACTIONS.USER_LOGOUT,
      entity: 'User',
      entityId: user._id,
      performedBy: user._id,
      ipAddress: ip,
      userAgent,
      requestId,
    });
  }
  return true;
}

async function refresh({ refreshToken }) {
  if (!refreshToken) throw ApiError.unauthorized('Refresh token missing');

  const decoded = tokenUtil.verifyRefreshToken(refreshToken);

  const user = await User.findById(decoded.sub);
  if (!user) throw ApiError.unauthorized('User no longer exists');
  if (!user.isActive) throw ApiError.forbidden('Your account has been deactivated');
  if (typeof decoded.tv === 'number' && decoded.tv !== user.tokenVersion) {
    throw ApiError.unauthorized('Session invalidated');
  }

  const { accessToken, refreshToken: newRefresh } = issueTokens(user);
  return { accessToken, refreshToken: newRefresh, user: publicUser(user) };
}

async function getMe(userId) {
  const user = await User.findById(userId);
  if (!user) throw ApiError.notFound('User not found');
  return publicUser(user);
}

async function changePassword({ user, oldPassword, newPassword, ip, userAgent, requestId }) {
  const fresh = await User.findById(user._id).select('+password');
  if (!fresh) throw ApiError.notFound('User not found');

  const ok = await fresh.comparePassword(oldPassword);
  if (!ok) {
    throw ApiError.unauthorized('Current password is incorrect');
  }

  fresh.password = newPassword;
  fresh.tokenVersion = (fresh.tokenVersion || 0) + 1;
  fresh.passwordChangedAt = new Date();
  await fresh.save();

  audit.logAction({
    action: AUDIT_ACTIONS.PASSWORD_CHANGED,
    entity: 'User',
    entityId: fresh._id,
    performedBy: fresh._id,
    ipAddress: ip,
    userAgent,
    requestId,
  });

  return true;
}

async function forgotPassword({ email }) {
  // Phase-2: implement email-based reset token flow.
  // For now we just return success to avoid leaking which emails exist.
  await User.findOne({ email }).lean();
  return true;
}

module.exports = {
  register,
  login,
  logout,
  refresh,
  getMe,
  changePassword,
  forgotPassword,
  publicUser,
  issueTokens,
};
