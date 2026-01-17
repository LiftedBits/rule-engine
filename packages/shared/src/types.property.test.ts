/**
 * Property-based tests for type serialization round-trip
 * **Feature: rule-engine, Property 17: Serialization Round-Trip**
 * **Validates: Requirements 8.1, 8.2, 8.3**
 */

import * as fc from 'fast-check';
import {
  FieldType,
  FieldDefinition,
  Schema,
  ComparisonOperator,
  ComparisonValue,
  Condition,
  LogicalOperator,
  ConditionGroup,
  FieldMapping,
  Mapper,
  NodeType,
  ErrorConfig,
  TreeNode,
  RuleConfiguration,
} from './types';

// ============================================
// Arbitraries for generating valid types
// ============================================

const fieldTypeArb: fc.Arbitrary<FieldType> = fc.constantFrom(
  'string',
  'number',
  'boolean',
  'object',
  'array'
);

const simpleFieldTypeArb: fc.Arbitrary<FieldType> = fc.constantFrom(
  'string',
  'number',
  'boolean'
);

// Generate field definitions with controlled depth to avoid infinite recursion
const fieldDefinitionArb = (maxDepth: number): fc.Arbitrary<FieldDefinition> => {
  if (maxDepth <= 0) {
    // At max depth, only generate simple types
    return fc.record({
      name: fc.string({ minLength: 1, maxLength: 20 }).filter(s => /^[a-zA-Z_][a-zA-Z0-9_]*$/.test(s)),
      type: simpleFieldTypeArb,
      required: fc.option(fc.boolean(), { nil: undefined }),
    });
  }

  return fc.oneof(
    // Simple field
    fc.record({
      name: fc.string({ minLength: 1, maxLength: 20 }).filter(s => /^[a-zA-Z_][a-zA-Z0-9_]*$/.test(s)),
      type: simpleFieldTypeArb,
      required: fc.option(fc.boolean(), { nil: undefined }),
    }),
    // Object field with children
    fc.record({
      name: fc.string({ minLength: 1, maxLength: 20 }).filter(s => /^[a-zA-Z_][a-zA-Z0-9_]*$/.test(s)),
      type: fc.constant('object' as FieldType),
      required: fc.option(fc.boolean(), { nil: undefined }),
      children: fc.array(fieldDefinitionArb(maxDepth - 1), { minLength: 1, maxLength: 3 }),
    }),
    // Array field with items
    fc.record({
      name: fc.string({ minLength: 1, maxLength: 20 }).filter(s => /^[a-zA-Z_][a-zA-Z0-9_]*$/.test(s)),
      type: fc.constant('array' as FieldType),
      required: fc.option(fc.boolean(), { nil: undefined }),
      items: fieldDefinitionArb(maxDepth - 1),
    })
  );
};

const schemaArb: fc.Arbitrary<Schema> = fc.record({
  id: fc.uuid(),
  name: fc.string({ minLength: 1, maxLength: 50 }),
  fields: fc.array(fieldDefinitionArb(2), { minLength: 1, maxLength: 5 }),
});

const comparisonOperatorArb: fc.Arbitrary<ComparisonOperator> = fc.constantFrom(
  'equals',
  'notEquals',
  'greaterThan',
  'lessThan',
  'contains',
  'startsWith',
  'endsWith',
  'isNull',
  'isArray',
  'isNumber',
  'regexMatch'
);

const comparisonValueArb: fc.Arbitrary<ComparisonValue> = fc.oneof(
  fc.record({
    type: fc.constant('constant' as const),
    value: fc.oneof(fc.string(), fc.integer(), fc.boolean(), fc.constant(null)),
  }),
  fc.record({
    type: fc.constant('fieldReference' as const),
    value: fc.constant(undefined),
    fieldPath: fc.string({ minLength: 1, maxLength: 30 }).filter(s => /^[a-zA-Z_][a-zA-Z0-9_.]*$/.test(s)),
  })
);

const conditionArb: fc.Arbitrary<Condition> = fc.record({
  id: fc.uuid(),
  sourceFieldPath: fc.string({ minLength: 1, maxLength: 30 }).filter(s => /^[a-zA-Z_][a-zA-Z0-9_.]*$/.test(s)),
  operator: comparisonOperatorArb,
  comparisonValue: comparisonValueArb,
});

