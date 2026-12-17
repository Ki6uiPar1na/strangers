const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const Admin = require('../models/Admin');
const Session = require('../models/Session');
const ChatRoom = require('../models/ChatRoom');
const Message = require('../models/Message');
const Report = require('../models/Report');
const Ban = require('../models/Ban');
const Analytics = require('../models/Analytics');
const Device = require('../models/Device');
const { authenticateAdmin } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const { z } = require('zod');
const logger = require('../utils/logger');

const { describeDevice } = require('../utils/deviceInfo');
const crypto = require('crypto');
const rateLimit = require('express-rate-limit');
const { getJwtSecret } = require('../utils/secrets');
const { isObjectId } = require('../utils/ids');

// Admin login: few tries per IP, so the password cannot be guessed by brute force.
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 8,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many login attempts. Try again in 15 minutes.' },
});

// Constant-time comparison (hash first so lengths match).
function safeEqual(a, b) {
  const ha = crypto.createHash('sha256').update(String(a)).digest();
  const hb = crypto.createHash('sha256').update(String(b)).digest();
  return crypto.timingSafeEqual(ha, hb);
}

// page / limit from the query: whole numbers, limit capped.
function paging(req, defLimit = 20) {
  const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
  const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || defLimit, 1), 100);
  return { page, limit, skip: (page - 1) * limit };
}
const badId = (res) => res.status(400).json({ error: 'Invalid id' });

const router = express.Router();
const ID_FIELDS = 'nickname sessionId deviceId ipAddress userAgent deviceModel +roll +reg';
const deviceOf = (s) => (s ? describeDevice(s.userAgent, s.deviceModel).label : null);

const loginSchema = z.object({
  email: z.string().email('Invalid email'),
  password: z.string().min(1, 'Password is required'),
});

const banSchema = z.object({
  sessionId: z.string().regex(/^[a-f0-9]{24}$/i, 'Invalid session id').optional(),
  deviceId: z.string().max(200).optional(),
  ipAddress: z.string().max(100).optional(),
  reason: z.string().min(1, 'Reason is required').max(500),
  type: z.enum(['temporary', 'permanent']).default('permanent'),
  expiresAt: z.string().datetime().optional(),
});

router.post('/api/admin/login', loginLimiter, validate(loginSchema), async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!process.env.ADMIN_EMAIL || !process.env.ADMIN_PASSWORD ||
        !safeEqual(email, process.env.ADMIN_EMAIL) | !safeEqual(password, process.env.ADMIN_PASSWORD)) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    let admin = await Admin.findOne({ email });
    if (!admin) {
      const passwordHash = await bcrypt.hash(password, 10);
      admin = await Admin.create({ email, passwordHash });
    }

    const secret = getJwtSecret();
    const expiresIn = process.env.JWT_EXPIRES_IN || '24h';

    const token = jwt.sign(
      { id: admin._id.toString(), email: admin.email, role: 'admin' },
      secret,
      { expiresIn, algorithm: 'HS256' }
    );

    res.json({ token, admin: { id: admin._id, email: admin.email } });
  } catch (err) {
    logger.error('Admin login error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.get('/api/admin/stats', authenticateAdmin, async (req, res) => {
  const dayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const queries = [
    Session.countDocuments().catch(() => 0),
    ChatRoom.countDocuments({ status: 'active' }).catch(() => 0),
    Message.countDocuments().catch(() => 0),
    Report.countDocuments({ status: 'pending' }).catch(() => 0),
    Ban.countDocuments().catch(() => 0),
    Session.countDocuments({ createdAt: { $gte: dayAgo } }).catch(() => 0),
  ];

  try {
    const [totalSessions, activeChats, totalMessages, pendingReports, totalBans, activeToday] =
      await Promise.all(queries);

    const uniqueDevices = await Device.countDocuments();
    const activeDevices = await Device.countDocuments({ lastSeen: { $gte: dayAgo } });

    res.json({ totalSessions, activeChats, totalMessages, pendingReports, totalBans, activeToday, uniqueDevices, activeDevices });
  } catch (err) {
    logger.error('Admin stats error:', err);
    res.json({ totalSessions: 0, activeChats: 0, totalMessages: 0, pendingReports: 0, totalBans: 0, activeToday: 0 });
  }
});

