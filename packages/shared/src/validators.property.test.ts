/**
 * Property-based tests for schema validation
 * **Feature: rule-engine, Property 1: Schema Validation Correctness**
 * **Validates: Requirements 1.5**
 */

import * as fc from 'fast-check';
import { validateSchema, ValidationResult } from './validators';
import { Schema, FieldDefinition, FieldType } from './types';

// ============================================
// Arbitraries for generating valid schemas
// ============================================

const simpleFieldTypeArb: fc.Arbitrary<FieldType> = fc.constantFrom(
  'string',
  'number',
  'boolean'
);

const validFieldNameArb: fc.Arbitrary<string> = fc
  .string({ minLength: 1, maxLength: 20 })
  .filter((s) => /^[a-zA-Z_][a-zA-Z0-9_]*$/.test(s));

/**
 * Generate valid field definitions with controlled depth
 * Ensures object fields have children and array fields have items
 */
const validFieldDefinitionArb = (maxDepth: number): fc.Arbitrary<FieldDefinition> => {
  if (maxDepth <= 0) {
    // At max depth, only generate simple types (no nesting)
    return fc.record({
      name: validFieldNameArb,
      type: simpleFieldTypeArb,
      required: fc.option(fc.boolean(), { nil: undefined }),
    });
  }

  return fc.oneof(
    // Simple field (string, number, boolean)
    fc.record({
      name: validFieldNameArb,
      type: simpleFieldTypeArb,
      required: fc.option(fc.boolean(), { nil: undefined }),
    }),
    // Object field with children (always has at least one child)
    fc.record({
      name: validFieldNameArb,
      type: fc.constant('object' as FieldType),
      required: fc.option(fc.boolean(), { nil: undefined }),
      children: fc.array(validFieldDefinitionArb(maxDepth - 1), { minLength: 1, maxLength: 3 }),
    }),
    // Array field with items (always has items definition)
    fc.record({
      name: validFieldNameArb,
      type: fc.constant('array' as FieldType),
      required: fc.option(fc.boolean(), { nil: undefined }),
      items: validFieldDefinitionArb(maxDepth - 1),
    })
  );
};

/**
 * Generate valid schemas that should pass validation
 */
const validSchemaArb: fc.Arbitrary<Schema> = fc.record({
  id: fc.string({ minLength: 1, maxLength: 50 }).filter((s) => s.trim().length > 0),
  name: fc.string({ minLength: 1, maxLength: 50 }).filter((s) => s.trim().length > 0),
  fields: fc.array(validFieldDefinitionArb(2), { minLength: 1, maxLength: 5 }),
});

// ============================================
// Arbitraries for generating invalid schemas
// ============================================

const invalidFieldTypeArb: fc.Arbitrary<string> = fc
  .string({ minLength: 1, maxLength: 10 })
  .filter((s) => !['string', 'number', 'boolean', 'object', 'array'].includes(s));

/**
 * Generate a field with invalid type
 */
const fieldWithInvalidTypeArb: fc.Arbitrary<FieldDefinition> = fc.record({
  name: validFieldNameArb,
  type: invalidFieldTypeArb as fc.Arbitrary<FieldType>,
  required: fc.option(fc.boolean(), { nil: undefined }),
});

/**
 * Generate an object field missing children
 */
const objectFieldMissingChildrenArb: fc.Arbitrary<FieldDefinition> = fc.record({
  name: validFieldNameArb,
  type: fc.constant('object' as FieldType),
  required: fc.option(fc.boolean(), { nil: undefined }),
  // Intentionally no children property
});

/**
 * Generate an object field with empty children
 */
const objectFieldEmptyChildrenArb: fc.Arbitrary<FieldDefinition> = fc.record({
  name: validFieldNameArb,
  type: fc.constant('object' as FieldType),
  required: fc.option(fc.boolean(), { nil: undefined }),
  children: fc.constant([]),
});

/**
 * Generate an array field missing items
 */
const arrayFieldMissingItemsArb: fc.Arbitrary<FieldDefinition> = fc.record({
  name: validFieldNameArb,
  type: fc.constant('array' as FieldType),
  required: fc.option(fc.boolean(), { nil: undefined }),
  // Intentionally no items property
});

/**
 * Generate a field with empty name
 */
