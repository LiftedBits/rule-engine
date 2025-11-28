# Requirements Document

## Introduction

A configurable rule engine system that processes JSON input through a decision tree of conditions and transformations, producing a mapped output. The system consists of three packages: a Node.js backend for rule execution and persistence, a React frontend for visual rule configuration, and a shared package containing utility functions and type definitions. Business logic is abstracted into configurable rules that can be defined through a visual UI without code changes.

## Glossary

- **Rule Engine**: The core system that evaluates conditions and applies transformations to JSON data
- **Decision Tree**: A binary tree structure where each node contains conditions that route data to one of two paths
- **Condition**: A logical expression comparing a field value against a target (e.g., greater than, equals)
- **Condition Group**: Multiple conditions combined with AND/OR operators
- **Transformation**: A modification applied to data, optionally using a modifier function
- **Modifier Function**: A predefined function in the shared package that transforms field values (e.g., date formatting, summation)
- **Schema**: A definition of the structure of JSON data including field names, types, and nesting
- **Mapper**: A configuration that maps fields from input schema to output schema with optional transformations
- **Node**: A point in the decision tree containing conditions and/or transformations
- **Execution Run**: A single invocation of the rule engine with input data, producing output and a path log
- **Rule Configuration**: The complete decision tree definition including all nodes, conditions, and transformations

## Requirements

### Requirement 1

**User Story:** As a business analyst, I want to define input and output schemas visually, so that I can specify the data structure the rule engine will process.

#### Acceptance Criteria

1. WHEN a user creates a new schema THEN the Rule Engine UI SHALL provide both JSON editor and drag-drop field builder options
2. WHEN a user adds a field via drag-drop THEN the Rule Engine UI SHALL allow specifying field name, type (string, number, boolean, object, array), and nesting level
3. WHEN a user defines an array field THEN the Rule Engine UI SHALL allow defining the schema of array items
4. WHEN a user defines an object field THEN the Rule Engine UI SHALL allow defining nested child fields
5. WHEN a user saves a schema THEN the Rule Engine SHALL validate the schema structure and persist it to DynamoDB

### Requirement 2

**User Story:** As a business analyst, I want to create conditions that evaluate JSON field values, so that I can route data through different paths.

#### Acceptance Criteria

1. WHEN a user creates a condition THEN the Rule Engine UI SHALL allow selecting a source field from the input schema
2. WHEN a user creates a condition THEN the Rule Engine UI SHALL allow selecting an operator from: equals, not equals, greater than, less than, contains, starts with, ends with, is null, is array, is number, regex match
3. WHEN a user creates a condition THEN the Rule Engine UI SHALL allow specifying a comparison value as either a constant or a reference to another field from the input schema
4. WHEN a user creates multiple conditions THEN the Rule Engine UI SHALL allow combining them with AND/OR operators in custom groupings (e.g., "(c1 AND c2) OR c3")
5. WHEN the Rule Engine evaluates a condition group THEN the Rule Engine SHALL apply operator precedence and grouping as defined by the user
6. WHEN a condition references a field value for comparison THEN the Rule Engine SHALL resolve the field value from the current payload at evaluation time

### Requirement 3

**User Story:** As a business analyst, I want to define field mappings with optional transformations, so that I can control how input data becomes output data.

#### Acceptance Criteria

1. WHEN a user has defined both input and output schemas at a node THEN the Rule Engine UI SHALL enable the mapper configuration
2. WHEN a user configures a mapper THEN the Rule Engine UI SHALL allow pointing each output field to a source input field
3. WHEN a user configures a field mapping THEN the Rule Engine UI SHALL allow selecting an optional modifier function from the shared package
4. WHEN a user selects a modifier function THEN the Rule Engine UI SHALL render the function's parameter inputs based on its definition
5. WHEN the Rule Engine applies a mapping THEN the Rule Engine SHALL handle nested objects and arrays according to the schema definitions
6. WHEN a user configures cascading transformations THEN the Rule Engine SHALL apply transformations in sequence at the node level
7. WHEN a modifier function changes a field's type or structure THEN the Rule Engine UI SHALL update the flowing schema to reflect the transformation output type

