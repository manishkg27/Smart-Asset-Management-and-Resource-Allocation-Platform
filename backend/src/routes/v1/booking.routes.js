'use strict';

const express = require('express');
const router = express.Router();

const ctrl = require('../../controllers/booking.controller');
const validate = require('../../middlewares/validate');
const { verifyJWT, restrictTo } = require('../../middlewares/auth');
const {
  createBookingSchema,
  listBookingsSchema,
  myBookingsSchema,
  idParamSchema,
  approveSchema,
  rejectSchema,
  cancelSchema,
  issueSchema,
  returnSchema,
  extendSchema,
} = require('../../validators/booking.validator');

router.use(verifyJWT);

// Self endpoints
router.post('/', validate(createBookingSchema), ctrl.createBooking);
router.get('/my', validate(myBookingsSchema), ctrl.myBookings);

// Admin shortcuts
router.get('/active', restrictTo('admin'), ctrl.activeBookings);
router.get('/overdue', restrictTo('admin'), ctrl.overdueBookings);
router.get('/', restrictTo('admin'), validate(listBookingsSchema), ctrl.listBookings);

// Admin actions
router.patch('/:id/approve', restrictTo('admin'), validate(approveSchema), ctrl.approve);
router.patch('/:id/reject', restrictTo('admin'), validate(rejectSchema), ctrl.reject);
router.patch('/:id/issue', restrictTo('admin'), validate(issueSchema), ctrl.issue);
router.patch('/:id/return', restrictTo('admin'), validate(returnSchema), ctrl.returnBooking);

// Owner or admin
router.patch('/:id/cancel', validate(cancelSchema), ctrl.cancel);
router.patch('/:id/extend', validate(extendSchema), ctrl.extend);

router.get('/:id', validate(idParamSchema), ctrl.getBooking);

module.exports = router;
