# Design Document

## Overview

The Rule Engine is a three-package TypeScript monorepo that enables visual configuration and execution of business logic as decision trees. The system processes JSON input through conditional branching and field transformations, producing mapped output while logging execution paths.

**Package Structure:**
- `packages/shared` - Common types, modifier functions, validation utilities
- `packages/backend` - Node.js/Express API for rule execution and persistence
- `packages/frontend` - React/Redux UI for visual rule configuration

## Architecture

```mermaid
graph TB
    subgraph Frontend ["packages/frontend (React)"]
        UI[Rule Builder UI]
        Redux[Redux Store]
        SchemaEditor[Schema Editor]
        ConditionBuilder[Condition Builder]
        MapperUI[Mapper UI]
        TreeCanvas[Decision Tree Canvas]
    end

    subgraph Backend ["packages/backend (Node.js)"]
        API[Express API]
        Executor[Rule Executor]
        Cache[In-Memory Cache]
        Repo[DynamoDB Repository]
    end

    subgraph Shared ["packages/shared"]
        Types[Type Definitions]
        Modifiers[Modifier Functions]
        Validators[Schema Validators]
        Serializer[Serialization Utils]
    end

    subgraph Storage ["AWS"]
        DynamoDB[(DynamoDB)]
    end

    UI --> Redux
    Redux --> API
    SchemaEditor --> Shared
    MapperUI --> Modifiers
    
    API --> Executor
    API --> Cache
    Cache --> Repo
    Repo --> DynamoDB
    Executor --> Modifiers
    Executor --> Validators
```

## Components and Interfaces

### Shared Package

#### Type Definitions

```typescript
// Schema Types
interface FieldDefinition {
  name: string;
  type: 'string' | 'number' | 'boolean' | 'object' | 'array';
  required?: boolean;
  children?: FieldDefinition[];  // For object type
  items?: FieldDefinition;       // For array type
}

interface Schema {
  id: string;
  name: string;
  fields: FieldDefinition[];
}

// Condition Types
type ComparisonOperator = 
  | 'equals' | 'notEquals' 
  | 'greaterThan' | 'lessThan'
  | 'contains' | 'startsWith' | 'endsWith'
  | 'isNull' | 'isArray' | 'isNumber' | 'regexMatch';

interface ComparisonValue {
  type: 'constant' | 'fieldReference';
  value: unknown;        // For constant
  fieldPath?: string;    // For fieldReference (dot notation)
}

interface Condition {
  id: string;
  sourceFieldPath: string;  // Dot notation for nested fields
  operator: ComparisonOperator;
  comparisonValue: ComparisonValue;
}

type LogicalOperator = 'AND' | 'OR';

interface ConditionGroup {
  id: string;
  operator: LogicalOperator;
  items: (Condition | ConditionGroup)[];  // Recursive for nested groups
}

// Mapping Types
interface FieldMapping {
  sourceFieldPath: string;
  targetFieldPath: string;
  modifierFunctionId?: string;
  modifierParams?: Record<string, unknown>;
}

interface Mapper {
  id: string;
  inputSchemaId: string;
  outputSchemaId: string;
  mappings: FieldMapping[];
}

// Node Types
type NodeType = 'condition' | 'transformation' | 'error' | 'terminal';

interface TreeNode {
  id: string;
  type: NodeType;
  conditionGroup?: ConditionGroup;  // For condition nodes
  mapper?: Mapper;                   // For transformation/terminal nodes
  trueChildId?: string;             // For condition nodes
  falseChildId?: string;            // For condition nodes
  nextNodeId?: string;              // For transformation nodes
  errorConfig?: ErrorConfig;        // For error nodes
}

// Node Context - tracks the flowing schema through the tree
interface NodeContext {
  nodeId: string;
  pathFromRoot: string[];           // Array of node IDs from root to this node
  inputSchema: Schema;              // Schema of data entering this node
  outputSchema?: Schema;            // Schema of data leaving this node (after transformations)
}

// Computed context map for the entire tree
type TreeContextMap = Record<string, NodeContext>;

interface ErrorConfig {
  errorCode: string;
  errorMessage: string;
}

// Rule Configuration
interface RuleConfiguration {
  id: string;
  name: string;
  version: number;
  rootNodeId: string;
  nodes: Record<string, TreeNode>;
  schemas: Record<string, Schema>;
  createdAt: string;
  updatedAt: string;
}

// Execution Types
interface ExecutionRun {
  id: string;
  ruleConfigId: string;
  input: Record<string, unknown>;
  output?: Record<string, unknown>;
  error?: { code: string; message: string };
  pathTaken: string[];  // Array of node IDs
  executedAt: string;
  durationMs: number;
}
```