### Requirement 4

**User Story:** As a business analyst, I want to build a decision tree of rules, so that I can create branching logic for different business scenarios.

#### Acceptance Criteria

1. WHEN a user creates a decision tree node THEN the Rule Engine UI SHALL allow defining a condition group for that node
2. WHEN a condition group evaluates to true THEN the Rule Engine SHALL route data to the "true" child node
3. WHEN a condition group evaluates to false THEN the Rule Engine SHALL route data to the "false" child node
4. WHEN a user connects multiple branches to a common node THEN the Rule Engine UI SHALL allow this convergent flow to enable reuse of common transformation logic across different paths
5. WHEN the Rule Engine reaches a leaf node THEN the Rule Engine SHALL apply the final output schema mapping and return the result

### Requirement 5

**User Story:** As a developer, I want to execute the rule engine via API with JSON input, so that I can integrate it into other systems.

#### Acceptance Criteria

1. WHEN a client sends JSON input to the execution API THEN the Rule Engine SHALL validate the input against the configured input schema
2. WHEN the Rule Engine processes input THEN the Rule Engine SHALL traverse the decision tree evaluating conditions at each node
3. WHEN the Rule Engine completes execution successfully THEN the Rule Engine SHALL return the transformed output JSON
4. WHEN the Rule Engine completes execution THEN the Rule Engine SHALL persist the execution run with the path taken to DynamoDB
5. IF the input fails schema validation THEN the Rule Engine SHALL return a descriptive validation error
6. WHEN a user configures a terminal node as an error node THEN the Rule Engine UI SHALL allow specifying an error code and error message
7. WHEN the Rule Engine reaches an error terminal node THEN the Rule Engine SHALL return the configured error code and message instead of transformed output

### Requirement 6

**User Story:** As a developer, I want rule configurations to be cached, so that frequent executions perform efficiently.

#### Acceptance Criteria

1. WHEN the Rule Engine loads a configuration THEN the Rule Engine SHALL check the in-memory cache before querying DynamoDB
2. WHEN a configuration is not in cache THEN the Rule Engine SHALL fetch from DynamoDB and populate the cache
3. WHEN a user updates a rule configuration THEN the Rule Engine SHALL invalidate the corresponding cache entry
4. WHEN the cache is invalidated THEN the Rule Engine SHALL fetch the updated configuration on next execution

### Requirement 7

**User Story:** As a developer, I want modifier functions defined in the shared package, so that both frontend and backend can use consistent transformation logic.

#### Acceptance Criteria

1. WHEN a modifier function is defined THEN the Shared Package SHALL export the function with a consistent interface including name, description, parameters schema, output type, and execution logic
2. WHEN the frontend loads THEN the Rule Engine UI SHALL discover available modifier functions from the shared package including their descriptions
3. WHEN the backend executes a transformation THEN the Rule Engine SHALL invoke the modifier function from the shared package
4. WHEN a modifier function receives invalid parameters THEN the Modifier Function SHALL return a descriptive error
5. WHEN a modifier function is defined THEN the Shared Package SHALL include a human-readable description documenting the function's purpose and behavior

### Requirement 8

**User Story:** As a developer, I want to serialize and deserialize rule configurations, so that they can be stored and retrieved from DynamoDB.

#### Acceptance Criteria

1. WHEN a rule configuration is saved THEN the Rule Engine SHALL serialize the complete decision tree to JSON format
2. WHEN a rule configuration is loaded THEN the Rule Engine SHALL deserialize the JSON back to executable rule objects
3. WHEN serializing a configuration THEN the Rule Engine SHALL include all schemas, conditions, mappings, and tree structure
4. WHEN deserializing a configuration THEN the Rule Engine SHALL validate the structure before execution