const fieldWithEmptyNameArb: fc.Arbitrary<FieldDefinition> = fc.record({
  name: fc.constantFrom('', '   ', '\t'),
  type: simpleFieldTypeArb,
  required: fc.option(fc.boolean(), { nil: undefined }),
});

/**
 * Generate invalid schemas with various structural issues
 */
const invalidSchemaArb: fc.Arbitrary<Schema> = fc.oneof(
  // Schema with invalid field type
  fc.record({
    id: fc.string({ minLength: 1, maxLength: 50 }).filter((s) => s.trim().length > 0),
    name: fc.string({ minLength: 1, maxLength: 50 }).filter((s) => s.trim().length > 0),
    fields: fc.tuple(fieldWithInvalidTypeArb).map(([f]) => [f]),
  }),
  // Schema with object field missing children
  fc.record({
    id: fc.string({ minLength: 1, maxLength: 50 }).filter((s) => s.trim().length > 0),
    name: fc.string({ minLength: 1, maxLength: 50 }).filter((s) => s.trim().length > 0),
    fields: fc.tuple(objectFieldMissingChildrenArb).map(([f]) => [f]),
  }),
  // Schema with object field with empty children
  fc.record({
    id: fc.string({ minLength: 1, maxLength: 50 }).filter((s) => s.trim().length > 0),
    name: fc.string({ minLength: 1, maxLength: 50 }).filter((s) => s.trim().length > 0),
    fields: fc.tuple(objectFieldEmptyChildrenArb).map(([f]) => [f]),
  }),
  // Schema with array field missing items
  fc.record({
    id: fc.string({ minLength: 1, maxLength: 50 }).filter((s) => s.trim().length > 0),
    name: fc.string({ minLength: 1, maxLength: 50 }).filter((s) => s.trim().length > 0),
    fields: fc.tuple(arrayFieldMissingItemsArb).map(([f]) => [f]),
  }),
  // Schema with field with empty name
  fc.record({
    id: fc.string({ minLength: 1, maxLength: 50 }).filter((s) => s.trim().length > 0),
    name: fc.string({ minLength: 1, maxLength: 50 }).filter((s) => s.trim().length > 0),
    fields: fc.tuple(fieldWithEmptyNameArb).map(([f]) => [f]),
  }),
  // Schema with empty id
  fc.record({
    id: fc.constantFrom('', '   ', '\t'),
    name: fc.string({ minLength: 1, maxLength: 50 }).filter((s) => s.trim().length > 0),
    fields: fc.array(validFieldDefinitionArb(1), { minLength: 1, maxLength: 3 }),
  }),
  // Schema with empty name
  fc.record({
    id: fc.string({ minLength: 1, maxLength: 50 }).filter((s) => s.trim().length > 0),
    name: fc.constantFrom('', '   ', '\t'),
    fields: fc.array(validFieldDefinitionArb(1), { minLength: 1, maxLength: 3 }),
  })
);

// ============================================
// Property Tests
// ============================================

