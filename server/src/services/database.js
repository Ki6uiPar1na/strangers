const mongoose = require('mongoose');
const logger = require('../utils/logger');

let connected = false;

function connectDatabase() {
  const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/anonchat';

  mongoose.connect(MONGODB_URI, {
    maxPoolSize: 10,
    serverSelectionTimeoutMS: 3000,
    socketTimeoutMS: 30000,
  }).then(() => {
    connected = true;
    logger.info('MongoDB connected at', MONGODB_URI.replace(/\/\/.*@/, '//***@'));
  }).catch((err) => {
    logger.warn('MongoDB unavailable:', err.message.split(',')[0]);
    logger.warn('Running without database. Use Docker for full functionality.');
  });
}

function isConnected() {
  return connected && mongoose.connection.readyState === 1;
}

module.exports = { connectDatabase, isConnected, mongoose };
