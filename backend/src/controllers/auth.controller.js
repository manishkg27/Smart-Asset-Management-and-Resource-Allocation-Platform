'use strict';

const { StatusCodes } = require('http-status-codes');
const ApiResponse = require('../utils/ApiResponse');
const authService = require('../services/auth.service');
const { setRefreshCookie, clearRefreshCookie, REFRESH_COOKIE_NAME } = require('../utils/cookie');
const catchAsync = require('../utils/catchAsync');

function clientMeta(req) {
  return {
    ip: req.ip,
    userAgent: req.get('User-Agent') || null,
    requestId: req.requestId,
  };
}

const register = catchAsync(async (req, res) => {
  const { name, email, password, department, phone } = req.body;
  const meta = clientMeta(req);
  const result = await authService.register({ name, email, password, department, phone, ...meta });
  setRefreshCookie(res, result.refreshToken);
  return ApiResponse.created(res, { user: result.user, accessToken: result.accessToken }, 'Registration successful');
});

const login = catchAsync(async (req, res) => {
  const { email, password } = req.body;
  const meta = clientMeta(req);
  const result = await authService.login({ email, password, ...meta });
  setRefreshCookie(res, result.refreshToken);
  return ApiResponse.ok(res, { user: result.user, accessToken: result.accessToken }, 'Login successful');
});

const logout = catchAsync(async (req, res) => {
  const meta = clientMeta(req);
  await authService.logout({ user: req.user, ...meta });
  clearRefreshCookie(res);
  return ApiResponse.ok(res, { success: true }, 'Logged out successfully');
});

const refresh = catchAsync(async (req, res) => {
  const token = req.cookies?.[REFRESH_COOKIE_NAME];
  const result = await authService.refresh({ refreshToken: token });
  setRefreshCookie(res, result.refreshToken);
  return ApiResponse.ok(res, { accessToken: result.accessToken, user: result.user }, 'Token refreshed');
});

const me = catchAsync(async (req, res) => {
  const user = await authService.getMe(req.user._id);
  return ApiResponse.ok(res, { user });
});

const changePassword = catchAsync(async (req, res) => {
  const { oldPassword, newPassword } = req.body;
  const meta = clientMeta(req);
  await authService.changePassword({
    user: req.user,
    oldPassword,
    newPassword,
    ...meta,
  });
  clearRefreshCookie(res);
  return ApiResponse.ok(res, { success: true }, 'Password changed successfully. Please log in again.');
});

const forgotPassword = catchAsync(async (req, res) => {
  await authService.forgotPassword({ email: req.body.email });
  return ApiResponse.ok(res, { success: true }, 'If that email is registered, a reset link has been sent.');
});

module.exports = {
  register,
  login,
  logout,
  refresh,
  me,
  changePassword,
  forgotPassword,
};
