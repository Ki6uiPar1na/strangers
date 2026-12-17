const express = require('express');
const Session = require('../models/Session');
const ChatRoom = require('../models/ChatRoom');
const Message = require('../models/Message');
const Report = require('../models/Report');
const Analytics = require('../models/Analytics');
const redis = require('../services/redis');
const { generateRoomCode, getIcebreaker } = require('../utils/helpers');
const { containsBadWord } = require('../utils/badwords');
const { optionalSession } = require('../middleware/auth');
const { chatLimiter } = require('../middleware/rateLimit');
const { validate } = require('../middleware/validate');
const { createReport } = require('../services/reports');
const { z } = require('zod');
const logger = require('../utils/logger');

const { requireVerified } = require('../middleware/auth');

const router = express.Router();

const MATCHMAKING_KEY = 'matchmaking:queue';
const USER_ROOM_KEY = 'user:room:';
const ACTIVE_USERS_KEY = 'active:users';

const sendMessageSchema = z.object({
  roomCode: z.string().min(1, 'Room code is required'),
  content: z.string().min(1, 'Message content is required').max(2000, 'Message too long'),
});

const reportSchema = z.object({
  reason: z.string().min(1, 'Reason is required').max(500),
  details: z.string().max(2000).optional(),
  roomCode: z.string().min(1).max(40),
}).passthrough();

router.get('/api/match/active', async (req, res) => {
  try {
    const count = await redis.scard(ACTIVE_USERS_KEY);
    const queueLen = await redis.llen(MATCHMAKING_KEY);
    res.json({ activeUsers: count, searching: queueLen });
  } catch (err) {
    res.json({ activeUsers: 0, searching: 0 });
  }
});

router.get('/api/stats/unique-devices', async (req, res) => {
  try {
    const devices = await Session.distinct('deviceId', { deviceId: { $ne: null } });
    res.json({ uniqueDevices: devices.length });
  } catch (err) {
    res.json({ uniqueDevices: 0 });
  }
});

function isGenderCompatible(myGender, myPreference, theirGender, theirPreference) {
  if (!myGender || !theirGender) return true;
  if (myPreference === 'any' || theirPreference === 'any') return true;
  return myGender === theirPreference && theirGender === myPreference;
}

async function removeFromQueue(sid) {
  const len = await redis.llen(MATCHMAKING_KEY);
  if (!len) return;
  const entries = await redis.lrange(MATCHMAKING_KEY, 0, len);
  for (const entry of entries) {
    if (entry.startsWith(sid + ':')) {
      await redis.lrem(MATCHMAKING_KEY, 1, entry);
    }
  }
}

