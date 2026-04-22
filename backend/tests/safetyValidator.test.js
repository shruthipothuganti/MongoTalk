const SafetyValidator = require('../services/safetyValidator');

describe('SafetyValidator', () => {
  let validator;

  beforeEach(() => {
    validator = new SafetyValidator();
  });

  describe('validateQuery', () => {
    it('should return valid for a simple empty query', () => {
      const result = validator.validateQuery({});
      expect(result.isValid).toBe(true);
      expect(result.sanitized).toEqual({});
    });

    it('should return valid for a basic filter query', () => {
      const result = validator.validateQuery({ age: { $gt: 25 } });
      expect(result.isValid).toBe(true);
      expect(result.sanitized).toEqual({ age: { $gt: 25 } });
    });

    it('should reject null query', () => {
      const result = validator.validateQuery(null);
      expect(result.isValid).toBe(false);
      expect(result.error).toBeDefined();
    });

    it('should reject query with $out operator', () => {
      const result = validator.validateQuery({ $out: 'someCollection' });
      expect(result.isValid).toBe(false);
    });

    it('should reject query with insert operation', () => {
      const result = validator.validateQuery({ insert: 'collection', documents: [] });
      expect(result.isValid).toBe(false);
    });

    it('should reject query with $where clause', () => {
      const result = validator.validateQuery({ $where: 'function() { return true; }' });
      expect(result.isValid).toBe(false);
    });

    it('should reject query with $function clause', () => {
      const result = validator.validateQuery({ $function: {} });
      expect(result.isValid).toBe(false);
    });

    it('should remove null values when sanitizing', () => {
      const result = validator.validateQuery({ name: 'Alice', age: null });
      expect(result.isValid).toBe(true);
      expect(result.sanitized).toEqual({ name: 'Alice' });
    });
  });

  describe('validateAggregationPipeline', () => {
    it('should return valid for a simple pipeline', () => {
      const pipeline = [{ $match: { age: { $gt: 25 } } }, { $sort: { age: 1 } }];
      const result = validator.validateQuery(pipeline);
      expect(result.isValid).toBe(true);
    });

    it('should reject pipeline with disallowed stage', () => {
      const pipeline = [{ $out: 'outputCollection' }];
      const result = validator.validateQuery(pipeline);
      expect(result.isValid).toBe(false);
    });

    it('should reject pipeline longer than 20 stages', () => {
      const pipeline = Array(21).fill({ $match: {} });
      const result = validator.validateQuery(pipeline);
      expect(result.isValid).toBe(false);
    });
  });

  describe('isReadOnlyQuery', () => {
    it('should return true for read-only queries', () => {
      expect(validator.isReadOnlyQuery({ status: 'active' })).toBe(true);
    });

    it('should return false for dangerous queries', () => {
      expect(validator.isReadOnlyQuery({ drop: 'collection' })).toBe(false);
    });
  });
});
