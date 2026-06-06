'use strict';

const mongoose = require('mongoose');
const Asset = require('../models/Asset.model');
const Category = require('../models/Category.model');
const User = require('../models/User.model');
const Booking = require('../models/Booking.model');
const {
  BOOKING_STATUS,
  ACTIVE_BOOKING_STATUSES,
} = require('../constants/bookingStatus');

function dateNDaysAgo(n) {
  const d = new Date();
  d.setDate(d.getDate() - n);
  d.setHours(0, 0, 0, 0);
  return d;
}

function parseRange(query) {
  const from = query.from ? new Date(query.from) : dateNDaysAgo(30);
  const to = query.to ? new Date(query.to) : new Date();
  return { from, to };
}

async function getOverview() {
  const now = new Date();
  const [totalAssets, totalCategories, totalUsers, activeBookings, pendingApprovals, totalAvailableAgg] = await Promise.all([
    Asset.countDocuments({ isActive: true }),
    Category.countDocuments({ isActive: true }),
    User.countDocuments({ isActive: true }),
    Booking.countDocuments({ status: { $in: ACTIVE_BOOKING_STATUSES } }),
    Booking.countDocuments({ status: BOOKING_STATUS.PENDING }),
    Asset.aggregate([{ $match: { isActive: true } }, { $group: { _id: null, total: { $sum: '$availableQuantity' } } }]),
  ]);

  const overdueReturns = await Booking.countDocuments({
    status: { $in: [BOOKING_STATUS.APPROVED, BOOKING_STATUS.ISSUED] },
    endDate: { $lt: now },
    returnedAt: null,
  });

  return {
    totalAssets,
    totalCategories,
    totalUsers,
    activeBookings,
    pendingApprovals,
    overdueReturns,
    totalAvailableQty: (totalAvailableAgg[0] && totalAvailableAgg[0].total) || 0,
  };
}

async function getUtilization(query) {
  const { from, to } = parseRange(query);
  const match = {
    createdAt: { $gte: from, $lte: to },
    status: { $in: [BOOKING_STATUS.ISSUED, BOOKING_STATUS.RETURNED] },
  };
  if (query.category) {
    // Resolve assets in this category
    const assets = await Asset.find({ category: query.category }).select('_id').lean();
    match.asset = { $in: assets.map((a) => a._id) };
  }

  const data = await Booking.aggregate([
    { $match: match },
    {
      $group: {
        _id: '$asset',
        bookingDays: {
          $sum: {
            $divide: [
              { $subtract: [{ $ifNull: ['$returnedAt', to] }, '$startDate'] },
              86_400_000,
            ],
          },
        },
        totalQuantity: { $sum: '$quantity' },
      },
    },
    { $sort: { bookingDays: -1 } },
    { $limit: 50 },
  ]);

  const assetIds = data.map((d) => d._id);
  const assets = await Asset.find({ _id: { $in: assetIds } })
    .select('name assetTag totalQuantity category')
    .populate('category', 'name color')
    .lean();
  const byId = new Map(assets.map((a) => [String(a._id), a]));

  const totalDays = Math.max(1, Math.ceil((to - from) / 86_400_000));
  const byAsset = data.map((d) => {
    const a = byId.get(String(d._id));
    const days = Math.ceil(d.bookingDays);
    const utilizationRate = a ? Math.min(100, (days / (totalDays * a.totalQuantity)) * 100) : 0;
    return {
      assetId: d._id,
      name: a && a.name,
      assetTag: a && a.assetTag,
      totalQuantity: a && a.totalQuantity,
      bookedDays: days,
      utilizationRate: Number(utilizationRate.toFixed(2)),
    };
  });

  const overall = byAsset.length
    ? Number((byAsset.reduce((s, x) => s + x.utilizationRate, 0) / byAsset.length).toFixed(2))
    : 0;

  return { byAsset, overall, range: { from, to } };
}

async function getTopAssets(query) {
  const { from, to } = parseRange(query);
  const limit = Math.min(50, parseInt(query.limit, 10) || 10);
  const data = await Booking.aggregate([
    {
      $match: {
        createdAt: { $gte: from, $lte: to },
        status: { $in: [BOOKING_STATUS.APPROVED, BOOKING_STATUS.ISSUED, BOOKING_STATUS.RETURNED] },
      },
    },
    {
      $group: {
        _id: '$asset',
        requestCount: { $sum: 1 },
        totalDays: {
          $sum: {
            $divide: [
              { $subtract: [{ $ifNull: ['$returnedAt', '$endDate'] }, '$startDate'] },
              86_400_000,
            ],
          },
        },
      },
    },
    { $sort: { requestCount: -1 } },
    { $limit: limit },
  ]);

  const ids = data.map((d) => d._id);
  const assets = await Asset.find({ _id: { $in: ids } })
    .select('name assetTag category imageUrl')
    .populate('category', 'name color')
    .lean();
  const byId = new Map(assets.map((a) => [String(a._id), a]));

  return {
    assets: data.map((d) => ({
      asset: byId.get(String(d._id)) || { _id: d._id },
      requestCount: d.requestCount,
      totalDays: Math.ceil(d.totalDays),
    })),
  };
}

