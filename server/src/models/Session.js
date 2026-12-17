const mongoose = require('mongoose');

const sessionSchema = new mongoose.Schema({
  sessionId: { type: String, required: true, unique: true, index: true },
  nickname: { type: String, required: true },
  ipAddress: { type: String, default: 'unknown' },
  userAgent: { type: String, default: null },
  mood: { type: String, default: 'neutral' },
  gender: { type: String, enum: ['male', 'female', 'other'], default: null },
  preferredGender: { type: String, enum: ['male', 'female', 'other', 'any'], default: 'any' },
  deviceModel: { type: String, default: null },
  deviceId: { type: String, default: null, index: true },
  blocked: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Session' }],
  // Real identity: only ever read by admin routes (select: false hides it everywhere else).
  roll: { type: String, default: null, select: false, index: true },
  reg: { type: String, default: null, select: false },
  verified: { type: Boolean, default: false },
  banned: { type: Boolean, default: false },
  banReason: { type: String, default: null },
  banExpires: { type: Date, default: null },
}, { timestamps: { createdAt: 'createdAt', updatedAt: false } });

sessionSchema.index({ ipAddress: 1 });
sessionSchema.index({ createdAt: 1 });

module.exports = mongoose.model('Session', sessionSchema);
