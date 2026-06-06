'use strict';

const MAINTENANCE_TYPE = Object.freeze({
  REPAIR: 'repair',
  INSPECTION: 'inspection',
  CLEANING: 'cleaning',
  CALIBRATION: 'calibration',
});

const MAINTENANCE_STATUS = Object.freeze({
  SCHEDULED: 'scheduled',
  IN_PROGRESS: 'in_progress',
  COMPLETED: 'completed',
});

module.exports = { MAINTENANCE_TYPE, MAINTENANCE_STATUS };
