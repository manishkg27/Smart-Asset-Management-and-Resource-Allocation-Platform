'use strict';

const express = require('express');
const router = express.Router();

const ctrl = require('../../controllers/category.controller');
const validate = require('../../middlewares/validate');
const { verifyJWT, restrictTo } = require('../../middlewares/auth');
const {
  createCategorySchema,
  updateCategorySchema,
  idParamSchema,
} = require('../../validators/category.validator');

router.get('/', verifyJWT, ctrl.listCategories);
router.get('/:id', verifyJWT, validate(idParamSchema), ctrl.getCategory);

router.post('/', verifyJWT, restrictTo('admin'), validate(createCategorySchema), ctrl.createCategory);
router.patch('/:id', verifyJWT, restrictTo('admin'), validate(updateCategorySchema), ctrl.updateCategory);
router.delete('/:id', verifyJWT, restrictTo('admin'), validate(idParamSchema), ctrl.deleteCategory);

module.exports = router;
