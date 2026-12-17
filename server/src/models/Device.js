const mongoose = require('mongoose');

const deviceSchema = new mongoose.Schema({
  deviceId: { type: String, required: true, unique: true, index: true },
  firstSeen: { type: Date, default: Date.now },
  lastSeen: { type: Date, default: Date.now },
  ipAddresses: [{ type: String }],
  userAgents: [{ type: String }],
  deviceModel: { type: String, default: null },
  sessionCount: { type: Number, default: 0 },
  sessionIds: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Session' }],
}, { timestamps: true });

deviceSchema.index({ lastSeen: -1 });
deviceSchema.index({ sessionCount: -1 });

module.exports = mongoose.model('Device', deviceSchema);
