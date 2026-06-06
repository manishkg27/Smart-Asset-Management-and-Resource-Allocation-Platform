'use strict';

const mongoose = require('mongoose');
const env = require('./env');
const logger = require('./logger');

let connectionPromise = null;

async function connectDB() {
  if (connectionPromise) return connectionPromise;

  mongoose.set('strictQuery', true);

  connectionPromise = mongoose
    .connect(env.MONGO_URI, {
      serverSelectionTimeoutMS: 10000,
      maxPoolSize: 20,
      minPoolSize: 2,
    })
    .then((conn) => {
      logger.info(
        { db: conn.connection.name, host: conn.connection.host },
        '✅ MongoDB connected',
      );
      return conn;
    })
    .catch((err) => {
      logger.error({ err: err.message }, '❌ MongoDB connection failed');
      connectionPromise = null;
      throw err;
    });

  mongoose.connection.on('disconnected', () => {
    logger.warn('⚠️  MongoDB disconnected');
    connectionPromise = null;
  });

  mongoose.connection.on('error', (err) => {
    logger.error({ err: err.message }, 'MongoDB connection error');
  });

  return connectionPromise;
}

async function disconnectDB() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
    connectionPromise = null;
    logger.info('MongoDB disconnected gracefully');
  }
}

function getMongoState() {
  // 0 = disconnected, 1 = connected, 2 = connecting, 3 = disconnecting
  return ['disconnected', 'connected', 'connecting', 'disconnecting'][mongoose.connection.readyState] || 'unknown';
}

module.exports = { connectDB, disconnectDB, getMongoState };
