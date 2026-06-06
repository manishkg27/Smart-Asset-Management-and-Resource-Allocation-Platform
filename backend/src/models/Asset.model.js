'use strict';

const mongoose = require('mongoose');
const { ASSET_STATUS, ASSET_STATUS_VALUES } = require('../constants/assetStatus');
const { ASSET_CONDITION, ASSET_CONDITION_VALUES } = require('../constants/assetCondition');

const HEX_RE = /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;
const ASSET_TAG_RE = /^[A-Z]{2,5}-\d{3,6}$/;

const assetSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Asset name is required'],
      trim: true,
      minlength: [2, 'Name must be at least 2 characters'],
      maxlength: [100, 'Name cannot exceed 100 characters'],
    },
    assetTag: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      uppercase: true,
      validate: { validator: (v) => ASSET_TAG_RE.test(v), message: 'assetTag must look like CAT-NNN' },
    },
    category: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Category',
      required: [true, 'Category is required'],
    },
    description: { type: String, trim: true, maxlength: [1000, 'Description cannot exceed 1000 characters'] },
    totalQuantity: { type: Number, required: true, min: [0, 'Total quantity cannot be negative'] },
    availableQuantity: {
      type: Number,
      required: true,
      min: [0, 'Available quantity cannot be negative'],
      validate: {
        validator: function checkMax(v) {
          // Note: 'this' refers to the document; only works on .save / validate
          return v <= this.totalQuantity;
        },
        message: 'Available quantity cannot exceed total quantity',
      },
    },
    status: {
      type: String,
      enum: ASSET_STATUS_VALUES,
      default: ASSET_STATUS.AVAILABLE,
      required: true,
    },
    condition: {
      type: String,
      enum: ASSET_CONDITION_VALUES,
      default: ASSET_CONDITION.GOOD,
      required: true,
    },
    location: { type: String, trim: true, maxlength: 200, default: null },
    imageUrl: { type: String, default: null },
    qrCodeDataUrl: { type: String, default: null },
    specifications: {
      type: Map,
      of: String,
      default: undefined,
    },
    isActive: { type: Boolean, default: true },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true },
);

// (assetTag:1 unique already declared on the field above)
assetSchema.index({ category: 1 });
assetSchema.index({ status: 1 });
assetSchema.index({ isActive: 1 });
assetSchema.index({ name: 'text', description: 'text' });

module.exports = mongoose.model('Asset', assetSchema);
