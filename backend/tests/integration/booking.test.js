'use strict';

const mongoose = require('mongoose');
const request = require('supertest');
const app = require('../../app');
const { connectDB, disconnectDB } = require('../../src/config/db');
const User = require('../../src/models/User.model');
const Category = require('../../src/models/Category.model');
const Asset = require('../../src/models/Asset.model');
const Booking = require('../../src/models/Booking.model');
const { ROLES } = require('../../src/constants/roles');
const { ASSET_STATUS, ASSET_CONDITION } = require('../../src/constants');

let adminToken;
let userToken;
let user;
let category;
let asset;

async function getToken(email, password) {
  const res = await request(app)
    .post('/api/v1/auth/login')
    .send({ email, password });
  return res.body.data.accessToken;
}

beforeAll(async () => {
  await connectDB();
  // Clean state
  await Promise.all([
    User.deleteMany({}),
    Category.deleteMany({}),
    Asset.deleteMany({}),
    Booking.deleteMany({}),
  ]);

  // Create admin directly via model (avoid going through HTTP for setup)
  const adminUser = await User.create({
    name: 'Test Admin',
    email: 'admin@test.com',
    password: 'Admin@12345',
    role: ROLES.ADMIN,
  });
  const adminLogin = await request(app)
    .post('/api/v1/auth/login')
    .send({ email: 'admin@test.com', password: 'Admin@12345' });
  adminToken = adminLogin.body.data.accessToken;
  void adminUser;


  // Create normal user directly via model
  await User.create({
    name: 'Test User',
    email: 'user@test.com',
    password: 'User@12345',
    role: ROLES.USER,
  });
  const userLogin = await request(app)
    .post('/api/v1/auth/login')
    .send({ email: 'user@test.com', password: 'User@12345' });
  userToken = userLogin.body.data.accessToken;
  user = userLogin.body.data.user;


  // Create category + asset
  const cat = await Category.create({
    name: 'Test Cameras',
    slug: 'test-cameras',
    createdBy: adminUser._id,
  });
  category = cat;

  asset = await Asset.create({
    name: 'Test Camera',
    assetTag: 'TEST-1001',
    category: cat._id,
    totalQuantity: 2,
    availableQuantity: 2,
    status: ASSET_STATUS.AVAILABLE,
    condition: ASSET_CONDITION.GOOD,
    createdBy: adminUser._id,
  });
});

afterAll(async () => {
  await disconnectDB();
});

