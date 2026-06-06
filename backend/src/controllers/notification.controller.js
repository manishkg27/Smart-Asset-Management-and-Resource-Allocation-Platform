'use strict';

const ApiResponse = require('../utils/ApiResponse');
const catchAsync = require('../utils/catchAsync');
const service = require('../services/notification.service');

const list = catchAsync(async (req, res) => {
  const result = await service.listNotifications(req.user._id, req.validatedQuery || req.query);
  return ApiResponse.ok(res, result, 'Notifications fetched', result.pagination);
});

const unreadCount = catchAsync(async (req, res) => {
  const result = await service.getUnreadCount(req.user._id);
  return ApiResponse.ok(res, result, 'Unread count');
});

const markRead = catchAsync(async (req, res) => {
  const notif = await service.markRead(req.user._id, req.params.id);
  return ApiResponse.ok(res, { notification: notif }, 'Marked as read');
});

const markAllRead = catchAsync(async (req, res) => {
  const result = await service.markAllRead(req.user._id);
  return ApiResponse.ok(res, result, 'All notifications marked as read');
});

const remove = catchAsync(async (req, res) => {
  await service.deleteNotification(req.user._id, req.params.id);
  return ApiResponse.ok(res, { success: true }, 'Notification deleted');
});

module.exports = { list, unreadCount, markRead, markAllRead, remove };
