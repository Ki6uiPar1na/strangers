const mongoose = require('mongoose');

const analyticsSchema = new mongoose.Schema({
  eventType: { type: String, required: true, index: true },
  eventData: { type: String, default: null },
}, { timestamps: { createdAt: 'createdAt', updatedAt: false } });

analyticsSchema.index({ createdAt: 1 });

module.exports = mongoose.model('Analytics', analyticsSchema);
