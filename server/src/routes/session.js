const express = require('express');
const Session = require('../models/Session');
const ChatRoom = require('../models/ChatRoom');
const { generateNickname } = require('../utils/helpers');
const { optionalSession } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const { z } = require('zod');
const { recordDevice } = require('../services/deviceTracker');
const logger = require('../utils/logger');
const { newSessionId, isLegacySessionId, cleanStr } = require('../utils/ids');

// Phone model reported by the browser (Client Hints). Plain text only, short.
function cleanModel(v) {
  const m = String(v || '').replace(/[^\w .\-+]/g, '').trim().slice(0, 40);
  return m || null;
}

const router = express.Router();

const moodSchema = z.object({
  mood: z.string().min(1).max(50),
});

router.post('/api/session', async (req, res) => {
  try {
    const sessionId = cleanStr(req.headers['x-session-id']) || cleanStr(req.body?.sessionId);
    const deviceId = cleanStr(req.headers['x-device-id'], 100) || cleanStr(req.body?.deviceId, 100);
    const deviceModel = cleanModel(req.headers['x-device-model']);

    if (sessionId) {
      const session = await Session.findOne({ sessionId });
      if (session) {
        session.lastActive = new Date();
        if (deviceId && !session.deviceId) session.deviceId = deviceId;
        if (deviceModel) session.deviceModel = deviceModel;
        if (isLegacySessionId(session.sessionId)) session.sessionId = newSessionId();
        await session.save();
        recordDevice({
          deviceId: deviceId || session.deviceId,
          sessionId: session._id,
          ipAddress: req.ip,
          userAgent: req.headers['user-agent'],
          deviceModel,
        });
        return res.json({
          id: session._id.toString(),
          sessionId: session.sessionId,
          nickname: session.nickname,
          mood: session.mood,
          banned: session.banned,
          createdAt: session.createdAt.toISOString(),
        });
      }
    }

    const nickname = await generateNickname();
    const freshSessionId = newSessionId(); // never use an id chosen by the client

    const session = await Session.create({
      sessionId: freshSessionId,
      nickname,
      ipAddress: req.ip || req.connection.remoteAddress || 'unknown',
      userAgent: req.headers['user-agent'] || null,
      deviceId: deviceId || null,
      deviceModel: deviceModel || null,
    });

    recordDevice({
      deviceId: deviceId || session.deviceId,
      sessionId: session._id,
      ipAddress: req.ip,
      userAgent: req.headers['user-agent'],
      deviceModel,
    });

    res.status(201).json({
      id: session._id.toString(),
      sessionId: session.sessionId,
      nickname: session.nickname,
      mood: session.mood,
      banned: session.banned,
      createdAt: session.createdAt.toISOString(),
    });
  } catch (err) {
    logger.error('Create session error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.get('/api/session/me', optionalSession, async (req, res) => {
  try {
    const session = req.session;
    const deviceId = cleanStr(req.headers['x-device-id'], 100);
    const deviceModel = cleanModel(req.headers['x-device-model']);
    if ((deviceId && !session.deviceId) || (deviceModel && session.deviceModel !== deviceModel)) {
      if (deviceId && !session.deviceId) session.deviceId = deviceId;
      if (deviceModel) session.deviceModel = deviceModel;
      await session.save();
    }
    const activeChat = await ChatRoom.findOne({
      $or: [{ user1Id: session._id }, { user2Id: session._id }],
      status: 'active',
    }).select('roomCode icebreaker').lean();

    res.json({
      id: session._id.toString(),
      sessionId: session.sessionId,
      nickname: session.nickname,
      mood: session.mood,
      gender: session.gender,
      preferredGender: session.preferredGender,
      deviceId: session.deviceId,
      verified: process.env.REQUIRE_VERIFICATION === 'true' ? !!session.verified : true,
      banned: session.banned,
      banReason: session.banReason,
      createdAt: session.createdAt.toISOString(),
      lastActive: (session.lastActive || session.createdAt).toISOString(),
      activeChat: activeChat || null,
    });
  } catch (err) {
    logger.error('Get session error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

const genderSchema = z.object({
  gender: z.enum(['male', 'female', 'other']),
  preferredGender: z.enum(['male', 'female', 'other', 'any']).optional(),
});

router.put('/api/session/gender', optionalSession, validate(genderSchema), async (req, res) => {
  try {
    const { gender, preferredGender } = req.body;
    const session = req.session;
    session.gender = gender;
    if (preferredGender) session.preferredGender = preferredGender;
    await session.save();
    res.json({ updated: true, gender, preferredGender: session.preferredGender });
  } catch (err) {
    logger.error('Update gender error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.put('/api/session/mood', optionalSession, validate(moodSchema), async (req, res) => {
  try {
    const { mood } = req.body;
    const session = req.session;
    session.mood = mood;
    await session.save();
    res.json({ updated: true, mood });
  } catch (err) {
    logger.error('Update mood error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router;
