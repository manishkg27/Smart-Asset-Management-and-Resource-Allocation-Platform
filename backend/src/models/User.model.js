'use strict';

const mongoose = require('mongoose');
const bcrypt = require('bcrypt');
const { ROLES } = require('../constants/roles');
const env = require('../config/env');

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_RE = /^\+?[1-9]\d{6,14}$/; // E.164-ish

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Name is required'],
      trim: true,
      minlength: [2, 'Name must be at least 2 characters'],
      maxlength: [60, 'Name cannot exceed 60 characters'],
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
      validate: {
        validator: (v) => EMAIL_RE.test(v),
        message: 'Invalid email address',
      },
    },
    password: {
      type: String,
      required: [true, 'Password is required'],
      select: false,
      minlength: [8, 'Password must be at least 8 characters'],
    },
    role: {
      type: String,
      enum: Object.values(ROLES),
      default: ROLES.USER,
      required: true,
    },
    tokenVersion: {
      type: Number,
      default: 0,
    },
    avatar: {
      type: String,
      default: null,
    },
    phone: {
      type: String,
      default: null,
      validate: {
        validator: (v) => v == null || v === '' || PHONE_RE.test(v),
        message: 'Phone must be in E.164 format (e.g. +911234567890)',
      },
    },
    department: {
      type: String,
      trim: true,
      maxlength: [100, 'Department cannot exceed 100 characters'],
      default: null,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    lastLoginAt: {
      type: Date,
      default: null,
    },
    passwordChangedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: true,
      transform: (_doc, ret) => {
        delete ret.password;
        delete ret.tokenVersion;
        delete ret.__v;
        return ret;
      },
    },
  },
);

// ---------- Indexes ----------
// (email:1 unique is already declared on the field above)
userSchema.index({ role: 1 });
userSchema.index({ isActive: 1 });

// ---------- Pre-save: hash password ----------
userSchema.pre('save', async function hashPassword(next) {
  try {
    if (!this.isModified('password')) return next();
    const rounds = env.BCRYPT_ROUNDS;
    this.password = await bcrypt.hash(this.password, rounds);
    if (!this.isNew) {
      this.passwordChangedAt = new Date();
    }
    next();
  } catch (err) {
    next(err);
  }
});

// ---------- Instance methods ----------
userSchema.methods.comparePassword = function comparePassword(plain) {
  return bcrypt.compare(plain, this.password);
};

userSchema.methods.bumpTokenVersion = function bumpTokenVersion() {
  this.tokenVersion = (this.tokenVersion || 0) + 1;
  return this.save({ validateBeforeSave: false });
};

userSchema.methods.toSafeJSON = function toSafeJSON() {
  const obj = this.toJSON();
  return obj;
};

const User = mongoose.model('User', userSchema);

module.exports = User;
