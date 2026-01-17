/**
 * Property-based tests for Rule Executor
 * Tests condition routing, execution path, terminal nodes, and error handling
 */

import * as fc from 'fast-check';
import {
  RuleConfiguration,
  TreeNode,
  Schema,
  ConditionGroup,
  Condition,
  Mapper,
  evaluateConditionGroup,
} from '@rule-engine/shared';
import { RuleExecutor, ExecutionResult } from './RuleExecutor';
import { CacheService } from '../cache/CacheService';
import { RuleRepository } from '../db/RuleRepository';
import { ExecutionRunRepository } from '../db/ExecutionRunRepository';

// ============================================
// Mock Repositories
// ============================================

class MockRuleRepository {
  private configs: Map<string, RuleConfiguration> = new Map();

  async saveConfiguration(config: RuleConfiguration): Promise<RuleConfiguration> {
    this.configs.set(config.id, config);
    return config;
  }

  async getConfiguration(id: string): Promise<RuleConfiguration | null> {
    return this.configs.get(id) || null;
  }

  async listConfigurations(): Promise<RuleConfiguration[]> {
    return Array.from(this.configs.values());
  }

  async deleteConfiguration(id: string): Promise<void> {
    this.configs.delete(id);
  }

  setConfig(config: RuleConfiguration): void {
    this.configs.set(config.id, config);
  }
}

class MockExecutionRunRepository {
  private runs: Map<string, any> = new Map();

  async saveExecutionRun(run: any): Promise<any> {
    this.runs.set(run.id, run);
    return run;
  }

  async getExecutionRun(id: string): Promise<any | null> {
    return this.runs.get(id) || null;
  }

  async listExecutionRuns(ruleConfigId: string): Promise<any[]> {
    return Array.from(this.runs.values()).filter(r => r.ruleConfigId === ruleConfigId);
  }

  getRuns(): any[] {
    return Array.from(this.runs.values());
  }

  clear(): void {
    this.runs.clear();
  }
}


// ============================================
// Test Helpers
// ============================================

function createSimpleSchema(id: string, name: string): Schema {
  return {
    id,
    name,
    fields: [
      { name: 'value', type: 'number', required: true },
      { name: 'name', type: 'string', required: false },
    ],
  };
}

function createCondition(
  id: string,
  fieldPath: string,
  operator: 'greaterThan' | 'lessThan' | 'equals',
  value: unknown
): Condition {
  return {
    id,
    sourceFieldPath: fieldPath,
    operator,
    comparisonValue: { type: 'constant', value },
  };
}

function createConditionGroup(
  id: string,
  operator: 'AND' | 'OR',
  conditions: Condition[]
): ConditionGroup {
  return { id, operator, items: conditions };
}

function createMapper(id: string, inputSchemaId: string, outputSchemaId: string): Mapper {
  return {
    id,
    inputSchemaId,
    outputSchemaId,
    mappings: [
      { sourceFieldPaths: ['value'], targetFieldPath: 'result' },
    ],
  };
}

// ============================================
// Property Tests for Condition Routing
// ============================================

