'use strict';

const NOTIFICATION_TYPES = Object.freeze({
  BOOKING_APPROVED: 'booking_approved',
  BOOKING_REJECTED: 'booking_rejected',
  ASSET_ISSUED: 'asset_issued',
  RETURN_DUE: 'return_due',
  ASSET_OVERDUE: 'asset_overdue',
  SYSTEM: 'system',
});

const NOTIFICATION_TYPES_VALUES = Object.values(NOTIFICATION_TYPES);

module.exports = { NOTIFICATION_TYPES, NOTIFICATION_TYPES_VALUES };