#### Modifier Function Interface

```typescript
interface ModifierFunctionDefinition {
  id: string;
  name: string;
  description: string;
  inputType: FieldDefinition['type'];
  outputType: FieldDefinition['type'];
  parameters: ParameterDefinition[];
  execute: (value: unknown, params: Record<string, unknown>) => unknown;
}

interface ParameterDefinition {
  name: string;
  type: 'string' | 'number' | 'boolean';
  required: boolean;
  description: string;
  defaultValue?: unknown;
}

// Example modifier functions
const dateFormatModifier: ModifierFunctionDefinition = {
  id: 'dateFormat',
  name: 'Format Date',
  description: 'Converts a date string or timestamp to a specified format',
  inputType: 'string',
  outputType: 'string',
  parameters: [
    { name: 'format', type: 'string', required: true, description: 'Output format (e.g., YYYY-MM-DD)' }
  ],
  execute: (value, params) => { /* implementation */ }
};

const sumArrayModifier: ModifierFunctionDefinition = {
  id: 'sumArray',
  name: 'Sum Array',
  description: 'Calculates the sum of numeric values in an array',
  inputType: 'array',
  outputType: 'number',
  parameters: [
    { name: 'fieldPath', type: 'string', required: false, description: 'Path to numeric field in array items' }
  ],
  execute: (value, params) => { /* implementation */ }
};
```

### Backend Package

#### API Endpoints

```typescript
// Rule Configuration CRUD
POST   /api/rules                    // Create new rule configuration
GET    /api/rules                    // List all rule configurations
GET    /api/rules/:id                // Get rule configuration by ID
PUT    /api/rules/:id                // Update rule configuration
DELETE /api/rules/:id                // Delete rule configuration

// Rule Execution
POST   /api/rules/:id/execute        // Execute rule with JSON input

// Execution History
GET    /api/rules/:id/executions     // List execution runs for a rule
GET    /api/executions/:id           // Get specific execution run

// Schema Management
POST   /api/schemas                  // Create schema
GET    /api/schemas                  // List schemas
GET    /api/schemas/:id              // Get schema by ID

// Modifier Functions (read-only, from shared package)
GET    /api/modifiers                // List available modifier functions
```

#### Rule Executor

```typescript
class RuleExecutor {
  constructor(
    private cache: CacheService,
    private repository: RuleRepository,
    private modifierRegistry: ModifierRegistry
  ) {}

  async execute(ruleId: string, input: Record<string, unknown>): Promise<ExecutionResult> {
    const config = await this.loadConfiguration(ruleId);
    const rootSchema = config.schemas[config.nodes[config.rootNodeId].mapper?.inputSchemaId];
    
    // Validate input against root schema
    this.validateInput(input, rootSchema);
    
    const pathTaken: string[] = [];
    let currentNodeId = config.rootNodeId;
    let currentData = { ...input };
    
    while (currentNodeId) {
      const node = config.nodes[currentNodeId];
      pathTaken.push(currentNodeId);
      
      switch (node.type) {
        case 'condition':
          const result = this.evaluateConditionGroup(node.conditionGroup, currentData);
          currentNodeId = result ? node.trueChildId : node.falseChildId;
          break;
          
        case 'transformation':
          currentData = this.applyMapper(node.mapper, currentData, config.schemas);
          currentNodeId = node.nextNodeId;
          break;
          
        case 'error':
          return { error: node.errorConfig, pathTaken };
          
        case 'terminal':
          currentData = this.applyMapper(node.mapper, currentData, config.schemas);
          return { output: currentData, pathTaken };
      }
    }
  }
  
  private evaluateConditionGroup(group: ConditionGroup, data: Record<string, unknown>): boolean {
    // Recursive evaluation with AND/OR logic
  }
  
  private applyMapper(mapper: Mapper, data: Record<string, unknown>, schemas: Record<string, Schema>): Record<string, unknown> {
    // Apply field mappings with modifier functions
  }
}
```

#### Cache Service

