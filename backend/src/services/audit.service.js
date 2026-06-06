'use strict';

const AuditLog = require('../models/AuditLog.model');
const logger = require('../config/logger');

/**
 * Write an audit log entry. Never throws — failures are logged.
 *
 * @param {Object} entry
 * @param {String} entry.action
 * @param {String} entry.entity
 * @param {ObjectId|String} [entry.entityId]
 * @param {ObjectId|String} [entry.performedBy]
 * @param {Object} [entry.before]
 * @param {Object} [entry.after]
 * @param {String} [entry.ipAddress]
 * @param {String} [entry.userAgent]
 * @param {String} [entry.requestId]
 * @param {Object} [entry.metadata]
 */
async function logAction({
  action,
  entity,
  entityId,
  performedBy,
  before,
  after,
  ipAddress,
  userAgent,
  requestId,
  metadata,
}) {
  try {
    await AuditLog.create({
      action,
      entity,
      entityId,
      performedBy,
      before,
      after,
      ipAddress,
      userAgent,
      requestId,
      metadata,
    });
  } catch (err) {
    logger.error(
      { err: err.message, action, entity, entityId: entityId && String(entityId) },
      'Failed to write audit log',
    );
  }
}

module.exports = { logAction };
