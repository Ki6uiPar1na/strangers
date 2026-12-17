const jwt = require('jsonwebtoken');
const Session = require('../models/Session');
const { generateNickname } = require('../utils/helpers');
const logger = require('../utils/logger');
const { getJwtSecret } = require('../utils/secrets');
const { newSessionId, isLegacySessionId, cleanStr } = require('../utils/ids');

function authenticateAdmin(req, res, next) {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ error: 'Missing or invalid authorization header' });
    }

    const token = authHeader.split(' ')[1];
    const decoded = jwt.verify(token, getJwtSecret(), { algorithms: ['HS256'] });
    if (decoded.role !== 'admin') return res.status(401).json({ error: 'Invalid token' });
    req.admin = decoded;
    next();
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      return res.status(401).json({ error: 'Token expired' });
    }
    return res.status(401).json({ error: 'Invalid token' });
  }
}

async function optionalSession(req, res, next) {
  try {
    const sessionId = cleanStr(req.headers['x-session-id']);
    if (!sessionId) {
      const nickname = await generateNickname();
      const session = await Session.create({
        sessionId: newSessionId(),
        nickname,
        ipAddress: req.ip || req.connection.remoteAddress || 'unknown',
        userAgent: req.headers['user-agent'] || null,
      });
      req.session = session;
      return next();
    }

    let session = await Session.findOne({ sessionId });
    if (!session) {
      const nickname = await generateNickname();
      // A client-chosen id is never trusted: unknown ids get a fresh random one.
      session = await Session.create({
        sessionId: newSessionId(),
        nickname,
        ipAddress: req.ip || req.connection.remoteAddress || 'unknown',
        userAgent: req.headers['user-agent'] || null,
      });
    } else {
      session.lastActive = new Date();
      // Old guessable ids are replaced by a random one (the client stores the new id from /api/session/me).
      if (isLegacySessionId(session.sessionId)) session.sessionId = newSessionId();
      await session.save();
    }

    if (session.banned) {
      if (session.banExpires && session.banExpires > new Date()) {
        return res.status(403).json({ error: 'You are temporarily banned', banExpires: session.banExpires });
      }
      if (!session.banExpires) {
        return res.status(403).json({ error: 'You are permanently banned' });
      }
    }

    req.session = session;
    next();
  } catch (err) {
    logger.error('Session middleware error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
}

// Roll/registration + phone verification is switched off unless REQUIRE_VERIFICATION=true.
const VERIFICATION_REQUIRED = () => process.env.REQUIRE_VERIFICATION === 'true';

function requireVerified(req, res, next) {
  if (!VERIFICATION_REQUIRED()) return next();
  if (!req.session || !req.session.verified) {
    return res.status(403).json({ error: 'Student verification required', code: 'NOT_VERIFIED' });
  }
  next();
}

module.exports = { authenticateAdmin, optionalSession, requireVerified, VERIFICATION_REQUIRED };