```typescript
class CacheService {
  private cache: Map<string, { data: RuleConfiguration; timestamp: number }> = new Map();
  private ttlMs: number = 5 * 60 * 1000; // 5 minutes default

  get(key: string): RuleConfiguration | null {
    const entry = this.cache.get(key);
    if (!entry) return null;
    if (Date.now() - entry.timestamp > this.ttlMs) {
      this.cache.delete(key);
      return null;
    }
    return entry.data;
  }

  set(key: string, data: RuleConfiguration): void {
    this.cache.set(key, { data, timestamp: Date.now() });
  }

  invalidate(key: string): void {
    this.cache.delete(key);
  }
}
```

#### DynamoDB Repository

```typescript
// Table: RuleConfigurations
// PK: RULE#{ruleId}
// SK: VERSION#{version}

// Table: ExecutionRuns  
// PK: RULE#{ruleId}
// SK: EXEC#{timestamp}#{executionId}
// GSI: ExecutionById - PK: EXEC#{executionId}

// Table: Schemas
// PK: SCHEMA#{schemaId}
// SK: METADATA

class RuleRepository {
  async saveConfiguration(config: RuleConfiguration): Promise<void>;
  async getConfiguration(id: string): Promise<RuleConfiguration | null>;
  async listConfigurations(): Promise<RuleConfiguration[]>;
  async deleteConfiguration(id: string): Promise<void>;
  
  async saveExecutionRun(run: ExecutionRun): Promise<void>;
  async getExecutionRun(id: string): Promise<ExecutionRun | null>;
  async listExecutionRuns(ruleId: string): Promise<ExecutionRun[]>;
}
```

### Frontend Package

#### Redux State Structure

```typescript
interface RootState {
  rules: {
    configurations: Record<string, RuleConfiguration>;
    currentRuleId: string | null;
    loading: boolean;
    error: string | null;
  };
  schemas: {
    items: Record<string, Schema>;
    loading: boolean;
  };
  editor: {
    selectedNodeId: string | null;
    mode: 'schema' | 'condition' | 'mapper' | 'tree';
    unsavedChanges: boolean;
    treeContext: TreeContextMap;  // Computed context for each node
  };
  modifiers: {
    available: ModifierFunctionDefinition[];
  };
}
```

#### Tree Context Computation

The `TreeContextMap` is computed whenever the tree structure or node configurations change. It provides each node with:
- The path from root (for debugging and visualization)
- The input schema (what data looks like entering the node)
- The output schema (what data looks like after transformations)

```typescript
// Context computation utility (in shared package)
function computeTreeContext(
  config: RuleConfiguration,
  rootInputSchema: Schema
): TreeContextMap {
  const contextMap: TreeContextMap = {};
  
  function traverse(
    nodeId: string, 
    pathFromRoot: string[], 
    currentSchema: Schema
  ): void {
    const node = config.nodes[nodeId];
    const context: NodeContext = {
      nodeId,
      pathFromRoot,
      inputSchema: currentSchema,
    };
    
    // Compute output schema based on node type
    if (node.type === 'transformation' || node.type === 'terminal') {
      if (node.mapper) {
        context.outputSchema = applyMapperToSchema(
          currentSchema, 
          node.mapper, 
          config.schemas
        );
      }
    } else {
      context.outputSchema = currentSchema; // Condition nodes pass through
    }
    
    contextMap[nodeId] = context;
    
    // Traverse children with updated schema
    const nextSchema = context.outputSchema || currentSchema;
    if (node.trueChildId) {
      traverse(node.trueChildId, [...pathFromRoot, nodeId], nextSchema);
    }
    if (node.falseChildId) {
      traverse(node.falseChildId, [...pathFromRoot, nodeId], nextSchema);
    }
    if (node.nextNodeId) {
      traverse(node.nextNodeId, [...pathFromRoot, nodeId], nextSchema);
    }
  }
  
  traverse(config.rootNodeId, [], rootInputSchema);
  return contextMap;
}

// Apply modifier output types to schema
function applyMapperToSchema(
  inputSchema: Schema,
  mapper: Mapper,
  schemas: Record<string, Schema>
): Schema {
  const outputSchema = schemas[mapper.outputSchemaId];
  // Clone and update field types based on modifier output types
  return updateSchemaWithModifierTypes(outputSchema, mapper.mappings);
}
```

#### Key Components

