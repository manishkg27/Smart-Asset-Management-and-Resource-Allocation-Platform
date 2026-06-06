'use strict';

/**
 * Seed script — populates the database with:
 *  - Default admin (from env)
 *  - 5 sample categories
 *  - 10 sample assets
 *  - 2 sample users
 *
 * Usage:
 *   node src/seeds/seed.js            # seed
 *   node src/seeds/seed.js --destroy  # destroy all data
 */

const { connectDB, disconnectDB } = require('../config/db');
const env = require('../config/env');
const logger = require('../config/logger');
const User = require('../models/User.model');
const Category = require('../models/Category.model');
const Asset = require('../models/Asset.model');
const Booking = require('../models/Booking.model');
const Notification = require('../models/Notification.model');
const AuditLog = require('../models/AuditLog.model');
const qrService = require('../services/qr.service');
const { ROLES } = require('../constants/roles');
const { ASSET_STATUS, ASSET_CONDITION } = require('../constants');
const { BOOKING_STATUS } = require('../constants');

const SAMPLE_CATEGORIES = [
  { name: 'Cameras', description: 'DSLR, mirrorless, and video cameras', icon: 'Camera', color: '#ef4444' },
  { name: 'Laptops', description: 'MacBooks, ThinkPads, and other laptops', icon: 'Laptop', color: '#3b82f6' },
  { name: 'Audio', description: 'Microphones, mixers, speakers, headphones', icon: 'Mic2', color: '#a855f7' },
  { name: 'Projectors', description: 'Projectors and screens', icon: 'Projector', color: '#f59e0b' },
  { name: 'Cables & Adapters', description: 'HDMI, USB-C, ethernet, power', icon: 'Cable', color: '#10b981' },
  { name: 'Lighting', description: 'Studio lights, softboxes, ring lights', icon: 'Lightbulb', color: '#facc15' },
  { name: 'Tripods & Mounts', description: 'Camera tripods, gimbals, mounts', icon: 'Camera', color: '#0ea5e9' },
];

const SAMPLE_ASSETS = [
  { name: 'Canon EOS R5', category: 'Cameras', quantity: 3, location: 'Media Lab — Shelf A1' },
  { name: 'Sony A7 IV', category: 'Cameras', quantity: 2, location: 'Media Lab — Shelf A2' },
  { name: 'MacBook Pro 16" M3', category: 'Laptops', quantity: 5, location: 'IT — Cabinet 1' },
  { name: 'ThinkPad X1 Carbon', category: 'Laptops', quantity: 6, location: 'IT — Cabinet 2' },
  { name: 'Rode Wireless GO II', category: 'Audio', quantity: 4, location: 'Media Lab — Drawer B1' },
  { name: 'Shure SM7B', category: 'Audio', quantity: 2, location: 'Studio — Booth' },
  { name: 'Epson EB-FH52 Projector', category: 'Projectors', quantity: 2, location: 'Auditorium Store' },
  { name: 'HDMI 2.1 Cable (3m)', category: 'Cables & Adapters', quantity: 20, location: 'Media Lab — Drawer C1' },
  { name: 'Aputure 120D Mark II', category: 'Lighting', quantity: 3, location: 'Studio — Lights rack' },
  { name: 'Manfrotto 055 Tripod', category: 'Tripods & Mounts', quantity: 5, location: 'Media Lab — Shelf D1' },
];

const SAMPLE_USERS = [
  { name: 'Demo User', email: 'user@iitr.ac.in', password: 'User@12345', department: 'Computer Science', role: ROLES.USER },
];

async function destroyAll() {
  logger.warn('Destroying all data...');
  await Promise.all([
    Booking.deleteMany({}),
    Notification.deleteMany({}),
    AuditLog.deleteMany({}),
    Asset.deleteMany({}),
    Category.deleteMany({}),
    User.deleteMany({}),
  ]);
  logger.info('All data destroyed');
}

async function seed() {
  // ---------- Admin ----------
  const adminEmail = env.DEFAULT_ADMIN_EMAIL;
  const adminPassword = env.DEFAULT_ADMIN_PASSWORD;
  let admin = await User.findOne({ email: adminEmail });
  if (!admin) {
    admin = await User.create({
      name: 'System Admin',
      email: adminEmail,
      password: adminPassword,
      role: ROLES.ADMIN,
      department: 'IT Operations',
    });
    logger.info({ email: adminEmail }, '✅ Admin user created');
  } else {
    logger.info({ email: adminEmail }, 'ℹ️  Admin user already exists');
  }

  // ---------- Sample users ----------
  for (const u of SAMPLE_USERS) {
    const exists = await User.findOne({ email: u.email });
    if (!exists) {
      await User.create(u);
      logger.info({ email: u.email }, `✅ User '${u.name}' created`);
    }
  }

  // ---------- Categories ----------
  const catMap = new Map();
  for (const c of SAMPLE_CATEGORIES) {
    let cat = await Category.findOne({ name: c.name });
    if (!cat) {
      cat = await Category.create({ ...c, createdBy: admin._id });
      logger.info({ name: c.name }, `✅ Category '${c.name}' created`);
    }
    catMap.set(c.name, cat);
  }

  // ---------- Assets ----------
  for (const a of SAMPLE_ASSETS) {
    const cat = catMap.get(a.category);
    if (!cat) continue;
    const exists = await Asset.findOne({ name: a.name });
    if (exists) continue;

    const asset = await Asset.create({
      name: a.name,
      category: cat._id,
      totalQuantity: a.quantity,
      availableQuantity: a.quantity,
      status: ASSET_STATUS.AVAILABLE,
      condition: ASSET_CONDITION.GOOD,
      location: a.location,
      createdBy: admin._id,
    });

    const qr = await qrService.generateQR(asset.assetTag, asset._id);
    asset.qrCodeDataUrl = qr;
    await asset.save();
    logger.info({ tag: asset.assetTag, name: a.name }, `✅ Asset '${a.name}' created (${asset.assetTag})`);
  }

  logger.info('🎉 Seed complete');
  logger.info(`Admin login: ${adminEmail} / ${adminPassword}`);
}

async function main() {
  await connectDB();
  const shouldDestroy = process.argv.includes('--destroy');
  if (shouldDestroy) {
    await destroyAll();
  } else {
    await seed();
  }
  await disconnectDB();
  process.exit(0);
}

main().catch(async (err) => {
  logger.error({ err: err.message, stack: err.stack }, 'Seed failed');
  try { await disconnectDB(); } catch (_) { /* ignore */ }
  process.exit(1);
});
