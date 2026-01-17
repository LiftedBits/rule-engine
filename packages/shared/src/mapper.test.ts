/**
 * Unit tests for mapper functionality
 * Tests field mapping, modifier invocation, and cascading transformations
 */

import {
  setFieldValue,
  applyFieldMapping,
  applyMapper,
  applyCascadingMappers,
  createMapper,
  createFieldMapping,
  createFieldMappingWithModifier,
  createMultiSourceFieldMapping,
} from './mapper';
import { FieldMapping, Mapper } from './types';

describe('setFieldValue', () => {
  it('should set a simple field value', () => {
    const obj: Record<string, unknown> = {};
    setFieldValue(obj, 'name', 'John');
    expect(obj).toEqual({ name: 'John' });
  });

  it('should set a nested field value', () => {
    const obj: Record<string, unknown> = {};
    setFieldValue(obj, 'user.name', 'John');
    expect(obj).toEqual({ user: { name: 'John' } });
  });

  it('should set a deeply nested field value', () => {
    const obj: Record<string, unknown> = {};
    setFieldValue(obj, 'user.address.city', 'NYC');
    expect(obj).toEqual({ user: { address: { city: 'NYC' } } });
  });

  it('should set array index values', () => {
    const obj: Record<string, unknown> = {};
    setFieldValue(obj, 'items[0]', 'first');
    expect(obj).toEqual({ items: ['first'] });
  });

  it('should preserve existing values', () => {
    const obj: Record<string, unknown> = { existing: 'value' };
    setFieldValue(obj, 'new', 'data');
    expect(obj).toEqual({ existing: 'value', new: 'data' });
  });
});

describe('applyFieldMapping', () => {
  it('should map a simple field without modifier', () => {
    const mapping: FieldMapping = {
      sourceFieldPaths: ['name'],
      targetFieldPath: 'fullName',
    };
    const source = { name: 'John Doe' };

    const result = applyFieldMapping(mapping, source);

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.value).toBe('John Doe');
    }
  });

  it('should map a nested field without modifier', () => {
    const mapping: FieldMapping = {
      sourceFieldPaths: ['user.address.city'],
      targetFieldPath: 'city',
    };
    const source = { user: { address: { city: 'NYC' } } };

    const result = applyFieldMapping(mapping, source);

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.value).toBe('NYC');
    }
  });

  it('should return undefined for non-existent source path', () => {
    const mapping: FieldMapping = {
      sourceFieldPaths: ['nonexistent'],
      targetFieldPath: 'target',
    };
    const source = { name: 'John' };

    const result = applyFieldMapping(mapping, source);

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.value).toBeUndefined();
    }
  });

  it('should apply toString modifier', () => {
    const mapping: FieldMapping = {
      sourceFieldPaths: ['count'],
      targetFieldPath: 'countStr',
      modifierFunctionId: 'toString',
      modifierParams: {},
    };
    const source = { count: 42 };

    const result = applyFieldMapping(mapping, source);

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.value).toBe('42');
    }
  });

  it('should apply toNumber modifier', () => {
    const mapping: FieldMapping = {
      sourceFieldPaths: ['price'],
      targetFieldPath: 'priceNum',
      modifierFunctionId: 'toNumber',
      modifierParams: {},
    };
    const source = { price: '99.99' };

    const result = applyFieldMapping(mapping, source);

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.value).toBe(99.99);
    }
  });

  it('should fail for unknown modifier', () => {
    const mapping: FieldMapping = {
      sourceFieldPaths: ['value'],
      targetFieldPath: 'result',
      modifierFunctionId: 'unknownModifier',
    };
    const source = { value: 'test' };

    const result = applyFieldMapping(mapping, source);

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error).toContain('not found');
    }
  });

  it('should apply concatenate modifier with multiple sources', () => {
    const mapping: FieldMapping = {
      sourceFieldPaths: ['firstName', 'lastName'],
      targetFieldPath: 'fullName',
      modifierFunctionId: 'concatenate',
      modifierParams: { separator: ' ' },
    };
    const source = { firstName: 'John', lastName: 'Doe' };

    const result = applyFieldMapping(mapping, source);

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.value).toBe('John Doe');
    }
  });

  it('should fail when no source paths specified', () => {
    const mapping: FieldMapping = {
      sourceFieldPaths: [],
      targetFieldPath: 'target',
    };
    const source = { name: 'John' };

    const result = applyFieldMapping(mapping, source);

    expect(result.success).toBe(false);
  });
});

