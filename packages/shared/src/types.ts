// ============================================
// Schema Types
// ============================================

/**
 * Supported field types in a schema
 */
export type FieldType = 'string' | 'number' | 'boolean' | 'object' | 'array';

/**
 * Definition of a single field in a schema
 */
export interface FieldDefinition {
  name: string;
  type: FieldType;
  required?: boolean;
  children?: FieldDefinition[];  // For object type
  items?: FieldDefinition;       // For array type
}

/**
 * A complete schema definition
 */
export interface Schema {
  id: string;
  name: string;
  fields: FieldDefinition[];
}

// ============================================
// Condition Types
// ============================================

/**
 * Available comparison operators for conditions
 */
export type ComparisonOperator =
  | 'equals'
  | 'notEquals'
  | 'greaterThan'
  | 'lessThan'
  | 'contains'
  | 'startsWith'
  | 'endsWith'
  | 'isNull'
  | 'isArray'
  | 'isNumber'
  | 'regexMatch';

/**
 * A comparison value can be either a constant or a reference to another field
 */
export interface ComparisonValue {
  type: 'constant' | 'fieldReference';
  value: unknown;        // For constant
  fieldPath?: string;    // For fieldReference (dot notation)
}

/**
 * A single condition comparing a field value against a target
 */
export interface Condition {
  id: string;
  sourceFieldPath: string;  // Dot notation for nested fields
  operator: ComparisonOperator;
  comparisonValue: ComparisonValue;
}

/**
 * Logical operators for combining conditions
 */
export type LogicalOperator = 'AND' | 'OR';

/**
 * A group of conditions combined with AND/OR logic
 * Can contain nested condition groups for complex expressions
 */
export interface ConditionGroup {
  id: string;
  operator: LogicalOperator;
  items: (Condition | ConditionGroup)[];  // Recursive for nested groups
}

// ============================================
// Mapping Types
// ============================================

/**
 * A single field mapping from source(s) to target with optional transformation
 */
export interface FieldMapping {
  /** @deprecated Use sourceFieldPaths instead */
  sourceFieldPath?: string;
  /** Array of source field paths - length depends on modifier's sourceCount */
  sourceFieldPaths: string[];
  targetFieldPath: string;
  modifierFunctionId?: string;
  modifierParams?: Record<string, unknown>;
}

/**
 * A complete mapper configuration
 */
export interface Mapper {
  id: string;
  inputSchemaId: string;
  outputSchemaId: string;
  mappings: FieldMapping[];
}

// ============================================
// Node Types
// ============================================

/**
 * Types of nodes in the decision tree
 */
export type NodeType = 'condition' | 'transformation' | 'error' | 'terminal';

/**
 * Configuration for error terminal nodes
 */
export interface ErrorConfig {
  errorCode: string;
  errorMessage: string;
}

/**
 * A node in the decision tree
 */
export interface TreeNode {
  id: string;
  type: NodeType;
  conditionGroup?: ConditionGroup;  // For condition nodes
  mapper?: Mapper;                   // For transformation/terminal nodes
  trueChildId?: string;             // For condition nodes
  falseChildId?: string;            // For condition nodes
  nextNodeId?: string;              // For transformation nodes
  errorConfig?: ErrorConfig;        // For error nodes
}

// ============================================
// Tree Context Types
// ============================================

/**
 * Context information for a node in the tree
 * Tracks the flowing schema through transformations
 */
export interface NodeContext {
  nodeId: string;
  pathFromRoot: string[];           // Array of node IDs from root to this node
  inputSchema: Schema;              // Schema of data entering this node
  outputSchema?: Schema;            // Schema of data leaving this node (after transformations)
}

/**
 * Computed context map for the entire tree
 */
export type TreeContextMap = Record<string, NodeContext>;

// ============================================
// Rule Configuration Types
// ============================================

/**
 * Complete rule configuration including all nodes, conditions, and schemas
 */
export interface RuleConfiguration {
  id: string;
  name: string;
  version: number;
  rootNodeId: string;
  nodes: Record<string, TreeNode>;
  schemas: Record<string, Schema>;
  createdAt: string;
  updatedAt: string;
}

// ============================================
// Execution Types
// ============================================

/**
 * Record of a single rule execution
 */
export interface ExecutionRun {
  id: string;
  ruleConfigId: string;
  input: Record<string, unknown>;
  output?: Record<string, unknown>;
  error?: { code: string; message: string };
  pathTaken: string[];  // Array of node IDs
  executedAt: string;
  durationMs: number;
}

// ============================================
// Error Types
// ============================================

/**
 * Detailed error information
 */
export interface ErrorDetails {
  field?: string;       // Field that caused the error
  expected?: string;    // Expected value/type
  actual?: string;      // Actual value/type
  nodeId?: string;      // Node where error occurred
}

/**
 * Standard error response format
 */
export interface ErrorResponse {
  error: {
    code: string;           // e.g., "VALIDATION_ERROR", "EXECUTION_ERROR"
    message: string;        // Human-readable description
    details?: ErrorDetails;
  };
}

// ============================================
// Type Guards
// ============================================

/**
 * Type guard to check if an item is a Condition (not a ConditionGroup)
 */
export function isCondition(item: Condition | ConditionGroup): item is Condition {
  return 'sourceFieldPath' in item && 'operator' in item;
}

/**
 * Type guard to check if an item is a ConditionGroup
 */
export function isConditionGroup(item: Condition | ConditionGroup): item is ConditionGroup {
  return 'items' in item && 'operator' in item && !('sourceFieldPath' in item);
}
