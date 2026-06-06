'use strict';

const Asset = require('../models/Asset.model');
const Booking = require('../models/Booking.model');
const Category = require('../models/Category.model');
const { ApiError } = require('../utils/ApiError');
const { parsePagination, buildPaginationMeta } = require('../utils/pagination');
const { ACTIVE_BOOKING_STATUSES, BOOKING_STATUS } = require('../constants/bookingStatus');
const { ASSET_STATUS } = require('../constants/assetStatus');
const { AUDIT_ACTIONS } = require('../constants/auditActions');
const audit = require('./audit.service');
const qrService = require('./qr.service');

function publicAsset(a) {
  const obj = typeof a.toObject === 'function' ? a.toObject() : a;
  if (obj.specifications instanceof Map) {
    obj.specifications = Object.fromEntries(obj.specifications);
  }
  return obj;
}

async function listAssets(query) {
  const { page, limit, skip, sort } = parsePagination(query);
  const filter = { isActive: true };
  if (query.search) {
    filter.$text = { $search: query.search };
  }
  if (query.category) filter.category = query.category;
  if (query.status) filter.status = query.status;
  if (query.condition) filter.condition = query.condition;
  if (typeof query.minQty !== 'undefined') {
    const min = parseInt(query.minQty, 10);
    if (!Number.isNaN(min)) filter.availableQuantity = { $gte: min };
  }

  const [assets, total] = await Promise.all([
    Asset.find(filter).sort(sort).skip(skip).limit(limit).populate('category', 'name slug color icon'),
    Asset.countDocuments(filter),
  ]);

  return {
    assets: assets.map(publicAsset),
    pagination: buildPaginationMeta({ page, limit, total }),
  };
}

async function getAsset(id) {
  const asset = await Asset.findById(id).populate('category', 'name slug color icon');
  if (!asset || !asset.isActive) throw ApiError.notFound('Asset not found');

  const upcomingBookings = await Booking.find({
    asset: id,
    status: { $in: ACTIVE_BOOKING_STATUSES },
    endDate: { $gte: new Date() },
  })
    .sort({ startDate: 1 })
    .limit(10)
    .populate('user', 'name email department');

  return { asset: publicAsset(asset), upcomingBookings };
}

async function generateUniqueAssetTag(category) {
  const cat = await Category.findById(category).lean();
  const prefix = (cat && cat.slug ? cat.slug : 'AST').toUpperCase().slice(0, 5).replace(/[^A-Z0-9]/g, 'X');
  for (let attempt = 0; attempt < 10; attempt += 1) {
    const num = Math.floor(100 + Math.random() * 9900); // 100-9999
    const tag = `${prefix}-${num}`;
    // eslint-disable-next-line no-await-in-loop
    const exists = await Asset.findOne({ assetTag: tag }).lean();
    if (!exists) return tag;
  }
  throw new Error('Failed to generate unique asset tag');
}

async function createAsset(payload, meta) {
  const cat = await Category.findById(payload.category).lean();
  if (!cat) throw ApiError.badRequest('Invalid category', [{ field: 'category', message: 'Category not found' }]);

  const assetTag = payload.assetTag || (await generateUniqueAssetTag(payload.category));

  const asset = await Asset.create({
    name: payload.name,
    assetTag,
    category: payload.category,
    description: payload.description,
    totalQuantity: payload.totalQuantity,
    availableQuantity: payload.availableQuantity ?? payload.totalQuantity,
    status: payload.status || ASSET_STATUS.AVAILABLE,
    condition: payload.condition,
    location: payload.location,
    imageUrl: payload.imageUrl,
    specifications: payload.specifications
      ? new Map(Object.entries(payload.specifications))
      : undefined,
    createdBy: meta.performedBy,
  });

  const qr = await qrService.generateQR(asset.assetTag, asset._id);
  asset.qrCodeDataUrl = qr;
  await asset.save();

  audit.logAction({
    action: AUDIT_ACTIONS.ASSET_CREATED,
    entity: 'Asset',
    entityId: asset._id,
    performedBy: meta.performedBy,
    after: { name: asset.name, assetTag: asset.assetTag, totalQuantity: asset.totalQuantity },
    ipAddress: meta.ip,
    userAgent: meta.userAgent,
    requestId: meta.requestId,
  });

  return (await Asset.findById(asset._id).populate('category', 'name slug color icon'));
}