router.post('/api/match/find', optionalSession, requireVerified, async (req, res) => {
  try {
    const session = req.session;
    const sid = session._id.toString();
    const myGender = session.gender || 'other';
    const myPreference = session.preferredGender || 'any';
    const io = req.app.get('io');

    const activeRoom = await redis.get(USER_ROOM_KEY + sid);
    if (activeRoom) {
      return res.status(400).json({ error: 'Already in a chat room' });
    }

    await removeFromQueue(sid);

    const queueLen = await redis.llen(MATCHMAKING_KEY);
    const maxAttempts = Math.max(queueLen, 5);

    for (let attempt = 0; attempt < maxAttempts; attempt++) {
      const entry = await redis.lpop(MATCHMAKING_KEY);
      if (!entry) {
        await redis.rpush(MATCHMAKING_KEY, sid + ':' + myGender + ':' + myPreference);
        return res.json({ queued: true, message: 'Added to matchmaking queue' });
      }

      const parts = entry.split(':');
      const waitingSid = parts[0];
      const waitingGender = parts[1] || 'other';
      const waitingPreference = parts[2] || 'any';

      if (waitingSid === sid) continue;

      if (!isGenderCompatible(myGender, myPreference, waitingGender, waitingPreference)) {
        await redis.rpush(MATCHMAKING_KEY, entry);
        continue;
      }

      const partner = await Session.findById(waitingSid);
      if (partner) {
        const roomCode = generateRoomCode();
        const icebreaker = getIcebreaker();

        await ChatRoom.create({
          roomCode, user1Id: session._id, user2Id: partner._id,
          status: 'active', icebreaker,
        });

        await redis.set(USER_ROOM_KEY + sid, roomCode);
        await redis.set(USER_ROOM_KEY + partner._id.toString(), roomCode);
        await Analytics.create({ eventType: 'match_found', eventData: JSON.stringify({ roomCode }) });

        if (io) {
          const partnerSocketId = await findSocketBySessionId(io, partner._id.toString());
          if (partnerSocketId) {
            io.to(partnerSocketId).emit('matched', {
              roomCode, partnerNickname: session.nickname, yourNickname: partner.nickname,
              icebreaker, matchedAt: new Date().toISOString(),
            });
            io.sockets.sockets.get(partnerSocketId)?.join(roomCode);
          }
        }

        await removeFromQueue(sid);
        await removeFromQueue(waitingSid);

        return res.json({
          matched: true, roomCode, partnerNickname: partner.nickname,
          yourNickname: session.nickname, icebreaker,
        });
      }
    }

    await redis.rpush(MATCHMAKING_KEY, sid + ':' + myGender + ':' + myPreference);
    return res.json({ queued: true, message: 'Added to matchmaking queue' });
  } catch (err) {
    logger.error('Match find error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

async function findSocketBySessionId(io, sid) {
  if (!io) return null;
  const sockets = await io.fetchSockets();
  for (const s of sockets) {
    const stored = await redis.get('socket:session:' + s.id);
    if (stored === sid) return s.id;
  }
  return null;
}

router.post('/api/chat/send', optionalSession, requireVerified, chatLimiter, validate(sendMessageSchema), async (req, res) => {
  try {
    const { roomCode, content } = req.body;
    const session = req.session;

    if (containsBadWord(content)) {
      return res.status(400).json({ error: 'Message contains inappropriate content' });
    }

    const room = await ChatRoom.findOne({ roomCode });
    if (!room) return res.status(404).json({ error: 'Room not found' });
    if (![room.user1Id.toString(), room.user2Id.toString()].includes(session._id.toString())) {
      return res.status(403).json({ error: 'Not a participant of this room' });
    }
    if (room.status !== 'active') return res.status(400).json({ error: 'Room is no longer active' });

    const message = await Message.create({
      roomId: room._id,
      senderId: session._id,
      content,
    });

    await Analytics.create({ eventType: 'message_sent', eventData: JSON.stringify({ roomCode }) });

    res.json({
      sent: true,
      message: {
        id: message._id.toString(),
        content: message.content,
        senderId: message.senderId.toString(),
        senderNickname: session.nickname,
        sentAt: message.sentAt.toISOString(),
        roomCode,
        seenAt: null,
        reactions: [],
      },
    });
  } catch (err) {
    logger.error('Send message error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.get('/api/chat/messages/:roomCode', optionalSession, async (req, res) => {
  try {
    const { roomCode } = req.params;
    const session = req.session;

    const room = await ChatRoom.findOne({ roomCode });
    if (!room) return res.status(404).json({ error: 'Room not found' });
    if (![room.user1Id.toString(), room.user2Id.toString()].includes(session._id.toString())) {
      return res.status(403).json({ error: 'Not a participant of this room' });
    }

    const messages = await Message.find({ roomId: room._id })
      .sort({ sentAt: 1 })
      .populate('senderId', 'nickname')
      .lean();

    res.json({
      roomCode,
      messages: messages.map(m => ({
        id: m._id.toString(),
        content: m.content,
        senderId: m.senderId._id.toString(),
        senderNickname: m.senderId.nickname,
        sentAt: m.sentAt.toISOString(),
        seenAt: m.seenAt ? m.seenAt.toISOString() : null,
        replyTo: m.replyTo || null,
        reactions: (m.reactions || []).map(x => ({ senderId: x.sessionId, emoji: x.emoji })),
      })),
    });
  } catch (err) {
    logger.error('Get messages error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.post('/api/chat/next', optionalSession, async (req, res) => {
  try {
    const session = req.session;
    const sid = session._id.toString();
    const roomCode = await redis.get(USER_ROOM_KEY + sid);

    if (roomCode) {
      const room = await ChatRoom.findOne({ roomCode });
      if (room && (room.user1Id.toString() === sid || room.user2Id.toString() === sid)) {
        await ChatRoom.findByIdAndUpdate(room._id, { status: 'ended', endedAt: new Date() });
        await redis.del(USER_ROOM_KEY + room.user1Id.toString());
        await redis.del(USER_ROOM_KEY + room.user2Id.toString());
        await Analytics.create({ eventType: 'chat_ended', eventData: JSON.stringify({ roomCode }) });
      }
    }

    await redis.rpush(MATCHMAKING_KEY, sid + ':' + (session.gender || 'other') + ':' + (session.preferredGender || 'any'));
    res.json({ next: true, message: 'Looking for next chat...' });
  } catch (err) {
    logger.error('Next chat error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.post('/api/report', optionalSession, chatLimiter, validate(reportSchema), async (req, res) => {
  try {
    const { reason, details, roomCode } = req.body;
    const result = await createReport(req.session, { roomCode, reason, details });
    if (result.error) return res.status(400).json({ error: result.error });
    res.json(result);
  } catch (err) {
    logger.error('Report error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router;
