'use strict';

const Category = require('../models/Category.model');
const Asset = require('../models/Asset.model');
const { ApiError } = require('../utils/ApiError');
const { AUDIT_ACTIONS } = require('../constants/auditActions');
const audit = require('./audit.service');

function publicCategory(cat) {
  return typeof cat.toObject === 'function' ? cat.toObject() : cat;
}

async function listCategories() {
  const categories = await Category.find({ isActive: true }).sort({ name: 1 });
  return categories.map(publicCategory);
}

async function getCategory(id) {
  const category = await Category.findById(id);
  if (!category) throw ApiError.notFound('Category not found');
  const assetCount = await Asset.countDocuments({ category: id, isActive: true });
  return { category: publicCategory(category), assetCount };
}

async function createCategory({ name, description, icon, color }, meta) {
  try {
    const cat = await Category.create({ name, description, icon, color, createdBy: meta.performedBy });
    audit.logAction({
      action: AUDIT_ACTIONS.CATEGORY_CREATED,
      entity: 'Category',
      entityId: cat._id,
      performedBy: meta.performedBy,
      after: { name: cat.name, slug: cat.slug },
      ipAddress: meta.ip,
      userAgent: meta.userAgent,
      requestId: meta.requestId,
    });
    return publicCategory(cat);
  } catch (err) {
    if (err && err.code === 11000) {
      throw ApiError.conflict('Category with this name already exists', [
        { field: 'name', message: 'Name must be unique' },
      ]);
    }
    throw err;
  }
}

async function updateCategory(id, updates, meta) {
  const before = await Category.findById(id).lean();
  if (!before) throw ApiError.notFound('Category not found');
  const allowed = ['name', 'description', 'icon', 'color', 'isActive'];
  const $set = {};
  for (const k of allowed) if (k in updates) $set[k] = updates[k];
  const cat = await Category.findByIdAndUpdate(id, { $set }, { new: true, runValidators: true });
  audit.logAction({
    action: AUDIT_ACTIONS.CATEGORY_UPDATED,
    entity: 'Category',
    entityId: cat._id,
    performedBy: meta.performedBy,
    before,
    after: { name: cat.name, isActive: cat.isActive },
    ipAddress: meta.ip,
    userAgent: meta.userAgent,
    requestId: meta.requestId,
  });
  return publicCategory(cat);
}

async function deleteCategory(id, meta) {
  const cat = await Category.findById(id);
  if (!cat) throw ApiError.notFound('Category not found');

  const assetCount = await Asset.countDocuments({ category: id, isActive: true });
  if (assetCount > 0) {
    throw ApiError.conflict('Cannot delete category with active assets', [
      { field: 'category', message: `${assetCount} asset(s) are still using this category` },
    ]);
  }

  await Category.findByIdAndUpdate(id, { $set: { isActive: false } });
  audit.logAction({
    action: AUDIT_ACTIONS.CATEGORY_DELETED,
    entity: 'Category',
    entityId: cat._id,
    performedBy: meta.performedBy,
    before: { name: cat.name },
    ipAddress: meta.ip,
    userAgent: meta.userAgent,
    requestId: meta.requestId,
  });
  return true;
}

module.exports = {
  listCategories,
  getCategory,
  createCategory,
  updateCategory,
  deleteCategory,
};