```typescript
// Decision Tree Canvas - Visual tree editor
<TreeCanvas
  nodes={nodes}
  onNodeSelect={(nodeId) => dispatch(selectNode(nodeId))}
  onNodeConnect={(sourceId, targetId, branch) => dispatch(connectNodes(...))}
  onNodeAdd={(parentId, type) => dispatch(addNode(...))}
/>

// Schema Editor - JSON/drag-drop schema builder
<SchemaEditor
  schema={currentSchema}
  mode="json" | "visual"
  onChange={(schema) => dispatch(updateSchema(schema))}
/>

// Condition Builder - Condition group editor
// Uses treeContext to get the correct input schema for field selection
<ConditionBuilder
  conditionGroup={node.conditionGroup}
  availableFields={treeContext[nodeId].inputSchema.fields}
  onChange={(group) => dispatch(updateConditionGroup(...))}
/>

// Mapper Editor - Field mapping with modifiers
// Uses treeContext to get the flowing input schema at this node
<MapperEditor
  inputSchema={treeContext[nodeId].inputSchema}
  outputSchema={outputSchema}
  mapper={node.mapper}
  modifiers={availableModifiers}
  pathFromRoot={treeContext[nodeId].pathFromRoot}
  onChange={(mapper) => dispatch(updateMapper(...))}
/>
```

## Data Models

### DynamoDB Table Schemas

**RuleConfigurations Table:**
```
PK: RULE#{ruleId}
SK: VERSION#{version}
Attributes:
  - id: string
  - name: string
  - version: number
  - rootNodeId: string
  - nodes: Map (serialized TreeNode objects)
  - schemas: Map (serialized Schema objects)
  - createdAt: string (ISO)
  - updatedAt: string (ISO)
```

**ExecutionRuns Table:**
```
PK: RULE#{ruleId}
SK: EXEC#{timestamp}#{executionId}
GSI: ExecutionById
  - PK: EXEC#{executionId}
Attributes:
  - id: string
  - ruleConfigId: string
  - input: Map
  - output: Map (optional)
  - error: Map (optional)
  - pathTaken: List<string>
  - executedAt: string (ISO)
  - durationMs: number
```

**Schemas Table:**
```
PK: SCHEMA#{schemaId}
SK: METADATA
Attributes:
  - id: string
  - name: string
  - fields: List<FieldDefinition>
  - createdAt: string (ISO)
  - updatedAt: string (ISO)
```



## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system-essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: Schema Validation Correctness
*For any* schema definition, if the schema has valid structure (proper field types, valid nesting, no circular references), the validation function SHALL accept it; if the schema has invalid structure, the validation function SHALL reject it with a descriptive error.
**Validates: Requirements 1.5**

### Property 2: Condition Group Evaluation
*For any* condition group with AND/OR operators and any input data, the evaluation result SHALL match the expected boolean logic where AND requires all conditions true, OR requires at least one condition true, and grouping is respected.
**Validates: Requirements 2.5**

### Property 3: Field Reference Resolution
*For any* JSON payload and any valid field path (dot notation), resolving the field reference SHALL return the exact value at that path in the payload, or undefined if the path does not exist.
**Validates: Requirements 2.6**

### Property 4: Mapping Output Conformance
*For any* valid input matching the input schema and any valid mapper configuration, the output produced by applying the mapper SHALL conform to the output schema structure.
**Validates: Requirements 3.5**

### Property 5: Cascading Transformation Sequence
*For any* node with multiple field mappings, applying the transformations in the defined sequence SHALL produce the same result as applying them individually in that order.
**Validates: Requirements 3.6**

### Property 6: Schema Flow Type Propagation
*For any* modifier function that changes output type, the flowing schema after applying that modifier SHALL reflect the modifier's output type for the affected field.
**Validates: Requirements 3.7**

### Property 7: Condition Routing Correctness
*For any* condition node in a decision tree and any input data, if the condition group evaluates to true the execution SHALL proceed to the true child node, and if it evaluates to false the execution SHALL proceed to the false child node.
**Validates: Requirements 4.2, 4.3**

### Property 8: Terminal Node Output
*For any* execution that reaches a terminal node, the Rule Engine SHALL apply the terminal node's mapper and return the transformed output.
**Validates: Requirements 4.5**

### Property 9: Input Validation Correctness
*For any* input JSON and configured input schema, if the input conforms to the schema the validation SHALL pass, and if the input does not conform the validation SHALL fail with a descriptive error.
**Validates: Requirements 5.1, 5.5**

### Property 10: Execution Path Correctness
*For any* decision tree and input data, the path taken during execution SHALL match the expected path determined by evaluating each condition node's condition group against the data at that point.
**Validates: Requirements 5.2**

### Property 11: Execution Run Persistence
*For any* completed execution (success or error), the execution run record SHALL be retrievable from storage with the correct input, output/error, and path taken.
**Validates: Requirements 5.4**