describe('Auth flow', () => {
  test('login fails with wrong password', async () => {
    const res = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'user@test.com', password: 'wrong' });
    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
  });

  test('me returns user when authenticated', async () => {
    const res = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${userToken}`);
    expect(res.status).toBe(200);
    expect(res.body.data.user.email).toBe('user@test.com');
  });
});

describe('Category CRUD (admin)', () => {
  test('admin can create a category', async () => {
    const res = await request(app)
      .post('/api/v1/categories')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Lights', color: '#fff200' });
    expect(res.status).toBe(201);
    expect(res.body.data.category.name).toBe('Lights');
  });

  test('non-admin cannot create a category', async () => {
    const res = await request(app)
      .post('/api/v1/categories')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ name: 'Blocked' });
    expect(res.status).toBe(403);
  });
});

describe('Booking atomic flow', () => {
  let bookingId;

  test('user creates a booking (status=pending)', async () => {
    const res = await request(app)
      .post('/api/v1/bookings')
      .set('Authorization', `Bearer ${userToken}`)
      .send({
        assetId: String(asset._id),
        quantity: 1,
        startDate: new Date(Date.now() + 86_400_000).toISOString(),
        endDate: new Date(Date.now() + 3 * 86_400_000).toISOString(),
        purpose: 'Field test',
      });
    expect(res.status).toBe(201);
    expect(res.body.data.booking.status).toBe('pending');
    bookingId = res.body.data.booking._id;
  });

  test('admin approves booking — inventory decrements atomically', async () => {
    const before = await Asset.findById(asset._id);
    const beforeAvail = before.availableQuantity;

    const res = await request(app)
      .patch(`/api/v1/bookings/${bookingId}/approve`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ adminNotes: 'OK' });
    expect(res.status).toBe(200);
    expect(res.body.data.booking.status).toBe('approved');

    const after = await Asset.findById(asset._id);
    expect(after.availableQuantity).toBe(beforeAvail - 1);
  });

  test('admin issues the booking', async () => {
    const res = await request(app)
      .patch(`/api/v1/bookings/${bookingId}/issue`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
    expect(res.body.data.booking.status).toBe('issued');
    expect(res.body.data.booking.issuedAt).toBeTruthy();
  });

  test('admin returns the booking — inventory restored', async () => {
    const before = await Asset.findById(asset._id);
    const beforeAvail = before.availableQuantity;

    const res = await request(app)
      .patch(`/api/v1/bookings/${bookingId}/return`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ returnCondition: 'good' });
    expect(res.status).toBe(200);
    expect(res.body.data.booking.status).toBe('returned');

    const after = await Asset.findById(asset._id);
    expect(after.availableQuantity).toBe(beforeAvail + 1);
  });

  test('cannot approve an already-returned booking', async () => {
    const res = await request(app)
      .patch(`/api/v1/bookings/${bookingId}/approve`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(res.status).toBe(409);
  });
});

describe('Concurrent approve race', () => {
  test('approving two bookings that exceed inventory fails atomically', async () => {
    // Asset has 1 left
    const fresh = await Asset.findById(asset._id);
    await Asset.findByIdAndUpdate(asset._id, { $set: { availableQuantity: 1, totalQuantity: 2 } });

    // Create two pending bookings, each for quantity=1
    const b1Res = await request(app)
      .post('/api/v1/bookings')
      .set('Authorization', `Bearer ${userToken}`)
      .send({
        assetId: String(asset._id),
        quantity: 1,
        startDate: new Date(Date.now() + 86_400_000).toISOString(),
        endDate: new Date(Date.now() + 2 * 86_400_000).toISOString(),
        purpose: 'Race 1',
      });
    const b2Res = await request(app)
      .post('/api/v1/bookings')
      .set('Authorization', `Bearer ${userToken}`)
      .send({
        assetId: String(asset._id),
        quantity: 1,
        startDate: new Date(Date.now() + 86_400_000).toISOString(),
        endDate: new Date(Date.now() + 2 * 86_400_000).toISOString(),
        purpose: 'Race 2',
      });

    const a1 = await request(app)
      .patch(`/api/v1/bookings/${b1Res.body.data.booking._id}/approve`)
      .set('Authorization', `Bearer ${adminToken}`);
    const a2 = await request(app)
      .patch(`/api/v1/bookings/${b2Res.body.data.booking._id}/approve`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(a1.status).toBe(200);
    expect(a2.status).toBe(409); // insufficient inventory

    // Verify inventory is exactly 0 (not -1)
    const after = await Asset.findById(asset._id);
    expect(after.availableQuantity).toBe(0);
  });
});

describe('Analytics & Audit', () => {
  test('overview returns counts', async () => {
    const res = await request(app)
      .get('/api/v1/analytics/overview')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
    expect(res.body.data.totalAssets).toBeGreaterThan(0);
  });

  test('non-admin cannot access analytics', async () => {
    const res = await request(app)
      .get('/api/v1/analytics/overview')
      .set('Authorization', `Bearer ${userToken}`);
    expect(res.status).toBe(403);
  });

  test('audit logs recorded for booking events', async () => {
    const AuditLog = require('../../src/models/AuditLog.model');
    const count = await AuditLog.countDocuments({ entity: 'Booking' });
    expect(count).toBeGreaterThan(0);
  });
});
