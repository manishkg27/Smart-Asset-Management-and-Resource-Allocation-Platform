'use strict';

const Booking = require('../models/Booking.model');
const Asset = require('../models/Asset.model');
const { ApiError } = require('../utils/ApiError');
const { parsePagination, buildPaginationMeta } = require('../utils/pagination');
const {
  BOOKING_STATUS,
  ACTIVE_BOOKING_STATUSES,
} = require('../constants/bookingStatus');
const { ASSET_CONDITION } = require('../constants/assetCondition');
const { NOTIFICATION_TYPES } = require('../constants/notificationTypes');
const { AUDIT_ACTIONS } = require('../constants/auditActions');
const audit = require('./audit.service');
const notifService = require('./notification.service');

// ---------- helpers ----------
async function nextBookingId() {
  const year = new Date().getFullYear();
  // Count bookings in the current year (atomic, but best-effort)
  const start = new Date(`${year}-01-01T00:00:00.000Z`);
  const end = new Date(`${year + 1}-01-01T00:00:00.000Z`);
  const count = await Booking.countDocuments({ createdAt: { $gte: start, $lt: end } });
  return `BK-${year}-${String(count + 1).padStart(6, '0')}`;
}

function populateBooking(booking) {
  return Booking.findById(booking._id)
    .populate('user', 'name email department avatar')
    .populate({ path: 'asset', populate: { path: 'category', select: 'name slug color icon' } })
    .populate('approvedBy', 'name email')
    .populate('issuedBy', 'name email')
    .populate('returnedTo', 'name email');
}

// ---------- create (pending) ----------
async function createBooking({ userId, assetId, quantity, startDate, endDate, purpose, meta }) {
  const asset = await Asset.findById(assetId);
  if (!asset || !asset.isActive) {
    throw ApiError.notFound('Asset not found', [{ field: 'assetId', message: 'Asset not found' }]);
  }
  if (new Date(endDate) <= new Date(startDate)) {
    throw ApiError.validation([{ field: 'endDate', message: 'endDate must be after startDate' }]);
  }
  if (quantity > asset.availableQuantity) {
    throw ApiError.conflict('Insufficient inventory', [
      { field: 'quantity', message: `Only ${asset.availableQuantity} available` },
    ]);
  }

  const bookingId = await nextBookingId();

  const booking = await Booking.create({
    bookingId,
    user: userId,
    asset: assetId,
    quantity,
    startDate,
    endDate,
    purpose,
    status: BOOKING_STATUS.PENDING,
  });

  audit.logAction({
    action: AUDIT_ACTIONS.BOOKING_CREATED,
    entity: 'Booking',
    entityId: booking._id,
    performedBy: userId,
    after: { bookingId, asset: assetId, quantity, startDate, endDate },
    ipAddress: meta.ip,
    userAgent: meta.userAgent,
    requestId: meta.requestId,
  });

  return populateBooking(booking);
}

// ---------- list & get ----------
async function listBookings(query, userScope) {
  const { page, limit, skip, sort } = parsePagination(query);
  const filter = {};
  if (query.status) filter.status = query.status;
  if (query.user) filter.user = query.user;
  if (query.asset) filter.asset = query.asset;
  if (userScope) filter.user = userScope;
  if (query.from || query.to) {
    filter.startDate = {};
    if (query.from) filter.startDate.$gte = new Date(query.from);
    if (query.to) filter.startDate.$lte = new Date(query.to);
  }

  const [bookings, total] = await Promise.all([
    Booking.find(filter)
      .sort(sort)
      .skip(skip)
      .limit(limit)
      .populate('user', 'name email department')
      .populate({ path: 'asset', select: 'name assetTag imageUrl category', populate: { path: 'category', select: 'name color' } }),
    Booking.countDocuments(filter),
  ]);

  return { bookings, pagination: buildPaginationMeta({ page, limit, total }) };
}

async function listMyBookings(userId, query) {
  return listBookings(query, userId);
}

