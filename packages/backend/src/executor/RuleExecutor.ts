/**
 * Rule Executor - Core execution engine for decision tree traversal
 * Requirements: 4.2, 4.3, 4.5, 5.1, 5.2, 5.3, 5.4, 5.7
 */

import {
  RuleConfiguration,
  ExecutionRun,
  TreeNode,
  Schema,
  evaluateConditionGroup,
  applyMapper,
} from '@rule-engine/shared';
import { CacheService } from '../cache/CacheService';
import { RuleRepository } from '../db/RuleRepository';
import { ExecutionRunRepository } from '../db/ExecutionRunRepository';
import {
  validateInput,
  createValidationErrorResponse,
  InputValidationResult,
} from './InputValidator';
/**
 * Generate a simple UUID v4
 * Using crypto.randomUUID when available, fallback to manual generation
 */
function generateUUID(): string {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  // Fallback for older Node.js versions
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

/**
 * Result of rule execution
 */
export interface ExecutionResult {
  success: boolean;
  output?: Record<string, unknown>;
  error?: { code: string; message: string };
  pathTaken: string[];
  durationMs: number;
}

/**
 * Options for rule execution
 */
export interface ExecutionOptions {
  /** Whether to persist the execution run to the database */
  persistRun?: boolean;
}

/**
 * Rule Executor class
 * Handles loading configurations, validating input, traversing decision trees,
 * and producing transformed output
 */
export class RuleExecutor {
  constructor(
    private cache: CacheService,
    private ruleRepository: RuleRepository,
    private executionRunRepository: ExecutionRunRepository
  ) {}


  /**
   * Loads a rule configuration from cache or repository
   * Requirements: 6.1, 6.2
   * 
   * @param ruleId The ID of the rule to load
   * @returns The rule configuration or null if not found
   */
  async loadConfiguration(ruleId: string): Promise<RuleConfiguration | null> {
    // Check cache first
    const cached = this.cache.get(ruleId);
    if (cached) {
      return cached;
    }

    // Fetch from repository
    const config = await this.ruleRepository.getConfiguration(ruleId);
    if (config) {
      // Populate cache
      this.cache.set(ruleId, config);
    }

    return config;
  }

  /**
   * Executes a rule with the given input
   * Requirements: 4.2, 4.3, 5.1, 5.2, 5.3
   * 
   * @param ruleId The ID of the rule to execute
   * @param input The input data to process
   * @param options Execution options
   * @returns The execution result
   */
  async execute(
    ruleId: string,
    input: Record<string, unknown>,
    options: ExecutionOptions = { persistRun: true }
  ): Promise<ExecutionResult> {
    const startTime = Date.now();
    const pathTaken: string[] = [];

    try {
      // Load configuration
      const config = await this.loadConfiguration(ruleId);
      if (!config) {
        return {
          success: false,
          error: { code: 'CONFIG_NOT_FOUND', message: `Rule configuration '${ruleId}' not found` },
          pathTaken,
          durationMs: Date.now() - startTime,
        };
      }

      // Get root node and its input schema
      const rootNode = config.nodes[config.rootNodeId];
      if (!rootNode) {
        return {
          success: false,
          error: { code: 'INVALID_CONFIG', message: 'Root node not found in configuration' },
          pathTaken,
          durationMs: Date.now() - startTime,
        };
      }

      // Validate input against root schema
      const rootSchema = this.getRootInputSchema(config, rootNode);
      if (rootSchema) {
        const validationResult = validateInput(input, rootSchema);
        if (!validationResult.valid) {
          const errorResponse = createValidationErrorResponse(validationResult.errors);
          const result: ExecutionResult = {
            success: false,
            error: { code: errorResponse.error.code, message: errorResponse.error.message },
            pathTaken,
            durationMs: Date.now() - startTime,
          };

          if (options.persistRun) {
            await this.persistExecutionRun(ruleId, input, result);
          }

          return result;
        }
      }

      // Traverse the decision tree
      const result = await this.traverseTree(config, input, pathTaken);
      result.durationMs = Date.now() - startTime;

      // Persist execution run
      if (options.persistRun) {
        await this.persistExecutionRun(ruleId, input, result);
      }

      return result;
    } catch (error) {
      console.error("ERROR: ", error);
      const result: ExecutionResult = {
        success: false,
        error: {
          code: 'EXECUTION_ERROR',
          message: error instanceof Error ? error.message : 'Unknown execution error',
        },
        pathTaken,
        durationMs: Date.now() - startTime,
      };

      if (options.persistRun) {
        await this.persistExecutionRun(ruleId, input, result);
      }

      return result;
    }
  }


  /**
   * Gets the root input schema from the configuration
   * 
   * @param config The rule configuration
   * @param rootNode The root node
   * @returns The input schema or undefined
   */
  private getRootInputSchema(config: RuleConfiguration, rootNode: TreeNode): Schema | undefined {
    // For transformation/terminal nodes, get schema from mapper
    if (rootNode.mapper?.inputSchemaId) {
      return config.schemas[rootNode.mapper.inputSchemaId];
    }
    
    // For condition nodes, we need to find the first transformation node's input schema
    // or use a default schema if available
    const firstSchemaId = Object.keys(config.schemas)[0];
    return firstSchemaId ? config.schemas[firstSchemaId] : undefined;
  }

  /**
   * Traverses the decision tree starting from the root node
   * Requirements: 4.2, 4.3, 5.2
   * 
   * @param config The rule configuration
   * @param input The input data
   * @param pathTaken Array to track the path taken
   * @returns The execution result
   */
  private async traverseTree(
    config: RuleConfiguration,
    input: Record<string, unknown>,
    pathTaken: string[]
  ): Promise<ExecutionResult> {
    let currentNodeId: string | undefined = config.rootNodeId;
    let currentData = { ...input };

    while (currentNodeId) {
      const node: TreeNode | undefined = config.nodes[currentNodeId];
      if (!node) {
        return {
          success: false,
          error: { code: 'INVALID_CONFIG', message: `Node '${currentNodeId}' not found` },
          pathTaken,
          durationMs: 0,
        };
      }

      pathTaken.push(currentNodeId);

      switch (node.type) {
        case 'condition': {
          // Evaluate condition group and route accordingly
          const result = this.evaluateConditionNode(node, currentData);
          currentNodeId = result ? node.trueChildId : node.falseChildId;
          break;
        }

        case 'transformation': {
          // Apply transformation and continue to next node
          const transformResult = this.applyTransformation(node, currentData, config.schemas);
          if (!transformResult.success) {
            return {
              success: false,
              error: { code: 'TRANSFORMATION_ERROR', message: transformResult.error! },
              pathTaken,
              durationMs: 0,
            };
          }
          currentData = transformResult.data!;
          currentNodeId = node.nextNodeId;
          break;
        }

        case 'terminal': {
          // Apply final transformation and return result
          return this.handleTerminalNode(node, currentData, config.schemas, pathTaken);
        }

        case 'error': {
          // Return configured error
          return this.handleErrorNode(node, pathTaken);
        }

        default:
          return {
            success: false,
            error: { code: 'INVALID_NODE_TYPE', message: `Unknown node type: ${(node as TreeNode).type}` },
            pathTaken,
            durationMs: 0,
          };
      }
    }

    // Reached end without terminal node
    return {
      success: true,
      output: currentData,
      pathTaken,
      durationMs: 0,
    };
  }

  /**
   * Evaluates a condition node's condition group
   * Requirements: 4.2, 4.3
   * 
   * @param node The condition node
   * @param data The current data
   * @returns true if condition evaluates to true, false otherwise
   */
  private evaluateConditionNode(node: TreeNode, data: Record<string, unknown>): boolean {
    if (!node.conditionGroup) {
      // No condition group means always true
      return true;
    }
    return evaluateConditionGroup(node.conditionGroup, data);
  }


  /**
   * Applies a transformation using the node's mapper
   * Requirements: 3.2, 3.5
   * 
   * @param node The transformation node
   * @param data The current data
   * @param schemas The available schemas
   * @returns The transformation result
   */
  private applyTransformation(
    node: TreeNode,
    data: Record<string, unknown>,
    schemas: Record<string, Schema>
  ): { success: boolean; data?: Record<string, unknown>; error?: string } {
    if (!node.mapper) {
      // No mapper means pass through
      return { success: true, data };
    }

    const result = applyMapper(node.mapper, data, schemas);
    if (!result.success) {
      return { success: false, error: result.error };
    }

    return { success: true, data: result.value };
  }

  /**
   * Handles a terminal node - applies final transformation and returns result
   * Requirements: 4.5, 5.3
   * 
   * @param node The terminal node
   * @param data The current data
   * @param schemas The available schemas
   * @param pathTaken The path taken so far
   * @returns The execution result
   */
  private handleTerminalNode(
    node: TreeNode,
    data: Record<string, unknown>,
    schemas: Record<string, Schema>,
    pathTaken: string[]
  ): ExecutionResult {
    const transformResult = this.applyTransformation(node, data, schemas);
    
    if (!transformResult.success) {
      return {
        success: false,
        error: { code: 'TRANSFORMATION_ERROR', message: transformResult.error! },
        pathTaken,
        durationMs: 0,
      };
    }

    return {
      success: true,
      output: transformResult.data,
      pathTaken,
      durationMs: 0,
    };
  }

  /**
   * Handles an error node - returns configured error
   * Requirements: 5.7
   * 
   * @param node The error node
   * @param pathTaken The path taken so far
   * @returns The execution result with error
   */
  private handleErrorNode(node: TreeNode, pathTaken: string[]): ExecutionResult {
    const errorConfig = node.errorConfig || {
      errorCode: 'ERROR',
      errorMessage: 'An error occurred',
    };

    return {
      success: false,
      error: {
        code: errorConfig.errorCode,
        message: errorConfig.errorMessage,
      },
      pathTaken,
      durationMs: 0,
    };
  }

  /**
   * Persists an execution run to the repository
   * Requirements: 5.4
   * 
   * @param ruleId The rule ID
   * @param input The input data
   * @param result The execution result
   */
  private async persistExecutionRun(
    ruleId: string,
    input: Record<string, unknown>,
    result: ExecutionResult
  ): Promise<void> {
    const executionRun: ExecutionRun = {
      id: generateUUID(),
      ruleConfigId: ruleId,
      input,
      pathTaken: result.pathTaken,
      executedAt: new Date().toISOString(),
      durationMs: result.durationMs,
    };

    if (result.success && result.output) {
      executionRun.output = result.output;
    }

    if (!result.success && result.error) {
      executionRun.error = result.error;
    }

    try {
      await this.executionRunRepository.saveExecutionRun(executionRun);
    } catch (error) {
      // Log error but don't fail the execution
      console.error('Failed to persist execution run:', error);
    }
  }
}
