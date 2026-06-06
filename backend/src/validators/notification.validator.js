'use strict';

const { z } = require('zod');
const { objectIdSchema } = require('./user.validator');

const listNotificationsSchema = z.object({
  query: z.object({
    isRead: z
      .union([z.literal('true'), z.literal('false')])
      .transform((v) => v === 'true')
      .optional(),
    page: z.coerce.number().int().positive().optional(),
    limit: z.coerce.number().int().positive().max(100).optional(),
  }),
});

const idParamSchema = z.object({ params: z.object({ id: objectIdSchema }) });

module.exports = { listNotificationsSchema, idParamSchema };
