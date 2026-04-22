const express = require('express');
const router = express.Router();
const mongoose = require('mongoose');
const auth = require('../middleware/auth');
const SchemaMetadata = require('../models/Schema');
const { AppError } = require('../middleware/errorHandler');
const { asyncHandler } = require('../utils/helpers');

// @route   GET /api/schema/:collectionName
// @desc    Get schema details with sample data
// @access  Private
router.get('/:collectionName', auth, asyncHandler(async (req, res) => {
  const { collectionName } = req.params;

  // Get schema metadata
  const schema = await SchemaMetadata.findOne({ 
    collectionName,
    userId: req.user._id 
  });

  if (!schema) {
    throw new AppError('Collection not found', 404);
  }

  // Get sample data
  const DynamicModel = mongoose.model(
    collectionName,
    new mongoose.Schema({}, { strict: false }),
    collectionName
  );

  const sampleData = await DynamicModel.find().limit(5).lean();

  res.json({
    success: true,
    data: {
      ...schema.toObject(),
      sampleData
    }
  });
}));

// @route   PUT /api/schema/:collectionName
// @desc    Update schema metadata
// @access  Private
router.put('/:collectionName', auth, asyncHandler(async (req, res) => {
  const { collectionName } = req.params;
  const { displayName, description, fields } = req.body;

  // Find schema
  const schema = await SchemaMetadata.findOne({ 
    collectionName,
    userId: req.user._id 
  });

  if (!schema) {
    throw new AppError('Collection not found', 404);
  }

  // Update fields
  if (displayName) schema.displayName = displayName;
  if (description !== undefined) schema.description = description;
  if (fields) schema.fields = fields;

  await schema.save();

  res.json({
    success: true,
    message: 'Schema updated successfully',
    data: schema
  });
}));

// @route   GET /api/schema/:collectionName/stats
// @desc    Get collection statistics
// @access  Private
router.get('/:collectionName/stats', auth, asyncHandler(async (req, res) => {
  const { collectionName } = req.params;

  // Get schema metadata
  const schema = await SchemaMetadata.findOne({ 
    collectionName,
    userId: req.user._id 
  });

  if (!schema) {
    throw new AppError('Collection not found', 404);
  }

  // Get dynamic model
  const DynamicModel = mongoose.model(
    collectionName,
    new mongoose.Schema({}, { strict: false }),
    collectionName
  );

  // Get current count
  const currentCount = await DynamicModel.countDocuments();

  // Update record count if different
  if (currentCount !== schema.recordCount) {
    schema.recordCount = currentCount;
    await schema.save();
  }

  // Calculate field statistics
  const fieldStats = [];
  for (const field of schema.fields) {
    const fieldName = field.name;
    
    // Count non-null values
    const nonNullCount = await DynamicModel.countDocuments({
      [fieldName]: { $ne: null, $exists: true }
    });

    // Get unique count for small datasets
    let uniqueCount = null;
    if (currentCount < 10000) {
      const distinctValues = await DynamicModel.distinct(fieldName);
      uniqueCount = distinctValues.length;
    }

    fieldStats.push({
      name: fieldName,
      type: field.type,
      nonNullCount,
      uniqueCount,
      completeness: currentCount > 0 ? (nonNullCount / currentCount * 100).toFixed(2) : 0
    });
  }

  res.json({
    success: true,
    data: {
      collectionName,
      displayName: schema.displayName,
      recordCount: currentCount,
      fieldCount: schema.fields.length,
      uploadedAt: schema.uploadedAt,
      lastUpdated: schema.lastUpdated,
      fieldStats
    }
  });
}));

module.exports = router;
