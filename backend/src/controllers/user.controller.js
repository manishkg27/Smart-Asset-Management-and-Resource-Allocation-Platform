'use strict';

const ApiResponse = require('../utils/ApiResponse');
const catchAsync = require('../utils/catchAsync');
const userService = require('../services/user.service');

function meta(req, performedBy) {
  return {
    performedBy: performedBy || req.user._id,
    ip: req.ip,
    userAgent: req.get('User-Agent') || null,
    requestId: req.requestId,
  };
}

const listUsers = catchAsync(async (req, res) => {
  const result = await userService.listUsers(req.validatedQuery || req.query);
  return ApiResponse.ok(res, result, 'Users fetched', result.pagination);
});

const getUser = catchAsync(async (req, res) => {
  const result = await userService.getUserById(req.params.id);
  return ApiResponse.ok(res, result, 'User fetched');
});

const getMyProfile = catchAsync(async (req, res) => {
  const result = await userService.getMyProfile(req.user._id);
  return ApiResponse.ok(res, result, 'Profile fetched');
});

const updateUser = catchAsync(async (req, res) => {
  const user = await userService.updateUser(req.params.id, req.body, meta(req));
  return ApiResponse.ok(res, { user }, 'User updated');
});

const changeRole = catchAsync(async (req, res) => {
  const user = await userService.changeRole(req.params.id, req.body.role, meta(req));
  return ApiResponse.ok(res, { user }, 'Role updated');
});

const deleteUser = catchAsync(async (req, res) => {
  await userService.deactivateUser(req.params.id, meta(req));
  return ApiResponse.ok(res, { success: true }, 'User deactivated');
});

const resetPassword = catchAsync(async (req, res) => {
  await userService.resetPassword(req.params.id, req.body.newPassword, meta(req));
  return ApiResponse.ok(res, { success: true }, 'Password reset. All sessions invalidated.');
});

module.exports = {
  listUsers,
  getUser,
  getMyProfile,
  updateUser,
  changeRole,
  deleteUser,
  resetPassword,
};