describe('applyMapper', () => {
  it('should apply multiple field mappings', () => {
    const mapper: Mapper = {
      id: 'test-mapper',
      inputSchemaId: 'input',
      outputSchemaId: 'output',
      mappings: [
        { sourceFieldPaths: ['firstName'], targetFieldPath: 'name.first' },
        { sourceFieldPaths: ['lastName'], targetFieldPath: 'name.last' },
        { sourceFieldPaths: ['age'], targetFieldPath: 'details.age' },
      ],
    };
    const input = { firstName: 'John', lastName: 'Doe', age: 30 };

    const result = applyMapper(mapper, input);

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.value).toEqual({
        name: { first: 'John', last: 'Doe' },
        details: { age: 30 },
      });
    }
  });

  it('should handle nested source fields', () => {
    const mapper: Mapper = {
      id: 'test-mapper',
      inputSchemaId: 'input',
      outputSchemaId: 'output',
      mappings: [
        { sourceFieldPaths: ['user.profile.name'], targetFieldPath: 'displayName' },
        { sourceFieldPaths: ['user.email'], targetFieldPath: 'contact.email' },
      ],
    };
    const input = {
      user: {
        profile: { name: 'Jane' },
        email: 'jane@example.com',
      },
    };

    const result = applyMapper(mapper, input);

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.value).toEqual({
        displayName: 'Jane',
        contact: { email: 'jane@example.com' },
      });
    }
  });

  it('should apply modifiers during mapping', () => {
    const mapper: Mapper = {
      id: 'test-mapper',
      inputSchemaId: 'input',
      outputSchemaId: 'output',
      mappings: [
        {
          sourceFieldPaths: ['amount'],
          targetFieldPath: 'amountStr',
          modifierFunctionId: 'toString',
        },
        {
          sourceFieldPaths: ['priceStr'],
          targetFieldPath: 'price',
          modifierFunctionId: 'toNumber',
        },
      ],
    };
    const input = { amount: 100, priceStr: '49.99' };

    const result = applyMapper(mapper, input);

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.value).toEqual({
        amountStr: '100',
        price: 49.99,
      });
    }
  });

  it('should handle array source with [] notation', () => {
    const mapper: Mapper = {
      id: 'test-mapper',
      inputSchemaId: 'input',
      outputSchemaId: 'output',
      mappings: [{ sourceFieldPaths: ['items[].name'], targetFieldPath: 'names' }],
    };
    const input = {
      items: [
        { name: 'Item 1', price: 10 },
        { name: 'Item 2', price: 20 },
        { name: 'Item 3', price: 30 },
      ],
    };

    const result = applyMapper(mapper, input);

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.value).toEqual({
        names: ['Item 1', 'Item 2', 'Item 3'],
      });
    }
  });

  it('should handle empty mappings', () => {
    const mapper: Mapper = {
      id: 'test-mapper',
      inputSchemaId: 'input',
      outputSchemaId: 'output',
      mappings: [],
    };
    const input = { name: 'John' };

    const result = applyMapper(mapper, input);

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.value).toEqual({});
    }
  });

  it('should apply multi-source modifier (concatenate)', () => {
    const mapper: Mapper = {
      id: 'test-mapper',
      inputSchemaId: 'input',
      outputSchemaId: 'output',
      mappings: [
        {
          sourceFieldPaths: ['firstName', 'lastName'],
          targetFieldPath: 'fullName',
          modifierFunctionId: 'concatenate',
          modifierParams: { separator: ' ' },
        },
      ],
    };
    const input = { firstName: 'John', lastName: 'Doe' };

    const result = applyMapper(mapper, input);

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.value).toEqual({
        fullName: 'John Doe',
      });
    }
  });
});

