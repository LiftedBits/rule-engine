/**
 * Property-based tests for tree context computation
 * **Feature: rule-engine, Property 19: Tree Context Consistency**
 * **Feature: rule-engine, Property 6: Schema Flow Type Propagation**
 * **Validates: Requirements 3.7**
 */

import * as fc from 'fast-check';
import {
  computeTreeContext,
  applyModifierTypesToSchema,
  TreeContextResult,
} from './treeContext';
import {
  FieldType,
  FieldDefinition,
  Schema,
  TreeNode,
  RuleConfiguration,
  Mapper,
  FieldMapping,
  NodeType,
  ConditionGroup,
  LogicalOperator,
} from './types';
import { getModifier } from './modifiers';

// ============================================
// Arbitraries for generating valid types
// ============================================

const simpleFieldTypeArb: fc.Arbitrary<FieldType> = fc.constantFrom(
  'string',
  'number',
  'boolean'
);

const validFieldNameArb = fc.string({ minLength: 1, maxLength: 15 })
  .filter(s => /^[a-zA-Z][a-zA-Z0-9]*$/.test(s));

// Generate simple field definitions (no nesting for simplicity)
const simpleFieldDefinitionArb: fc.Arbitrary<FieldDefinition> = fc.record({
  name: validFieldNameArb,
  type: simpleFieldTypeArb,
  required: fc.option(fc.boolean(), { nil: undefined }),
});

// Generate a schema with unique field names
const schemaArb: fc.Arbitrary<Schema> = fc.tuple(
  fc.uuid(),
  fc.string({ minLength: 1, maxLength: 30 }),
  fc.array(simpleFieldDefinitionArb, { minLength: 1, maxLength: 5 })
).map(([id, name, fields]) => {
  // Ensure unique field names
  const uniqueFields: FieldDefinition[] = [];
  const seenNames = new Set<string>();
  for (const field of fields) {
    if (!seenNames.has(field.name)) {
      seenNames.add(field.name);
      uniqueFields.push(field);
    }
  }
  return { id, name, fields: uniqueFields.length > 0 ? uniqueFields : [{ name: 'field1', type: 'string' as FieldType }] };
});

const logicalOperatorArb: fc.Arbitrary<LogicalOperator> = fc.constantFrom('AND', 'OR');

const conditionGroupArb: fc.Arbitrary<ConditionGroup> = fc.record({
  id: fc.uuid(),
  operator: logicalOperatorArb,
  items: fc.constant([]), // Empty for simplicity - conditions don't affect schema flow
});

// Generate a simple field mapping
const fieldMappingArb = (sourceFields: string[], targetFields: string[]): fc.Arbitrary<FieldMapping> => {
  if (sourceFields.length === 0 || targetFields.length === 0) {
    return fc.record({
      sourceFieldPaths: fc.constant(['field']),
      targetFieldPath: fc.constant('field'),
    });
  }
  return fc.record({
    sourceFieldPaths: fc.constantFrom(...sourceFields).map(f => [f]),
    targetFieldPath: fc.constantFrom(...targetFields),
    modifierFunctionId: fc.option(
      fc.constantFrom('toString', 'toNumber'),
      { nil: undefined }
    ),
  });
};

// ============================================
// Tree Structure Generators
// ============================================

/**
 * Generates a valid linear tree (root -> transform -> terminal)
 */
