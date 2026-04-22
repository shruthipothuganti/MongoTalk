// Safety Validator Service
// Validates queries are read-only and prevents dangerous operations

class SafetyValidator {
  constructor() {
    this.dangerousOperations = [
      '$out', '$merge', '$currentOp', '$changeStream',
      'drop', 'dropDatabase', 'dropCollection',
      'insert', 'insertOne', 'insertMany',
      'update', 'updateOne', 'updateMany', 'replaceOne',
      'delete', 'deleteOne', 'deleteMany', 'remove',
      'findAndModify', 'findOneAndDelete', 'findOneAndUpdate', 'findOneAndReplace',
      'bulkWrite', 'createIndex', 'createIndexes',
      'renameCollection', 'mapReduce'
    ];

    this.maxNestingDepth = 10;
    this.maxArrayLength = 100;
  }

  validateQuery(query, options = {}) {
    try {
      // Check if query is an object
      if (typeof query !== 'object' || query === null) {
        throw new Error('Query must be a valid object');
      }

      // Check for dangerous operations
      this.checkDangerousOperations(query);

      // Validate nesting depth
      this.checkNestingDepth(query, 0);

      // Check for code injection
      this.checkForInjection(query);

      // Validate aggregation pipeline if present
      if (Array.isArray(query)) {
        this.validateAggregationPipeline(query);
      }

      return {
        isValid: true,
        sanitized: this.sanitizeQuery(query)
      };
    } catch (error) {
      return {
        isValid: false,
        error: error.message,
        sanitized: null
      };
    }
  }

  checkDangerousOperations(obj, path = '') {
    if (typeof obj !== 'object' || obj === null) {
      return;
    }

    for (const [key, value] of Object.entries(obj)) {
      // Check if key contains dangerous operation
      const lowerKey = key.toLowerCase();
      for (const dangerous of this.dangerousOperations) {
        if (lowerKey.includes(dangerous.toLowerCase())) {
          throw new Error(`Dangerous operation detected: ${key}`);
        }
      }

      // Recursively check nested objects
      if (typeof value === 'object' && value !== null) {
        this.checkDangerousOperations(value, `${path}.${key}`);
      }
    }
  }

  checkNestingDepth(obj, depth) {
    if (depth > this.maxNestingDepth) {
      throw new Error(`Query nesting depth exceeds maximum (${this.maxNestingDepth})`);
    }

    if (typeof obj !== 'object' || obj === null) {
      return;
    }

    for (const value of Object.values(obj)) {
      if (typeof value === 'object' && value !== null) {
        this.checkNestingDepth(value, depth + 1);
      }
    }
  }

  checkForInjection(obj) {
    if (typeof obj !== 'object' || obj === null) {
      return;
    }

    for (const [key, value] of Object.entries(obj)) {
      // Check for suspicious patterns in keys
      if (key.includes('$where') || key.includes('$function')) {
        throw new Error('JavaScript execution not allowed in queries');
      }

      // Check string values for injection patterns
      if (typeof value === 'string') {
        if (value.includes('function') || value.includes('=>') || value.includes('eval')) {
          throw new Error('Potential code injection detected');
        }
      }

      // Recursively check nested objects
      if (typeof value === 'object' && value !== null) {
        this.checkForInjection(value);
      }
    }
  }

  validateAggregationPipeline(pipeline) {
    if (!Array.isArray(pipeline)) {
      throw new Error('Aggregation pipeline must be an array');
    }

    if (pipeline.length > 20) {
      throw new Error('Aggregation pipeline too long (max 20 stages)');
    }

    const allowedStages = [
      '$match', '$project', '$sort', '$limit', '$skip',
      '$group', '$unwind', '$lookup', '$addFields',
      '$count', '$facet', '$bucket', '$sortByCount'
    ];

    for (const stage of pipeline) {
      if (typeof stage !== 'object' || stage === null) {
        throw new Error('Invalid pipeline stage');
      }

      const stageKeys = Object.keys(stage);
      if (stageKeys.length === 0) {
        throw new Error('Empty pipeline stage');
      }

      // Check if stage is allowed
      const stageOp = stageKeys[0];
      if (!allowedStages.includes(stageOp)) {
        throw new Error(`Pipeline stage not allowed: ${stageOp}`);
      }

      // Check stage for dangerous operations
      this.checkDangerousOperations(stage);
    }
  }

  sanitizeQuery(query) {
    if (typeof query !== 'object' || query === null) {
      return query;
    }

    if (Array.isArray(query)) {
      return query.map(item => this.sanitizeQuery(item));
    }

    const sanitized = {};
    for (const [key, value] of Object.entries(query)) {
      // Skip null or undefined values
      if (value === null || value === undefined) {
        continue;
      }

      // Recursively sanitize nested objects
      if (typeof value === 'object') {
        sanitized[key] = this.sanitizeQuery(value);
      } else {
        sanitized[key] = value;
      }
    }

    return sanitized;
  }

  isReadOnlyQuery(query) {
    try {
      const validation = this.validateQuery(query);
      return validation.isValid;
    } catch (error) {
      return false;
    }
  }
}

module.exports = SafetyValidator;
