'use strict';

const mongoose = require('mongoose');
const { uniqueSlug } = require('../utils/slugify');

const HEX_RE = /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;

const categorySchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Category name is required'],
      unique: true,
      trim: true,
      minlength: [2, 'Name must be at least 2 characters'],
      maxlength: [40, 'Name cannot exceed 40 characters'],
    },
    slug: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    description: {
      type: String,
      trim: true,
      maxlength: [300, 'Description cannot exceed 300 characters'],
      default: '',
    },
    icon: { type: String, default: 'Package', trim: true, maxlength: 60 },
    color: {
      type: String,
      default: '#6366f1',
      validate: { validator: (v) => HEX_RE.test(v), message: 'Color must be a hex code' },
    },
    isActive: { type: Boolean, default: true },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true },
);

// (slug:1 unique and name:1 unique already declared on the fields above)
categorySchema.index({ isActive: 1 });

categorySchema.pre('validate', function setSlug(next) {
  if (!this.slug && this.name) {
    this.slug = uniqueSlug(this.name);
  }
  next();
});

module.exports = mongoose.model('Category', categorySchema);
