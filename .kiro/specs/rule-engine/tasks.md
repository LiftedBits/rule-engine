# Implementation Plan

- [x] 1. Set up monorepo structure and shared package foundation
  - [x] 1.1 Initialize monorepo with npm workspaces
    - Create root package.json with workspaces configuration
    - Set up packages/shared, packages/backend, packages/frontend directories
    - Configure TypeScript with project references
    - Set up Jest and fast-check for testing
    - _Requirements: 7.1_

  - [x] 1.2 Implement core type definitions in shared package
    - Create FieldDefinition, Schema interfaces
    - Create Condition, ConditionGroup, ComparisonValue types
    - Create FieldMapping, Mapper interfaces
    - Create TreeNode, NodeContext, TreeContextMap types
    - Create RuleConfiguration, ExecutionRun interfaces
    - Create ErrorConfig, ErrorResponse types
    - _Requirements: 1.2, 2.1, 3.1, 4.1, 5.6, 8.1_

  - [x] 1.3 Write property test for type serialization round-trip
    - **Property 17: Serialization Round-Trip**
    - **Validates: Requirements 8.1, 8.2, 8.3**

- [x] 2. Implement schema validation in shared package
  - [x] 2.1 Implement schema structure validator
    - Validate field types are valid enum values
    - Validate nested object fields have children array
    - Validate array fields have items definition
    - Detect and reject circular references
    - Return descriptive validation errors
    - _Requirements: 1.5_

  - [x] 2.2 Write property test for schema validation
    - **Property 1: Schema Validation Correctness**
    - **Validates: Requirements 1.5**

- [x] 3. Implement field path resolution in shared package
  - [x] 3.1 Implement field path resolver
    - Parse dot notation paths (e.g., "user.address.city")
    - Handle array index access (e.g., "items[0].price")
    - Return undefined for non-existent paths
    - Handle null/undefined intermediate values safely
    - _Requirements: 2.6_

  - [x] 3.2 Write property test for field path resolution
    - **Property 3: Field Reference Resolution**
    - **Validates: Requirements 2.6**

- [x] 4. Implement condition evaluation in shared package
  - [x] 4.1 Implement comparison operators
    - Implement equals, notEquals operators
    - Implement greaterThan, lessThan operators
    - Implement contains, startsWith, endsWith operators
    - Implement isNull, isArray, isNumber operators
    - Implement regexMatch operator
    - _Requirements: 2.2_

  - [x] 4.2 Implement condition group evaluator
    - Evaluate single conditions using operators
    - Resolve field references for comparison values
    - Implement AND logic (all conditions must be true)
    - Implement OR logic (at least one condition must be true)
    - Handle nested condition groups recursively
    - _Requirements: 2.4, 2.5, 2.6_

  - [x] 4.3 Write property test for condition group evaluation
    - **Property 2: Condition Group Evaluation**
    - **Validates: Requirements 2.5**

- [x] 5. Checkpoint
  - Ensure all tests pass, ask the user if questions arise.

- [x] 6. Implement modifier functions in shared package
  - [x] 6.1 Create modifier function registry and interface
    - Define ModifierFunctionDefinition interface
    - Define ParameterDefinition interface
    - Create modifier registry with registration and lookup
    - Export getAvailableModifiers() function
    - _Requirements: 7.1, 7.2_

  - [x] 6.2 Implement core modifier functions
    - Implement dateFormat modifier (string to formatted date string)
    - Implement sumArray modifier (array to number)
    - Implement toString modifier (any to string)
    - Implement toNumber modifier (string to number)
    - Implement concatenate modifier (strings to string)
    - Each modifier must have id, name, description, inputType, outputType, parameters, execute
    - _Requirements: 7.1, 7.5_

  - [x] 6.3 Write property test for modifier interface conformance
    - **Property 14: Modifier Interface Conformance**
    - **Validates: Requirements 7.1**

  - [x] 6.4 Write property test for modifier error handling
    - **Property 16: Modifier Error Handling**
    - **Validates: Requirements 7.4**

- [x] 7. Implement mapper and transformation logic in shared package
  - [x] 7.1 Implement field mapper
    - Map source fields to target fields using paths
    - Invoke modifier functions when specified
    - Handle nested object mapping
    - Handle array mapping with item transformations
    - _Requirements: 3.2, 3.5, 7.3_

  - [x] 7.2 Implement cascading transformation support
    - Apply multiple mappings in sequence
    - Pass output of one transformation as input to next
    - _Requirements: 3.6_

  - [x] 7.3 Write property test for mapping output conformance
    - **Property 4: Mapping Output Conformance**
    - **Validates: Requirements 3.5**

  - [x] 7.4 Write property test for cascading transformations
    - **Property 5: Cascading Transformation Sequence**
    - **Validates: Requirements 3.6**

  - [x] 7.5 Write property test for modifier invocation
    - **Property 15: Modifier Invocation**
    - **Validates: Requirements 7.3**

