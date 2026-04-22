const express = require('express');
const router = express.Router();
const mongoose = require('mongoose');
const auth = require('../middleware/auth');
const SchemaMetadata = require('../models/Schema');
const QueryHistory = require('../models/QueryHistory');
const NaturalLanguageProcessor = require('../services/nlProcessor');
const SafetyValidator = require('../services/safetyValidator');
const { AppError } = require('../middleware/errorHandler');
const { asyncHandler, paginate } = require('../utils/helpers');

const nlProcessor = new NaturalLanguageProcessor();
const safetyValidator = new SafetyValidator();

// @route   POST /api/query/execute
// @desc    Execute natural language query
// @access  Private
router.post('/execute', auth, asyncHandler(async (req, res) => {
  const { collectionName, naturalLanguage, limit = 100 } = req.body;

  // Validation
  if (!collectionName || !naturalLanguage) {
    throw new AppError('Collection name and query are required', 400);
  }

  // Get schema metadata
  const schema = await SchemaMetadata.findOne({
    collectionName,
    userId: req.user._id
  });

  if (!schema) {
    throw new AppError('Collection not found', 404);
  }

  const startTime = Date.now();
  let queryResult;

  try {
    // Process natural language to MongoDB query
    const { query, explanation, confidence } = await nlProcessor.processQuery(
      naturalLanguage,
      schema
    );

    // Validate query safety
    const validation = safetyValidator.validateQuery(query);

    if (!validation.isValid) {
      throw new AppError(`Query validation failed: ${validation.error}`, 400);
    }

    // Get dynamic model — reuse if already registered to avoid Mongoose "overwrite" error
    const DynamicModel = mongoose.models[collectionName]
      || mongoose.model(collectionName, new mongoose.Schema({}, { strict: false }), collectionName);

    // Execute query — Gemini may return an aggregation pipeline (array) or a plain find filter (object)
    const limitNum = Math.min(parseInt(limit) || 100, 1000);
    let results;

    if (Array.isArray(validation.sanitized)) {
      // Aggregation pipeline (e.g. group by, sort with limit, etc.)
      // Append a $limit stage if not already present
      const pipeline = validation.sanitized;
      const hasLimit = pipeline.some(stage => stage.$limit !== undefined);
      if (!hasLimit) pipeline.push({ $limit: limitNum });
      results = await DynamicModel.aggregate(pipeline);
    } else {
      // Standard find query
      results = await DynamicModel.find(validation.sanitized).limit(limitNum).lean();
    }

    const executionTime = Date.now() - startTime;

    // Save to history
    await QueryHistory.create({
      userId: req.user._id,
      collectionName,
      naturalLanguage,
      mongoQuery: query,
      resultCount: results.length,
      executionTime,
      success: true,
      explanation
    });

    queryResult = {
      success: true,
      data: {
        results,
        count: results.length,
        query,
        explanation,
        confidence,
        executionTime
      }
    };

  } catch (error) {
    const executionTime = Date.now() - startTime;

    // Save failed query to history
    await QueryHistory.create({
      userId: req.user._id,
      collectionName,
      naturalLanguage,
      mongoQuery: {},
      resultCount: 0,
      executionTime,
      success: false,
      error: error.message
    });

    throw error;
  }

  res.json(queryResult);
}));

// @route   GET /api/query/history
// @desc    Get user query history
// @access  Private
router.get('/history', auth, asyncHandler(async (req, res) => {
  const { collectionName, page = 1, limit = 50 } = req.query;

  const filter = { userId: req.user._id };
  if (collectionName) {
    filter.collectionName = collectionName;
  }

  const { skip, limit: limitNum } = paginate(page, limit);

  const [history, total] = await Promise.all([
    QueryHistory.find(filter)
      .sort({ timestamp: -1 })
      .skip(skip)
      .limit(limitNum)
      .lean(),
    QueryHistory.countDocuments(filter)
  ]);

  // Calculate statistics
  const stats = await QueryHistory.aggregate([
    { $match: filter },
    {
      $group: {
        _id: null,
        totalQueries: { $sum: 1 },
        successfulQueries: {
          $sum: { $cond: ['$success', 1, 0] }
        },
        avgExecutionTime: { $avg: '$executionTime' }
      }
    }
  ]);

  res.json({
    success: true,
    data: history,
    pagination: {
      page: parseInt(page),
      limit: limitNum,
      total,
      pages: Math.ceil(total / limitNum)
    },
    stats: stats[0] || {
      totalQueries: 0,
      successfulQueries: 0,
      avgExecutionTime: 0
    }
  });
}));

// @route   GET /api/query/suggestions/:collectionName
// @desc    Get smart query suggestions
// @access  Private
router.get('/suggestions/:collectionName', auth, asyncHandler(async (req, res) => {
  const { collectionName } = req.params;

  // Get schema metadata
  const schema = await SchemaMetadata.findOne({
    collectionName,
    userId: req.user._id
  });

  if (!schema) {
    throw new AppError('Collection not found', 404);
  }

  // Generate suggestions
  const suggestions = await nlProcessor.generateSuggestions(schema);

  res.json({
    success: true,
    data: suggestions
  });
}));

module.exports = router;
