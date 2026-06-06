'use strict';

const express = require('express');
const router = express.Router();

const ctrl = require('../../controllers/asset.controller');
const validate = require('../../middlewares/validate');
const { verifyJWT, restrictTo } = require('../../middlewares/auth');
const {
  listAssetsSchema,
  createAssetSchema,
  updateAssetSchema,
  idParamSchema,
  changeStatusSchema,
  availabilitySchema,
} = require('../../validators/asset.validator');

router.get('/', verifyJWT, validate(listAssetsSchema), ctrl.listAssets);
router.get('/:id', verifyJWT, validate(idParamSchema), ctrl.getAsset);
router.get('/:id/availability', verifyJWT, validate(availabilitySchema), ctrl.availability);
router.get('/:id/qrcode', verifyJWT, restrictTo('admin'), validate(idParamSchema), ctrl.getQR);

router.post('/', verifyJWT, restrictTo('admin'), validate(createAssetSchema), ctrl.createAsset);
router.patch('/:id', verifyJWT, restrictTo('admin'), validate(updateAssetSchema), ctrl.updateAsset);
router.patch('/:id/status', verifyJWT, restrictTo('admin'), validate(changeStatusSchema), ctrl.changeStatus);
router.delete('/:id', verifyJWT, restrictTo('admin'), validate(idParamSchema), ctrl.deleteAsset);

module.exports = router;
