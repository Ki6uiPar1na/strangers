const mongoose = require('mongoose');

const reportSchema = new mongoose.Schema({
  reporterId: { type: mongoose.Schema.Types.ObjectId, ref: 'Session', required: true },
  reportedId: { type: mongoose.Schema.Types.ObjectId, ref: 'Session', required: true },
  reporterDeviceId: { type: String, default: null },
  reportedDeviceId: { type: String, default: null },
  reporterIp: { type: String, default: null },
  reportedIp: { type: String, default: null },
  reason: { type: String, required: true },
  details: { type: String, default: null },
  roomId: { type: String, default: null },
  messages: [{ sender: String, content: String, timestamp: Date }],
  status: { type: String, enum: ['pending', 'resolved'], default: 'pending' },
  resolvedAt: { type: Date, default: null },
}, { timestamps: { createdAt: 'createdAt', updatedAt: false } });

reportSchema.index({ status: 1 });
reportSchema.index({ createdAt: 1 });

module.exports = mongoose.model('Report', reportSchema);
