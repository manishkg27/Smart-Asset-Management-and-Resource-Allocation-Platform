'use strict';

const mongoose = require('mongoose');
const {
  BOOKING_STATUS,
  BOOKING_STATUS_VALUES,
} = require('../constants/bookingStatus');
const { RETURN_CONDITION_VALUES } = require('../constants/assetCondition');

const bookingSchema = new mongoose.Schema(
  {
    bookingId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      // BK-YYYY-NNNNNN
      match: [/^BK-\d{4}-\d{6}$/, 'bookingId must look like BK-YYYY-NNNNNN'],
    },
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    asset: { type: mongoose.Schema.Types.ObjectId, ref: 'Asset', required: true, index: true },
    quantity: { type: Number, required: true, min: [1, 'Quantity must be at least 1'] },
    startDate: { type: Date, required: true },
    endDate: {
      type: Date,
      required: true,
      validate: {
        validator: function checkEnd(v) {
          return v > this.startDate;
        },
        message: 'endDate must be after startDate',
      },
    },
    purpose: { type: String, required: true, trim: true, maxlength: 500 },
    status: { type: String, enum: BOOKING_STATUS_VALUES, default: BOOKING_STATUS.PENDING, required: true, index: true },
    approvedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    approvedAt: { type: Date, default: null },
    rejectionReason: { type: String, trim: true, maxlength: 500, default: null },
    adminNotes: { type: String, trim: true, maxlength: 500, default: null },
    issuedAt: { type: Date, default: null },
    issuedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    returnedAt: { type: Date, default: null },
    returnedTo: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    returnCondition: { type: String, enum: [...RETURN_CONDITION_VALUES, null], default: null },
    returnNotes: { type: String, trim: true, maxlength: 500, default: null },
    cancelledAt: { type: Date, default: null },
    cancelReason: { type: String, trim: true, maxlength: 500, default: null },
  },
  { timestamps: true },
);

// ---------- Virtuals ----------
bookingSchema.virtual('isOverdue').get(function isOverdue() {
  if (!['approved', 'issued'].includes(this.status)) return false;
  if (this.returnedAt) return false;
  return this.endDate < new Date();
});

bookingSchema.virtual('durationDays').get(function durationDays() {
  const diff = this.endDate.getTime() - this.startDate.getTime();
  return Math.max(1, Math.ceil(diff / 86_400_000));
});

bookingSchema.set('toJSON', { virtuals: true });
bookingSchema.set('toObject', { virtuals: true });

// ---------- Indexes ----------
bookingSchema.index({ user: 1, status: 1, createdAt: -1 });
bookingSchema.index({ asset: 1, startDate: 1, endDate: 1 });
bookingSchema.index({ status: 1, endDate: 1 });
// (bookingId:1 unique already declared on the field above)

module.exports = mongoose.model('Booking', bookingSchema);
