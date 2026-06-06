'use strict';

const app = require('./app');
const env = require('./src/config/env');
const logger = require('./src/config/logger');
const { connectDB, disconnectDB } = require('./src/config/db');

let server;

async function start() {
  try {
    await connectDB();
    server = app.listen(env.PORT, () => {
      logger.info(
        { port: env.PORT, env: env.NODE_ENV, apiBase: `/api/${env.API_VERSION}` },
        `🚀 ${env.APP_NAME} API listening on port ${env.PORT}`,
      );
    });
  } catch (err) {
    logger.fatal({ err: err.message }, 'Failed to start server');
    process.exit(1);
  }
}

async function shutdown(signal) {
  logger.warn({ signal }, 'Shutdown signal received, closing gracefully...');
  if (!server) process.exit(0);

  // Stop accepting new requests
  server.close(async (err) => {
    if (err) {
      logger.error({ err: err.message }, 'Error while closing HTTP server');
      process.exit(1);
    }
    try {
      await disconnectDB();
      logger.info('Graceful shutdown complete');
      process.exit(0);
    } catch (e) {
      logger.error({ err: e.message }, 'Error during DB disconnect');
      process.exit(1);
    }
  });

  // Force-exit if shutdown takes too long
  setTimeout(() => {
    logger.error('Forcing shutdown after timeout');
    process.exit(1);
  }, 15_000).unref();
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
process.on('unhandledRejection', (reason) => {
  logger.error({ reason: reason && (reason.message || reason) }, 'Unhandled promise rejection');
});
process.on('uncaughtException', (err) => {
  logger.fatal({ err: err.message, stack: err.stack }, 'Uncaught exception');
  shutdown('uncaughtException');
});

start();