const logicalOperatorArb: fc.Arbitrary<LogicalOperator> = fc.constantFrom('AND', 'OR');

// Generate condition groups with controlled depth
const conditionGroupArb = (maxDepth: number): fc.Arbitrary<ConditionGroup> => {
  if (maxDepth <= 0) {
    return fc.record({
      id: fc.uuid(),
      operator: logicalOperatorArb,
      items: fc.array(conditionArb, { minLength: 1, maxLength: 3 }),
    });
  }

  return fc.record({
    id: fc.uuid(),
    operator: logicalOperatorArb,
    items: fc.array(
      fc.oneof(conditionArb, conditionGroupArb(maxDepth - 1)),
      { minLength: 1, maxLength: 3 }
    ),
  });
};

const fieldMappingArb: fc.Arbitrary<FieldMapping> = fc.record({
  sourceFieldPaths: fc.array(
    fc.string({ minLength: 1, maxLength: 30 }).filter(s => /^[a-zA-Z_][a-zA-Z0-9_.]*$/.test(s)),
    { minLength: 1, maxLength: 3 }
  ),
  targetFieldPath: fc.string({ minLength: 1, maxLength: 30 }).filter(s => /^[a-zA-Z_][a-zA-Z0-9_.]*$/.test(s)),
  modifierFunctionId: fc.option(fc.string({ minLength: 1, maxLength: 20 }), { nil: undefined }),
  modifierParams: fc.option(
    fc.dictionary(
      fc.string({ minLength: 1, maxLength: 10 }).filter(s => /^[a-zA-Z_][a-zA-Z0-9_]*$/.test(s)),
      fc.oneof(fc.string(), fc.integer(), fc.boolean())
    ),
    { nil: undefined }
  ),
});

const mapperArb: fc.Arbitrary<Mapper> = fc.record({
  id: fc.uuid(),
  inputSchemaId: fc.uuid(),
  outputSchemaId: fc.uuid(),
  mappings: fc.array(fieldMappingArb, { minLength: 1, maxLength: 5 }),
});

const nodeTypeArb: fc.Arbitrary<NodeType> = fc.constantFrom(
  'condition',
  'transformation',
  'error',
  'terminal'
);

const errorConfigArb: fc.Arbitrary<ErrorConfig> = fc.record({
  errorCode: fc.string({ minLength: 1, maxLength: 20 }),
  errorMessage: fc.string({ minLength: 1, maxLength: 100 }),
});


// Generate tree nodes based on type
const treeNodeArb: fc.Arbitrary<TreeNode> = fc.oneof(
  // Condition node
  fc.record({
    id: fc.uuid(),
    type: fc.constant('condition' as NodeType),
    conditionGroup: conditionGroupArb(1),
    trueChildId: fc.option(fc.uuid(), { nil: undefined }),
    falseChildId: fc.option(fc.uuid(), { nil: undefined }),
  }),
  // Transformation node
  fc.record({
    id: fc.uuid(),
    type: fc.constant('transformation' as NodeType),
    mapper: mapperArb,
    nextNodeId: fc.option(fc.uuid(), { nil: undefined }),
  }),
  // Error node
  fc.record({
    id: fc.uuid(),
    type: fc.constant('error' as NodeType),
    errorConfig: errorConfigArb,
  }),
  // Terminal node
  fc.record({
    id: fc.uuid(),
    type: fc.constant('terminal' as NodeType),
    mapper: mapperArb,
  })
);

// Generate a valid RuleConfiguration with consistent node references
const ruleConfigurationArb: fc.Arbitrary<RuleConfiguration> = fc
  .tuple(
    fc.uuid(),
    fc.string({ minLength: 1, maxLength: 50 }),
    fc.nat({ max: 1000 }),
    fc.array(treeNodeArb, { minLength: 1, maxLength: 5 }),
    fc.array(schemaArb, { minLength: 1, maxLength: 3 }),
    fc.date(),
    fc.date()
  )
  .map(([id, name, version, nodesList, schemasList, createdAt, updatedAt]) => {
    // Convert arrays to records
    const nodes: Record<string, TreeNode> = {};
    nodesList.forEach((node) => {
      nodes[node.id] = node;
    });

    const schemas: Record<string, Schema> = {};
    schemasList.forEach((schema) => {
      schemas[schema.id] = schema;
    });

    // Use the first node as root
    const rootNodeId = nodesList[0].id;

    return {
      id,
      name,
      version,
      rootNodeId,
      nodes,
      schemas,
      createdAt: createdAt.toISOString(),
      updatedAt: updatedAt.toISOString(),
    };
  });