async function getCategoryDistribution() {
  const data = await Asset.aggregate([
    { $match: { isActive: true } },
    { $group: { _id: '$category', count: { $sum: 1 }, totalQty: { $sum: '$totalQuantity' } } },
    { $sort: { count: -1 } },
  ]);
  const total = data.reduce((s, d) => s + d.count, 0) || 1;
  const cats = await Category.find({ _id: { $in: data.map((d) => d._id) } }).select('name slug color icon').lean();
  const byId = new Map(cats.map((c) => [String(c._id), c]));
  return {
    categories: data.map((d) => {
      const c = byId.get(String(d._id)) || {};
      return {
        category: c,
        count: d.count,
        totalQty: d.totalQty,
        percentage: Number(((d.count / total) * 100).toFixed(2)),
      };
    }),
  };
}

async function getBookingTrends(query) {
  const rangeMap = { '7d': 7, '30d': 30, '90d': 90, '1y': 365 };
  const days = rangeMap[query.range] || 30;
  const groupBy = ['day', 'week', 'month'].includes(query.groupBy) ? query.groupBy : 'day';
  const from = dateNDaysAgo(days);
  const to = new Date();

  const dateFormat = { day: '%Y-%m-%d', week: '%G-W%V', month: '%Y-%m' }[groupBy];

  const data = await Booking.aggregate([
    { $match: { createdAt: { $gte: from, $lte: to } } },
    {
      $group: {
        _id: { date: { $dateToString: { format: dateFormat, date: '$createdAt' } } },
        created: { $sum: 1 },
        approved: { $sum: { $cond: [{ $in: ['$status', [BOOKING_STATUS.APPROVED, BOOKING_STATUS.ISSUED, BOOKING_STATUS.RETURNED]] }, 1, 0] } },
        rejected: { $sum: { $cond: [{ $eq: ['$status', BOOKING_STATUS.REJECTED] }, 1, 0] } },
        returned: { $sum: { $cond: [{ $eq: ['$status', BOOKING_STATUS.RETURNED] }, 1, 0] } },
      },
    },
    { $sort: { '_id.date': 1 } },
  ]);

  return {
    range: query.range || '30d',
    groupBy,
    series: data.map((d) => ({ date: d._id.date, ...d, _id: undefined })),
  };
}

async function getUserActivity(query) {
  const { from, to } = parseRange(query);
  const limit = Math.min(50, parseInt(query.limit, 10) || 10);
  const data = await Booking.aggregate([
    { $match: { createdAt: { $gte: from, $lte: to } } },
    {
      $group: {
        _id: '$user',
        totalBookings: { $sum: 1 },
        approved: { $sum: { $cond: [{ $in: ['$status', [BOOKING_STATUS.APPROVED, BOOKING_STATUS.ISSUED, BOOKING_STATUS.RETURNED]] }, 1, 0] } },
        rejected: { $sum: { $cond: [{ $eq: ['$status', BOOKING_STATUS.REJECTED] }, 1, 0] } },
      },
    },
    { $sort: { totalBookings: -1 } },
    { $limit: limit },
  ]);

  const ids = data.map((d) => d._id);
  const users = await User.find({ _id: { $in: ids } })
    .select('name email department avatar role')
    .lean();
  const byId = new Map(users.map((u) => [String(u._id), u]));

  return {
    users: data.map((d) => {
      const u = byId.get(String(d._id)) || { _id: d._id };
      const approvalRate = d.totalBookings ? (d.approved / d.totalBookings) * 100 : 0;
      return {
        user: u,
        totalBookings: d.totalBookings,
        approved: d.approved,
        rejected: d.rejected,
        approvalRate: Number(approvalRate.toFixed(2)),
      };
    }),
  };
}

module.exports = {
  getOverview,
  getUtilization,
  getTopAssets,
  getCategoryDistribution,
  getBookingTrends,
  getUserActivity,
};
