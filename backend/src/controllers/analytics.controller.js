'use strict';

const ApiResponse = require('../utils/ApiResponse');
const catchAsync = require('../utils/catchAsync');
const service = require('../services/analytics.service');

const overview = catchAsync(async (req, res) => {
  const data = await service.getOverview();
  return ApiResponse.ok(res, data, 'Analytics overview');
});

const utilization = catchAsync(async (req, res) => {
  const data = await service.getUtilization(req.validatedQuery || req.query);
  return ApiResponse.ok(res, data, 'Asset utilization');
});

const topAssets = catchAsync(async (req, res) => {
  const data = await service.getTopAssets(req.validatedQuery || req.query);
  return ApiResponse.ok(res, data, 'Top assets');
});

const categoryDistribution = catchAsync(async (req, res) => {
  const data = await service.getCategoryDistribution();
  return ApiResponse.ok(res, data, 'Category distribution');
});

const bookingTrends = catchAsync(async (req, res) => {
  const data = await service.getBookingTrends(req.validatedQuery || req.query);
  return ApiResponse.ok(res, data, 'Booking trends');
});

const userActivity = catchAsync(async (req, res) => {
  const data = await service.getUserActivity(req.validatedQuery || req.query);
  return ApiResponse.ok(res, data, 'User activity');
});

module.exports = { overview, utilization, topAssets, categoryDistribution, bookingTrends, userActivity };