describe('Schema Validation Correctness', () => {
  /**
   * **Feature: rule-engine, Property 1: Schema Validation Correctness**
   * **Validates: Requirements 1.5**
   *
   * For any schema definition, if the schema has valid structure
   * (proper field types, valid nesting, no circular references),
   * the validation function SHALL accept it.
   */
  it('Property 1a: Valid schemas are accepted', () => {
    fc.assert(
      fc.property(validSchemaArb, (schema) => {
        const result = validateSchema(schema);
        
        // Valid schemas should pass validation
        if (!result.valid) {
          // If validation fails, log the errors for debugging
          console.log('Unexpected validation failure:', JSON.stringify(result.errors, null, 2));
          console.log('Schema:', JSON.stringify(schema, null, 2));
        }
        
        return result.valid === true && result.errors.length === 0;
      }),
      { numRuns: 100 }
    );
  });

  /**
   * **Feature: rule-engine, Property 1: Schema Validation Correctness**
   * **Validates: Requirements 1.5**
   *
   * For any schema definition, if the schema has invalid structure,
   * the validation function SHALL reject it with a descriptive error.
   */
  it('Property 1b: Invalid schemas are rejected with descriptive errors', () => {
    fc.assert(
      fc.property(invalidSchemaArb, (schema) => {
        const result = validateSchema(schema);
        
        // Invalid schemas should fail validation
        // AND should have at least one error with a descriptive message
        return (
          result.valid === false &&
          result.errors.length > 0 &&
          result.errors.every(
            (error) =>
              typeof error.message === 'string' &&
              error.message.length > 0 &&
              typeof error.code === 'string' &&
              error.code.length > 0 &&
              typeof error.path === 'string'
          )
        );
      }),
      { numRuns: 100 }
    );
  });

  /**
   * **Feature: rule-engine, Property 1: Schema Validation Correctness**
   * **Validates: Requirements 1.5**
   *
   * Validation results are consistent - running validation twice
   * on the same schema produces the same result.
   */
  it('Property 1c: Validation is deterministic', () => {
    fc.assert(
      fc.property(
        fc.oneof(validSchemaArb, invalidSchemaArb),
        (schema) => {
          const result1 = validateSchema(schema);
          const result2 = validateSchema(schema);
          
          return (
            result1.valid === result2.valid &&
            result1.errors.length === result2.errors.length
          );
        }
      ),
      { numRuns: 100 }
    );
  });

  /**
   * **Feature: rule-engine, Property 1: Schema Validation Correctness**
   * **Validates: Requirements 1.5**
   *
   * Object fields must have children - any object field without
   * children should cause validation to fail.
   */
  it('Property 1d: Object fields require children', () => {
    fc.assert(
      fc.property(
        fc.record({
          id: fc.string({ minLength: 1, maxLength: 50 }).filter((s) => s.trim().length > 0),
          name: fc.string({ minLength: 1, maxLength: 50 }).filter((s) => s.trim().length > 0),
          fields: fc.tuple(objectFieldMissingChildrenArb).map(([f]) => [f]),
        }),
        (schema) => {
          const result = validateSchema(schema);
          return (
            result.valid === false &&
            result.errors.some((e) => e.code === 'MISSING_CHILDREN')
          );
        }
      ),
      { numRuns: 100 }
    );
  });

  /**
   * **Feature: rule-engine, Property 1: Schema Validation Correctness**
   * **Validates: Requirements 1.5**
   *
   * Array fields must have items - any array field without
   * items should cause validation to fail.
   */
  it('Property 1e: Array fields require items', () => {
    fc.assert(
      fc.property(
        fc.record({
          id: fc.string({ minLength: 1, maxLength: 50 }).filter((s) => s.trim().length > 0),
          name: fc.string({ minLength: 1, maxLength: 50 }).filter((s) => s.trim().length > 0),
          fields: fc.tuple(arrayFieldMissingItemsArb).map(([f]) => [f]),
        }),
        (schema) => {
          const result = validateSchema(schema);
          return (
            result.valid === false &&
            result.errors.some((e) => e.code === 'MISSING_ITEMS')
          );
        }
      ),
      { numRuns: 100 }
    );
  });

  /**
   * **Feature: rule-engine, Property 1: Schema Validation Correctness**
   * **Validates: Requirements 1.5**
   *
   * Invalid field types are rejected - any field with a type
   * not in the valid set should cause validation to fail.
   */
  it('Property 1f: Invalid field types are rejected', () => {
    fc.assert(
      fc.property(
        fc.record({
          id: fc.string({ minLength: 1, maxLength: 50 }).filter((s) => s.trim().length > 0),
          name: fc.string({ minLength: 1, maxLength: 50 }).filter((s) => s.trim().length > 0),
          fields: fc.tuple(fieldWithInvalidTypeArb).map(([f]) => [f]),
        }),
        (schema) => {
          const result = validateSchema(schema);
          return (
            result.valid === false &&
            result.errors.some((e) => e.code === 'INVALID_FIELD_TYPE')
          );
        }
      ),
      { numRuns: 100 }
    );
  });
});


// ============================================
// Arbitraries for RuleConfiguration deserialization tests
// ============================================

import { 
  deserializeRuleConfiguration, 
  validateRuleConfiguration 
} from './validators';
import { RuleConfiguration, TreeNode, NodeType } from './types';

/**
 * Generate valid node types
 */
const validNodeTypeArb: fc.Arbitrary<NodeType> = fc.constantFrom(
  'condition',
  'transformation',
  'error',
  'terminal'
);

/**
 * Generate a valid tree node
 */
const validTreeNodeArb: fc.Arbitrary<TreeNode> = fc.record({
  id: fc.string({ minLength: 1, maxLength: 20 }).filter((s) => /^[a-zA-Z0-9_-]+$/.test(s)),
  type: validNodeTypeArb,
});

