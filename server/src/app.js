require('dotenv').config();

const express = require('express');
const http = require('http');
const path = require('path');
const fs = require('fs');
const cookieParser = require('cookie-parser');
const morgan = require('morgan');

const { configureSecurity, sanitizeInput } = require('./middleware/security');
const { checkSecrets } = require('./utils/secrets');
const { generalLimiter } = require('./middleware/rateLimit');
const { initializeSocket, startMatchmakingLoop } = require('./socket/handler');
const { connectDatabase } = require('./services/database');

const chatRoutes = require('./routes/chat');
const adminRoutes = require('./routes/admin');
const sessionRoutes = require('./routes/session');
const debugRoutes = require('./routes/debug');
const verifyRoutes = require('./routes/verify');

const logger = require('./utils/logger');

async function start() {
  checkSecrets();
  connectDatabase();

  const app = express();
  app.set('trust proxy', 1);
  const server = http.createServer(app);

  configureSecurity(app);

  app.use(express.json({ limit: '10kb' }));
  app.use(express.urlencoded({ extended: true, limit: '10kb' }));
  app.use(cookieParser());
  app.use(sanitizeInput);

  if (process.env.NODE_ENV !== 'production') {
    app.use(morgan('dev'));
  }

  app.use(generalLimiter);

  const publicPath = [process.env.PUBLIC_DIR, path.join(__dirname, '../public'), path.join(__dirname, '../../public')]
    .filter(Boolean)
    .find((p) => fs.existsSync(path.join(p, 'index.html'))) || path.join(__dirname, '../public');

  if (process.env.NODE_ENV === 'production') {
    app.use(express.static(publicPath));
    logger.info(`Serving static files from ${publicPath}`);
  }

  app.get('/api/health', (req, res) => {
    res.json({ status: 'ok', timestamp: new Date().toISOString() });
  });

  app.use(chatRoutes);
  app.use(adminRoutes);
  app.use(sessionRoutes);
  if (process.env.REQUIRE_VERIFICATION === 'true') app.use(verifyRoutes);
  app.use(debugRoutes);

  if (process.env.NODE_ENV === 'production') {
    app.get('*', (req, res) => {
      res.sendFile(path.join(publicPath, 'index.html'));
    });
  } else {
    app.use((req, res) => {
      res.status(404).json({ error: 'Not found' });
    });
  }

  app.use((err, req, res, next) => {
    logger.error('Unhandled error:', err);
    res.status(err.status || 500).json({
      error: process.env.NODE_ENV === 'production' ? 'Internal server error' : err.message,
    });
  });

  const io = initializeSocket(server);
  startMatchmakingLoop(io);
  app.set('io', io);

  const PORT = parseInt(process.env.PORT) || 3001;
  server.listen(PORT, () => {
    logger.info(`AnonChat server running on port ${PORT}`);
    logger.info(`Environment: ${process.env.NODE_ENV || 'development'}`);
    logger.info(`Frontend URL: ${process.env.FRONTEND_URL || 'http://localhost:5173'}`);
  });

  process.on('unhandledRejection', (reason) => {
    logger.error('Unhandled Rejection:', reason);
  });

  process.on('uncaughtException', (err) => {
    logger.error('Uncaught Exception:', err);
    process.exit(1);
  });
}

start().catch((err) => {
  logger.error('Failed to start server:', err);
  process.exit(1);
});
