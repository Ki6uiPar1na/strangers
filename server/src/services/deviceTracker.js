const Device = require('../models/Device');
const logger = require('../utils/logger');

async function recordDevice({ deviceId, sessionId, ipAddress, userAgent, deviceModel }) {
  if (!deviceId) return;
  try {
    const existing = await Device.findOne({ deviceId });
    if (existing) {
      existing.lastSeen = new Date();
      if (deviceModel) existing.deviceModel = deviceModel;
      if (sessionId && !existing.sessionIds.some(id => id.toString() === sessionId.toString())) {
        existing.sessionIds.push(sessionId);
        existing.sessionCount = existing.sessionIds.length;
      }
      if (ipAddress && !existing.ipAddresses.includes(ipAddress)) {
        existing.ipAddresses.push(ipAddress);
      }
      if (userAgent && !existing.userAgents.includes(userAgent)) {
        existing.userAgents.push(userAgent);
      }
      await existing.save();
    } else {
      await Device.create({
        deviceId,
        firstSeen: new Date(),
        lastSeen: new Date(),
        ipAddresses: ipAddress ? [ipAddress] : [],
        userAgents: userAgent ? [userAgent] : [],
        deviceModel: deviceModel || null,
        sessionCount: sessionId ? 1 : 0,
        sessionIds: sessionId ? [sessionId] : [],
      });
    }
  } catch (err) {
    logger.error('Device tracking error:', err);
  }
}

module.exports = { recordDevice };