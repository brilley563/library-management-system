const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const pool = require('./config/database');

const requestLoggerMiddleware = require('./middlewares/request-logger.middleware');
const errorMiddleware = require('./middlewares/error.middleware');
const notFoundMiddleware = require('./middlewares/not-found.middleware');

const app = express();

// Global middleware
app.use(requestLoggerMiddleware);
app.use(helmet());
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Basic application health check
app.get('/health', (_request, response) => {
  response.status(200).json({
    success: true,
    message: 'Library API is running',
    data: {
      status: 'ok',
    },
  });
});

// Application and database readiness check
app.get('/health/ready', async (_request, response) => {
  try {
    await pool.query('SELECT 1');

    response.status(200).json({
      success: true,
      message: 'Library API is ready',
      data: {
        application: 'ok',
        database: 'connected',
      },
    });
  } catch (error) {
    response.status(503).json({
      success: false,
      message: 'Library API is not ready',
      data: {
        application: 'ok',
        database: 'unavailable',
      },
    });
  }
});

// Error handling
app.use(notFoundMiddleware);
app.use(errorMiddleware);

module.exports = app;