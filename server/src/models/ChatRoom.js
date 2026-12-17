const mongoose = require('mongoose');

const chatRoomSchema = new mongoose.Schema({
  roomCode: { type: String, required: true, unique: true, index: true },
  user1Id: { type: mongoose.Schema.Types.ObjectId, ref: 'Session', required: true },
  user2Id: { type: mongoose.Schema.Types.ObjectId, ref: 'Session', required: true },
  status: { type: String, enum: ['active', 'ended'], default: 'active' },
  icebreaker: { type: String, default: null },
  endedAt: { type: Date, default: null },
}, { timestamps: { createdAt: 'createdAt', updatedAt: false } });

chatRoomSchema.index({ status: 1 });
chatRoomSchema.index({ user1Id: 1 });
chatRoomSchema.index({ user2Id: 1 });

module.exports = mongoose.model('ChatRoom', chatRoomSchema);