async function updateAsset(id, updates, meta) {
  const before = await Asset.findById(id).lean();
  if (!before) throw ApiError.notFound('Asset not found');

  // totalQuantity cannot drop below active issued count
  if (typeof updates.totalQuantity === 'number') {
    const issuedCount = await Booking.countDocuments({
      asset: id,
      status: { $in: [BOOKING_STATUS.APPROVED, BOOKING_STATUS.ISSUED] },
    });
    if (updates.totalQuantity < issuedCount) {
      throw ApiError.conflict(
        `Cannot reduce totalQuantity below ${issuedCount} (active bookings)`,
        [{ field: 'totalQuantity', message: `Must be >= ${issuedCount} due to active bookings` }],
      );
    }
    // keep availableQuantity in valid range
    if (typeof updates.availableQuantity !== 'number') {
      const reserved = before.totalQuantity - before.availableQuantity;
      updates.availableQuantity = Math.max(0, updates.totalQuantity - reserved);
    }
  }

  const allowed = ['name', 'description', 'totalQuantity', 'availableQuantity', 'status', 'condition', 'location', 'imageUrl', 'specifications', 'isActive'];
  const $set = {};
  for (const k of allowed) if (k in updates) $set[k] = updates[k];
  if ($set.specifications && typeof $set.specifications === 'object' && !($set.specifications instanceof Map)) {
    $set.specifications = new Map(Object.entries($set.specifications));
  }

  const asset = await Asset.findByIdAndUpdate(id, { $set }, { new: true, runValidators: true })
    .populate('category', 'name slug color icon');

  // Regenerate QR if tag/url-affecting fields changed
  const qrChanged = updates.assetTag && updates.assetTag !== before.assetTag;
  if (qrChanged) {
    const qr = await qrService.generateQR(asset.assetTag, asset._id);
    asset.qrCodeDataUrl = qr;
    await asset.save();
  }

  audit.logAction({
    action: AUDIT_ACTIONS.ASSET_UPDATED,
    entity: 'Asset',
    entityId: asset._id,
    performedBy: meta.performedBy,
    before,
    after: { name: asset.name, totalQuantity: asset.totalQuantity, availableQuantity: asset.availableQuantity },
    ipAddress: meta.ip,
    userAgent: meta.userAgent,
    requestId: meta.requestId,
  });

  return asset;
}

async function deleteAsset(id, meta) {
  const asset = await Asset.findById(id);
  if (!asset) throw ApiError.notFound('Asset not found');

  const active = await Booking.countDocuments({ asset: id, status: { $in: ACTIVE_BOOKING_STATUSES } });
  if (active > 0) {
    throw ApiError.conflict('Cannot delete asset with active bookings', [
      { field: 'asset', message: `${active} active booking(s) reference this asset` },
    ]);
  }

  asset.isActive = false;
  await asset.save();

  audit.logAction({
    action: AUDIT_ACTIONS.ASSET_DELETED,
    entity: 'Asset',
    entityId: asset._id,
    performedBy: meta.performedBy,
    before: { name: asset.name, isActive: true },
    after: { isActive: false },
    ipAddress: meta.ip,
    userAgent: meta.userAgent,
    requestId: meta.requestId,
  });
  return true;
}

async function changeStatus(id, status, reason, meta) {
  const before = await Asset.findById(id).lean();
  if (!before) throw ApiError.notFound('Asset not found');
  const asset = await Asset.findByIdAndUpdate(id, { $set: { status } }, { new: true });
  audit.logAction({
    action: AUDIT_ACTIONS.ASSET_STATUS_CHANGED,
    entity: 'Asset',
    entityId: asset._id,
    performedBy: meta.performedBy,
    before: { status: before.status },
    after: { status: asset.status, reason },
    ipAddress: meta.ip,
    userAgent: meta.userAgent,
    requestId: meta.requestId,
  });
  return asset;
}

async function getOrRegenerateQR(id, meta) {
  const asset = await Asset.findById(id);
  if (!asset) throw ApiError.notFound('Asset not found');
  if (!asset.qrCodeDataUrl) {
    const qr = await qrService.generateQR(asset.assetTag, asset._id);
    asset.qrCodeDataUrl = qr;
    await asset.save();
    audit.logAction({
      action: AUDIT_ACTIONS.ASSET_QR_REGENERATED,
      entity: 'Asset',
      entityId: asset._id,
      performedBy: meta.performedBy,
      ipAddress: meta.ip,
      userAgent: meta.userAgent,
      requestId: meta.requestId,
    });
  }
  return { qrCodeDataUrl: asset.qrCodeDataUrl, assetTag: asset.assetTag };
}

async function checkAvailability(id, { startDate, endDate, quantity }) {
  const asset = await Asset.findById(id);
  if (!asset || !asset.isActive) throw ApiError.notFound('Asset not found');
  if (asset.status !== ASSET_STATUS.AVAILABLE) {
    return {
      available: false,
      availableQty: asset.availableQuantity,
      conflicts: [],
      reason: `Asset is ${asset.status}`,
    };
  }

  // Overlapping active bookings in date range
  const conflicts = await Booking.find({
    asset: id,
    status: { $in: ACTIVE_BOOKING_STATUSES },
    startDate: { $lt: endDate },
    endDate: { $gt: startDate },
  })
    .select('bookingId startDate endDate quantity user status')
    .populate('user', 'name email');

  // For MVP we use availableQuantity as the ceiling; per-day allocation is a Phase-2 enhancement.
  const available = asset.availableQuantity >= quantity && conflicts.length === 0;
  return { available, availableQty: asset.availableQuantity, conflicts };
}

module.exports = {
  listAssets,
  getAsset,
  createAsset,
  updateAsset,
  deleteAsset,
  changeStatus,
  getOrRegenerateQR,
  checkAvailability,
  publicAsset,
};
