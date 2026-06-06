'use strict';

const ApiResponse = require('../utils/ApiResponse');
const catchAsync = require('../utils/catchAsync');
const assetService = require('../services/asset.service');

function meta(req) {
  return {
    performedBy: req.user._id,
    ip: req.ip,
    userAgent: req.get('User-Agent') || null,
    requestId: req.requestId,
  };
}

const listAssets = catchAsync(async (req, res) => {
  const result = await assetService.listAssets(req.validatedQuery || req.query);
  return ApiResponse.ok(res, result, 'Assets fetched', result.pagination);
});

const getAsset = catchAsync(async (req, res) => {
  const result = await assetService.getAsset(req.params.id);
  return ApiResponse.ok(res, result, 'Asset fetched');
});

const createAsset = catchAsync(async (req, res) => {
  const asset = await assetService.createAsset(req.body, meta(req));
  return ApiResponse.created(res, { asset }, 'Asset created');
});

const updateAsset = catchAsync(async (req, res) => {
  const asset = await assetService.updateAsset(req.params.id, req.body, meta(req));
  return ApiResponse.ok(res, { asset }, 'Asset updated');
});

const deleteAsset = catchAsync(async (req, res) => {
  await assetService.deleteAsset(req.params.id, meta(req));
  return ApiResponse.ok(res, { success: true }, 'Asset deleted');
});

const changeStatus = catchAsync(async (req, res) => {
  const asset = await assetService.changeStatus(req.params.id, req.body.status, req.body.reason, meta(req));
  return ApiResponse.ok(res, { asset }, 'Asset status updated');
});

const getQR = catchAsync(async (req, res) => {
  const result = await assetService.getOrRegenerateQR(req.params.id, meta(req));
  return ApiResponse.ok(res, result, 'QR code');
});

const availability = catchAsync(async (req, res) => {
  const q = req.validatedQuery || req.query;
  const result = await assetService.checkAvailability(req.params.id, {
    startDate: new Date(q.startDate),
    endDate: new Date(q.endDate),
    quantity: q.qty,
  });
  return ApiResponse.ok(res, result, 'Availability checked');
});

module.exports = {
  listAssets,
  getAsset,
  createAsset,
  updateAsset,
  deleteAsset,
  changeStatus,
  getQR,
  availability,
};
