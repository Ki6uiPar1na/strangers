const express = require('express');
const Session = require('../models/Session');
const ChatRoom = require('../models/ChatRoom');
const Message = require('../models/Message');
const Report = require('../models/Report');
const Analytics = require('../models/Analytics');
const redis = require('../services/redis');
const logger = require('../utils/logger');

const { authenticateAdmin } = require('../middleware/auth');

const router = express.Router();

router.get('/api/debug/db', authenticateAdmin, async (req, res) => {
  try {
    const [sessions, chatRooms, messages, reports, analytics, activeUsers, queueLen] = await Promise.all([
      Session.find().sort({ createdAt: -1 }).limit(50).lean(),
      ChatRoom.find().sort({ createdAt: -1 }).limit(50).lean(),
      Message.find().sort({ sentAt: -1 }).limit(50).lean(),
      Report.find().sort({ createdAt: -1 }).limit(50).lean(),
      Analytics.find().sort({ timestamp: -1 }).limit(50).lean(),
      redis.scard('active:users'),
      redis.llen('matchmaking:queue'),
    ]);

    res.json({
      stats: {
        totalSessions: await Session.countDocuments(),
        totalRooms: await ChatRoom.countDocuments(),
        totalMessages: await Message.countDocuments(),
        totalReports: await Report.countDocuments(),
        totalAnalytics: await Analytics.countDocuments(),
        activeUsers,
        queueLength: queueLen,
      },
      sessions: sessions.map(s => ({ ...s, _id: s._id.toString(), createdAt: s.createdAt?.toISOString?.() || s.createdAt })),
      chatRooms: chatRooms.map(r => ({ ...r, _id: r._id.toString(), createdAt: r.createdAt?.toISOString?.() || r.createdAt })),
      messages: messages.map(m => ({ ...m, _id: m._id.toString(), sentAt: m.sentAt?.toISOString?.() || m.sentAt })),
      reports: reports.map(r => ({ ...r, _id: r._id.toString(), createdAt: r.createdAt?.toISOString?.() || r.createdAt })),
      analytics: analytics.map(a => ({ ...a, _id: a._id.toString(), timestamp: a.timestamp?.toISOString?.() || a.timestamp })),
    });
  } catch (err) {
    logger.error('Debug DB error:', err);
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
