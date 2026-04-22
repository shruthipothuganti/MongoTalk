const {
  formatBytes,
  paginate,
  sanitizeCollectionName,
  isValidObjectId,
  cleanObject
} = require('../utils/helpers');

describe('helpers', () => {
  describe('formatBytes', () => {
    it('should format 0 bytes', () => {
      expect(formatBytes(0)).toBe('0 Bytes');
    });

    it('should format bytes correctly', () => {
      expect(formatBytes(1024)).toBe('1 KB');
    });

    it('should format megabytes correctly', () => {
      expect(formatBytes(1048576)).toBe('1 MB');
    });

    it('should format with custom decimals', () => {
      expect(formatBytes(1500, 1)).toBe('1.5 KB');
    });
  });

  describe('paginate', () => {
    it('should calculate correct skip and limit', () => {
      const result = paginate(1, 10);
      expect(result.skip).toBe(0);
      expect(result.limit).toBe(10);
    });

    it('should calculate correct skip for page 2', () => {
      const result = paginate(2, 10);
      expect(result.skip).toBe(10);
    });

    it('should cap limit at 100', () => {
      const result = paginate(1, 200);
      expect(result.limit).toBe(100);
    });

    it('should handle invalid page number', () => {
      const result = paginate(0, 10);
      expect(result.skip).toBe(0);
    });

    it('should use defaults when no arguments provided', () => {
      const result = paginate();
      expect(result.skip).toBe(0);
      expect(result.limit).toBe(10);
    });
  });

  describe('sanitizeCollectionName', () => {
    it('should convert to lowercase', () => {
      expect(sanitizeCollectionName('MyCollection')).toBe('mycollection');
    });

    it('should replace spaces with underscores', () => {
      expect(sanitizeCollectionName('my collection')).toBe('my_collection');
    });

    it('should remove special characters', () => {
      expect(sanitizeCollectionName('test@#$%')).toBe('test');
    });

    it('should collapse multiple underscores', () => {
      expect(sanitizeCollectionName('my__collection')).toBe('my_collection');
    });

    it('should remove leading and trailing underscores', () => {
      expect(sanitizeCollectionName('_test_')).toBe('test');
    });

    it('should truncate to 64 characters', () => {
      const longName = 'a'.repeat(100);
      expect(sanitizeCollectionName(longName).length).toBeLessThanOrEqual(64);
    });
  });

  describe('isValidObjectId', () => {
    it('should return true for valid ObjectId', () => {
      expect(isValidObjectId('507f1f77bcf86cd799439011')).toBe(true);
    });

    it('should return false for invalid ObjectId', () => {
      expect(isValidObjectId('invalid')).toBe(false);
    });

    it('should return false for empty string', () => {
      expect(isValidObjectId('')).toBe(false);
    });
  });

  describe('cleanObject', () => {
    it('should remove null values', () => {
      const result = cleanObject({ a: 1, b: null, c: 'test' });
      expect(result).toEqual({ a: 1, c: 'test' });
    });

    it('should remove undefined values', () => {
      const result = cleanObject({ a: 1, b: undefined });
      expect(result).toEqual({ a: 1 });
    });

    it('should remove empty string values', () => {
      const result = cleanObject({ a: 1, b: '' });
      expect(result).toEqual({ a: 1 });
    });

    it('should handle nested objects', () => {
      const result = cleanObject({ a: { b: 1, c: null } });
      expect(result).toEqual({ a: { b: 1 } });
    });

    it('should handle arrays', () => {
      const result = cleanObject([{ a: 1 }, { b: null }]);
      expect(result).toEqual([{ a: 1 }, {}]);
    });

    it('should return non-object values unchanged', () => {
      expect(cleanObject('string')).toBe('string');
      expect(cleanObject(42)).toBe(42);
    });
  });
});
