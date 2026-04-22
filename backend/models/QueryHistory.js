const mongoose = require('mongoose');

const queryHistorySchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true
  },
  collectionName: {
    type: String,
    required: true,
    index: true
  },
  naturalLanguage: {
    type: String,
    required: true
  },
  mongoQuery: {
    type: mongoose.Schema.Types.Mixed,
    required: true
  },
  resultCount: {
    type: Number,
    default: 0
  },
  executionTime: {
    type: Number,
    default: 0
  },
  success: {
    type: Boolean,
    default: true
  },
  error: {
    type: String,
    default: null
  },
  explanation: {
    type: String,
    default: ''
  },
  timestamp: {
    type: Date,
    default: Date.now,
    index: true
  },
  embedding: {
    type: [Number],
    default: null
  }
});

// Compound index for efficient queries
queryHistorySchema.index({ userId: 1, timestamp: -1 });
queryHistorySchema.index({ collectionName: 1, timestamp: -1 });

module.exports = mongoose.model('QueryHistory', queryHistorySchema);
