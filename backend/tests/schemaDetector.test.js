const { detectSchema, validateData, detectFieldType, analyzeField } = require('../services/schemaDetector');

describe('schemaDetector', () => {
  describe('detectFieldType', () => {
    it('should detect String type', () => {
      expect(detectFieldType('hello')).toBe('String');
    });

    it('should detect Number type', () => {
      expect(detectFieldType(42)).toBe('Number');
    });

    it('should detect Boolean type', () => {
      expect(detectFieldType(true)).toBe('Boolean');
    });

    it('should detect Array type', () => {
      expect(detectFieldType([1, 2, 3])).toBe('Array');
    });

    it('should detect Object type', () => {
      expect(detectFieldType({ a: 1 })).toBe('Object');
    });

    it('should return Mixed for null', () => {
      expect(detectFieldType(null)).toBe('Mixed');
    });

    it('should return Mixed for undefined', () => {
      expect(detectFieldType(undefined)).toBe('Mixed');
    });

    it('should detect Date type for date strings', () => {
      expect(detectFieldType('2024-01-15')).toBe('Date');
    });
  });

  describe('analyzeField', () => {
    it('should analyze a string field correctly', () => {
      const values = ['Alice', 'Bob', 'Charlie'];
      const result = analyzeField('name', values);
      expect(result.name).toBe('name');
      expect(result.type).toBe('String');
      expect(result.examples).toBeDefined();
      expect(result.examples.length).toBeLessThanOrEqual(3);
    });

    it('should analyze a number field correctly', () => {
      const values = [25, 30, 35, 40];
      const result = analyzeField('age', values);
      expect(result.name).toBe('age');
      expect(result.type).toBe('Number');
    });

    it('should handle all-null values', () => {
      const values = [null, null, null];
      const result = analyzeField('emptyField', values);
      expect(result.type).toBe('Mixed');
    });

    it('should detect required fields when most values are present', () => {
      const values = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j'];
      const result = analyzeField('requiredField', values);
      expect(result.required).toBe(true);
    });
  });

  describe('detectSchema', () => {
    it('should detect schema from array of objects', () => {
      const data = [
        { name: 'Alice', age: 30, active: true },
        { name: 'Bob', age: 25, active: false }
      ];
      const schema = detectSchema(data);
      expect(Array.isArray(schema)).toBe(true);
      expect(schema.length).toBe(3);
      const fieldNames = schema.map(f => f.name);
      expect(fieldNames).toContain('name');
      expect(fieldNames).toContain('age');
      expect(fieldNames).toContain('active');
    });

    it('should throw error for empty array', () => {
      expect(() => detectSchema([])).toThrow();
    });

    it('should throw error for non-array input', () => {
      expect(() => detectSchema('not an array')).toThrow();
    });
  });

  describe('validateData', () => {
    it('should pass validation for valid data', () => {
      const data = [{ name: 'Alice' }, { name: 'Bob' }];
      expect(validateData(data)).toBe(true);
    });

    it('should throw for empty array', () => {
      expect(() => validateData([])).toThrow('Data array cannot be empty');
    });

    it('should throw for non-array input', () => {
      expect(() => validateData({ name: 'test' })).toThrow();
    });

    it('should throw if items are not objects', () => {
      expect(() => validateData(['string1', 'string2'])).toThrow();
    });

    it('should throw for data exceeding 100,000 records', () => {
      const largeData = Array(100001).fill({ name: 'test' });
      expect(() => validateData(largeData)).toThrow('Data exceeds maximum allowed size');
    });
  });
});