describe('Condition Routing Correctness', () => {
  /**
   * **Feature: rule-engine, Property 7: Condition Routing Correctness**
   * **Validates: Requirements 4.2, 4.3**
   *
   * For any condition node in a decision tree and any input data,
   * if the condition group evaluates to true the execution SHALL proceed
   * to the true child node, and if it evaluates to false the execution
   * SHALL proceed to the false child node.
   */
  it('Property 7: Condition routing follows evaluation result', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.integer({ min: -1000, max: 1000 }),
        fc.integer({ min: -1000, max: 1000 }),
        async (inputValue, threshold) => {
          const mockRuleRepo = new MockRuleRepository();
          const mockExecRepo = new MockExecutionRunRepository();
          const cache = new CacheService();
          const executor = new RuleExecutor(
            cache,
            mockRuleRepo as unknown as RuleRepository,
            mockExecRepo as unknown as ExecutionRunRepository
          );

          const schema = createSimpleSchema('schema1', 'Test Schema');
          
          // Create a condition that checks if value > threshold
          const condition = createCondition('cond1', 'value', 'greaterThan', threshold);
          const conditionGroup = createConditionGroup('group1', 'AND', [condition]);

          // Create nodes: condition -> true terminal or false terminal
          const trueTerminal: TreeNode = {
            id: 'true-terminal',
            type: 'terminal',
            mapper: {
              id: 'true-mapper',
              inputSchemaId: 'schema1',
              outputSchemaId: 'schema1',
              mappings: [{ sourceFieldPaths: ['value'], targetFieldPath: 'result' }],
            },
          };

          const falseTerminal: TreeNode = {
            id: 'false-terminal',
            type: 'terminal',
            mapper: {
              id: 'false-mapper',
              inputSchemaId: 'schema1',
              outputSchemaId: 'schema1',
              mappings: [{ sourceFieldPaths: ['value'], targetFieldPath: 'result' }],
            },
          };

          const conditionNode: TreeNode = {
            id: 'condition-node',
            type: 'condition',
            conditionGroup,
            trueChildId: 'true-terminal',
            falseChildId: 'false-terminal',
          };

          const config: RuleConfiguration = {
            id: 'test-rule',
            name: 'Test Rule',
            version: 1,
            rootNodeId: 'condition-node',
            nodes: {
              'condition-node': conditionNode,
              'true-terminal': trueTerminal,
              'false-terminal': falseTerminal,
            },
            schemas: { schema1: schema },
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          };

          mockRuleRepo.setConfig(config);

          const input = { value: inputValue };
          const result = await executor.execute('test-rule', input, { persistRun: false });

          // Determine expected path based on condition evaluation
          const expectedConditionResult = inputValue > threshold;
          const expectedTerminalId = expectedConditionResult ? 'true-terminal' : 'false-terminal';

          // Verify the path taken matches the expected routing
          return (
            result.pathTaken.includes('condition-node') &&
            result.pathTaken.includes(expectedTerminalId) &&
            result.pathTaken[result.pathTaken.length - 1] === expectedTerminalId
          );
        }
      ),
      { numRuns: 100 }
    );
  });
});


// ============================================
// Property Tests for Execution Path Correctness
// ============================================

describe('Execution Path Correctness', () => {
  /**
   * **Feature: rule-engine, Property 10: Execution Path Correctness**
   * **Validates: Requirements 5.2**
   *
   * For any decision tree and input data, the path taken during execution
   * SHALL match the expected path determined by evaluating each condition
   * node's condition group against the data at that point.
   */
  it('Property 10: Execution path matches expected traversal', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.integer({ min: 0, max: 100 }),
        fc.integer({ min: 0, max: 50 }),
        fc.integer({ min: 51, max: 100 }),
        async (inputValue, lowThreshold, highThreshold) => {
          const mockRuleRepo = new MockRuleRepository();
          const mockExecRepo = new MockExecutionRunRepository();
          const cache = new CacheService();
          const executor = new RuleExecutor(
            cache,
            mockRuleRepo as unknown as RuleRepository,
            mockExecRepo as unknown as ExecutionRunRepository
          );

          const schema = createSimpleSchema('schema1', 'Test Schema');

          // Create a two-level decision tree
          // Root: value > lowThreshold?
          //   True: value > highThreshold?
          //     True: high-terminal
          //     False: mid-terminal
          //   False: low-terminal

          const highTerminal: TreeNode = {
            id: 'high-terminal',
            type: 'terminal',
            mapper: createMapper('high-mapper', 'schema1', 'schema1'),
          };

          const midTerminal: TreeNode = {
            id: 'mid-terminal',
            type: 'terminal',
            mapper: createMapper('mid-mapper', 'schema1', 'schema1'),
          };

          const lowTerminal: TreeNode = {
            id: 'low-terminal',
            type: 'terminal',
            mapper: createMapper('low-mapper', 'schema1', 'schema1'),
          };

          const secondCondition: TreeNode = {
            id: 'second-condition',
            type: 'condition',
            conditionGroup: createConditionGroup('group2', 'AND', [
              createCondition('cond2', 'value', 'greaterThan', highThreshold),
            ]),
            trueChildId: 'high-terminal',
            falseChildId: 'mid-terminal',
          };

          const rootCondition: TreeNode = {
            id: 'root-condition',
            type: 'condition',
            conditionGroup: createConditionGroup('group1', 'AND', [
              createCondition('cond1', 'value', 'greaterThan', lowThreshold),
            ]),
            trueChildId: 'second-condition',
            falseChildId: 'low-terminal',
          };

          const config: RuleConfiguration = {
            id: 'test-rule',
            name: 'Test Rule',
            version: 1,
            rootNodeId: 'root-condition',
            nodes: {
              'root-condition': rootCondition,
              'second-condition': secondCondition,
              'high-terminal': highTerminal,
              'mid-terminal': midTerminal,
              'low-terminal': lowTerminal,
            },
            schemas: { schema1: schema },
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          };

          mockRuleRepo.setConfig(config);

          const input = { value: inputValue };
          const result = await executor.execute('test-rule', input, { persistRun: false });

          // Determine expected path
          let expectedPath: string[];
          if (inputValue > lowThreshold) {
            if (inputValue > highThreshold) {
              expectedPath = ['root-condition', 'second-condition', 'high-terminal'];
            } else {
              expectedPath = ['root-condition', 'second-condition', 'mid-terminal'];
            }
          } else {
            expectedPath = ['root-condition', 'low-terminal'];
          }

          // Verify path matches
          return (
            result.pathTaken.length === expectedPath.length &&
            result.pathTaken.every((nodeId, i) => nodeId === expectedPath[i])
          );
        }
      ),
      { numRuns: 100 }
    );
  });
});


