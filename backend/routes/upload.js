const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs').promises;
const csv = require('csv-parser');
const ExcelJS = require('exceljs');
const mongoose = require('mongoose');
const auth = require('../middleware/auth');
const SchemaMetadata = require('../models/Schema');
const { detectSchema, validateData } = require('../services/schemaDetector');
const { AppError } = require('../middleware/errorHandler');
const { asyncHandler, sanitizeCollectionName } = require('../utils/helpers');
const { createReadStream } = require('fs');

// Configure multer for file uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, 'uploads/');
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, uniqueSuffix + path.extname(file.originalname));
  }
});

const fileFilter = (req, file, cb) => {
  const allowedTypes = ['.csv', '.json', '.xlsx', '.xls'];
  const ext = path.extname(file.originalname).toLowerCase();

  if (allowedTypes.includes(ext)) {
    cb(null, true);
  } else {
    // multer v2: don't pass Error to cb — throw instead
    const err = new AppError('Invalid file type. Only CSV, JSON, and Excel files are allowed', 400);
    cb(err, false);
  }
};

const upload = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: parseInt(process.env.MAX_FILE_SIZE || '10485760') // 10MB default
  }
});

// Parse CSV file
const parseCSV = (filePath) => {
  return new Promise((resolve, reject) => {
    const results = [];
    createReadStream(filePath)
      .pipe(csv())
      .on('data', (data) => results.push(data))
      .on('end', () => resolve(results))
      .on('error', (error) => reject(error));
  });
};

// Parse JSON file
const parseJSON = async (filePath) => {
  const content = await fs.readFile(filePath, 'utf-8');
  const data = JSON.parse(content);
  return Array.isArray(data) ? data : [data];
};

// Parse Excel file
const parseExcel = async (filePath) => {
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.readFile(filePath);

  const worksheet = workbook.worksheets[0];
  if (!worksheet) {
    throw new Error('No worksheet found in Excel file');
  }

  const data = [];
  const headers = [];

  // Get headers from first row
  worksheet.getRow(1).eachCell((cell, colNumber) => {
    headers[colNumber - 1] = cell.value?.toString() || `Column${colNumber}`;
  });

  // Get data rows
  worksheet.eachRow((row, rowNumber) => {
    if (rowNumber === 1) return; // Skip header row

    const rowData = {};
    row.eachCell((cell, colNumber) => {
      const header = headers[colNumber - 1];
      rowData[header] = cell.value;
    });

    // Only add row if it has at least one non-empty value
    if (Object.values(rowData).some(val => val !== null && val !== undefined && val !== '')) {
      data.push(rowData);
    }
  });

  return data;
};

// @route   POST /api/upload
// @desc    Upload and process file
// @access  Private
router.post('/', auth, upload.single('file'), asyncHandler(async (req, res) => {
  if (!req.file) {
    throw new AppError('No file uploaded', 400);
  }

  const { displayName, description } = req.body;

  if (!displayName) {
    throw new AppError('Display name is required', 400);
  }

  const filePath = req.file.path;
  const fileExt = path.extname(req.file.originalname).toLowerCase();

  let data;
  let fileType;

  try {
    // Parse file based on type
    if (fileExt === '.csv') {
      data = await parseCSV(filePath);
      fileType = 'csv';
    } else if (fileExt === '.json') {
      data = await parseJSON(filePath);
      fileType = 'json';
    } else if (fileExt === '.xlsx' || fileExt === '.xls') {
      data = await parseExcel(filePath);
      fileType = 'xlsx';
    } else {
      throw new AppError('Unsupported file type', 400);
    }

    // Validate data
    validateData(data);

    // Detect schema
    const detectedSchema = detectSchema(data);

    // Generate collection name
    const collectionName = sanitizeCollectionName(`user_${req.user._id}_${displayName}`);

    // Check if collection already exists
    const existingSchema = await SchemaMetadata.findOne({ collectionName });
    if (existingSchema) {
      throw new AppError('A collection with this name already exists', 400);
    }

    // Create dynamic collection — reuse if already registered
    const DynamicModel = mongoose.models[collectionName]
      || mongoose.model(collectionName, new mongoose.Schema({}, { strict: false }), collectionName);

    // Insert data into collection
    await DynamicModel.insertMany(data);

    // Save schema metadata
    const schemaMetadata = await SchemaMetadata.create({
      collectionName,
      displayName,
      description: description || '',
      userId: req.user._id,
      fields: detectedSchema,
      recordCount: data.length,
      fileType
    });

    // Clean up uploaded file
    await fs.unlink(filePath);

    res.status(201).json({
      success: true,
      message: 'File uploaded and processed successfully',
      data: {
        collectionName,
        displayName,
        recordCount: data.length,
        fieldCount: detectedSchema.length,
        fields: detectedSchema
      }
    });

  } catch (error) {
    // Clean up file on error
    try {
      await fs.unlink(filePath);
    } catch (unlinkError) {
      console.error('Failed to delete file:', unlinkError);
    }
    throw error;
  }
}));

// @route   GET /api/upload/collections
// @desc    Get all user collections
// @access  Private
router.get('/collections', auth, asyncHandler(async (req, res) => {
  const collections = await SchemaMetadata.find({
    userId: req.user._id,
    isActive: true
  }).sort({ uploadedAt: -1 });

  res.json({
    success: true,
    count: collections.length,
    data: collections
  });
}));

// @route   DELETE /api/upload/:collectionName
// @desc    Delete a collection
// @access  Private
router.delete('/:collectionName', auth, asyncHandler(async (req, res) => {
  const { collectionName } = req.params;

  // Find schema metadata
  const schemaMetadata = await SchemaMetadata.findOne({
    collectionName,
    userId: req.user._id
  });

  if (!schemaMetadata) {
    throw new AppError('Collection not found', 404);
  }

  // Drop the collection
  try {
    await mongoose.connection.db.dropCollection(collectionName);
  } catch (error) {
    // Collection might already be dropped
    console.error('Error dropping collection:', error.message);
  }

  // Delete schema metadata
  await SchemaMetadata.deleteOne({ _id: schemaMetadata._id });

  res.json({
    success: true,
    message: 'Collection deleted successfully'
  });
}));

module.exports = router;