const linearTreeConfigArb: fc.Arbitrary<{
  config: RuleConfiguration;
  inputSchema: Schema;
}> = fc.tuple(
  fc.uuid(), // config id
  fc.string({ minLength: 1, maxLength: 30 }), // config name
  schemaArb, // input schema
  schemaArb, // output schema
).map(([configId, configName, inputSchema, outputSchema]) => {
  const rootNodeId = 'root-node';
  const terminalNodeId = 'terminal-node';

  const sourceFields = inputSchema.fields.map(f => f.name);
  const targetFields = outputSchema.fields.map(f => f.name);

  // Create mappings from input to output
  const mappings: FieldMapping[] = [];
  const minMappings = Math.min(sourceFields.length, targetFields.length);
  for (let i = 0; i < minMappings; i++) {
    mappings.push({
      sourceFieldPaths: [sourceFields[i]],
      targetFieldPath: targetFields[i],
    });
  }

  const mapper: Mapper = {
    id: 'mapper-1',
    inputSchemaId: inputSchema.id,
    outputSchemaId: outputSchema.id,
    mappings,
  };

  const nodes: Record<string, TreeNode> = {
    [rootNodeId]: {
      id: rootNodeId,
      type: 'transformation',
      mapper,
      nextNodeId: terminalNodeId,
    },
    [terminalNodeId]: {
      id: terminalNodeId,
      type: 'terminal',
    },
  };

  const schemas: Record<string, Schema> = {
    [inputSchema.id]: inputSchema,
    [outputSchema.id]: outputSchema,
  };

  const config: RuleConfiguration = {
    id: configId,
    name: configName,
    version: 1,
    rootNodeId,
    nodes,
    schemas,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  return { config, inputSchema };
});

/**
 * Generates a valid branching tree (condition -> true/false branches)
 */
const branchingTreeConfigArb: fc.Arbitrary<{
  config: RuleConfiguration;
  inputSchema: Schema;
}> = fc.tuple(
  fc.uuid(),
  fc.string({ minLength: 1, maxLength: 30 }),
  schemaArb,
  conditionGroupArb,
).map(([configId, configName, inputSchema, conditionGroup]) => {
  const conditionNodeId = 'condition-node';
  const trueNodeId = 'true-terminal';
  const falseNodeId = 'false-terminal';

  const nodes: Record<string, TreeNode> = {
    [conditionNodeId]: {
      id: conditionNodeId,
      type: 'condition',
      conditionGroup,
      trueChildId: trueNodeId,
      falseChildId: falseNodeId,
    },
    [trueNodeId]: {
      id: trueNodeId,
      type: 'terminal',
    },
    [falseNodeId]: {
      id: falseNodeId,
      type: 'terminal',
    },
  };

  const schemas: Record<string, Schema> = {
    [inputSchema.id]: inputSchema,
  };

  const config: RuleConfiguration = {
    id: configId,
    name: configName,
    version: 1,
    rootNodeId: conditionNodeId,
    nodes,
    schemas,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  return { config, inputSchema };
});

/**
 * Generates a convergent tree (condition with both branches pointing to same node)
 */
const convergentTreeConfigArb: fc.Arbitrary<{
  config: RuleConfiguration;
  inputSchema: Schema;
}> = fc.tuple(
  fc.uuid(),
  fc.string({ minLength: 1, maxLength: 30 }),
  schemaArb,
  conditionGroupArb,
).map(([configId, configName, inputSchema, conditionGroup]) => {
  const conditionNodeId = 'condition-node';
  const sharedTerminalId = 'shared-terminal';

  const nodes: Record<string, TreeNode> = {
    [conditionNodeId]: {
      id: conditionNodeId,
      type: 'condition',
      conditionGroup,
      trueChildId: sharedTerminalId,
      falseChildId: sharedTerminalId, // Both branches converge
    },
    [sharedTerminalId]: {
      id: sharedTerminalId,
      type: 'terminal',
    },
  };

  const schemas: Record<string, Schema> = {
    [inputSchema.id]: inputSchema,
  };

  const config: RuleConfiguration = {
    id: configId,
    name: configName,
    version: 1,
    rootNodeId: conditionNodeId,
    nodes,
    schemas,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  return { config, inputSchema };
});

/**
 * Generates a tree with transformation that uses a modifier
 */
const modifierTreeConfigArb: fc.Arbitrary<{
  config: RuleConfiguration;
  inputSchema: Schema;
  modifierId: string;
}> = fc.tuple(
  fc.uuid(),
  fc.string({ minLength: 1, maxLength: 30 }),
  fc.constantFrom('toString', 'toNumber', 'sumArray'),
).map(([configId, configName, modifierId]) => {
  // Create input schema based on modifier input type
  const modifier = getModifier(modifierId);
  const inputType = modifier?.inputType || 'string';
  
  const inputSchema: Schema = {
    id: 'input-schema',
    name: 'Input',
    fields: [
      { name: 'value', type: inputType },
      { name: 'other', type: 'string' },
    ],
  };

  const outputSchema: Schema = {
    id: 'output-schema',
    name: 'Output',
    fields: [
      { name: 'result', type: inputType }, // Will be changed by modifier
      { name: 'other', type: 'string' },
    ],
  };

  const mapper: Mapper = {
    id: 'mapper-1',
    inputSchemaId: inputSchema.id,
    outputSchemaId: outputSchema.id,
    mappings: [
      {
        sourceFieldPaths: ['value'],
        targetFieldPath: 'result',
        modifierFunctionId: modifierId,
      },
      {
        sourceFieldPaths: ['other'],
        targetFieldPath: 'other',
      },
    ],
  };

  const nodes: Record<string, TreeNode> = {
    'transform-node': {
      id: 'transform-node',
      type: 'transformation',
      mapper,
      nextNodeId: 'terminal-node',
    },
    'terminal-node': {
      id: 'terminal-node',
      type: 'terminal',
    },
  };

  const schemas: Record<string, Schema> = {
    [inputSchema.id]: inputSchema,
    [outputSchema.id]: outputSchema,
  };

  const config: RuleConfiguration = {
    id: configId,
    name: configName,
    version: 1,
    rootNodeId: 'transform-node',
    nodes,
    schemas,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  return { config, inputSchema, modifierId };
});

// ============================================
// Property Tests
// ============================================

describe('Tree Context Consistency', () => {
  /**
   * **Feature: rule-engine, Property 19: Tree Context Consistency**
   * **Validates: Requirements 3.7**
   *
   * For any decision tree configuration, the computed TreeContextMap SHALL
   * provide each node with the correct input schema reflecting all
   * transformations applied by ancestor nodes in the path from root.
   */
  it('Property 19: Tree Context Consistency - Each node receives correct input schema from ancestors', () => {
    fc.assert(
      fc.property(linearTreeConfigArb, ({ config, inputSchema }) => {
        const result = computeTreeContext(config, inputSchema);

        if (!result.success) {
          return false;
        }

        const { contextMap } = result;

        // Property: Root node should have the original input schema
        const rootContext = contextMap[config.rootNodeId];
        if (!rootContext) return false;
        if (rootContext.inputSchema.id !== inputSchema.id) return false;

        // Property: Each child node's input schema should match parent's output schema
        for (const nodeId of Object.keys(contextMap)) {
          const node = config.nodes[nodeId];
          const context = contextMap[nodeId];

          // Check transformation node's next child
          if (node.type === 'transformation' && node.nextNodeId) {
            const childContext = contextMap[node.nextNodeId];
            if (childContext) {
              // Child's input should match this node's output
              if (context.outputSchema && childContext.inputSchema.id !== context.outputSchema.id) {
                return false;
              }
            }
          }
        }

        return true;
      }),
      { numRuns: 100 }
    );
  });

  it('Property 19: Tree Context Consistency - Branching trees have consistent schema flow', () => {
    fc.assert(
      fc.property(branchingTreeConfigArb, ({ config, inputSchema }) => {
        const result = computeTreeContext(config, inputSchema);

        if (!result.success) {
          return false;
        }

        const { contextMap } = result;

        // Property: Condition nodes pass through schema unchanged
        for (const nodeId of Object.keys(contextMap)) {
          const node = config.nodes[nodeId];
          const context = contextMap[nodeId];

          if (node.type === 'condition') {
            // Input and output should be the same for condition nodes
            if (context.inputSchema.id !== context.outputSchema?.id) {
              return false;
            }

            // Both branches should receive the same schema
            if (node.trueChildId && node.falseChildId) {
              const trueContext = contextMap[node.trueChildId];
              const falseContext = contextMap[node.falseChildId];
              
              if (trueContext && falseContext) {
                if (trueContext.inputSchema.id !== falseContext.inputSchema.id) {
                  return false;
                }
              }
            }
          }
        }

        return true;
      }),
      { numRuns: 100 }
    );
  });

  it('Property 19: Tree Context Consistency - Convergent nodes are handled correctly', () => {
    fc.assert(
      fc.property(convergentTreeConfigArb, ({ config, inputSchema }) => {
        const result = computeTreeContext(config, inputSchema);

        if (!result.success) {
          return false;
        }

        const { contextMap } = result;

        // Property: Convergent node should appear exactly once in context map
        const convergentNodeId = 'shared-terminal';
        const convergentContext = contextMap[convergentNodeId];
        
        if (!convergentContext) {
          return false;
        }

        // Property: Path should be recorded (first path wins)
        if (!Array.isArray(convergentContext.pathFromRoot)) {
          return false;
        }

        return true;
      }),
      { numRuns: 100 }
    );
  });

  it('Property 19: Tree Context Consistency - Path from root is correctly tracked', () => {
    fc.assert(
      fc.property(linearTreeConfigArb, ({ config, inputSchema }) => {
        const result = computeTreeContext(config, inputSchema);

        if (!result.success) {
          return false;
        }

        const { contextMap } = result;

        // Property: Root node should have empty path
        const rootContext = contextMap[config.rootNodeId];
        if (!rootContext || rootContext.pathFromRoot.length !== 0) {
          return false;
        }

        // Property: Each node's path should contain all ancestors
        for (const nodeId of Object.keys(contextMap)) {
          const context = contextMap[nodeId];
          const path = context.pathFromRoot;

          // Verify path is valid (all nodes in path exist)
          for (const ancestorId of path) {
            if (!config.nodes[ancestorId]) {
              return false;
            }
          }

          // Verify path length increases with depth
          // (child's path should be parent's path + parent's id)
          const node = config.nodes[nodeId];
          if (node.type === 'transformation' && node.nextNodeId) {
            const childContext = contextMap[node.nextNodeId];
            if (childContext) {
              const expectedChildPath = [...path, nodeId];
              if (childContext.pathFromRoot.length !== expectedChildPath.length) {
                return false;
              }
            }
          }
        }

        return true;
      }),
      { numRuns: 100 }
    );
  });
});

describe('Schema Flow Type Propagation', () => {
  /**
   * **Feature: rule-engine, Property 6: Schema Flow Type Propagation**
   * **Validates: Requirements 3.7**
   *
   * For any modifier function that changes output type, the flowing schema
   * after applying that modifier SHALL reflect the modifier's output type
   * for the affected field.
   */
  it('Property 6: Schema Flow Type Propagation - Modifier output types are reflected in schema', () => {
    fc.assert(
      fc.property(modifierTreeConfigArb, ({ config, inputSchema, modifierId }) => {
        const result = computeTreeContext(config, inputSchema);

        if (!result.success) {
          return false;
        }

        const { contextMap } = result;
        const transformNode = config.nodes['transform-node'];
        const transformContext = contextMap['transform-node'];

        if (!transformNode || !transformContext || !transformContext.outputSchema) {
          return false;
        }

        // Get the modifier to check expected output type
        const modifier = getModifier(modifierId);
        if (!modifier) {
          return true; // Skip if modifier not found (shouldn't happen)
        }

        // Find the field that was modified
        const resultField = transformContext.outputSchema.fields.find(f => f.name === 'result');
        if (!resultField) {
          return false;
        }

        // Property: The modified field's type should match the modifier's output type
        return resultField.type === modifier.outputType;
      }),
      { numRuns: 100 }
    );
  });

  it('Property 6: Schema Flow Type Propagation - Non-modified fields retain original types', () => {
    fc.assert(
      fc.property(modifierTreeConfigArb, ({ config, inputSchema }) => {
        const result = computeTreeContext(config, inputSchema);

        if (!result.success) {
          return false;
        }

        const { contextMap } = result;
        const transformContext = contextMap['transform-node'];

        if (!transformContext || !transformContext.outputSchema) {
          return false;
        }

        // Find the 'other' field which should not be modified
        const otherField = transformContext.outputSchema.fields.find(f => f.name === 'other');
        if (!otherField) {
          return false;
        }

        // Property: Non-modified fields should retain their original type
        return otherField.type === 'string';
      }),
      { numRuns: 100 }
    );
  });

  it('Property 6: Schema Flow Type Propagation - applyModifierTypesToSchema is idempotent for same mappings', () => {
    fc.assert(
      fc.property(schemaArb, (schema) => {
        const mappings: FieldMapping[] = schema.fields.map(f => ({
          sourceFieldPaths: [f.name],
          targetFieldPath: f.name,
          modifierFunctionId: 'toString',
        }));

        // Apply once
        const result1 = applyModifierTypesToSchema(schema, mappings);
        // Apply again to the result
        const result2 = applyModifierTypesToSchema(result1, mappings);

        // Property: Applying the same modifiers twice should produce the same result
        // (since all fields are already strings after first application)
        return result1.fields.every((f, i) => f.type === result2.fields[i].type);
      }),
      { numRuns: 100 }
    );
  });

  it('Property 6: Schema Flow Type Propagation - Child nodes receive transformed schema', () => {
    fc.assert(
      fc.property(modifierTreeConfigArb, ({ config, inputSchema, modifierId }) => {
        const result = computeTreeContext(config, inputSchema);

        if (!result.success) {
          return false;
        }

        const { contextMap } = result;
        const transformContext = contextMap['transform-node'];
        const terminalContext = contextMap['terminal-node'];

        if (!transformContext || !terminalContext) {
          return false;
        }

        // Property: Terminal node's input schema should be the transform node's output schema
        if (!transformContext.outputSchema) {
          return false;
        }

        // The terminal node should receive the transformed schema
        return terminalContext.inputSchema.id === transformContext.outputSchema.id;
      }),
      { numRuns: 100 }
    );
  });
});