/**
 * Generate a valid RuleConfiguration
 */
const validRuleConfigurationArb: fc.Arbitrary<RuleConfiguration> = fc
  .tuple(
    fc.string({ minLength: 1, maxLength: 50 }).filter((s) => s.trim().length > 0),
    fc.string({ minLength: 1, maxLength: 50 }).filter((s) => s.trim().length > 0),
    fc.integer({ min: 1, max: 100 }),
    fc.array(validTreeNodeArb, { minLength: 1, maxLength: 5 }),
    fc.array(validSchemaArb, { minLength: 0, maxLength: 3 })
  )
  .map(([id, name, version, nodes, schemas]) => {
    const nodesMap: Record<string, TreeNode> = {};
    nodes.forEach((node) => {
      nodesMap[node.id] = node;
    });

    const schemasMap: Record<string, Schema> = {};
    schemas.forEach((schema) => {
      schemasMap[schema.id] = schema;
    });

    return {
      id,
      name,
      version,
      rootNodeId: nodes[0]?.id || '',
      nodes: nodesMap,
      schemas: schemasMap,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
  });

/**
 * Generate invalid JSON strings
 */
const invalidJsonStringArb: fc.Arbitrary<string> = fc.oneof(
  fc.constant('{invalid json}'),
  fc.constant('{"unclosed": '),
  fc.constant('[1, 2, 3'),
  fc.constant('not json at all'),
  fc.constant(''),
  fc.constant('{'),
  fc.constant('"just a string"'),
  fc.constant('null'),
  fc.constant('123'),
  fc.constant('true')
);

/**
 * Generate JSON that parses but has invalid RuleConfiguration structure
 */
const invalidRuleConfigStructureArb: fc.Arbitrary<string> = fc.oneof(
  // Missing id
  fc.constant(JSON.stringify({
    name: 'test',
    version: 1,
    rootNodeId: 'node1',
    nodes: {},
    schemas: {},
    createdAt: '2024-01-01',
    updatedAt: '2024-01-01',
  })),
  // Missing name
  fc.constant(JSON.stringify({
    id: 'test-id',
    version: 1,
    rootNodeId: 'node1',
    nodes: {},
    schemas: {},
    createdAt: '2024-01-01',
    updatedAt: '2024-01-01',
  })),
  // Invalid version (not a number)
  fc.constant(JSON.stringify({
    id: 'test-id',
    name: 'test',
    version: 'invalid',
    rootNodeId: 'node1',
    nodes: {},
    schemas: {},
    createdAt: '2024-01-01',
    updatedAt: '2024-01-01',
  })),
  // Invalid version (zero)
  fc.constant(JSON.stringify({
    id: 'test-id',
    name: 'test',
    version: 0,
    rootNodeId: 'node1',
    nodes: {},
    schemas: {},
    createdAt: '2024-01-01',
    updatedAt: '2024-01-01',
  })),
  // Invalid version (negative)
  fc.constant(JSON.stringify({
    id: 'test-id',
    name: 'test',
    version: -1,
    rootNodeId: 'node1',
    nodes: {},
    schemas: {},
    createdAt: '2024-01-01',
    updatedAt: '2024-01-01',
  })),
  // Nodes is not an object
  fc.constant(JSON.stringify({
    id: 'test-id',
    name: 'test',
    version: 1,
    rootNodeId: 'node1',
    nodes: [],
    schemas: {},
    createdAt: '2024-01-01',
    updatedAt: '2024-01-01',
  })),
  // Schemas is not an object
  fc.constant(JSON.stringify({
    id: 'test-id',
    name: 'test',
    version: 1,
    rootNodeId: 'node1',
    nodes: {},
    schemas: [],
    createdAt: '2024-01-01',
    updatedAt: '2024-01-01',
  })),
  // Node with invalid type
  fc.constant(JSON.stringify({
    id: 'test-id',
    name: 'test',
    version: 1,
    rootNodeId: 'node1',
    nodes: { node1: { id: 'node1', type: 'invalid-type' } },
    schemas: {},
    createdAt: '2024-01-01',
    updatedAt: '2024-01-01',
  })),
  // Empty id
  fc.constant(JSON.stringify({
    id: '',
    name: 'test',
    version: 1,
    rootNodeId: 'node1',
    nodes: {},
    schemas: {},
    createdAt: '2024-01-01',
    updatedAt: '2024-01-01',
  })),
  // Empty name
  fc.constant(JSON.stringify({
    id: 'test-id',
    name: '',
    version: 1,
    rootNodeId: 'node1',
    nodes: {},
    schemas: {},
    createdAt: '2024-01-01',
    updatedAt: '2024-01-01',
  }))
);

// ============================================
// Property Tests for Deserialization Validation
// ============================================

describe('Deserialization Validation', () => {
  /**
   * **Feature: rule-engine, Property 18: Deserialization Validation**
   * **Validates: Requirements 8.4**
   *
   * For any valid RuleConfiguration, serializing to JSON and then
   * deserializing should succeed and produce an equivalent configuration.
   */
  it('Property 18a: Valid configurations round-trip successfully', () => {
    fc.assert(
      fc.property(validRuleConfigurationArb, (config) => {
        const json = JSON.stringify(config);
        const result = deserializeRuleConfiguration(json);
        
        if (!result.success) {
          console.log('Unexpected deserialization failure:', result.errors);
          console.log('Config:', JSON.stringify(config, null, 2));
          return false;
        }
        
        // Check that key fields are preserved
        return (
          result.config.id === config.id &&
          result.config.name === config.name &&
          result.config.version === config.version &&
          result.config.rootNodeId === config.rootNodeId
        );
      }),
      { numRuns: 100 }
    );
  });

  /**
   * **Feature: rule-engine, Property 18: Deserialization Validation**
   * **Validates: Requirements 8.4**
   *
   * For any JSON string that is not valid JSON, deserialization
   * SHALL fail with a validation error.
   */
  it('Property 18b: Invalid JSON strings are rejected', () => {
    fc.assert(
      fc.property(invalidJsonStringArb, (json) => {
        const result = deserializeRuleConfiguration(json);
        
        // Invalid JSON should fail deserialization
        return (
          result.success === false &&
          result.errors.length > 0 &&
          result.errors.every((e) => typeof e === 'string' && e.length > 0)
        );
      }),
      { numRuns: 100 }
    );
  });

  /**
   * **Feature: rule-engine, Property 18: Deserialization Validation**
   * **Validates: Requirements 8.4**
   *
   * For any JSON that parses but does not conform to the RuleConfiguration
   * schema, deserialization SHALL fail with a validation error.
   */
  it('Property 18c: Invalid configuration structures are rejected', () => {
    fc.assert(
      fc.property(invalidRuleConfigStructureArb, (json) => {
        const result = deserializeRuleConfiguration(json);
        
        // Invalid structure should fail deserialization
        return (
          result.success === false &&
          result.errors.length > 0 &&
          result.errors.every((e) => typeof e === 'string' && e.length > 0)
        );
      }),
      { numRuns: 100 }
    );
  });

  /**
   * **Feature: rule-engine, Property 18: Deserialization Validation**
   * **Validates: Requirements 8.4**
   *
   * Validation is deterministic - running validation twice on the
   * same input produces the same result.
   */
  it('Property 18d: Deserialization validation is deterministic', () => {
    fc.assert(
      fc.property(
        fc.oneof(
          validRuleConfigurationArb.map((c) => JSON.stringify(c)),
          invalidJsonStringArb,
          invalidRuleConfigStructureArb
        ),
        (json) => {
          const result1 = deserializeRuleConfiguration(json);
          const result2 = deserializeRuleConfiguration(json);
          
          if (result1.success !== result2.success) {
            return false;
          }
          
          if (!result1.success && !result2.success) {
            return result1.errors.length === result2.errors.length;
          }
          
          if (result1.success && result2.success) {
            return result1.config.id === result2.config.id;
          }
          
          return false;
        }
      ),
      { numRuns: 100 }
    );
  });

  /**
   * **Feature: rule-engine, Property 18: Deserialization Validation**
   * **Validates: Requirements 8.4**
   *
   * validateRuleConfiguration correctly identifies valid configurations.
   */
  it('Property 18e: validateRuleConfiguration accepts valid configs', () => {
    fc.assert(
      fc.property(validRuleConfigurationArb, (config) => {
        const result = validateRuleConfiguration(config);
        
        if (!result.valid) {
          console.log('Unexpected validation failure:', result.errors);
          console.log('Config:', JSON.stringify(config, null, 2));
        }
        
        return result.valid === true && result.errors.length === 0;
      }),
      { numRuns: 100 }
    );
  });
});
