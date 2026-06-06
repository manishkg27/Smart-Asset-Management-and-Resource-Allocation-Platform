'use strict';

const express = require('express');
const router = express.Router();

const ctrl = require('../../controllers/analytics.controller');
const { verifyJWT, restrictTo } = require('../../middlewares/auth');

router.use(verifyJWT, restrictTo('admin'));

router.get('/overview', ctrl.overview);
router.get('/utilization', ctrl.utilization);
router.get('/top-assets', ctrl.topAssets);
router.get('/category-distribution', ctrl.categoryDistribution);
router.get('/booking-trends', ctrl.bookingTrends);
router.get('/user-activity', ctrl.userActivity);

module.exports = router;