// ============================================
// Property Tests for Terminal Node Output
// ============================================

describe('Terminal Node Output', () => {
  /**
   * **Feature: rule-engine, Property 8: Terminal Node Output**
   * **Validates: Requirements 4.5**
   *
   * For any execution that reaches a terminal node, the Rule Engine
   * SHALL apply the terminal node's mapper and return the transformed output.
   */
  it('Property 8: Terminal nodes apply mapper and return output', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.integer({ min: -1000, max: 1000 }),
        fc.string({ minLength: 1, maxLength: 20 }),
        async (inputValue, inputName) => {
          const mockRuleRepo = new MockRuleRepository();
          const mockExecRepo = new MockExecutionRunRepository();
          const cache = new CacheService();
          const executor = new RuleExecutor(
            cache,
            mockRuleRepo as unknown as RuleRepository,
            mockExecRepo as unknown as ExecutionRunRepository
          );

          const schema = createSimpleSchema('schema1', 'Test Schema');

          // Create a simple terminal node that maps value to result
          const terminalNode: TreeNode = {
            id: 'terminal',
            type: 'terminal',
            mapper: {
              id: 'mapper1',
              inputSchemaId: 'schema1',
              outputSchemaId: 'schema1',
              mappings: [
                { sourceFieldPaths: ['value'], targetFieldPath: 'result' },
                { sourceFieldPaths: ['name'], targetFieldPath: 'outputName' },
              ],
            },
          };

          const config: RuleConfiguration = {
            id: 'test-rule',
            name: 'Test Rule',
            version: 1,
            rootNodeId: 'terminal',
            nodes: { terminal: terminalNode },
            schemas: { schema1: schema },
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          };

          mockRuleRepo.setConfig(config);

          const input = { value: inputValue, name: inputName };
          const result = await executor.execute('test-rule', input, { persistRun: false });

          // Verify output contains mapped values
          return (
            result.success === true &&
            result.output !== undefined &&
            result.output.result === inputValue &&
            result.output.outputName === inputName
          );
        }
      ),
      { numRuns: 100 }
    );
  });
});


// ============================================
// Property Tests for Error Node Behavior
// ============================================

