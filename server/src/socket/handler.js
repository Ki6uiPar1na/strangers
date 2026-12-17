const { Server } = require('socket.io');
const Session = require('../models/Session');
const ChatRoom = require('../models/ChatRoom');
const Message = require('../models/Message');
const Report = require('../models/Report');
const Analytics = require('../models/Analytics');
const redis = require('../services/redis');
const { generateNickname, generateRoomCode, getIcebreaker } = require('../utils/helpers');
const { containsBadWord } = require('../utils/badwords');
const { recordDevice } = require('../services/deviceTracker');
const logger = require('../utils/logger');
const { createReport } = require('../services/reports');
const { newSessionId, cleanStr, isObjectId } = require('../utils/ids');
const { corsOrigin } = require('../middleware/security');

const MATCHMAKING_KEY = 'matchmaking:queue';
const USER_ROOM_KEY = 'user:room:';
const SOCKET_SESSION_KEY = 'socket:session:';
const ACTIVE_USERS_KEY = 'active:users';

// True if either session has blocked the other.
async function areBlocked(idA, idB) {
  const [a, b] = await Promise.all([
    Session.findById(idA).select('blocked').lean(),
    Session.findById(idB).select('blocked').lean(),
  ]);
  const has = (doc, id) => !!doc && (doc.blocked || []).some((x) => x.toString() === String(id));
  return has(a, idB) || has(b, idA);
}

// Two people in the same chat must never share a nickname. New names are unique already;
// this covers older sessions. Renames `second` (and saves it) when the names clash.
async function ensureDistinctNames(first, second) {
  if (String(first.nickname).toLowerCase() !== String(second.nickname).toLowerCase()) return;
  const fresh = await generateNickname();
  logger.info(`Duplicate nickname ${second.nickname} in a pair, renamed to ${fresh}`);
  second.nickname = fresh;
  await Session.findByIdAndUpdate(second._id, { nickname: fresh });
}

// A chat room holds exactly its two participants, one live socket each.
// Joins the socket, then evicts anyone who should not be there: sockets of other sessions,
// and extra sockets (other tabs/devices) of the same session. The newest socket of a session wins.
async function joinRoomExclusive(io, socket, room) {
  const allowed = new Set([room.user1Id.toString(), room.user2Id.toString()]);
  const mine = String(socket.data.session?._id);
  if (!allowed.has(mine)) return false;
  socket.join(room.roomCode);
  socket.data.roomCode = room.roomCode;
  const members = await io.in(room.roomCode).fetchSockets();
  const keep = new Map(); // session id -> socket id kept
  keep.set(mine, socket.id);
  for (const s of members) {
    const owner = String(s.data?.session?._id);
    if (!allowed.has(owner)) {
      s.leave(room.roomCode);
      continue;
    }
    if (!keep.has(owner)) {
      keep.set(owner, s.id);
    } else if (keep.get(owner) !== s.id) {
      s.leave(room.roomCode);
      io.to(s.id).emit('room-closed', { roomCode: room.roomCode, reason: 'opened-elsewhere' });
    }
  }
  return true;
}

