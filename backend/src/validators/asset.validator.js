'use strict';

const { z } = require('zod');
const { objectIdSchema } = require('./user.validator');
const { ASSET_STATUS_VALUES } = require('../constants/assetStatus');
const { ASSET_CONDITION_VALUES } = require('../constants/assetCondition');

const listAssetsSchema = z.object({
  query: z.object({
    search: z.string().trim().max(120).optional(),
    category: objectIdSchema.optional(),
    status: z.enum(ASSET_STATUS_VALUES).optional(),
    condition: z.enum(ASSET_CONDITION_VALUES).optional(),
    minQty: z.coerce.number().int().min(0).optional(),
    page: z.coerce.number().int().positive().optional(),
    limit: z.coerce.number().int().positive().max(100).optional(),
    sort: z.string().trim().max(60).optional(),
  }),
});

const createAssetSchema = z.object({
  body: z.object({
    name: z.string().trim().min(2).max(100),
    assetTag: z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^[A-Z]{2,5}-\d{3,6}$/, 'assetTag must look like CAT-NNN')
      .optional(),
    category: objectIdSchema,
    description: z.string().trim().max(1000).optional(),
    totalQuantity: z.coerce.number().int().min(0),
    availableQuantity: z.coerce.number().int().min(0).optional(),
    status: z.enum(ASSET_STATUS_VALUES).optional(),
    condition: z.enum(ASSET_CONDITION_VALUES).optional(),
    location: z.string().trim().max(200).optional(),
    imageUrl: z.string().url().optional(),
    specifications: z.record(z.string()).optional(),
  }),
});

const updateAssetSchema = z.object({
  params: z.object({ id: objectIdSchema }),
  body: z.object({
    name: z.string().trim().min(2).max(100).optional(),
    description: z.string().trim().max(1000).optional(),
    totalQuantity: z.coerce.number().int().min(0).optional(),
    availableQuantity: z.coerce.number().int().min(0).optional(),
    status: z.enum(ASSET_STATUS_VALUES).optional(),
    condition: z.enum(ASSET_CONDITION_VALUES).optional(),
    location: z.string().trim().max(200).nullable().optional(),
    imageUrl: z.string().url().nullable().optional(),
    specifications: z.record(z.string()).optional(),
    isActive: z.boolean().optional(),
  }),
});

const idParamSchema = z.object({ params: z.object({ id: objectIdSchema }) });

const changeStatusSchema = z.object({
  params: z.object({ id: objectIdSchema }),
  body: z.object({
    status: z.enum(ASSET_STATUS_VALUES),
    reason: z.string().trim().max(300).optional(),
  }),
});

const availabilitySchema = z.object({
  params: z.object({ id: objectIdSchema }),
  query: z.object({
    startDate: z.coerce.date(),
    endDate: z.coerce.date(),
    qty: z.coerce.number().int().min(1).default(1),
  }),
});

module.exports = {
  listAssetsSchema,
  createAssetSchema,
  updateAssetSchema,
  idParamSchema,
  changeStatusSchema,
  availabilitySchema,
};
