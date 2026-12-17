const Session = require('../models/Session');
const ChatRoom = require('../models/ChatRoom');
const Message = require('../models/Message');
const Report = require('../models/Report');
const Analytics = require('../models/Analytics');

// Builds a report from what the SERVER knows. The browser only says which chat and why:
// the reported person and the message evidence come from the database, so nobody can report
// a stranger or attach made-up messages.
async function createReport(session, { roomCode, reason, details }) {
  if (typeof roomCode !== 'string' || !roomCode) return { error: 'Chat room required' };
  if (typeof reason !== 'string' || !reason.trim()) return { error: 'Reason required' };
  reason = reason.trim().slice(0, 500);
  details = typeof details === 'string' && details.trim() ? details.trim().slice(0, 2000) : null;

  const room = await ChatRoom.findOne({ roomCode });
  const me = session._id.toString();
  if (!room || ![room.user1Id.toString(), room.user2Id.toString()].includes(me)) {
    return { error: 'You can only report someone from your own chat' };
  }
  const reportedId = room.user1Id.toString() === me ? room.user2Id : room.user1Id;

  const dup = await Report.findOne({ reporterId: session._id, reportedId, roomId: roomCode }).lean();
  if (dup) return { reported: true, reportId: dup._id.toString() };

  const [reported, recent] = await Promise.all([
    Session.findById(reportedId).select('deviceId ipAddress').lean(),
    Message.find({ roomId: room._id }).sort({ sentAt: -1 }).limit(30).lean(),
  ]);
  const messages = recent.reverse().map((m) => ({
    sender: m.senderId.toString() === reportedId.toString() ? 'reported' : 'reporter',
    content: m.content,
    timestamp: m.sentAt,
  }));

  const report = await Report.create({
    reporterId: session._id, reportedId,
    reporterDeviceId: session.deviceId || null,
    reportedDeviceId: reported?.deviceId || null,
    reporterIp: session.ipAddress || null,
    reportedIp: reported?.ipAddress || null,
    reason, details, roomId: roomCode, messages,
  });
  await Analytics.create({ eventType: 'user_reported', eventData: JSON.stringify({ reportedSessionId: reportedId.toString(), reason }) });
  return { reported: true, reportId: report._id.toString() };
}

module.exports = { createReport };
