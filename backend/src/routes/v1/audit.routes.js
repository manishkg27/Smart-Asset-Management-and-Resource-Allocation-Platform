'use strict';

const express = require('express');
const router = express.Router();

const ctrl = require('../../controllers/audit.controller');
const validate = require('../../middlewares/validate');
const { verifyJWT, restrictTo } = require('../../middlewares/auth');
const { listAuditSchema, exportSchema, idParamSchema } = require('../../validators/audit.validator');

router.use(verifyJWT, restrictTo('admin'));

router.get('/', validate(listAuditSchema), ctrl.list);
router.get('/export', validate(exportSchema), ctrl.exportLogs);
router.get('/:id', validate(idParamSchema), ctrl.getById);

module.exports = router;