describe('applyCascadingMappers', () => {
  it('should apply mappers in sequence', () => {
    const mapper1: Mapper = {
      id: 'mapper1',
      inputSchemaId: 'input',
      outputSchemaId: 'intermediate',
      mappings: [{ sourceFieldPaths: ['rawValue'], targetFieldPath: 'value' }],
    };
    const mapper2: Mapper = {
      id: 'mapper2',
      inputSchemaId: 'intermediate',
      outputSchemaId: 'output',
      mappings: [
        {
          sourceFieldPaths: ['value'],
          targetFieldPath: 'stringValue',
          modifierFunctionId: 'toString',
        },
      ],
    };
    const input = { rawValue: 42 };

    const result = applyCascadingMappers([mapper1, mapper2], input);

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.value).toEqual({ stringValue: '42' });
    }
  });

  it('should return input for empty mapper array', () => {
    const input = { name: 'John' };

    const result = applyCascadingMappers([], input);

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.value).toEqual(input);
    }
  });

  it('should fail if any mapper in sequence fails', () => {
    const mapper1: Mapper = {
      id: 'mapper1',
      inputSchemaId: 'input',
      outputSchemaId: 'intermediate',
      mappings: [{ sourceFieldPaths: ['value'], targetFieldPath: 'intermediate' }],
    };
    const mapper2: Mapper = {
      id: 'mapper2',
      inputSchemaId: 'intermediate',
      outputSchemaId: 'output',
      mappings: [
        {
          sourceFieldPaths: ['intermediate'],
          targetFieldPath: 'result',
          modifierFunctionId: 'unknownModifier',
        },
      ],
    };
    const input = { value: 'test' };

    const result = applyCascadingMappers([mapper1, mapper2], input);

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error).toContain('step 2');
    }
  });
});

describe('helper functions', () => {
  it('createMapper should create a valid mapper', () => {
    const mappings: FieldMapping[] = [{ sourceFieldPaths: ['a'], targetFieldPath: 'b' }];

    const mapper = createMapper(mappings, 'inputSchema', 'outputSchema');

    expect(mapper.inputSchemaId).toBe('inputSchema');
    expect(mapper.outputSchemaId).toBe('outputSchema');
    expect(mapper.mappings).toEqual(mappings);
    expect(mapper.id).toBeDefined();
  });

  it('createFieldMapping should create a simple mapping', () => {
    const mapping = createFieldMapping('source.path', 'target.path');

    expect(mapping.sourceFieldPaths).toEqual(['source.path']);
    expect(mapping.targetFieldPath).toBe('target.path');
    expect(mapping.modifierFunctionId).toBeUndefined();
  });

  it('createFieldMappingWithModifier should create a mapping with modifier', () => {
    const mapping = createFieldMappingWithModifier('source', 'target', 'toString', {
      param: 'value',
    });

    expect(mapping.sourceFieldPaths).toEqual(['source']);
    expect(mapping.targetFieldPath).toBe('target');
    expect(mapping.modifierFunctionId).toBe('toString');
    expect(mapping.modifierParams).toEqual({ param: 'value' });
  });

  it('createMultiSourceFieldMapping should create a mapping with multiple sources', () => {
    const mapping = createMultiSourceFieldMapping(
      ['firstName', 'lastName'],
      'fullName',
      'concatenate',
      { separator: ' ' }
    );

    expect(mapping.sourceFieldPaths).toEqual(['firstName', 'lastName']);
    expect(mapping.targetFieldPath).toBe('fullName');
    expect(mapping.modifierFunctionId).toBe('concatenate');
    expect(mapping.modifierParams).toEqual({ separator: ' ' });
  });
});
