const mongoose = require('mongoose');

const fieldSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true
  },
  type: {
    type: String,
    required: true,
    enum: ['String', 'Number', 'Date', 'Boolean', 'Array', 'Object', 'Mixed']
  },
  description: {
    type: String,
    default: ''
  },
  examples: [{
    type: mongoose.Schema.Types.Mixed
  }],
  required: {
    type: Boolean,
    default: false
  },
  unique: {
    type: Boolean,
    default: false
  }
}, { _id: false });

const schemaMetadataSchema = new mongoose.Schema({
  collectionName: {
    type: String,
    required: true,
    unique: true
  },
  displayName: {
    type: String,
    required: true
  },
  description: {
    type: String,
    default: ''
  },
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  fields: [fieldSchema],
  recordCount: {
    type: Number,
    default: 0
  },
  uploadedAt: {
    type: Date,
    default: Date.now
  },
  lastUpdated: {
    type: Date,
    default: Date.now
  },
  fileType: {
    type: String,
    enum: ['csv', 'json', 'xlsx'],
    required: true
  },
  isActive: {
    type: Boolean,
    default: true
  }
});

// Update lastUpdated on save
schemaMetadataSchema.pre('save', function(next) {
  this.lastUpdated = Date.now();
  next();
});

module.exports = mongoose.model('SchemaMetadata', schemaMetadataSchema);
