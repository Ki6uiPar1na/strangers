const mongoose = require('mongoose');

const banSchema = new mongoose.Schema({
  sessionId: { type: mongoose.Schema.Types.ObjectId, ref: 'Session', default: null },
  deviceId: { type: String, default: null },
  ipAddress: { type: String, default: null },
  roll: { type: String, default: null },
  reason: { type: String, required: true },
  type: { type: String, enum: ['temporary', 'permanent'], default: 'permanent' },
  expiresAt: { type: Date, default: null },
}, { timestamps: { createdAt: 'createdAt', updatedAt: false } });

banSchema.index({ sessionId: 1 });
banSchema.index({ ipAddress: 1 });
banSchema.index({ roll: 1 });
banSchema.index({ expiresAt: 1 });

module.exports = mongoose.model('Ban', banSchema);
