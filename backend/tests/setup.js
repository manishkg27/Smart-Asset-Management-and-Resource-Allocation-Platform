'use strict';

// Jest test setup
process.env.NODE_ENV = 'test';
process.env.JWT_ACCESS_SECRET = process.env.JWT_ACCESS_SECRET || 'a'.repeat(64);
process.env.JWT_REFRESH_SECRET = process.env.JWT_REFRESH_SECRET || 'b'.repeat(64);
process.env.MONGO_URI = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/smart_assets_test';
process.env.CORS_ORIGIN = 'http://localhost:5173';
process.env.COOKIE_SECURE = 'false';
process.env.LOG_LEVEL = 'silent';
process.env.DEFAULT_ADMIN_EMAIL = 'admin@test.com';
process.env.DEFAULT_ADMIN_PASSWORD = 'Admin@12345';

// Increase timeout for slow Mongo operations
jest.setTimeout(30000);