async function getBooking(id, requester) {
  const booking = await populateBooking(await Booking.findById(id));
  if (!booking) throw ApiError.notFound('Booking not found');
  // Owner or admin only
  if (requester.role !== 'admin' && String(booking.user._id) !== String(requester._id)) {
    throw ApiError.forbidden('You can only access your own bookings');
  }
  const auditTimeline = await require('../models/AuditLog.model')
    .find({ entity: 'Booking', entityId: booking._id })
    .sort({ createdAt: 1 })
    .populate('performedBy', 'name email');
  return { booking, auditTimeline };
}

async function getActiveBookings() {
  return Booking.find({ status: { $in: ACTIVE_BOOKING_STATUSES } })
    .sort({ endDate: 1 })
    .populate('user', 'name email department')
    .populate({ path: 'asset', select: 'name assetTag' });
}

async function getOverdueBookings() {
  const now = new Date();
  return Booking.find({
    status: { $in: [BOOKING_STATUS.APPROVED, BOOKING_STATUS.ISSUED] },
    endDate: { $lt: now },
    returnedAt: null,
  })
    .sort({ endDate: 1 })
    .populate('user', 'name email department')
    .populate({ path: 'asset', select: 'name assetTag' });
}

// ---------- approve (atomic) ----------
async function approveBooking(id, { adminNotes, meta }) {
  const fresh = await Booking.findById(id);
  if (!fresh) throw ApiError.notFound('Booking not found');
  if (fresh.status !== BOOKING_STATUS.PENDING) {
    throw ApiError.conflict('Only pending bookings can be approved', [
      { field: 'status', message: `Booking is ${fresh.status}` },
    ]);
  }

  // Atomic decrement — guard prevents overselling
  const decremented = await Asset.findOneAndUpdate(
    { _id: fresh.asset, availableQuantity: { $gte: fresh.quantity } },
    { $inc: { availableQuantity: -fresh.quantity } },
    { new: true },
  );
  if (!decremented) {
    throw ApiError.conflict('Insufficient inventory for the requested dates', [
      { field: 'asset', message: 'Not enough quantity available' },
    ]);
  }


  // 2. Transition booking to approved
  const updated = await Booking.findOneAndUpdate(
    { _id: id, status: BOOKING_STATUS.PENDING },
    {
      $set: {
        status: BOOKING_STATUS.APPROVED,
        approvedBy: meta.performedBy,
        approvedAt: new Date(),
        adminNotes: adminNotes || null,
      },
    },
    { new: true },
  );

  if (!updated) {
    // Compensating action: release the inventory we just took
    await Asset.updateOne({ _id: fresh.asset }, { $inc: { availableQuantity: fresh.quantity } });
    throw ApiError.conflict('Booking was modified by another process; please retry');
  }

  audit.logAction({
    action: AUDIT_ACTIONS.BOOKING_APPROVED,
    entity: 'Booking',
    entityId: updated._id,
    performedBy: meta.performedBy,
    before: { status: BOOKING_STATUS.PENDING },
    after: { status: BOOKING_STATUS.APPROVED, approvedBy: meta.performedBy },
    metadata: { bookingId: updated.bookingId },
    ipAddress: meta.ip,
    userAgent: meta.userAgent,
    requestId: meta.requestId,
  });

  await notifService.notify({
    recipient: updated.user,
    type: NOTIFICATION_TYPES.BOOKING_APPROVED,
    title: 'Booking approved',
    message: `Your booking ${updated.bookingId} has been approved.`,
    relatedBooking: updated._id,
    relatedAsset: updated.asset,
  });

  return populateBooking(updated);
}

