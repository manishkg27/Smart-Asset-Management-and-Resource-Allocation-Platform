'use strict';

const express = require('express');
const router = express.Router();

// Mount all v1 modules
router.use('/auth', require('./auth.routes'));
router.use('/users', require('./user.routes'));
router.use('/categories', require('./category.routes'));
router.use('/assets', require('./asset.routes'));
router.use('/bookings', require('./booking.routes'));
router.use('/notifications', require('./notification.routes'));
router.use('/analytics', require('./analytics.routes'));
router.use('/audit-logs', require('./audit.routes'));

router.get('/', (req, res) => {
  res.json({
    success: true,
    message: 'Smart Asset Platform API v1',
    data: {
      version: '1.0.0',
      modules: ['auth', 'users', 'categories', 'assets', 'bookings', 'notifications', 'analytics', 'audit-logs'],
    },
  });
});

module.exports = router;
