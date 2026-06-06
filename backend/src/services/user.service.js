'use strict';

const User = require('../models/User.model');
const Booking = require('../models/Booking.model');
const { ApiError } = require('../utils/ApiError');
const { parsePagination, buildPaginationMeta } = require('../utils/pagination');
const { AUDIT_ACTIONS } = require('../constants/auditActions');
const audit = require('./audit.service');
const { ACTIVE_BOOKING_STATUSES, BOOKING_STATUS } = require('../constants/bookingStatus');

function publicUser(user) {
  return typeof user.toSafeJSON === 'function' ? user.toSafeJSON() : user;
}

async function listUsers(query) {
  const { page, limit, skip, sort } = parsePagination(query);
  const filter = {};
  if (query.search) {
    const re = new RegExp(query.search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$or = [{ name: re }, { email: re }, { department: re }];
  }
  if (query.role) filter.role = query.role;
  if (typeof query.isActive === 'boolean') filter.isActive = query.isActive;

  const [users, total] = await Promise.all([
    User.find(filter).sort(sort).skip(skip).limit(limit),
    User.countDocuments(filter),
  ]);

  return {
    users: users.map(publicUser),
    pagination: buildPaginationMeta({ page, limit, total }),
  };
}

async function getUserById(id) {
  const user = await User.findById(id);
  if (!user) throw ApiError.notFound('User not found');
  const recentBookings = await Booking.find({ user: id })
    .sort({ createdAt: -1 })
    .limit(10)
    .populate('asset', 'name assetTag');
  return { user: publicUser(user), recentBookings };
}

async function getMyProfile(userId) {
  const user = await User.findById(userId);
  if (!user) throw ApiError.notFound('User not found');

  const [activeBookings, totalBookings, overdue] = await Promise.all([
    Booking.countDocuments({ user: userId, status: { $in: ACTIVE_BOOKING_STATUSES } }),
    Booking.countDocuments({ user: userId }),
    Booking.countDocuments({
      user: userId,
      status: { $in: [BOOKING_STATUS.APPROVED, BOOKING_STATUS.ISSUED] },
      endDate: { $lt: new Date() },
      returnedAt: null,
    }),
  ]);

  return {
    user: publicUser(user),
    stats: { activeBookings, totalBookings, overdue },
  };
}

async function updateUser(id, updates, meta) {
  const allowed = ['name', 'phone', 'department', 'avatar', 'isActive'];
  const $set = {};
  for (const k of allowed) if (k in updates) $set[k] = updates[k];

  const before = await User.findById(id).lean();
  if (!before) throw ApiError.notFound('User not found');

  const user = await User.findByIdAndUpdate(id, { $set }, { new: true, runValidators: true });
  if (!user) throw ApiError.notFound('User not found');

  audit.logAction({
    action: AUDIT_ACTIONS.USER_UPDATED,
    entity: 'User',
    entityId: user._id,
    performedBy: meta.performedBy,
    before,
    after: { name: user.name, phone: user.phone, department: user.department, isActive: user.isActive },
    ipAddress: meta.ip,
    userAgent: meta.userAgent,
    requestId: meta.requestId,
  });

  return publicUser(user);
}

async function changeRole(id, role, meta) {
  const before = await User.findById(id).lean();
  if (!before) throw ApiError.notFound('User not found');
  if (before.role === role) return publicUser(await User.findById(id));

  const user = await User.findByIdAndUpdate(id, { $set: { role } }, { new: true });
  audit.logAction({
    action: AUDIT_ACTIONS.USER_ROLE_CHANGED,
    entity: 'User',
    entityId: user._id,
    performedBy: meta.performedBy,
    before: { role: before.role },
    after: { role: user.role },
    ipAddress: meta.ip,
    userAgent: meta.userAgent,
    requestId: meta.requestId,
  });
  return publicUser(user);
}

async function deactivateUser(id, meta) {
  const before = await User.findById(id).lean();
  if (!before) throw ApiError.notFound('User not found');
  if (!before.isActive) return publicUser(before);

  const user = await User.findByIdAndUpdate(id, { $set: { isActive: false } }, { new: true });
  audit.logAction({
    action: AUDIT_ACTIONS.USER_DEACTIVATED,
    entity: 'User',
    entityId: user._id,
    performedBy: meta.performedBy,
    before: { isActive: true },
    after: { isActive: false },
    ipAddress: meta.ip,
    userAgent: meta.userAgent,
    requestId: meta.requestId,
  });
  return publicUser(user);
}

async function resetPassword(id, newPassword, meta) {
  const before = await User.findById(id).lean();
  if (!before) throw ApiError.notFound('User not found');

  const user = await User.findById(id);
  user.password = newPassword;
  user.tokenVersion = (user.tokenVersion || 0) + 1;
  user.passwordChangedAt = new Date();
  await user.save();

  audit.logAction({
    action: AUDIT_ACTIONS.PASSWORD_RESET_BY_ADMIN,
    entity: 'User',
    entityId: user._id,
    performedBy: meta.performedBy,
    ipAddress: meta.ip,
    userAgent: meta.userAgent,
    requestId: meta.requestId,
  });
  return true;
}

module.exports = {
  listUsers,
  getUserById,
  getMyProfile,
  updateUser,
  changeRole,
  deactivateUser,
  resetPassword,
  publicUser,
};