### Property 12: Error Node Behavior
*For any* execution that reaches an error terminal node, the Rule Engine SHALL return the configured error code and message instead of transformed output.
**Validates: Requirements 5.7**

### Property 13: Cache Consistency
*For any* rule configuration, a cache hit SHALL return the cached configuration without database access, a cache miss SHALL fetch from database and populate cache, and an update SHALL invalidate the cache entry.
**Validates: Requirements 6.1, 6.2, 6.3, 6.4**

### Property 14: Modifier Interface Conformance
*For any* modifier function exported from the shared package, it SHALL have all required fields: id, name, description, inputType, outputType, parameters schema, and execute function.
**Validates: Requirements 7.1**

### Property 15: Modifier Invocation
*For any* field mapping with a modifier function specified, executing the mapping SHALL invoke the modifier function with the source value and configured parameters.
**Validates: Requirements 7.3**

### Property 16: Modifier Error Handling
*For any* modifier function invoked with invalid parameters (wrong type, missing required), the modifier SHALL return a descriptive error rather than throwing an unhandled exception.
**Validates: Requirements 7.4**

### Property 17: Serialization Round-Trip
*For any* valid rule configuration, serializing to JSON and then deserializing back SHALL produce an equivalent configuration with all schemas, conditions, mappings, and tree structure preserved.
**Validates: Requirements 8.1, 8.2, 8.3**

### Property 18: Deserialization Validation
*For any* JSON string that does not conform to the rule configuration schema, deserialization SHALL fail with a validation error rather than producing an invalid configuration object.
**Validates: Requirements 8.4**

### Property 19: Tree Context Consistency
*For any* decision tree configuration, the computed TreeContextMap SHALL provide each node with the correct input schema reflecting all transformations applied by ancestor nodes in the path from root.
**Validates: Requirements 3.7**

## Error Handling

### Validation Errors
- **Schema Validation**: Invalid field types, circular references, missing required fields
- **Input Validation**: Type mismatches, missing required fields, constraint violations
- **Condition Validation**: Invalid operators for field types, malformed regex patterns
- **Mapper Validation**: Incompatible type mappings, missing source fields

### Runtime Errors
- **Field Resolution**: Path not found in payload, null pointer in nested access
- **Modifier Execution**: Invalid parameters, type conversion failures
- **Condition Evaluation**: Type coercion failures, null comparisons

### System Errors
- **Database**: Connection failures, throttling, item not found
- **Cache**: Memory limits, serialization failures

### Error Response Format
```typescript
interface ErrorResponse {
  error: {
    code: string;           // e.g., "VALIDATION_ERROR", "EXECUTION_ERROR"
    message: string;        // Human-readable description
    details?: {
      field?: string;       // Field that caused the error
      expected?: string;    // Expected value/type
      actual?: string;      // Actual value/type
      nodeId?: string;      // Node where error occurred
    };
  };
}
```

## Testing Strategy

### Unit Testing
- Use Jest for all packages
- Test individual functions in isolation
- Focus on edge cases: empty inputs, null values, boundary conditions
- Mock DynamoDB for repository tests
- Test modifier functions with various input types

### Property-Based Testing
- Use fast-check library for TypeScript property-based testing
- Minimum 100 iterations per property test
- Tag each property test with: `**Feature: rule-engine, Property {number}: {property_text}**`

**Key Properties to Test:**
1. Schema validation (Property 1)
2. Condition evaluation logic (Property 2)
3. Field path resolution (Property 3)
4. Mapper output conformance (Property 4)
5. Serialization round-trip (Property 17)
6. Cache consistency (Property 13)

### Integration Testing
- Test API endpoints with supertest
- Test full execution flow from API to DynamoDB
- Test cache behavior with real in-memory cache
- Test frontend Redux actions and reducers

### Test Organization
```
packages/
├── shared/
│   └── src/
│       ├── __tests__/
│       │   ├── modifiers.test.ts
│       │   ├── modifiers.property.test.ts
│       │   ├── validators.test.ts
│       │   └── validators.property.test.ts
├── backend/
│   └── src/
│       ├── __tests__/
│       │   ├── executor.test.ts
│       │   ├── executor.property.test.ts
│       │   ├── cache.test.ts
│       │   ├── cache.property.test.ts
│       │   └── api.integration.test.ts
└── frontend/
    └── src/
        ├── __tests__/
        │   ├── reducers.test.ts
        │   └── components/
```
