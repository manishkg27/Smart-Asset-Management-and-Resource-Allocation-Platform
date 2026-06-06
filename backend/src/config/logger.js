'use strict';

const pino = require('pino');
const env = require('./env');

const transport = env.IS_DEVELOPMENT
  ? {
      target: 'pino-pretty',
      options: {
        colorize: true,
        translateTime: 'SYS:HH:MM:ss.l',
        ignore: 'pid,hostname',
        singleLine: false,
      },
    }
  : undefined;

const logger = pino({
  level: env.LOG_LEVEL,
  base: { service: 'smart-asset-backend', env: env.NODE_ENV },
  timestamp: pino.stdTimeFunctions.isoTime,
  redact: {
    paths: ['req.headers.authorization', 'req.headers.cookie', '*.password', '*.token'],
    censor: '[REDACTED]',
  },
  transport,
});

module.exports = logger;