// ---------- reject ----------
async function rejectBooking(id, { rejectionReason, meta }) {
  if (!rejectionReason || !rejectionReason.trim()) {
    throw ApiError.validation([{ field: 'rejectionReason', message: 'Rejection reason is required' }]);
  }
  const fresh = await Booking.findById(id);
  if (!fresh) throw ApiError.notFound('Booking not found');
  if (fresh.status !== BOOKING_STATUS.PENDING) {
    throw ApiError.conflict('Only pending bookings can be rejected');
  }

  const updated = await Booking.findOneAndUpdate(
    { _id: id, status: BOOKING_STATUS.PENDING },
    {
      $set: {
        status: BOOKING_STATUS.REJECTED,
        approvedBy: meta.performedBy,
        approvedAt: new Date(),
        rejectionReason: rejectionReason.trim(),
      },
    },
    { new: true },
  );
  if (!updated) throw ApiError.conflict('Booking state changed; please refresh');

  audit.logAction({
    action: AUDIT_ACTIONS.BOOKING_REJECTED,
    entity: 'Booking',
    entityId: updated._id,
    performedBy: meta.performedBy,
    after: { status: BOOKING_STATUS.REJECTED, rejectionReason: rejectionReason.trim() },
    ipAddress: meta.ip,
    userAgent: meta.userAgent,
    requestId: meta.requestId,
  });

  await notifService.notify({
    recipient: updated.user,
    type: NOTIFICATION_TYPES.BOOKING_REJECTED,
    title: 'Booking rejected',
    message: `Your booking ${updated.bookingId} was rejected: ${rejectionReason.trim()}`,
    relatedBooking: updated._id,
    relatedAsset: updated.asset,
  });

  return populateBooking(updated);
}

// ---------- cancel ----------
async function cancelBooking(id, { reason, requester, meta }) {
  const fresh = await Booking.findById(id);
  if (!fresh) throw ApiError.notFound('Booking not found');

  if (requester.role !== 'admin' && String(fresh.user) !== String(requester._id)) {
    throw ApiError.forbidden('You can only cancel your own bookings');
  }
  if (![BOOKING_STATUS.PENDING, BOOKING_STATUS.APPROVED].includes(fresh.status)) {
    throw ApiError.conflict(`Cannot cancel booking in status '${fresh.status}'`);
  }

  const wasApproved = fresh.status === BOOKING_STATUS.APPROVED;
  const updated = await Booking.findOneAndUpdate(
    { _id: id, status: { $in: [BOOKING_STATUS.PENDING, BOOKING_STATUS.APPROVED] } },
    {
      $set: {
        status: BOOKING_STATUS.CANCELLED,
        cancelledAt: new Date(),
        cancelReason: reason || null,
      },
    },
    { new: true },
  );
  if (!updated) throw ApiError.conflict('Booking state changed; please refresh');

  // Return inventory if previously approved
  if (wasApproved) {
    await Asset.updateOne({ _id: updated.asset }, { $inc: { availableQuantity: updated.quantity } });
  }

  audit.logAction({
    action: AUDIT_ACTIONS.BOOKING_CANCELLED,
    entity: 'Booking',
    entityId: updated._id,
    performedBy: requester._id,
    before: { status: fresh.status },
    after: { status: BOOKING_STATUS.CANCELLED, reason, returnedInventory: wasApproved },
    ipAddress: meta.ip,
    userAgent: meta.userAgent,
    requestId: meta.requestId,
  });

  return populateBooking(updated);
}

// ---------- issue ----------
async function issueBooking(id, { meta }) {
  const fresh = await Booking.findById(id);
  if (!fresh) throw ApiError.notFound('Booking not found');
  if (fresh.status !== BOOKING_STATUS.APPROVED) {
    throw ApiError.conflict('Only approved bookings can be issued', [
      { field: 'status', message: `Booking is ${fresh.status}` },
    ]);
  }

  const updated = await Booking.findOneAndUpdate(
    { _id: id, status: BOOKING_STATUS.APPROVED },
    {
      $set: {
        status: BOOKING_STATUS.ISSUED,
        issuedAt: new Date(),
        issuedBy: meta.performedBy,
      },
    },
    { new: true },
  );
  if (!updated) throw ApiError.conflict('Booking state changed; please refresh');

  audit.logAction({
    action: AUDIT_ACTIONS.BOOKING_ISSUED,
    entity: 'Booking',
    entityId: updated._id,
    performedBy: meta.performedBy,
    before: { status: BOOKING_STATUS.APPROVED },
    after: { status: BOOKING_STATUS.ISSUED, issuedBy: meta.performedBy },
    ipAddress: meta.ip,
    userAgent: meta.userAgent,
    requestId: meta.requestId,
  });

  await notifService.notify({
    recipient: updated.user,
    type: NOTIFICATION_TYPES.ASSET_ISSUED,
    title: 'Asset issued',
    message: `Your booking ${updated.bookingId} has been issued. Please return it by the end date.`,
    relatedBooking: updated._id,
    relatedAsset: updated.asset,
  });

  return populateBooking(updated);
}