router.get('/api/admin/sessions', authenticateAdmin, async (req, res) => {
  try {
    const { page, limit, skip } = paging(req, 20);

    const [sessions, total] = await Promise.all([
      Session.find()
        .select('+roll +reg')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      Session.countDocuments(),
    ]);

    const enriched = await Promise.all(sessions.map(async (s) => {
      const [msgCount, repCount, repdCount] = await Promise.all([
        Message.countDocuments({ senderId: s._id }),
        Report.countDocuments({ reporterId: s._id }),
        Report.countDocuments({ reportedId: s._id }),
      ]);
      return { ...s, deviceInfo: deviceOf(s), id: s._id.toString(), _count: { sentMessages: msgCount, reports: repCount, reportedIn: repdCount } };
    }));

    res.json({ sessions: enriched, total, page, limit, totalPages: Math.ceil(total / limit) });
  } catch (err) {
    logger.error('Admin sessions error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.get('/api/admin/reports', authenticateAdmin, async (req, res) => {
  try {
    const { page, limit, skip } = paging(req, 20);
    const filter = ['pending', 'resolved'].includes(req.query.status) ? { status: req.query.status } : {};

    const [reports, total] = await Promise.all([
      Report.find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .populate('reporterId', ID_FIELDS)
        .populate('reportedId', ID_FIELDS)
        .lean(),
      Report.countDocuments(filter),
    ]);

    const mapped = reports.map(r => ({
      ...r,
      id: r._id.toString(),
      reporter: r.reporterId && { ...r.reporterId, deviceInfo: deviceOf(r.reporterId) },
      reported: r.reportedId && { ...r.reportedId, deviceInfo: deviceOf(r.reportedId) },
      reporterId: undefined,
      reportedId: undefined,
    }));

    res.json({ reports: mapped, total, page, limit, totalPages: Math.ceil(total / limit) });
  } catch (err) {
    logger.error('Admin reports error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.post('/api/admin/reports/:id/resolve', authenticateAdmin, async (req, res) => {
  try {
    if (!isObjectId(req.params.id)) return badId(res);
    const report = await Report.findByIdAndUpdate(
      req.params.id,
      { status: 'resolved', resolvedAt: new Date() },
      { new: true }
    );
    if (!report) return res.status(404).json({ error: 'Report not found' });
    res.json({ resolved: true, reportId: report._id });
  } catch (err) {
    logger.error('Resolve report error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.post('/api/admin/bans', authenticateAdmin, validate(banSchema), async (req, res) => {
  try {
    const { sessionId, deviceId, ipAddress, reason, type, expiresAt } = req.body;
    if (!sessionId && !deviceId && !ipAddress) {
      return res.status(400).json({ error: 'sessionId, deviceId, or ipAddress is required' });
    }

    const bans = [];

    if (deviceId) {
      const sessions = await Session.find({ deviceId });
      for (const s of sessions) {
        await Session.findByIdAndUpdate(s._id, {
          banned: true,
          banReason: reason,
          banExpires: expiresAt ? new Date(expiresAt) : null,
        });
      }
      const ban = await Ban.create({
        deviceId, reason, type,
        expiresAt: expiresAt ? new Date(expiresAt) : null,
      });
      bans.push(ban);
      logger.info(`Device ban created: ${deviceId} - ${reason} (${sessions.length} sessions)`);
    }

    if (sessionId) {
      const ban = await Ban.create({
        sessionId, reason, type,
        expiresAt: expiresAt ? new Date(expiresAt) : null,
      });
      await Session.findByIdAndUpdate(sessionId, {
        banned: true,
        banReason: reason,
        banExpires: expiresAt ? new Date(expiresAt) : null,
      });
      bans.push(ban);

      // Ban the real student too, so clearing browser data and verifying again does not help.
      const target = await Session.findById(sessionId).select('+roll').lean();
      if (target?.roll) {
        const rollBan = await Ban.create({
          roll: target.roll, reason, type,
          expiresAt: expiresAt ? new Date(expiresAt) : null,
        });
        bans.push(rollBan);
      }
    }

    if (ipAddress && !deviceId) {
      const ban = await Ban.create({
        ipAddress, reason, type,
        expiresAt: expiresAt ? new Date(expiresAt) : null,
      });
      bans.push(ban);
    }

    logger.info(`Ban created: ${deviceId || sessionId || ipAddress} - ${reason}`);
    res.json({ banned: true, bans });
  } catch (err) {
    logger.error('Create ban error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.post('/api/admin/unban', authenticateAdmin, async (req, res) => {
  try {
    const { sessionId } = req.body;
    if (!isObjectId(sessionId)) return res.status(400).json({ error: 'sessionId is required' });

    const ban = await Ban.findOne({ sessionId });
    if (!ban) return res.status(404).json({ error: 'Ban not found for this session' });

    await Session.findByIdAndUpdate(sessionId, { banned: false, banReason: null, banExpires: null });
    await Ban.findByIdAndDelete(ban._id);
    const who = await Session.findById(sessionId).select('+roll').lean();
    if (who?.roll) await Ban.deleteMany({ roll: who.roll });

    res.json({ unbanned: true, sessionId });
  } catch (err) {
    logger.error('Unban error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.delete('/api/admin/bans/:id', authenticateAdmin, async (req, res) => {
  try {
    if (!isObjectId(req.params.id)) return badId(res);
    const ban = await Ban.findById(req.params.id);
    if (!ban) return res.status(404).json({ error: 'Ban not found' });

    if (ban.sessionId) {
      await Session.findByIdAndUpdate(ban.sessionId, { banned: false, banReason: null, banExpires: null });
      const who = await Session.findById(ban.sessionId).select('+roll').lean();
      if (who?.roll) await Ban.deleteMany({ roll: who.roll });
    }

    await Ban.findByIdAndDelete(ban._id);
    res.json({ unbanned: true, banId: req.params.id });
  } catch (err) {
    logger.error('Remove ban error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.get('/api/admin/devices', authenticateAdmin, async (req, res) => {
  try {
    const { page, limit, skip } = paging(req, 20);

    const [devices, total] = await Promise.all([
      Device.find()
        .sort({ lastSeen: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      Device.countDocuments(),
    ]);

    res.json({
      devices: devices.map(d => ({
        ...d,
        id: d._id.toString(),
        deviceInfo: describeDevice((d.userAgents || [])[(d.userAgents || []).length - 1], d.deviceModel).label,
      })),
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    });
  } catch (err) {
    logger.error('Devices error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.get('/api/admin/sessions/:id/messages', authenticateAdmin, async (req, res) => {
  try {
    if (!isObjectId(req.params.id)) return badId(res);
    const { page, limit, skip } = paging(req, 50);

    const [messages, total] = await Promise.all([
      Message.find({ senderId: req.params.id })
        .sort({ sentAt: -1 })
        .skip(skip)
        .limit(limit)
        .populate('senderId', ID_FIELDS)
        .lean(),
      Message.countDocuments({ senderId: req.params.id }),
    ]);

    const mapped = messages.map(m => ({
      id: m._id.toString(),
      content: m.content,
      sender: m.senderId,
      sentAt: m.sentAt,
    }));

    res.json({ messages: mapped, total, page, limit, totalPages: Math.ceil(total / limit) });
  } catch (err) {
    logger.error('Session messages error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.get('/api/admin/conversations', authenticateAdmin, async (req, res) => {
  try {
    const { page, limit, skip } = paging(req, 20);

    const [rooms, total] = await Promise.all([
      ChatRoom.find()
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .populate('user1Id', ID_FIELDS)
        .populate('user2Id', ID_FIELDS)
        .lean(),
      ChatRoom.countDocuments(),
    ]);

    const conversations = await Promise.all(rooms.map(async (r) => {
      const msgs = await Message.find({ roomId: r._id })
        .sort({ sentAt: 1 })
        .select('content senderId sentAt')
        .populate('senderId', 'nickname +roll')
        .lean();
      return {
        id: r._id.toString(),
        roomCode: r.roomCode,
        status: r.status,
        icebreaker: r.icebreaker,
        createdAt: r.createdAt,
        endedAt: r.endedAt,
        user1: r.user1Id ? { id: r.user1Id._id.toString(), nickname: r.user1Id.nickname, roll: r.user1Id.roll, reg: r.user1Id.reg, deviceInfo: deviceOf(r.user1Id), deviceId: r.user1Id.deviceId, ipAddress: r.user1Id.ipAddress } : null,
        user2: r.user2Id ? { id: r.user2Id._id.toString(), nickname: r.user2Id.nickname, roll: r.user2Id.roll, reg: r.user2Id.reg, deviceInfo: deviceOf(r.user2Id), deviceId: r.user2Id.deviceId, ipAddress: r.user2Id.ipAddress } : null,
        messages: msgs.map(m => ({
          id: m._id.toString(),
          content: m.content,
          senderId: m.senderId?._id?.toString(),
          senderNickname: m.senderId?.nickname || 'Unknown',
          senderRoll: m.senderId?.roll || null,
          sentAt: m.sentAt,
        })),
      };
    }));

    res.json({ conversations, total, page, limit, totalPages: Math.ceil(total / limit) });
  } catch (err) {
    logger.error('Conversations error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.get('/api/admin/analytics', authenticateAdmin, async (req, res) => {
  try {
    const days = Math.min(Math.max(parseInt(req.query.days, 10) || 7, 1), 365);
    const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);

    const [totalMessages, totalMatches, totalReports, totalSessions, eventBreakdown] = await Promise.all([
      Message.countDocuments({ sentAt: { $gte: since } }),
      Analytics.countDocuments({ eventType: 'match_found', createdAt: { $gte: since } }),
      Report.countDocuments({ createdAt: { $gte: since } }),
      Session.countDocuments({ createdAt: { $gte: since } }),
      Analytics.aggregate([
        { $match: { createdAt: { $gte: since } } },
        { $group: { _id: '$eventType', count: { $sum: 1 } } },
      ]),
    ]);

    const breakdown = {};
    for (const e of eventBreakdown) breakdown[e._id] = e.count;

    res.json({
      period: `${days}d`, totalMessages, totalMatches, totalReports, totalSessions, eventBreakdown: breakdown,
    });
  } catch (err) {
    logger.error('Analytics error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router;
