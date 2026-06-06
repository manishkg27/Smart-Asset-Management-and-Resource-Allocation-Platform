'use strict';

const { z } = require('zod');
const { objectIdSchema } = require('./user.validator');
const { AUDIT_ACTIONS_VALUES } = require('../constants/auditActions');

const listAuditSchema = z.object({
  query: z.object({
    action: z.enum(AUDIT_ACTIONS_VALUES).optional(),
    entity: z.string().trim().max(60).optional(),
    entityId: objectIdSchema.optional(),
    performedBy: objectIdSchema.optional(),
    from: z.coerce.date().optional(),
    to: z.coerce.date().optional(),
    page: z.coerce.number().int().positive().optional(),
    limit: z.coerce.number().int().positive().max(100).optional(),
    sort: z.string().trim().max(60).optional(),
  }),
});

const exportSchema = z.object({
  query: z.object({
    format: z.enum(['csv', 'json']).default('json'),
    from: z.coerce.date().optional(),
    to: z.coerce.date().optional(),
  }),
});

const idParamSchema = z.object({ params: z.object({ id: objectIdSchema }) });

module.exports = { listAuditSchema, exportSchema, idParamSchema };