// ---------- return ----------
async function returnBooking(id, { returnCondition, returnNotes, meta }) {
  const fresh = await Booking.findById(id);
  if (!fresh) throw ApiError.notFound('Booking not found');
  if (![BOOKING_STATUS.ISSUED, BOOKING_STATUS.APPROVED, BOOKING_STATUS.OVERDUE].includes(fresh.status)) {
    throw ApiError.conflict('Booking is not in an issuable/returnable state');
  }
  if (!returnCondition) {
    throw ApiError.validation([{ field: 'returnCondition', message: 'Return condition is required' }]);
  }

  // Atomic return: increment availableQuantity and flip status in one go
  const updated = await Booking.findOneAndUpdate(
    { _id: id, status: { $in: [BOOKING_STATUS.ISSUED, BOOKING_STATUS.APPROVED, BOOKING_STATUS.OVERDUE] } },
    {
      $set: {
        status: BOOKING_STATUS.RETURNED,
        returnedAt: new Date(),
        returnedTo: meta.performedBy,
        returnCondition,
        returnNotes: returnNotes || null,
      },
    },
    { new: true },
  );
  if (!updated) throw ApiError.conflict('Booking state changed; please refresh');

  await Asset.updateOne({ _id: updated.asset }, { $inc: { availableQuantity: updated.quantity } });

  // If return condition is damaged, mark asset.condition as 'poor'
  if (returnCondition === 'damaged') {
    await Asset.updateOne({ _id: updated.asset }, { $set: { condition: ASSET_CONDITION.POOR } });
  } else if (returnCondition === 'lost') {
    await Asset.updateOne({ _id: updated.asset }, { $inc: { totalQuantity: -updated.quantity } });
  }

  audit.logAction({
    action: AUDIT_ACTIONS.BOOKING_RETURNED,
    entity: 'Booking',
    entityId: updated._id,
    performedBy: meta.performedBy,
    before: { status: fresh.status },
    after: { status: BOOKING_STATUS.RETURNED, returnCondition },
    ipAddress: meta.ip,
    userAgent: meta.userAgent,
    requestId: meta.requestId,
  });

  return populateBooking(updated);
}

// ---------- extend ----------
async function extendBooking(id, { newEndDate, reason, requester, meta }) {
  const fresh = await Booking.findById(id);
  if (!fresh) throw ApiError.notFound('Booking not found');
  if (requester.role !== 'admin' && String(fresh.user) !== String(requester._id)) {
    throw ApiError.forbidden('You can only extend your own bookings');
  }
  if (![BOOKING_STATUS.APPROVED, BOOKING_STATUS.ISSUED].includes(fresh.status)) {
    throw ApiError.conflict('Only approved or issued bookings can be extended');
  }
  const newDate = new Date(newEndDate);
  if (!(newDate > fresh.endDate)) {
    throw ApiError.validation([{ field: 'newEndDate', message: 'newEndDate must be after current endDate' }]);
  }

  const updated = await Booking.findOneAndUpdate(
    { _id: id },
    { $set: { endDate: newDate, adminNotes: reason ? `Extended: ${reason}` : 'Extended' } },
    { new: true },
  );

  audit.logAction({
    action: AUDIT_ACTIONS.BOOKING_EXTENDED,
    entity: 'Booking',
    entityId: updated._id,
    performedBy: requester._id,
    before: { endDate: fresh.endDate },
    after: { endDate: newDate, reason },
    ipAddress: meta.ip,
    userAgent: meta.userAgent,
    requestId: meta.requestId,
  });

  return populateBooking(updated);
}

module.exports = {
  createBooking,
  listBookings,
  listMyBookings,
  getBooking,
  getActiveBookings,
  getOverdueBookings,
  approveBooking,
  rejectBooking,
  cancelBooking,
  issueBooking,
  returnBooking,
  extendBooking,
};