function initializeSocket(server) {
  const io = new Server(server, {
    cors: {
      origin: corsOrigin,
      methods: ['GET', 'POST'],
      credentials: true,
    },
    maxHttpBufferSize: 16 * 1024, // a chat message never needs more; blocks giant payloads
    pingInterval: 25000,
    pingTimeout: 20000,
  });

  io.on('connection', async (socket) => {
    // Only plain strings are accepted (never objects like {"$ne": null}), and the id is never logged:
    // a session id is a login secret.
    const sessionId = cleanStr(socket.handshake.auth?.sessionId);
    if (!sessionId) {
      logger.warn('Socket disconnected - no valid sessionId');
      socket.disconnect(true);
      return;
    }

    const deviceId = cleanStr(socket.handshake.auth?.deviceId, 100);
    let session;
    try {
      session = await Session.findOne({ sessionId });
      if (!session) {
        const nickname = await generateNickname();
        session = await Session.create({
          sessionId: newSessionId(), nickname,
          ipAddress: socket.handshake.address || 'unknown',
          userAgent: socket.handshake.headers['user-agent'] || null,
          deviceId: deviceId || null,
        });
      } else {
        session.lastActive = new Date();
        if (deviceId && !session.deviceId) session.deviceId = deviceId;
        await session.save();
      }
      recordDevice({
        deviceId,
        sessionId: session._id,
        ipAddress: socket.handshake.address,
        userAgent: socket.handshake.headers['user-agent'],
      });
    } catch (err) {
      logger.error('Socket connection error:', err);
      socket.disconnect(true);
      return;
    }

    if (session.banned) {
      socket.emit('banned', { message: 'You are banned from the platform' });
      socket.disconnect(true);
      return;
    }

    const sid = session._id.toString();
    logger.info('Socket connected - session:', sid);

    // Flood protection per connection: limits how many events of each kind arrive per window.
    const LIMITS = { 'send-message': [8, 10000], 'react-message': [20, 10000], 'find-match': [10, 10000], 'next-chat': [10, 10000], 'report-user': [5, 60000], 'block-user': [10, 60000], 'mark-seen': [30, 10000], 'typing': [30, 10000], 'stop-typing': [30, 10000], default: [40, 10000] };
    const hits = new Map();
    socket.use((packet, next) => {
      const ev = packet[0];
      const [max, win] = LIMITS[ev] || LIMITS.default;
      const now = Date.now();
      const arr = (hits.get(ev) || []).filter((t) => now - t < win);
      if (arr.length >= max) {
        const cb = packet[packet.length - 1];
        if (typeof cb === 'function') cb({ error: 'Too fast, slow down' });
        return; // dropped
      }
      arr.push(now);
      hits.set(ev, arr);
      next();
    });
    await redis.set(SOCKET_SESSION_KEY + socket.id, sid);
    socket.data.session = session;

    await redis.sadd(ACTIVE_USERS_KEY, sid);
    const count = await redis.scard(ACTIVE_USERS_KEY);
    logger.info('Active users count after connect:', count);
    broadcastActiveUsers(io);

    socket.on('find-match', async (data, callback) => {
      try {
        const fresh = await Session.findById(session._id).select('verified').lean();
        if (process.env.REQUIRE_VERIFICATION === 'true' && (!fresh || !fresh.verified)) {
          if (typeof callback === 'function') callback({ error: 'Student verification required' });
          return;
        }
        const activeRoom = await redis.get(USER_ROOM_KEY + sid);
        if (activeRoom) {
          logger.warn(`find-match: ${session.nickname} already in room ${activeRoom}`);
          if (typeof callback === 'function') callback({ error: 'Already in a chat room' });
          return;
        }

        logger.info(`find-match: ${session.nickname} (sid=${sid}) gender=${data?.gender} pref=${data?.preferredGender} sessionGender=${session.gender} sessionPref=${session.preferredGender}`);

        const okG = (v) => ['male', 'female', 'other'].includes(v);
        const okP = (v) => ['male', 'female', 'other', 'any'].includes(v);
        const myGender = okG(data?.gender) ? data.gender : (okG(session.gender) ? session.gender : 'other');
        const myPreference = okP(data?.preferredGender) ? data.preferredGender : (okP(session.preferredGender) ? session.preferredGender : 'any');

        await removeFromQueue(sid);

        const queueLen = await redis.llen(MATCHMAKING_KEY);
        logger.info(`find-match: queue has ${queueLen} entries before processing`);
        const maxAttempts = Math.max(queueLen, 5);

        for (let attempt = 0; attempt < maxAttempts; attempt++) {
          const entry = await redis.lpop(MATCHMAKING_KEY);
          if (!entry) {
            logger.info(`find-match: queue empty, queuing ${session.nickname} (${myGender}:${myPreference})`);
            await redis.rpush(MATCHMAKING_KEY, sid + ':' + myGender + ':' + myPreference);
            if (typeof callback === 'function') callback({ queued: true, message: 'Added to queue' });
            return;
          }

          const parts = entry.split(':');
          const waitingSid = parts[0];
          const waitingGender = parts[1] || 'other';
          const waitingPreference = parts[2] || 'any';

          if (waitingSid === sid) continue;

          if (!isGenderCompatible(myGender, myPreference, waitingGender, waitingPreference)) {
            logger.info(`find-match: incompatible with ${waitingSid} (${waitingGender}:${waitingPreference}), pushing back`);
            await redis.rpush(MATCHMAKING_KEY, entry);
            continue;
          }

          if (await areBlocked(sid, waitingSid)) {
            logger.info('find-match: blocked pair, skipping');
            await redis.rpush(MATCHMAKING_KEY, entry);
            continue;
          }

          const partner = await Session.findById(waitingSid);
          if (!partner) {
            logger.warn(`find-match: partner session ${waitingSid} not found, skipping`);
            continue;
          }

          await ensureDistinctNames(session, partner);

          const delay = Math.random() * 200;
          await new Promise(r => setTimeout(r, delay));

          const roomCode = generateRoomCode();
          const icebreaker = getIcebreaker();

          const chatRoom = await ChatRoom.create({
            roomCode,
            user1Id: session._id,
            user2Id: partner._id,
            status: 'active',
            icebreaker,
          });

          await redis.set(USER_ROOM_KEY + sid, roomCode);
          await redis.set(USER_ROOM_KEY + partner._id.toString(), roomCode);

          const partnerSocketId = await findSocketBySessionId(io, partner._id.toString());

          const matchData = {
            roomCode, partnerNickname: partner.nickname, partnerId: partner._id.toString(),
            yourNickname: session.nickname,
            icebreaker, matchedAt: new Date().toISOString(),
          };
          const partnerMatchData = {
            roomCode, partnerNickname: session.nickname, partnerId: session._id.toString(),
            yourNickname: partner.nickname,
            icebreaker, matchedAt: new Date().toISOString(),
          };

          logger.info(`find-match: EMITTING 'matched' to ${session.nickname} for room ${roomCode}`);
          socket.emit('matched', matchData);
          await joinRoomExclusive(io, socket, chatRoom);

          if (partnerSocketId) {
            logger.info(`find-match: EMITTING 'matched' to ${partner.nickname} (socket ${partnerSocketId}) for room ${roomCode}`);
            io.to(partnerSocketId).emit('matched', partnerMatchData);
            const ps = io.sockets.sockets.get(partnerSocketId);
            if (ps) await joinRoomExclusive(io, ps, chatRoom);
          } else {
            logger.warn(`find-match: partner ${partner.nickname} has no socket connected`);
          }

          await Analytics.create({ eventType: 'match_found', eventData: JSON.stringify({ roomCode }) });

          await removeFromQueue(sid);
          await removeFromQueue(waitingSid);

          logger.info(`Matched ${session.nickname} with ${partner.nickname} in room ${roomCode}`);
          return;
        }

        logger.info(`find-match: exhausted attempts, queuing ${session.nickname} (${myGender}:${myPreference})`);
        await redis.rpush(MATCHMAKING_KEY, sid + ':' + myGender + ':' + myPreference);
        if (typeof callback === 'function') callback({ queued: true, message: 'Added to queue' });
        setImmediate(() => tryMatchFromQueue(io));
      } catch (err) {
        logger.error('find-match error:', err);
        if (typeof callback === 'function') callback({ error: 'Internal error' });
      }
    });

    socket.on('join-room', async (data, callback) => {
      try {
        const roomCode = cleanStr(data?.roomCode, 40);
        if (!roomCode) {
          if (typeof callback === 'function') callback({ error: 'Room code required' });
          return;
        }
        const room = await ChatRoom.findOne({ roomCode });
        if (!room) {
          if (typeof callback === 'function') callback({ error: 'Room not found' });
          return;
        }
        const userIds = [room.user1Id.toString(), room.user2Id.toString()];
        if (!userIds.includes(sid)) {
          if (typeof callback === 'function') callback({ error: 'Not a participant of this room' });
          return;
        }
        if (room.status !== 'active') {
          if (typeof callback === 'function') callback({ error: 'Room is no longer active' });
          return;
        }
        await joinRoomExclusive(io, socket, room);
        await redis.set(USER_ROOM_KEY + sid, roomCode);
        socket.data.roomCode = roomCode;
        if (typeof callback === 'function') callback({ joined: true, roomCode });
      } catch (err) {
        logger.error('join-room error:', err);
        if (typeof callback === 'function') callback({ error: 'Internal error' });
      }
    });

    socket.on('send-message', async (data, callback) => {
      try {
        const roomCode = cleanStr(data?.roomCode, 40);
        let content = typeof data?.content === 'string' ? data.content.trim() : '';
        if (content.length > 2000) content = '';
        if (!content || !roomCode) {
          if (typeof callback === 'function') callback({ error: 'Content and roomCode required' });
          return;
        }
        if (containsBadWord(content)) {
          if (typeof callback === 'function') callback({ error: 'Message contains inappropriate content' });
          return;
        }
        const room = await ChatRoom.findOne({ roomCode });
        if (!room) {
          if (typeof callback === 'function') callback({ error: 'Room not found' });
          return;
        }
        const userIds = [room.user1Id.toString(), room.user2Id.toString()];
        if (!userIds.includes(sid)) {
          if (typeof callback === 'function') callback({ error: 'Not a participant of this room' });
          return;
        }
        if (room.status !== 'active') {
          if (typeof callback === 'function') callback({ error: 'Room is no longer active' });
          return;
        }
        if (!socket.rooms.has(roomCode)) {
          if (typeof callback === 'function') callback({ error: 'This chat is open in another tab' });
          return;
        }
        // Optional reply: store a short snapshot of the quoted message from this room.
        let replyTo = null;
        const replyId = data.replyTo;
        if (isObjectId(replyId)) {
          const quoted = await Message.findOne({ _id: replyId, roomId: room._id }).lean();
          if (quoted) {
            replyTo = { id: quoted._id.toString(), content: String(quoted.content).slice(0, 120), senderId: quoted.senderId.toString() };
          }
        }
        const message = await Message.create({
          roomId: room._id, senderId: session._id, content, replyTo,
        });
        const messagePayload = {
          id: message._id.toString(), content: message.content,
          senderId: message.senderId.toString(), senderNickname: session.nickname,
          sentAt: message.sentAt.toISOString(), roomCode, seenAt: null, reactions: [], replyTo,
        };
        io.to(roomCode).emit('new-message', messagePayload);
        await Analytics.create({ eventType: 'message_sent', eventData: JSON.stringify({ roomCode }) });
        if (typeof callback === 'function') callback({ sent: true, message: messagePayload });
      } catch (err) {
        logger.error('send-message error:', err);
        if (typeof callback === 'function') callback({ error: 'Internal error' });
      }
    });

    // Seen receipts: the reader reports they have viewed the room's messages.
    socket.on('mark-seen', async (data) => {
      try {
        const rc = cleanStr(data?.roomCode, 40);
        if (!rc) return;
        const room = await ChatRoom.findOne({ roomCode: rc });
        if (!room || ![room.user1Id.toString(), room.user2Id.toString()].includes(sid)) return;
        const seenAt = new Date();
        const r = await Message.updateMany(
          { roomId: room._id, senderId: { $ne: session._id }, seenAt: null },
          { $set: { seenAt } }
        );
        if (r.modifiedCount > 0) io.to(rc).emit('messages-seen', { roomCode: rc, readerId: sid, seenAt: seenAt.toISOString() });
      } catch (err) {
        logger.error('mark-seen error:', err);
      }
    });

    // Reactions: one emoji per user per message; same emoji again removes it.
    // Any single emoji is allowed (typed from the user's own keyboard).
    const isEmoji = (e) => typeof e === 'string' && e.length > 0 && e.length <= 24 && /^(?:\p{Extended_Pictographic}|\p{Regional_Indicator}|\p{Emoji_Modifier}|\u200d|\ufe0f|\u20e3|[0-9#*](?=\ufe0f?\u20e3)|[\u{E0020}-\u{E007F}])+$/u.test(e);
    socket.on('react-message', async (data, callback) => {
      try {
        const rc = cleanStr(data?.roomCode, 40);
        const { messageId, emoji } = data || {};
        if (!rc || !isObjectId(messageId) || !isEmoji(emoji)) {
          if (typeof callback === 'function') callback({ error: 'Invalid reaction' });
          return;
        }
        const room = await ChatRoom.findOne({ roomCode: rc });
        if (!room || room.status !== 'active' || ![room.user1Id.toString(), room.user2Id.toString()].includes(sid)) {
          if (typeof callback === 'function') callback({ error: 'Not allowed' });
          return;
        }
        const msg = await Message.findOne({ _id: messageId, roomId: room._id });
        if (!msg) {
          if (typeof callback === 'function') callback({ error: 'Message not found' });
          return;
        }
        const existing = msg.reactions.find(x => x.sessionId === sid);
        msg.reactions = msg.reactions.filter(x => x.sessionId !== sid);
        if (!existing || existing.emoji !== emoji) msg.reactions.push({ sessionId: sid, emoji });
        await msg.save();
        io.to(rc).emit('message-reaction', {
          roomCode: rc,
          messageId: String(messageId),
          reactions: msg.reactions.map(x => ({ senderId: x.sessionId, emoji: x.emoji })),
        });
        if (typeof callback === 'function') callback({ ok: true });
      } catch (err) {
        logger.error('react-message error:', err);
        if (typeof callback === 'function') callback({ error: 'Internal error' });
      }
    });

    socket.on('typing', (data) => {
      const rc = cleanStr(data?.roomCode, 40) || socket.data.roomCode;
      if (rc && socket.rooms.has(rc)) socket.to(rc).emit('typing', { sessionId: sid, nickname: session.nickname });
    });

    socket.on('stop-typing', (data) => {
      const rc = cleanStr(data?.roomCode, 40) || socket.data.roomCode;
      if (rc && socket.rooms.has(rc)) socket.to(rc).emit('stop-typing', { sessionId: sid, nickname: session.nickname });
    });

    socket.on('next-chat', async (data, callback) => {
      try {
        // The client doesn't send the room code, so look it up from the user's active room.
        const rc = cleanStr(data?.roomCode, 40) || socket.data.roomCode || await redis.get(USER_ROOM_KEY + sid);
        if (rc) {
          const room = await ChatRoom.findOne({ roomCode: rc, status: 'active' });
          if (room && (room.user1Id.toString() === sid || room.user2Id.toString() === sid)) {
            await ChatRoom.findByIdAndUpdate(room._id, { status: 'ended', endedAt: new Date() });
            const partnerId = room.user1Id.toString() === sid ? room.user2Id.toString() : room.user1Id.toString();
            const partnerSocketId = await findSocketBySessionId(io, partnerId);
            socket.leave(rc);
            await redis.del(USER_ROOM_KEY + sid);
            if (partnerSocketId) {
              io.to(partnerSocketId).emit('partner-disconnected', { roomCode: rc, message: 'Your partner has disconnected' });
              io.to(partnerSocketId).emit('room-closed', { roomCode: rc, closedBy: sid, closedByNickname: session.nickname });
              io.sockets.sockets.get(partnerSocketId)?.leave(rc);
              await redis.del(USER_ROOM_KEY + partnerId);
            }
            await Analytics.create({ eventType: 'chat_ended', eventData: JSON.stringify({ roomCode: rc }) });
          }
        }
        await redis.rpush(MATCHMAKING_KEY, sid + ':' + (session.gender || 'other') + ':' + (session.preferredGender || 'any'));
        if (typeof callback === 'function') callback({ next: true, message: 'Looking for next chat...' });
        // Match right away if someone is already waiting, instead of waiting for the 2s tick.
        setImmediate(() => tryMatchFromQueue(io));
      } catch (err) {
        logger.error('next-chat error:', err);
        if (typeof callback === 'function') callback({ error: 'Internal error' });
      }
    });

    socket.on('block-user', async (data, callback) => {
      try {
        const target = data?.blockedSessionId;
        if (!isObjectId(target) || String(target) === sid) {
          if (typeof callback === 'function') callback({ error: 'Invalid user' });
          return;
        }
        await Session.findByIdAndUpdate(session._id, { $addToSet: { blocked: target } });
        if (typeof callback === 'function') callback({ blocked: true });
      } catch (err) {
        logger.error('block-user error:', err);
        if (typeof callback === 'function') callback({ error: 'Internal error' });
      }
    });

    socket.on('report-user', async (data, callback) => {
      try {
        const result = await createReport(session, {
          roomCode: data?.roomCode, reason: data?.reason, details: data?.details,
        });
        if (typeof callback === 'function') callback(result);
      } catch (err) {
        logger.error('report-user error:', err);
        if (typeof callback === 'function') callback({ error: 'Internal error' });
      }
    });

    socket.on('disconnect', async () => {
      try {
        await redis.srem(ACTIVE_USERS_KEY, sid);
        broadcastActiveUsers(io);

        const rc = await redis.get(USER_ROOM_KEY + sid);
        if (rc) {
          const room = await ChatRoom.findOne({ roomCode: rc });
          if (room && room.status === 'active' &&
              (room.user1Id.toString() === sid || room.user2Id.toString() === sid)) {
            await ChatRoom.findByIdAndUpdate(room._id, { status: 'ended', endedAt: new Date() });
            const partnerId = room.user1Id.toString() === sid ? room.user2Id.toString() : room.user1Id.toString();
            const partnerSocketId = await findSocketBySessionId(io, partnerId);
            io.to(rc).emit('partner-disconnected', { roomCode: rc, message: 'Your partner has disconnected' });
            io.to(rc).emit('room-closed', { roomCode: rc, closedBy: sid, closedByNickname: session.nickname, reason: 'disconnect' });
            if (partnerSocketId) {
              io.sockets.sockets.get(partnerSocketId)?.leave(rc);
              await redis.del(USER_ROOM_KEY + partnerId);
            }
          }
        }

        await redis.del(USER_ROOM_KEY + sid);
        await redis.del(SOCKET_SESSION_KEY + socket.id);
        await removeFromQueue(sid);
      } catch (err) {
        logger.error('disconnect cleanup error:', err);
      }
    });
  });

  return io;
}

async function findSocketBySessionId(io, sid) {
  const sockets = await io.fetchSockets();
  for (const s of sockets) {
    const stored = await redis.get(SOCKET_SESSION_KEY + s.id);
    if (stored === sid) return s.id;
  }
  return null;
}

async function broadcastActiveUsers(io) {
  try {
    const count = await redis.scard(ACTIVE_USERS_KEY);
    io.emit('active-users', { count });
  } catch (err) {
    logger.error('broadcastActiveUsers error:', err);
  }
}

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

// Only one matching pass at a time; a request made mid-pass triggers one more pass right after.
let matchingNow = false;
let matchAgain = false;
async function tryMatchFromQueue(io) {
  if (matchingNow) { matchAgain = true; return; }
  matchingNow = true;
  try {
    do {
      matchAgain = false;
      await tryMatchOnce(io);
    } while (matchAgain);
  } finally {
    matchingNow = false;
  }
}

async function tryMatchOnce(io) {
  try {
    const a = await redis.lpop(MATCHMAKING_KEY);
    if (!a) return;
    const b = await redis.lpop(MATCHMAKING_KEY);
    if (!b) {
      await redis.rpush(MATCHMAKING_KEY, a);
      return;
    }

    const partsA = a.split(':');
    const partsB = b.split(':');

    const sidA = partsA[0];
    const genderA = partsA[1] || 'other';
    const prefA = partsA[2] || 'any';
    const sidB = partsB[0];
    const genderB = partsB[1] || 'other';
    const prefB = partsB[2] || 'any';

    logger.info(`[Tick] Popped ${sidA} (${genderA}:${prefA}) and ${sidB} (${genderB}:${prefB})`);

    if (sidA === sidB) {
      logger.warn('[Tick] Same session in queue twice, pushing back one');
      await redis.rpush(MATCHMAKING_KEY, a);
      return;
    }

    if (!isGenderCompatible(genderA, prefA, genderB, prefB)) {
      logger.info('[Tick] Incompatible, pushing back both');
      await redis.rpush(MATCHMAKING_KEY, b);
      await redis.rpush(MATCHMAKING_KEY, a);
      return;
    }

    if (await areBlocked(sidA, sidB)) {
      logger.info('[Tick] Blocked pair, pushing back both');
      await redis.rpush(MATCHMAKING_KEY, b);
      await redis.rpush(MATCHMAKING_KEY, a);
      return;
    }

    const [sessionA, sessionB] = await Promise.all([
      Session.findById(sidA),
      Session.findById(sidB),
    ]);

    if (!sessionA || !sessionB) {
      if (sessionA) await redis.rpush(MATCHMAKING_KEY, a);
      if (sessionB) await redis.rpush(MATCHMAKING_KEY, b);
      return;
    }

    await ensureDistinctNames(sessionA, sessionB);

    const roomCode = generateRoomCode();
    const icebreaker = getIcebreaker();

    const chatRoom = await ChatRoom.create({
      roomCode,
      user1Id: sessionA._id,
      user2Id: sessionB._id,
      status: 'active',
      icebreaker,
    });

    await redis.set(USER_ROOM_KEY + sidA, roomCode);
    await redis.set(USER_ROOM_KEY + sidB, roomCode);

    const socketIdA = await findSocketBySessionId(io, sidA);
    const socketIdB = await findSocketBySessionId(io, sidB);

    const matchDataA = {
      roomCode, partnerNickname: sessionB.nickname, partnerId: sessionB._id.toString(),
      yourNickname: sessionA.nickname,
      icebreaker, matchedAt: new Date().toISOString(),
    };
    const matchDataB = {
      roomCode, partnerNickname: sessionA.nickname, partnerId: sessionA._id.toString(),
      yourNickname: sessionB.nickname,
      icebreaker, matchedAt: new Date().toISOString(),
    };

    if (socketIdA) {
      io.to(socketIdA).emit('matched', matchDataA);
      const sa = io.sockets.sockets.get(socketIdA);
      if (sa) await joinRoomExclusive(io, sa, chatRoom);
    }
    if (socketIdB) {
      io.to(socketIdB).emit('matched', matchDataB);
      const sb = io.sockets.sockets.get(socketIdB);
      if (sb) await joinRoomExclusive(io, sb, chatRoom);
    }

    await Analytics.create({ eventType: 'match_found', eventData: JSON.stringify({ roomCode }) });
    logger.info(`[Tick] Matched ${sessionA.nickname} with ${sessionB.nickname} in room ${roomCode}`);
  } catch (err) {
    logger.error('tryMatchFromQueue error:', err);
  }
}

function startMatchmakingLoop(io) {
  setInterval(() => tryMatchFromQueue(io), 500);
  logger.info('Matchmaking loop started (every 2s)');
}

module.exports = { initializeSocket, startMatchmakingLoop };
