/**
 * Unit tests for field path resolution
 * Tests Requirements 2.6
 */

import { parseFieldPath, resolveFieldPath, fieldPathExists } from './fieldPath';

describe('parseFieldPath', () => {
  describe('dot notation', () => {
    it('should parse simple property path', () => {
      expect(parseFieldPath('user')).toEqual(['user']);
    });

    it('should parse nested property path', () => {
      expect(parseFieldPath('user.address.city')).toEqual(['user', 'address', 'city']);
    });

    it('should handle leading/trailing dots gracefully', () => {
      expect(parseFieldPath('.user')).toEqual(['user']);
      expect(parseFieldPath('user.')).toEqual(['user']);
    });
  });

  describe('array index access', () => {
    it('should parse array index', () => {
      expect(parseFieldPath('items[0]')).toEqual(['items', 0]);
    });

    it('should parse nested array index', () => {
      expect(parseFieldPath('items[0].price')).toEqual(['items', 0, 'price']);
    });

    it('should parse multiple array indices', () => {
      expect(parseFieldPath('matrix[0][1]')).toEqual(['matrix', 0, 1]);
    });

    it('should parse complex path with mixed notation', () => {
      expect(parseFieldPath('orders[0].items[2].name')).toEqual(['orders', 0, 'items', 2, 'name']);
    });
  });

  describe('edge cases', () => {
    it('should return empty array for empty string', () => {
      expect(parseFieldPath('')).toEqual([]);
    });

    it('should return empty array for null/undefined', () => {
      expect(parseFieldPath(null as unknown as string)).toEqual([]);
      expect(parseFieldPath(undefined as unknown as string)).toEqual([]);
    });
  });
});

describe('resolveFieldPath', () => {
  describe('simple property access', () => {
    it('should resolve top-level property', () => {
      const payload = { name: 'John', age: 30 };
      expect(resolveFieldPath(payload, 'name')).toBe('John');
      expect(resolveFieldPath(payload, 'age')).toBe(30);
    });

    it('should resolve nested property', () => {
      const payload = { user: { address: { city: 'NYC' } } };
      expect(resolveFieldPath(payload, 'user.address.city')).toBe('NYC');
    });
  });

  describe('array index access', () => {
    it('should resolve array element', () => {
      const payload = { items: ['a', 'b', 'c'] };
      expect(resolveFieldPath(payload, 'items[0]')).toBe('a');
      expect(resolveFieldPath(payload, 'items[2]')).toBe('c');
    });

    it('should resolve nested array property', () => {
      const payload = { items: [{ price: 10 }, { price: 20 }] };
      expect(resolveFieldPath(payload, 'items[0].price')).toBe(10);
      expect(resolveFieldPath(payload, 'items[1].price')).toBe(20);
    });

    it('should resolve multi-dimensional array', () => {
      const payload = { matrix: [[1, 2], [3, 4]] };
      expect(resolveFieldPath(payload, 'matrix[0][1]')).toBe(2);
      expect(resolveFieldPath(payload, 'matrix[1][0]')).toBe(3);
    });
  });

  describe('non-existent paths', () => {
    it('should return undefined for non-existent property', () => {
      const payload = { name: 'John' };
      expect(resolveFieldPath(payload, 'age')).toBeUndefined();
    });

    it('should return undefined for non-existent nested property', () => {
      const payload = { user: { name: 'John' } };
      expect(resolveFieldPath(payload, 'user.address.city')).toBeUndefined();
    });

    it('should return undefined for out-of-bounds array index', () => {
      const payload = { items: ['a', 'b'] };
      expect(resolveFieldPath(payload, 'items[5]')).toBeUndefined();
    });

    it('should return undefined for array access on non-array', () => {
      const payload = { name: 'John' };
      expect(resolveFieldPath(payload, 'name[0]')).toBeUndefined();
    });
  });

  describe('null/undefined handling', () => {
    it('should return undefined for null payload', () => {
      expect(resolveFieldPath(null, 'name')).toBeUndefined();
    });

    it('should return undefined for undefined payload', () => {
      expect(resolveFieldPath(undefined, 'name')).toBeUndefined();
    });

    it('should handle null intermediate values', () => {
      const payload = { user: null };
      expect(resolveFieldPath(payload, 'user.name')).toBeUndefined();
    });

    it('should handle undefined intermediate values', () => {
      const payload = { user: undefined };
      expect(resolveFieldPath(payload, 'user.name')).toBeUndefined();
    });

    it('should return null when path resolves to null', () => {
      const payload = { value: null };
      expect(resolveFieldPath(payload, 'value')).toBeNull();
    });
  });

  describe('edge cases', () => {
    it('should return undefined for empty path', () => {
      const payload = { name: 'John' };
      expect(resolveFieldPath(payload, '')).toBeUndefined();
    });

    it('should handle property access on primitive', () => {
      const payload = { name: 'John' };
      expect(resolveFieldPath(payload, 'name.length')).toBeUndefined();
    });
  });
});

describe('fieldPathExists', () => {
  it('should return true for existing path', () => {
    const payload = { user: { name: 'John' } };
    expect(fieldPathExists(payload, 'user')).toBe(true);
    expect(fieldPathExists(payload, 'user.name')).toBe(true);
  });

  it('should return true for path to null value', () => {
    const payload = { value: null };
    expect(fieldPathExists(payload, 'value')).toBe(true);
  });

  it('should return false for non-existent path', () => {
    const payload = { name: 'John' };
    expect(fieldPathExists(payload, 'age')).toBe(false);
    expect(fieldPathExists(payload, 'user.name')).toBe(false);
  });

  it('should return false for out-of-bounds array index', () => {
    const payload = { items: ['a', 'b'] };
    expect(fieldPathExists(payload, 'items[0]')).toBe(true);
    expect(fieldPathExists(payload, 'items[5]')).toBe(false);
  });

  it('should return false for null/undefined payload', () => {
    expect(fieldPathExists(null, 'name')).toBe(false);
    expect(fieldPathExists(undefined, 'name')).toBe(false);
  });

  it('should return false for empty path', () => {
    expect(fieldPathExists({ name: 'John' }, '')).toBe(false);
  });
});