- [x] 8. Implement tree context computation in shared package
  - [x] 8.1 Implement tree context calculator
    - Traverse tree from root computing context at each node
    - Track path from root for each node
    - Compute input schema based on parent's output schema
    - Apply modifier output types to flowing schema
    - Handle convergent nodes (multiple parents)
    - _Requirements: 3.7_

  - [x] 8.2 Write property test for tree context consistency
    - **Property 19: Tree Context Consistency**
    - **Validates: Requirements 3.7**

  - [x] 8.3 Write property test for schema flow type propagation
    - **Property 6: Schema Flow Type Propagation**
    - **Validates: Requirements 3.7**

- [x] 9. Checkpoint
  - Ensure all tests pass, ask the user if questions arise.

- [x] 10. Implement backend DynamoDB repository
  - [x] 10.1 Set up DynamoDB client and table definitions
    - Configure AWS SDK DynamoDB client
    - Define RuleConfigurations table schema
    - Define ExecutionRuns table schema with GSI
    - Define Schemas table schema
    - _Requirements: 5.4, 6.2_

  - [x] 10.2 Implement RuleRepository
    - Implement saveConfiguration with versioning
    - Implement getConfiguration by ID
    - Implement listConfigurations
    - Implement deleteConfiguration
    - _Requirements: 8.1, 8.2_

  - [x] 10.3 Implement ExecutionRunRepository
    - Implement saveExecutionRun
    - Implement getExecutionRun by ID (using GSI)
    - Implement listExecutionRuns by ruleId
    - _Requirements: 5.4_

  - [x] 10.4 Implement SchemaRepository
    - Implement saveSchema
    - Implement getSchema by ID
    - Implement listSchemas
    - _Requirements: 1.5_

- [x] 11. Implement backend cache service
  - [x] 11.1 Implement in-memory cache
    - Create CacheService class with Map storage
    - Implement get with TTL check
    - Implement set with timestamp
    - Implement invalidate
    - Configure default TTL (5 minutes)
    - _Requirements: 6.1, 6.2, 6.3, 6.4_

  - [x] 11.2 Write property test for cache consistency
    - **Property 13: Cache Consistency**
    - **Validates: Requirements 6.1, 6.2, 6.3, 6.4**

- [x] 12. Implement rule executor in backend
  - [x] 12.1 Implement input validation
    - Validate input JSON against root input schema
    - Return descriptive validation errors for mismatches
    - _Requirements: 5.1, 5.5_

  - [x] 12.2 Implement decision tree traversal
    - Load configuration from cache or repository
    - Start at root node
    - Evaluate condition groups at condition nodes
    - Route to true/false child based on evaluation
    - Apply transformations at transformation nodes
    - _Requirements: 4.2, 4.3, 5.2_

  - [x] 12.3 Implement terminal node handling
    - Apply final mapper at terminal nodes
    - Return transformed output for success terminals
    - Return configured error for error terminals
    - _Requirements: 4.5, 5.3, 5.7_

  - [x] 12.4 Implement execution logging
    - Track path taken (array of node IDs)
    - Record execution duration
    - Persist execution run to repository
    - _Requirements: 5.4_

  - [x] 12.5 Write property test for input validation
    - **Property 9: Input Validation Correctness**
    - **Validates: Requirements 5.1, 5.5**

  - [x] 12.6 Write property test for condition routing
    - **Property 7: Condition Routing Correctness**
    - **Validates: Requirements 4.2, 4.3**

  - [x] 12.7 Write property test for execution path correctness
    - **Property 10: Execution Path Correctness**
    - **Validates: Requirements 5.2**

  - [x] 12.8 Write property test for terminal node output
    - **Property 8: Terminal Node Output**
    - **Validates: Requirements 4.5**

  - [x] 12.9 Write property test for error node behavior
    - **Property 12: Error Node Behavior**
    - **Validates: Requirements 5.7**

  - [x] 12.10 Write property test for execution run persistence
    - **Property 11: Execution Run Persistence**
    - **Validates: Requirements 5.4**

- [x] 13. Checkpoint
  - Ensure all tests pass, ask the user if questions arise.

- [x] 14. Implement backend Express API
  - [x] 14.1 Set up Express server with middleware
    - Configure Express with JSON body parser
    - Add error handling middleware
    - Add request logging
    - _Requirements: 5.1_

  - [x] 14.2 Implement rule configuration endpoints
    - POST /api/rules - create new configuration
    - GET /api/rules - list all configurations
    - GET /api/rules/:id - get configuration by ID
    - PUT /api/rules/:id - update configuration (invalidate cache)
    - DELETE /api/rules/:id - delete configuration
    - _Requirements: 6.3, 8.1, 8.2_

  - [x] 14.3 Implement rule execution endpoint
    - POST /api/rules/:id/execute - execute rule with JSON input
    - Return transformed output or error response
    - _Requirements: 5.1, 5.2, 5.3_

  - [x] 14.4 Implement execution history endpoints
    - GET /api/rules/:id/executions - list executions for rule
    - GET /api/executions/:id - get specific execution
    - _Requirements: 5.4_

  - [x] 14.5 Implement schema endpoints
    - POST /api/schemas - create schema
    - GET /api/schemas - list schemas
    - GET /api/schemas/:id - get schema by ID
    - _Requirements: 1.5_

  - [x] 14.6 Implement modifier functions endpoint
    - GET /api/modifiers - list available modifier functions
    - _Requirements: 7.2_

  - [x] 14.7 Write property test for deserialization validation
    - **Property 18: Deserialization Validation**
    - **Validates: Requirements 8.4**

