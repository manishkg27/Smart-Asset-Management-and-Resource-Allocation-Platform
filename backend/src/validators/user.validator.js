'use strict';

const { z } = require('zod');
const { ROLES } = require('../constants/roles');

const objectIdSchema = z.string().regex(/^[a-f\d]{24}$/i, 'Invalid id');

const listUsersSchema = z.object({
  query: z.object({
    search: z.string().trim().max(80).optional(),
    role: z.enum(Object.values(ROLES)).optional(),
    isActive: z
      .union([z.literal('true'), z.literal('false')])
      .transform((v) => v === 'true')
      .optional(),
    page: z.coerce.number().int().positive().optional(),
    limit: z.coerce.number().int().positive().max(100).optional(),
    sort: z.string().trim().max(60).optional(),
  }),
});

const updateUserSchema = z.object({
  params: z.object({ id: objectIdSchema }),
  body: z.object({
    name: z.string().trim().min(2).max(60).optional(),
    phone: z
      .string()
      .trim()
      .regex(/^\+?[1-9]\d{6,14}$/, 'Phone must be in E.164 format')
      .nullable()
      .optional(),
    department: z.string().trim().max(100).nullable().optional(),
    avatar: z.string().url().nullable().optional(),
    isActive: z.boolean().optional(),
  }),
});

const changeRoleSchema = z.object({
  params: z.object({ id: objectIdSchema }),
  body: z.object({
    role: z.enum(Object.values(ROLES)),
  }),
});

const resetPasswordSchema = z.object({
  params: z.object({ id: objectIdSchema }),
  body: z.object({
    newPassword: z
      .string()
      .min(8, 'Password must be at least 8 characters')
      .max(128),
  }),
});

const idParamSchema = z.object({
  params: z.object({ id: objectIdSchema }),
});

module.exports = {
  listUsersSchema,
  updateUserSchema,
  changeRoleSchema,
  resetPasswordSchema,
  idParamSchema,
  objectIdSchema,
};
