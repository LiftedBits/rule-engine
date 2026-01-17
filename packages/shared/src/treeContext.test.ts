/**
 * Unit tests for tree context computation
 * Tests: computeTreeContext, applyModifierTypesToSchema
 */

import {
  computeTreeContext,
  applyModifierTypesToSchema,
  getNodeInputSchema,
  getNodeOutputSchema,
  getNodePath,
  isNodeReachable,
} from './treeContext';
import {
  RuleConfiguration,
  Schema,
  TreeNode,
  FieldMapping,
} from './types';

// ============================================
// Test Fixtures
// ============================================

const createSimpleSchema = (id: string, name: string): Schema => ({
  id,
  name,
  fields: [
    { name: 'name', type: 'string' },
    { name: 'age', type: 'number' },
    { name: 'active', type: 'boolean' },
  ],
});

const createNestedSchema = (id: string, name: string): Schema => ({
  id,
  name,
  fields: [
    { name: 'user', type: 'object', children: [
      { name: 'name', type: 'string' },
      { name: 'email', type: 'string' },
    ]},
    { name: 'total', type: 'number' },
  ],
});

const createOutputSchema = (id: string, name: string): Schema => ({
  id,
  name,
  fields: [
    { name: 'displayName', type: 'string' },
    { name: 'ageString', type: 'string' },
    { name: 'isActive', type: 'boolean' },
  ],
});

// ============================================
// computeTreeContext Tests
// ============================================