- [x] 15. Checkpoint
  - Ensure all tests pass, ask the user if questions arise.

- [x] 16. Set up frontend React application with Redux
  - [x] 16.1 Initialize React application
    - Create React app with TypeScript
    - Configure Redux Toolkit
    - Set up React Router
    - Configure API client for backend communication
    - _Requirements: 1.1_

  - [x] 16.2 Implement Redux store structure
    - Create rules slice (configurations, currentRuleId, loading, error)
    - Create schemas slice (items, loading)
    - Create editor slice (selectedNodeId, mode, unsavedChanges, treeContext)
    - Create modifiers slice (available)
    - _Requirements: 3.7_

  - [x] 16.3 Implement Redux async thunks
    - fetchRules, createRule, updateRule, deleteRule
    - fetchSchemas, createSchema
    - executeRule
    - fetchModifiers
    - _Requirements: 1.5, 5.1, 7.2_

- [x] 17. Implement schema editor component
  - [x] 17.1 Implement JSON schema editor mode
    - Create JSON text editor with syntax highlighting
    - Validate JSON on change
    - Parse and convert to Schema type
    - _Requirements: 1.1_

  - [x] 17.2 Implement visual schema builder mode
    - Create drag-drop field list
    - Allow adding fields with name, type selection
    - Support nesting for object fields
    - Support item schema for array fields
    - _Requirements: 1.1, 1.2, 1.3, 1.4_

  - [x] 17.3 Implement schema editor mode toggle
    - Toggle between JSON and visual modes
    - Sync state between modes
    - _Requirements: 1.1_

- [x] 18. Implement condition builder component
  - [x] 18.1 Implement single condition editor
    - Field selector dropdown from input schema
    - Operator selector dropdown
    - Comparison value input (constant or field reference toggle)
    - _Requirements: 2.1, 2.2, 2.3_

  - [x] 18.2 Implement condition group builder
    - Add/remove conditions
    - AND/OR operator selector
    - Nested group support with visual grouping
    - Custom grouping expression builder (e.g., "(c1 AND c2) OR c3")
    - _Requirements: 2.4_

- [x] 19. Implement mapper editor component
  - [x] 19.1 Implement field mapping UI
    - Display input schema fields (from treeContext)
    - Display output schema fields
    - Allow connecting source to target fields
    - _Requirements: 3.1, 3.2_

  - [x] 19.2 Implement modifier function selector
    - List available modifiers from shared package
    - Show modifier description
    - Render parameter inputs based on modifier definition
    - _Requirements: 3.3, 3.4_

  - [x] 19.3 Implement schema flow visualization
    - Show how field types change after modifiers
    - Update flowing schema display in real-time
    - _Requirements: 3.7_

- [x] 20. Implement decision tree canvas component
  - [x] 20.1 Implement tree visualization
    - Render nodes as visual blocks
    - Show connections between nodes
    - Distinguish node types visually (condition, transformation, error, terminal)
    - _Requirements: 4.1_

  - [x] 20.2 Implement node interaction
    - Click to select node
    - Add child nodes (true/false for conditions, next for transformations)
    - Connect branches to existing nodes (convergent flow)
    - _Requirements: 4.1, 4.4_

  - [x] 20.3 Implement error node configuration
    - Allow marking terminal as error node
    - Error code and message inputs
    - _Requirements: 5.6_

- [x] 21. Implement rule configuration page
  - [x] 21.1 Create rule list view
    - Display all rule configurations
    - Create new rule button
    - Edit/delete actions
    - _Requirements: 8.1_

  - [x] 21.2 Create rule editor view
    - Integrate TreeCanvas, SchemaEditor, ConditionBuilder, MapperEditor
    - Side panel for selected node configuration
    - Save/discard changes
    - _Requirements: 1.1, 2.1, 3.1, 4.1_

  - [x] 21.3 Create rule execution test panel
    - JSON input editor
    - Execute button
    - Display output or error
    - Show path taken visualization
    - _Requirements: 5.1, 5.3_

- [x] 22. Final Checkpoint
  - Ensure all tests pass, ask the user if questions arise.

- [ ] 23. Add development scripts and documentation
  - [x] 23.1 Create concurrent dev script
    - Add npm-run-all or concurrently package for running multiple scripts
    - Create root-level `dev` script to start both backend and frontend servers
    - _Requirements: Developer experience_

  - [x] 23.2 Create project README
    - Document project overview and architecture
    - Document setup and installation steps
    - Document available npm scripts
    - Document environment configuration
    - Document API endpoints overview
    - _Requirements: Documentation_
