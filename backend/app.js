'use strict';

const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const morgan = require('morgan');
const cookieParser = require('cookie-parser');
const swaggerUi = require('swagger-ui-express');
const swaggerJsdoc = require('swagger-jsdoc');
const path = require('path');

const env = require('./src/config/env');
const buildCorsOptions = require('./src/config/cors');
const logger = require('./src/config/logger');
const { getMongoState } = require('./src/config/db');
const { globalLimiter } = require('./src/middlewares/rateLimit');
const requestId = require('./src/middlewares/requestId');
const notFound = require('./src/middlewares/notFound');
const errorHandler = require('./src/middlewares/errorHandler');
const v1Router = require('./src/routes/v1');

const app = express();

app.disable('x-powered-by');
app.set('trust proxy', 1);

app.use(requestId);
app.use(helmet());
app.use(cors(buildCorsOptions()));
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true, limit: '1mb' }));
app.use(cookieParser());

if (env.IS_DEVELOPMENT) {
  app.use(
    morgan('dev', {
      stream: { write: (msg) => logger.info(msg.trim()) },
    }),
  );
} else {
  app.use(morgan('combined'));
}

app.use('/api', globalLimiter);

const swaggerSpec = swaggerJsdoc({
  definition: {
    openapi: '3.0.3',
    info: {
      title: 'Smart Asset Platform API',
      version: '1.0.0',
      description: 'Backend API for asset management and booking',
    },
    servers: [{ url: `http://localhost:${env.PORT}/api/${env.API_VERSION}` }],
    components: {
      securitySchemes: {
        bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' },
      },
    },
  },
  apis: [
    path.join(__dirname, 'src', 'routes', '**', '*.js'),
    path.join(__dirname, 'src', 'controllers', '*.js'),
  ],
});

app.get('/health', (req, res) => {
  res.json({
    success: true,
    data: {
      status: 'ok',
      uptime: process.uptime(),
      mongoState: getMongoState(),
      timestamp: new Date().toISOString(),
      version: process.env.npm_package_version || '1.0.0',
      environment: env.NODE_ENV,
    },
  });
});

app.get('/', (req, res) => {
  res.json({
    success: true,
    data: { name: env.APP_NAME, version: '1.0.0', environment: env.NODE_ENV },
  });
});

app.use('/api/v1/docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec, {
  customSiteTitle: 'Smart Asset Platform — API Docs',
}));
app.get('/api/v1/docs.json', (req, res) => res.json(swaggerSpec));

app.use(`/api/${env.API_VERSION}`, v1Router);

app.use(notFound);
app.use(errorHandler);

module.exports = app;
