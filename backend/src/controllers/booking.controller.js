'use strict';

const ApiResponse = require('../utils/ApiResponse');
const catchAsync = require('../utils/catchAsync');
const service = require('../services/booking.service');

function meta(req) {
  return {
    performedBy: req.user._id,
    ip: req.ip,
    userAgent: req.get('User-Agent') || null,
    requestId: req.requestId,
  };
}

const createBooking = catchAsync(async (req, res) => {
  const booking = await service.createBooking({
    userId: req.user._id,
    assetId: req.body.assetId,
    quantity: req.body.quantity,
    startDate: req.body.startDate,
    endDate: req.body.endDate,
    purpose: req.body.purpose,
    meta: meta(req),
  });
  return ApiResponse.created(res, { booking }, 'Booking created (pending approval)');
});

const listBookings = catchAsync(async (req, res) => {
  const result = await service.listBookings(req.validatedQuery || req.query);
  return ApiResponse.ok(res, result, 'Bookings fetched', result.pagination);
});

const myBookings = catchAsync(async (req, res) => {
  const result = await service.listMyBookings(req.user._id, req.validatedQuery || req.query);
  return ApiResponse.ok(res, result, 'My bookings fetched', result.pagination);
});

const getBooking = catchAsync(async (req, res) => {
  const result = await service.getBooking(req.params.id, req.user);
  return ApiResponse.ok(res, result, 'Booking fetched');
});

const activeBookings = catchAsync(async (req, res) => {
  const bookings = await service.getActiveBookings();
  return ApiResponse.ok(res, { bookings }, 'Active bookings fetched');
});

const overdueBookings = catchAsync(async (req, res) => {
  const bookings = await service.getOverdueBookings();
  return ApiResponse.ok(res, { bookings }, 'Overdue bookings fetched');
});

const approve = catchAsync(async (req, res) => {
  const booking = await service.approveBooking(req.params.id, {
    adminNotes: req.body.adminNotes,
    meta: meta(req),
  });
  return ApiResponse.ok(res, { booking }, 'Booking approved');
});

const reject = catchAsync(async (req, res) => {
  const booking = await service.rejectBooking(req.params.id, {
    rejectionReason: req.body.rejectionReason,
    meta: meta(req),
  });
  return ApiResponse.ok(res, { booking }, 'Booking rejected');
});

const cancel = catchAsync(async (req, res) => {
  const booking = await service.cancelBooking(req.params.id, {
    reason: req.body.reason,
    requester: req.user,
    meta: meta(req),
  });
  return ApiResponse.ok(res, { booking }, 'Booking cancelled');
});

const issue = catchAsync(async (req, res) => {
  const booking = await service.issueBooking(req.params.id, { meta: meta(req) });
  return ApiResponse.ok(res, { booking }, 'Asset issued');
});

const returnBooking = catchAsync(async (req, res) => {
  const booking = await service.returnBooking(req.params.id, {
    returnCondition: req.body.returnCondition,
    returnNotes: req.body.returnNotes,
    meta: meta(req),
  });
  return ApiResponse.ok(res, { booking }, 'Booking returned');
});

const extend = catchAsync(async (req, res) => {
  const booking = await service.extendBooking(req.params.id, {
    newEndDate: req.body.newEndDate,
    reason: req.body.reason,
    requester: req.user,
    meta: meta(req),
  });
  return ApiResponse.ok(res, { booking }, 'Booking extended');
});

module.exports = {
  createBooking,
  listBookings,
  myBookings,
  getBooking,
  activeBookings,
  overdueBookings,
  approve,
  reject,
  cancel,
  issue,
  returnBooking,
  extend,
};
