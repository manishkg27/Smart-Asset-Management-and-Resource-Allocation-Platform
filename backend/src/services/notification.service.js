'use strict';

const Notification = require('../models/Notification.model');
const { ApiError } = require('../utils/ApiError');
const { parsePagination, buildPaginationMeta } = require('../utils/pagination');
const logger = require('../config/logger');

async function notify({ recipient, type, title, message, relatedBooking, relatedAsset }) {
  try {
    return await Notification.create({
      recipient,
      type,
      title,
      message,
      relatedBooking,
      relatedAsset,
    });
  } catch (err) {
    logger.error({ err: err.message, recipient, type }, 'Failed to create notification');
    return null;
  }
}

async function listNotifications(userId, query) {
  const { page, limit, skip, sort } = parsePagination(query);
  const filter = { recipient: userId };
  if (typeof query.isRead === 'boolean') filter.isRead = query.isRead;

  const [notifications, total, unreadCount] = await Promise.all([
    Notification.find(filter).sort(sort).skip(skip).limit(limit),
    Notification.countDocuments(filter),
    Notification.countDocuments({ recipient: userId, isRead: false }),
  ]);

  return {
    notifications,
    unreadCount,
    pagination: buildPaginationMeta({ page, limit, total }),
  };
}

async function getUnreadCount(userId) {
  const count = await Notification.countDocuments({ recipient: userId, isRead: false });
  return { count };
}

async function markRead(userId, id) {
  const notif = await Notification.findOne({ _id: id, recipient: userId });
  if (!notif) throw ApiError.notFound('Notification not found');
  if (!notif.isRead) {
    notif.isRead = true;
    notif.readAt = new Date();
    await notif.save();
  }
  return notif;
}

async function markAllRead(userId) {
  const res = await Notification.updateMany(
    { recipient: userId, isRead: false },
    { $set: { isRead: true, readAt: new Date() } },
  );
  return { modifiedCount: res.modifiedCount || 0 };
}

async function deleteNotification(userId, id) {
  const res = await Notification.findOneAndDelete({ _id: id, recipient: userId });
  if (!res) throw ApiError.notFound('Notification not found');
  return true;
}

module.exports = {
  notify,
  listNotifications,
  getUnreadCount,
  markRead,
  markAllRead,
  deleteNotification,
};
