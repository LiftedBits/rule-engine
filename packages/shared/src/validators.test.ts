/**
 * Unit tests for schema validation
 * Tests for Requirements 1.5
 */

import {
  validateSchema,
  validateFieldDefinition,
  isValidFieldType,
  ValidationResult,
} from './validators';
import { Schema, FieldDefinition } from './types';

describe('validateSchema', () => {
  describe('valid schemas', () => {
    it('should accept a valid schema with simple fields', () => {
      const schema: Schema = {
        id: 'test-schema',
        name: 'Test Schema',
        fields: [
          { name: 'firstName', type: 'string' },
          { name: 'age', type: 'number' },
          { name: 'active', type: 'boolean' },
        ],
      };

      const result = validateSchema(schema);
      expect(result.valid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });

    it('should accept a valid schema with nested object fields', () => {
      const schema: Schema = {
        id: 'nested-schema',
        name: 'Nested Schema',
        fields: [
          {
            name: 'address',
            type: 'object',
            children: [
              { name: 'street', type: 'string' },
              { name: 'city', type: 'string' },
            ],
          },
        ],
      };

      const result = validateSchema(schema);
      expect(result.valid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });

    it('should accept a valid schema with array fields', () => {
      const schema: Schema = {
        id: 'array-schema',
        name: 'Array Schema',
        fields: [
          {
            name: 'tags',
            type: 'array',
            items: { name: 'tag', type: 'string' },
          },
        ],
      };

      const result = validateSchema(schema);
      expect(result.valid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });

    it('should accept deeply nested schemas', () => {
      const schema: Schema = {
        id: 'deep-schema',
        name: 'Deep Schema',
        fields: [
          {
            name: 'level1',
            type: 'object',
            children: [
              {
                name: 'level2',
                type: 'object',
                children: [
                  {
                    name: 'level3',
                    type: 'array',
                    items: {
                      name: 'item',
                      type: 'object',
                      children: [{ name: 'value', type: 'string' }],
                    },
                  },
                ],
              },
            ],
          },
        ],
      };

      const result = validateSchema(schema);
      expect(result.valid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });
  });

  describe('invalid field types', () => {
    it('should reject invalid field type', () => {
      const schema: Schema = {
        id: 'invalid-type-schema',
        name: 'Invalid Type Schema',
        fields: [{ name: 'field', type: 'invalid' as any }],
      };

      const result = validateSchema(schema);
      expect(result.valid).toBe(false);
      expect(result.errors).toHaveLength(1);
      expect(result.errors[0].code).toBe('INVALID_FIELD_TYPE');
      expect(result.errors[0].path).toBe('fields[0].type');
    });
  });

  describe('object field validation', () => {
    it('should reject object field without children', () => {
      const schema: Schema = {
        id: 'missing-children-schema',
        name: 'Missing Children Schema',
        fields: [{ name: 'obj', type: 'object' }],
      };

      const result = validateSchema(schema);
      expect(result.valid).toBe(false);
      expect(result.errors.some((e) => e.code === 'MISSING_CHILDREN')).toBe(true);
    });

    it('should reject object field with empty children array', () => {
      const schema: Schema = {
        id: 'empty-children-schema',
        name: 'Empty Children Schema',
        fields: [{ name: 'obj', type: 'object', children: [] }],
      };

      const result = validateSchema(schema);
      expect(result.valid).toBe(false);
      expect(result.errors.some((e) => e.code === 'EMPTY_CHILDREN')).toBe(true);
    });

    it('should reject object field with non-array children', () => {
      const schema: Schema = {
        id: 'invalid-children-schema',
        name: 'Invalid Children Schema',
        fields: [{ name: 'obj', type: 'object', children: 'not-an-array' as any }],
      };

      const result = validateSchema(schema);
      expect(result.valid).toBe(false);
      expect(result.errors.some((e) => e.code === 'MISSING_CHILDREN')).toBe(true);
    });
  });

  describe('array field validation', () => {
    it('should reject array field without items', () => {
      const schema: Schema = {
        id: 'missing-items-schema',
        name: 'Missing Items Schema',
        fields: [{ name: 'arr', type: 'array' }],
      };

      const result = validateSchema(schema);
      expect(result.valid).toBe(false);
      expect(result.errors.some((e) => e.code === 'MISSING_ITEMS')).toBe(true);
    });
  });

  describe('schema structure validation', () => {
    it('should reject null schema', () => {
      const result = validateSchema(null as any);
      expect(result.valid).toBe(false);
      expect(result.errors.some((e) => e.code === 'INVALID_SCHEMA_STRUCTURE')).toBe(true);
    });

    it('should reject schema with empty id', () => {
      const schema: Schema = {
        id: '',
        name: 'Test',
        fields: [{ name: 'field', type: 'string' }],
      };

      const result = validateSchema(schema);
      expect(result.valid).toBe(false);
      expect(result.errors.some((e) => e.path === 'id')).toBe(true);
    });

    it('should reject schema with empty name', () => {
      const schema: Schema = {
        id: 'test',
        name: '',
        fields: [{ name: 'field', type: 'string' }],
      };

      const result = validateSchema(schema);
      expect(result.valid).toBe(false);
      expect(result.errors.some((e) => e.path === 'name')).toBe(true);
    });

    it('should reject schema with non-array fields', () => {
      const schema = {
        id: 'test',
        name: 'Test',
        fields: 'not-an-array',
      } as any;

      const result = validateSchema(schema);
      expect(result.valid).toBe(false);
      expect(result.errors.some((e) => e.path === 'fields')).toBe(true);
    });
  });

  describe('field name validation', () => {
    it('should reject field with empty name', () => {
      const schema: Schema = {
        id: 'test',
        name: 'Test',
        fields: [{ name: '', type: 'string' }],
      };

      const result = validateSchema(schema);
      expect(result.valid).toBe(false);
      expect(result.errors.some((e) => e.code === 'INVALID_FIELD_NAME')).toBe(true);
    });
  });

  describe('circular reference detection', () => {
    it('should detect direct circular reference', () => {
      // Create a circular reference manually
      const field: FieldDefinition = {
        name: 'circular',
        type: 'object',
        children: [],
      };
      field.children = [field]; // Direct circular reference

      const errors = validateFieldDefinition(field, 'root', new Set());
      expect(errors.some((e) => e.code === 'CIRCULAR_REFERENCE')).toBe(true);
    });

    it('should detect indirect circular reference', () => {
      // Create an indirect circular reference
      const child: FieldDefinition = {
        name: 'child',
        type: 'object',
        children: [],
      };
      const parent: FieldDefinition = {
        name: 'parent',
        type: 'object',
        children: [child],
      };
      child.children = [parent]; // Indirect circular reference

      const errors = validateFieldDefinition(parent, 'root', new Set());
      expect(errors.some((e) => e.code === 'CIRCULAR_REFERENCE')).toBe(true);
    });
  });

  describe('multiple errors', () => {
    it('should collect multiple validation errors', () => {
      const schema: Schema = {
        id: 'multi-error-schema',
        name: 'Multi Error Schema',
        fields: [
          { name: '', type: 'invalid' as any }, // Two errors: empty name, invalid type
          { name: 'obj', type: 'object' }, // Missing children
          { name: 'arr', type: 'array' }, // Missing items
        ],
      };

      const result = validateSchema(schema);
      expect(result.valid).toBe(false);
      expect(result.errors.length).toBeGreaterThanOrEqual(4);
    });
  });
});

describe('isValidFieldType', () => {
  it('should return true for valid field types', () => {
    expect(isValidFieldType('string')).toBe(true);
    expect(isValidFieldType('number')).toBe(true);
    expect(isValidFieldType('boolean')).toBe(true);
    expect(isValidFieldType('object')).toBe(true);
    expect(isValidFieldType('array')).toBe(true);
  });

  it('should return false for invalid field types', () => {
    expect(isValidFieldType('invalid')).toBe(false);
    expect(isValidFieldType('int')).toBe(false);
    expect(isValidFieldType('float')).toBe(false);
    expect(isValidFieldType('')).toBe(false);
  });
});
