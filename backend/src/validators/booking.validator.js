'use strict';

const { z } = require('zod');
const { objectIdSchema } = require('./user.validator');
const { BOOKING_STATUS_VALUES } = require('../constants/bookingStatus');
const { RETURN_CONDITION_VALUES } = require('../constants/assetCondition');

const createBookingSchema = z.object({
  body: z.object({
    assetId: objectIdSchema,
    quantity: z.coerce.number().int().min(1).max(1000),
    startDate: z.coerce.date(),
    endDate: z.coerce.date(),
    purpose: z.string().trim().min(3).max(500),
  }).refine((b) => new Date(b.endDate) > new Date(b.startDate), {
    message: 'endDate must be after startDate',
    path: ['endDate'],
  }),
});

const listBookingsSchema = z.object({
  query: z.object({
    status: z.enum(BOOKING_STATUS_VALUES).optional(),
    user: objectIdSchema.optional(),
    asset: objectIdSchema.optional(),
    from: z.coerce.date().optional(),
    to: z.coerce.date().optional(),
    page: z.coerce.number().int().positive().optional(),
    limit: z.coerce.number().int().positive().max(100).optional(),
    sort: z.string().trim().max(60).optional(),
  }),
});

const myBookingsSchema = z.object({
  query: z.object({
    status: z.enum(BOOKING_STATUS_VALUES).optional(),
    from: z.coerce.date().optional(),
    to: z.coerce.date().optional(),
    page: z.coerce.number().int().positive().optional(),
    limit: z.coerce.number().int().positive().max(100).optional(),
  }),
});

const idParamSchema = z.object({ params: z.object({ id: objectIdSchema }) });

const approveSchema = z.object({
  params: z.object({ id: objectIdSchema }),
  body: z.object({
    adminNotes: z.string().trim().max(500).optional(),
  }),
});

const rejectSchema = z.object({
  params: z.object({ id: objectIdSchema }),
  body: z.object({
    rejectionReason: z.string().trim().min(3).max(500),
  }),
});

const cancelSchema = z.object({
  params: z.object({ id: objectIdSchema }),
  body: z.object({
    reason: z.string().trim().max(500).optional(),
  }),
});

const issueSchema = z.object({
  params: z.object({ id: objectIdSchema }),
  body: z.object({}).optional(),
});

const returnSchema = z.object({
  params: z.object({ id: objectIdSchema }),
  body: z.object({
    returnCondition: z.enum(RETURN_CONDITION_VALUES),
    returnNotes: z.string().trim().max(500).optional(),
  }),
});

const extendSchema = z.object({
  params: z.object({ id: objectIdSchema }),
  body: z.object({
    newEndDate: z.coerce.date(),
    reason: z.string().trim().max(500).optional(),
  }),
});

module.exports = {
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
};
