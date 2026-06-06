'use strict';

const AuditLog = require('../models/AuditLog.model');
const ApiResponse = require('../utils/ApiResponse');
const catchAsync = require('../utils/catchAsync');
const { ApiError } = require('../utils/ApiError');
const { parsePagination, buildPaginationMeta } = require('../utils/pagination');
const { objectIdSchema } = require('../validators/user.validator');

function buildFilter(query) {
  const filter = {};
  if (query.action) filter.action = query.action;
  if (query.entity) filter.entity = query.entity;
  if (query.entityId && objectIdSchema.safeParse(query.entityId).success) {
    filter.entityId = query.entityId;
  }
  if (query.performedBy && objectIdSchema.safeParse(query.performedBy).success) {
    filter.performedBy = query.performedBy;
  }
  if (query.from || query.to) {
    filter.createdAt = {};
    if (query.from) filter.createdAt.$gte = new Date(query.from);
    if (query.to) filter.createdAt.$lte = new Date(query.to);
  }
  return filter;
}

const list = catchAsync(async (req, res) => {
  const { page, limit, skip, sort } = parsePagination(req.validatedQuery || req.query);
  const filter = buildFilter(req.query);

  const [logs, total] = await Promise.all([
    AuditLog.find(filter)
      .sort(sort)
      .skip(skip)
      .limit(limit)
      .populate('performedBy', 'name email role'),
    AuditLog.countDocuments(filter),
  ]);

  return ApiResponse.ok(res, { logs, pagination: buildPaginationMeta({ page, limit, total }) }, 'Audit logs fetched', undefined);
});

const getById = catchAsync(async (req, res) => {
  const log = await AuditLog.findById(req.params.id).populate('performedBy', 'name email role');
  if (!log) throw ApiError.notFound('Audit log not found');
  return ApiResponse.ok(res, { log }, 'Audit log fetched');
});

const exportLogs = catchAsync(async (req, res) => {
  // Phase-2: implement CSV/JSON export
  return ApiResponse.ok(res, { success: true }, 'Export endpoint placeholder (Phase-2)');
});

module.exports = { list, getById, exportLogs };
