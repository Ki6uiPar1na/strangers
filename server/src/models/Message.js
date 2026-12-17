const mongoose = require('mongoose');

const messageSchema = new mongoose.Schema({
  roomId: { type: mongoose.Schema.Types.ObjectId, ref: 'ChatRoom', required: true },
  senderId: { type: mongoose.Schema.Types.ObjectId, ref: 'Session', required: true },
  content: { type: String, required: true },
  replyTo: { type: new mongoose.Schema({ id: String, content: String, senderId: String }, { _id: false }), default: null },
  seenAt: { type: Date, default: null },
  reactions: { type: [new mongoose.Schema({ sessionId: String, emoji: String }, { _id: false })], default: [] },
}, { timestamps: { createdAt: 'sentAt', updatedAt: false } });

messageSchema.index({ roomId: 1 });
messageSchema.index({ senderId: 1 });
messageSchema.index({ sentAt: 1 });

module.exports = mongoose.model('Message', messageSchema);
