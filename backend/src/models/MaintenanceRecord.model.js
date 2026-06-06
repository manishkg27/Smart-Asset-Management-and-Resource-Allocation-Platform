'use strict';

const mongoose = require('mongoose');
const { MAINTENANCE_TYPE, MAINTENANCE_STATUS } = require('../constants/maintenance');

const maintenanceRecordSchema = new mongoose.Schema(
  {
    asset: { type: mongoose.Schema.Types.ObjectId, ref: 'Asset', required: true, index: true },
    type: { type: String, enum: Object.values(MAINTENANCE_TYPE), required: true },
    description: { type: String, trim: true, maxlength: 1000 },
    cost: { type: Number, min: 0, default: 0 },
    performedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    performedAt: { type: Date, default: Date.now },
    nextDueDate: { type: Date, default: null },
    status: {
      type: String,
      enum: Object.values(MAINTENANCE_STATUS),
      default: MAINTENANCE_STATUS.SCHEDULED,
    },
  },
  { timestamps: true },
);

maintenanceRecordSchema.index({ asset: 1, performedAt: -1 });
maintenanceRecordSchema.index({ status: 1 });

module.exports = mongoose.model('MaintenanceRecord', maintenanceRecordSchema);
