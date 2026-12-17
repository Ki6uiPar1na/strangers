const logger = require('./logger');

const DEV_FALLBACK = 'anonchat-jwt-secret-dev-2024';

// The admin token secret. In production a real secret is mandatory: the old built-in fallback
// is public, so anyone could forge an admin token with it.
function getJwtSecret() {
  const s = process.env.JWT_SECRET;
  if (s && s.length >= 16) return s;
  if (process.env.NODE_ENV === 'production') {
    throw new Error('JWT_SECRET is missing or too short (need 16+ characters)');
  }
  return s || DEV_FALLBACK;
}

// Called once at startup.
function checkSecrets() {
  getJwtSecret(); // throws in production when unusable
  if (process.env.NODE_ENV === 'production') {
    if ((process.env.JWT_SECRET || '').length < 32) logger.warn('SECURITY: JWT_SECRET is shorter than 32 characters. Use `openssl rand -hex 32`.');
    if ((process.env.ADMIN_PASSWORD || '').length < 12) logger.warn('SECURITY: ADMIN_PASSWORD is shorter than 12 characters. Choose a stronger one.');
    if (!process.env.FRONTEND_URL) logger.warn('SECURITY: FRONTEND_URL is not set, cross-origin requests will be refused.');
  }
}

module.exports = { getJwtSecret, checkSecrets };