describe('computeTreeContext', () => {
  it('should compute context for a single root node', () => {
    const inputSchema = createSimpleSchema('input', 'Input');
    const config: RuleConfiguration = {
      id: 'rule-1',
      name: 'Test Rule',
      version: 1,
      rootNodeId: 'node-1',
      nodes: {
        'node-1': {
          id: 'node-1',
          type: 'terminal',
        },
      },
      schemas: { input: inputSchema },
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    const result = computeTreeContext(config, inputSchema);

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.contextMap['node-1']).toBeDefined();
      expect(result.contextMap['node-1'].nodeId).toBe('node-1');
      expect(result.contextMap['node-1'].pathFromRoot).toEqual([]);
      expect(result.contextMap['node-1'].inputSchema).toEqual(inputSchema);
    }
  });

  it('should compute context for a linear chain of nodes', () => {
    const inputSchema = createSimpleSchema('input', 'Input');
    const outputSchema = createOutputSchema('output', 'Output');
    
    const config: RuleConfiguration = {
      id: 'rule-1',
      name: 'Test Rule',
      version: 1,
      rootNodeId: 'node-1',
      nodes: {
        'node-1': {
          id: 'node-1',
          type: 'transformation',
          nextNodeId: 'node-2',
          mapper: {
            id: 'mapper-1',
            inputSchemaId: 'input',
            outputSchemaId: 'output',
            mappings: [],
          },
        },
        'node-2': {
          id: 'node-2',
          type: 'terminal',
        },
      },
      schemas: { input: inputSchema, output: outputSchema },
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    const result = computeTreeContext(config, inputSchema);

    expect(result.success).toBe(true);
    if (result.success) {
      // Node 1 should have input schema as input
      expect(result.contextMap['node-1'].inputSchema).toEqual(inputSchema);
      expect(result.contextMap['node-1'].outputSchema).toEqual(outputSchema);
      expect(result.contextMap['node-1'].pathFromRoot).toEqual([]);

      // Node 2 should have output schema as input (from node 1's transformation)
      expect(result.contextMap['node-2'].inputSchema).toEqual(outputSchema);
      expect(result.contextMap['node-2'].pathFromRoot).toEqual(['node-1']);
    }
  });

  it('should compute context for condition node with branches', () => {
    const inputSchema = createSimpleSchema('input', 'Input');
    
    const config: RuleConfiguration = {
      id: 'rule-1',
      name: 'Test Rule',
      version: 1,
      rootNodeId: 'condition-1',
      nodes: {
        'condition-1': {
          id: 'condition-1',
          type: 'condition',
          conditionGroup: {
            id: 'cg-1',
            operator: 'AND',
            items: [],
          },
          trueChildId: 'true-node',
          falseChildId: 'false-node',
        },
        'true-node': {
          id: 'true-node',
          type: 'terminal',
        },
        'false-node': {
          id: 'false-node',
          type: 'terminal',
        },
      },
      schemas: { input: inputSchema },
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    const result = computeTreeContext(config, inputSchema);

    expect(result.success).toBe(true);
    if (result.success) {
      // Condition node passes through schema unchanged
      expect(result.contextMap['condition-1'].inputSchema).toEqual(inputSchema);
      expect(result.contextMap['condition-1'].outputSchema).toEqual(inputSchema);

      // Both branches should have the same input schema
      expect(result.contextMap['true-node'].inputSchema).toEqual(inputSchema);
      expect(result.contextMap['false-node'].inputSchema).toEqual(inputSchema);

      // Paths should be correct
      expect(result.contextMap['true-node'].pathFromRoot).toEqual(['condition-1']);
      expect(result.contextMap['false-node'].pathFromRoot).toEqual(['condition-1']);
    }
  });

  it('should handle convergent nodes (multiple parents)', () => {
    const inputSchema = createSimpleSchema('input', 'Input');
    
    const config: RuleConfiguration = {
      id: 'rule-1',
      name: 'Test Rule',
      version: 1,
      rootNodeId: 'condition-1',
      nodes: {
        'condition-1': {
          id: 'condition-1',
          type: 'condition',
          conditionGroup: {
            id: 'cg-1',
            operator: 'AND',
            items: [],
          },
          trueChildId: 'shared-terminal',
          falseChildId: 'shared-terminal', // Both branches converge
        },
        'shared-terminal': {
          id: 'shared-terminal',
          type: 'terminal',
        },
      },
      schemas: { input: inputSchema },
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    const result = computeTreeContext(config, inputSchema);

    expect(result.success).toBe(true);
    if (result.success) {
      // Convergent node should only appear once
      expect(result.contextMap['shared-terminal']).toBeDefined();
      // First path wins (true branch is traversed first)
      expect(result.contextMap['shared-terminal'].pathFromRoot).toEqual(['condition-1']);
    }
  });

  it('should return error for missing root node', () => {
    const inputSchema = createSimpleSchema('input', 'Input');
    
    const config: RuleConfiguration = {
      id: 'rule-1',
      name: 'Test Rule',
      version: 1,
      rootNodeId: 'non-existent',
      nodes: {},
      schemas: { input: inputSchema },
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    const result = computeTreeContext(config, inputSchema);

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error).toContain('non-existent');
    }
  });

  it('should handle error nodes', () => {
    const inputSchema = createSimpleSchema('input', 'Input');
    
    const config: RuleConfiguration = {
      id: 'rule-1',
      name: 'Test Rule',
      version: 1,
      rootNodeId: 'error-node',
      nodes: {
        'error-node': {
          id: 'error-node',
          type: 'error',
          errorConfig: {
            errorCode: 'ERR001',
            errorMessage: 'An error occurred',
          },
        },
      },
      schemas: { input: inputSchema },
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    const result = computeTreeContext(config, inputSchema);

    expect(result.success).toBe(true);
    if (result.success) {
      // Error nodes pass through schema unchanged
      expect(result.contextMap['error-node'].inputSchema).toEqual(inputSchema);
      expect(result.contextMap['error-node'].outputSchema).toEqual(inputSchema);
    }
  });
});

// ============================================
// applyModifierTypesToSchema Tests
// ============================================

describe('applyModifierTypesToSchema', () => {
  it('should not modify schema when no modifiers are used', () => {
    const schema = createSimpleSchema('output', 'Output');
    const mappings: FieldMapping[] = [
      { sourceFieldPaths: ['name'], targetFieldPath: 'name' },
      { sourceFieldPaths: ['age'], targetFieldPath: 'age' },
    ];

    const result = applyModifierTypesToSchema(schema, mappings);

    expect(result.fields).toEqual(schema.fields);
  });

  it('should update field type when toString modifier is used', () => {
    const schema: Schema = {
      id: 'output',
      name: 'Output',
      fields: [
        { name: 'ageString', type: 'number' }, // Will be changed to string
      ],
    };
    const mappings: FieldMapping[] = [
      {
        sourceFieldPaths: ['age'],
        targetFieldPath: 'ageString',
        modifierFunctionId: 'toString',
      },
    ];

    const result = applyModifierTypesToSchema(schema, mappings);

    expect(result.fields[0].type).toBe('string');
  });

  it('should update field type when toNumber modifier is used', () => {
    const schema: Schema = {
      id: 'output',
      name: 'Output',
      fields: [
        { name: 'count', type: 'string' }, // Will be changed to number
      ],
    };
    const mappings: FieldMapping[] = [
      {
        sourceFieldPaths: ['countStr'],
        targetFieldPath: 'count',
        modifierFunctionId: 'toNumber',
      },
    ];

    const result = applyModifierTypesToSchema(schema, mappings);

    expect(result.fields[0].type).toBe('number');
  });

  it('should update field type when sumArray modifier is used', () => {
    const schema: Schema = {
      id: 'output',
      name: 'Output',
      fields: [
        { name: 'total', type: 'array' }, // Will be changed to number
      ],
    };
    const mappings: FieldMapping[] = [
      {
        sourceFieldPaths: ['items'],
        targetFieldPath: 'total',
        modifierFunctionId: 'sumArray',
      },
    ];

    const result = applyModifierTypesToSchema(schema, mappings);

    expect(result.fields[0].type).toBe('number');
  });

  it('should not modify original schema (immutability)', () => {
    const schema: Schema = {
      id: 'output',
      name: 'Output',
      fields: [
        { name: 'value', type: 'number' },
      ],
    };
    const originalType = schema.fields[0].type;
    
    const mappings: FieldMapping[] = [
      {
        sourceFieldPaths: ['num'],
        targetFieldPath: 'value',
        modifierFunctionId: 'toString',
      },
    ];

    applyModifierTypesToSchema(schema, mappings);

    // Original should be unchanged
    expect(schema.fields[0].type).toBe(originalType);
  });
});

// ============================================
// Utility Function Tests
// ============================================

describe('utility functions', () => {
  const inputSchema = createSimpleSchema('input', 'Input');
  const outputSchema = createOutputSchema('output', 'Output');
  
  const config: RuleConfiguration = {
    id: 'rule-1',
    name: 'Test Rule',
    version: 1,
    rootNodeId: 'node-1',
    nodes: {
      'node-1': {
        id: 'node-1',
        type: 'transformation',
        nextNodeId: 'node-2',
        mapper: {
          id: 'mapper-1',
          inputSchemaId: 'input',
          outputSchemaId: 'output',
          mappings: [],
        },
      },
      'node-2': {
        id: 'node-2',
        type: 'terminal',
      },
    },
    schemas: { input: inputSchema, output: outputSchema },
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  let contextMap: Record<string, any>;

  beforeAll(() => {
    const result = computeTreeContext(config, inputSchema);
    if (result.success) {
      contextMap = result.contextMap;
    }
  });

  describe('getNodeInputSchema', () => {
    it('should return input schema for existing node', () => {
      const schema = getNodeInputSchema(contextMap, 'node-1');
      expect(schema).toEqual(inputSchema);
    });

    it('should return undefined for non-existent node', () => {
      const schema = getNodeInputSchema(contextMap, 'non-existent');
      expect(schema).toBeUndefined();
    });
  });

  describe('getNodeOutputSchema', () => {
    it('should return output schema for transformation node', () => {
      const schema = getNodeOutputSchema(contextMap, 'node-1');
      expect(schema).toEqual(outputSchema);
    });
  });

  describe('getNodePath', () => {
    it('should return empty path for root node', () => {
      const path = getNodePath(contextMap, 'node-1');
      expect(path).toEqual([]);
    });

    it('should return correct path for child node', () => {
      const path = getNodePath(contextMap, 'node-2');
      expect(path).toEqual(['node-1']);
    });
  });

  describe('isNodeReachable', () => {
    it('should return true for reachable node', () => {
      expect(isNodeReachable(contextMap, 'node-1')).toBe(true);
      expect(isNodeReachable(contextMap, 'node-2')).toBe(true);
    });

    it('should return false for non-existent node', () => {
      expect(isNodeReachable(contextMap, 'non-existent')).toBe(false);
    });
  });
});