describe('Error Node Behavior', () => {
  /**
   * **Feature: rule-engine, Property 12: Error Node Behavior**
   * **Validates: Requirements 5.7**
   *
   * For any execution that reaches an error terminal node, the Rule Engine
   * SHALL return the configured error code and message instead of transformed output.
   */
  it('Property 12: Error nodes return configured error', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.string({ minLength: 1, maxLength: 20 }).filter(s => s.trim().length > 0),
        fc.string({ minLength: 1, maxLength: 50 }).filter(s => s.trim().length > 0),
        fc.integer({ min: -1000, max: 1000 }),
        async (errorCode, errorMessage, inputValue) => {
          const mockRuleRepo = new MockRuleRepository();
          const mockExecRepo = new MockExecutionRunRepository();
          const cache = new CacheService();
          const executor = new RuleExecutor(
            cache,
            mockRuleRepo as unknown as RuleRepository,
            mockExecRepo as unknown as ExecutionRunRepository
          );

          const schema = createSimpleSchema('schema1', 'Test Schema');

          // Create an error node with configured error
          const errorNode: TreeNode = {
            id: 'error-node',
            type: 'error',
            errorConfig: {
              errorCode,
              errorMessage,
            },
          };

          const config: RuleConfiguration = {
            id: 'test-rule',
            name: 'Test Rule',
            version: 1,
            rootNodeId: 'error-node',
            nodes: { 'error-node': errorNode },
            schemas: { schema1: schema },
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          };

          mockRuleRepo.setConfig(config);

          const input = { value: inputValue };
          const result = await executor.execute('test-rule', input, { persistRun: false });

          // Verify error is returned with configured code and message
          return (
            result.success === false &&
            result.error !== undefined &&
            result.error.code === errorCode &&
            result.error.message === errorMessage &&
            result.output === undefined
          );
        }
      ),
      { numRuns: 100 }
    );
  });
});


// ============================================
// Property Tests for Execution Run Persistence
// ============================================

describe('Execution Run Persistence', () => {
  /**
   * **Feature: rule-engine, Property 11: Execution Run Persistence**
   * **Validates: Requirements 5.4**
   *
   * For any completed execution (success or error), the execution run record
   * SHALL be retrievable from storage with the correct input, output/error, and path taken.
   */
  it('Property 11: Execution runs are persisted correctly', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.integer({ min: -1000, max: 1000 }),
        fc.boolean(),
        async (inputValue, shouldSucceed) => {
          const mockRuleRepo = new MockRuleRepository();
          const mockExecRepo = new MockExecutionRunRepository();
          const cache = new CacheService();
          const executor = new RuleExecutor(
            cache,
            mockRuleRepo as unknown as RuleRepository,
            mockExecRepo as unknown as ExecutionRunRepository
          );

          const schema = createSimpleSchema('schema1', 'Test Schema');

          // Create either a terminal or error node based on shouldSucceed
          let rootNode: TreeNode;
          if (shouldSucceed) {
            rootNode = {
              id: 'terminal',
              type: 'terminal',
              mapper: {
                id: 'mapper1',
                inputSchemaId: 'schema1',
                outputSchemaId: 'schema1',
                mappings: [{ sourceFieldPaths: ['value'], targetFieldPath: 'result' }],
              },
            };
          } else {
            rootNode = {
              id: 'error-node',
              type: 'error',
              errorConfig: {
                errorCode: 'TEST_ERROR',
                errorMessage: 'Test error message',
              },
            };
          }

          const config: RuleConfiguration = {
            id: 'test-rule',
            name: 'Test Rule',
            version: 1,
            rootNodeId: rootNode.id,
            nodes: { [rootNode.id]: rootNode },
            schemas: { schema1: schema },
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          };

          mockRuleRepo.setConfig(config);
          mockExecRepo.clear();

          const input = { value: inputValue };
          const result = await executor.execute('test-rule', input, { persistRun: true });

          // Verify execution run was persisted
          const runs = mockExecRepo.getRuns();
          if (runs.length !== 1) {
            return false;
          }

          const persistedRun = runs[0];

          // Verify persisted data matches execution
          const inputMatches = persistedRun.input.value === inputValue;
          const pathMatches = 
            persistedRun.pathTaken.length === result.pathTaken.length &&
            persistedRun.pathTaken.every((id: string, i: number) => id === result.pathTaken[i]);
          
          let outputOrErrorMatches: boolean;
          if (shouldSucceed) {
            outputOrErrorMatches = 
              persistedRun.output !== undefined &&
              persistedRun.output.result === inputValue;
          } else {
            outputOrErrorMatches = 
              persistedRun.error !== undefined &&
              persistedRun.error.code === 'TEST_ERROR';
          }

          return inputMatches && pathMatches && outputOrErrorMatches;
        }
      ),
      { numRuns: 100 }
    );
  });
});
