'use strict';

const { z } = require('zod');
const { objectIdSchema } = require('./user.validator');

const hex = z.string().regex(/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/, 'Color must be a hex code');

const createCategorySchema = z.object({
  body: z.object({
    name: z.string().trim().min(2).max(40),
    description: z.string().trim().max(300).optional(),
    icon: z.string().trim().max(60).optional(),
    color: hex.optional(),
  }),
});

const updateCategorySchema = z.object({
  params: z.object({ id: objectIdSchema }),
  body: z.object({
    name: z.string().trim().min(2).max(40).optional(),
    description: z.string().trim().max(300).optional(),
    icon: z.string().trim().max(60).optional(),
    color: hex.optional(),
    isActive: z.boolean().optional(),
  }),
});

const idParamSchema = z.object({ params: z.object({ id: objectIdSchema }) });

module.exports = { createCategorySchema, updateCategorySchema, idParamSchema };
