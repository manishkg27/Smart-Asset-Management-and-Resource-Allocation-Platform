'use strict';

const ApiResponse = require('../utils/ApiResponse');
const catchAsync = require('../utils/catchAsync');
const categoryService = require('../services/category.service');

function meta(req) {
  return {
    performedBy: req.user._id,
    ip: req.ip,
    userAgent: req.get('User-Agent') || null,
    requestId: req.requestId,
  };
}

const listCategories = catchAsync(async (req, res) => {
  const categories = await categoryService.listCategories();
  return ApiResponse.ok(res, { categories }, 'Categories fetched');
});

const getCategory = catchAsync(async (req, res) => {
  const result = await categoryService.getCategory(req.params.id);
  return ApiResponse.ok(res, result, 'Category fetched');
});

const createCategory = catchAsync(async (req, res) => {
  const category = await categoryService.createCategory(req.body, meta(req));
  return ApiResponse.created(res, { category }, 'Category created');
});

const updateCategory = catchAsync(async (req, res) => {
  const category = await categoryService.updateCategory(req.params.id, req.body, meta(req));
  return ApiResponse.ok(res, { category }, 'Category updated');
});

const deleteCategory = catchAsync(async (req, res) => {
  await categoryService.deleteCategory(req.params.id, meta(req));
  return ApiResponse.ok(res, { success: true }, 'Category deleted');
});

module.exports = {
  listCategories,
  getCategory,
  createCategory,
  updateCategory,
  deleteCategory,
};