// ============================================
// Serialization/Deserialization Functions
// ============================================

/**
 * Serialize a RuleConfiguration to JSON string
 */
function serialize(config: RuleConfiguration): string {
  return JSON.stringify(config);
}

/**
 * Deserialize a JSON string back to RuleConfiguration
 */
function deserialize(json: string): RuleConfiguration {
  return JSON.parse(json) as RuleConfiguration;
}

// ============================================
// Deep equality helper for comparing configurations
// ============================================

function deepEqual(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (a === null || b === null) return a === b;
  if (typeof a !== typeof b) return false;
  if (typeof a !== 'object') return a === b;

  if (Array.isArray(a) && Array.isArray(b)) {
    if (a.length !== b.length) return false;
    return a.every((item, index) => deepEqual(item, b[index]));
  }

  if (Array.isArray(a) || Array.isArray(b)) return false;

  const aObj = a as Record<string, unknown>;
  const bObj = b as Record<string, unknown>;
  const aKeys = Object.keys(aObj).filter(k => aObj[k] !== undefined);
  const bKeys = Object.keys(bObj).filter(k => bObj[k] !== undefined);

  if (aKeys.length !== bKeys.length) return false;

  return aKeys.every((key) => deepEqual(aObj[key], bObj[key]));
}

// ============================================
// Property Tests
// ============================================

describe('Type Serialization Round-Trip', () => {
  /**
   * **Feature: rule-engine, Property 17: Serialization Round-Trip**
   * **Validates: Requirements 8.1, 8.2, 8.3**
   *
   * For any valid rule configuration, serializing to JSON and then
   * deserializing back SHALL produce an equivalent configuration with
   * all schemas, conditions, mappings, and tree structure preserved.
   */
  it('Property 17: Serialization Round-Trip - RuleConfiguration survives JSON round-trip', () => {
    fc.assert(
      fc.property(ruleConfigurationArb, (config) => {
        // Serialize to JSON (Requirement 8.1)
        const serialized = serialize(config);

        // Deserialize back (Requirement 8.2)
        const deserialized = deserialize(serialized);

        // Verify all components are preserved (Requirement 8.3)
        // Check that the deserialized config equals the original
        return deepEqual(config, deserialized);
      }),
      { numRuns: 100 }
    );
  });

  /**
   * Additional round-trip tests for individual components
   * to ensure each part of the configuration serializes correctly
   */
  it('Schema survives JSON round-trip', () => {
    fc.assert(
      fc.property(schemaArb, (schema) => {
        const serialized = JSON.stringify(schema);
        const deserialized = JSON.parse(serialized) as Schema;
        return deepEqual(schema, deserialized);
      }),
      { numRuns: 100 }
    );
  });

  it('ConditionGroup survives JSON round-trip', () => {
    fc.assert(
      fc.property(conditionGroupArb(2), (conditionGroup) => {
        const serialized = JSON.stringify(conditionGroup);
        const deserialized = JSON.parse(serialized) as ConditionGroup;
        return deepEqual(conditionGroup, deserialized);
      }),
      { numRuns: 100 }
    );
  });

  it('Mapper survives JSON round-trip', () => {
    fc.assert(
      fc.property(mapperArb, (mapper) => {
        const serialized = JSON.stringify(mapper);
        const deserialized = JSON.parse(serialized) as Mapper;
        return deepEqual(mapper, deserialized);
      }),
      { numRuns: 100 }
    );
  });

  it('TreeNode survives JSON round-trip', () => {
    fc.assert(
      fc.property(treeNodeArb, (node) => {
        const serialized = JSON.stringify(node);
        const deserialized = JSON.parse(serialized) as TreeNode;
        return deepEqual(node, deserialized);
      }),
      { numRuns: 100 }
    );
  });
});
