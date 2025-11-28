/**
 * Tree Context Computation
 * Computes the flowing schema context for each node in a decision tree
 * Requirements: 3.7
 */

import {
  RuleConfiguration,
  Schema,
  TreeNode,
  NodeContext,
  TreeContextMap,
  FieldDefinition,
  FieldType,
  Mapper,
  FieldMapping,
} from './types';
import { getModifier } from './modifiers';

// ============================================
// Schema Cloning Utilities
// ============================================

/**
 * Deep clones a FieldDefinition
 */
function cloneFieldDefinition(field: FieldDefinition): FieldDefinition {
  const cloned: FieldDefinition = {
    name: field.name,
    type: field.type,
  };

  if (field.required !== undefined) {
    cloned.required = field.required;
  }

  if (field.children) {
    cloned.children = field.children.map(cloneFieldDefinition);
  }

  if (field.items) {
    cloned.items = cloneFieldDefinition(field.items);
  }

  return cloned;
}

/**
 * Deep clones a Schema
 */
function cloneSchema(schema: Schema): Schema {
  return {
    id: schema.id,
    name: schema.name,
    fields: schema.fields.map(cloneFieldDefinition),
  };
}

// ============================================
// Field Path Utilities
// ============================================

/**
 * Finds a field definition by path in a schema
 * Returns the field and its parent array for modification
 */
function findFieldByPath(
  fields: FieldDefinition[],
  path: string
): { field: FieldDefinition; parent: FieldDefinition[] } | null {
  const segments = path.split('.');
  let currentFields = fields;
  let currentField: FieldDefinition | undefined;

  for (let i = 0; i < segments.length; i++) {
    const segment = segments[i];
    currentField = currentFields.find((f) => f.name === segment);

    if (!currentField) {
      return null;
    }

    if (i < segments.length - 1) {
      // Not the last segment, need to go deeper
      if (currentField.type === 'object' && currentField.children) {
        currentFields = currentField.children;
      } else if (currentField.type === 'array' && currentField.items) {
        // For array, the next segment refers to item properties
        if (currentField.items.type === 'object' && currentField.items.children) {
          currentFields = currentField.items.children;
        } else {
          return null;
        }
      } else {
        return null;
      }
    }
  }

  if (!currentField) {
    return null;
  }

  return { field: currentField, parent: currentFields };
}

/**
 * Sets or updates a field at a given path in a schema's fields array
 * Creates intermediate object fields if needed
 */
function setFieldAtPath(
  fields: FieldDefinition[],
  path: string,
  type: FieldType
): void {
  const segments = path.split('.');
  let currentFields = fields;

  for (let i = 0; i < segments.length; i++) {
    const segment = segments[i];
    const isLast = i === segments.length - 1;

    let existingField = currentFields.find((f) => f.name === segment);

    if (isLast) {
      // Update or create the final field
      if (existingField) {
        existingField.type = type;
        // Clear children/items if type changed to non-object/array
        if (type !== 'object') {
          delete existingField.children;
        }
        if (type !== 'array') {
          delete existingField.items;
        }
      } else {
        currentFields.push({ name: segment, type });
      }
    } else {
      // Create intermediate object field if needed
      if (!existingField) {
        existingField = { name: segment, type: 'object', children: [] };
        currentFields.push(existingField);
      }

      if (existingField.type === 'object') {
        if (!existingField.children) {
          existingField.children = [];
        }
        currentFields = existingField.children;
      } else if (existingField.type === 'array' && existingField.items) {
        if (existingField.items.type === 'object') {
          if (!existingField.items.children) {
            existingField.items.children = [];
          }
          currentFields = existingField.items.children;
        } else {
          // Can't traverse into non-object array items
          return;
        }
      } else {
        // Can't traverse into non-object/array field
        return;
      }
    }
  }
}

// ============================================
// Schema Flow with Modifier Types
// ============================================

/**
 * Applies modifier output types to a schema based on field mappings
 * Returns a new schema with updated field types where modifiers change them
 */
export function applyModifierTypesToSchema(
  outputSchema: Schema,
  mappings: FieldMapping[]
): Schema {
  const result = cloneSchema(outputSchema);

  for (const mapping of mappings) {
    if (mapping.modifierFunctionId) {
      const modifier = getModifier(mapping.modifierFunctionId);
      if (modifier) {
        // Update the target field type to match modifier output type
        setFieldAtPath(result.fields, mapping.targetFieldPath, modifier.outputType);
      }
    }
  }

  return result;
}

/**
 * Computes the output schema for a node based on its mapper configuration
 * If the node has a mapper, applies modifier types to the output schema
 * Otherwise, passes through the input schema unchanged
 */
export function computeNodeOutputSchema(
  node: TreeNode,
  inputSchema: Schema,
  schemas: Record<string, Schema>
): Schema {
  if (!node.mapper) {
    // No mapper means schema passes through unchanged
    return inputSchema;
  }

  // Get the base output schema from the mapper configuration
  const baseOutputSchema = schemas[node.mapper.outputSchemaId];
  if (!baseOutputSchema) {
    // If output schema not found, return input schema
    return inputSchema;
  }

  // Apply modifier output types to the schema
  return applyModifierTypesToSchema(baseOutputSchema, node.mapper.mappings);
}

// ============================================
// Tree Context Computation
// ============================================

/**
 * Result of tree context computation - success case
 */
export interface TreeContextSuccess {
  success: true;
  contextMap: TreeContextMap;
}

/**
 * Result of tree context computation - failure case
 */
export interface TreeContextFailure {
  success: false;
  error: string;
}

/**
 * Result of tree context computation
 */
export type TreeContextResult = TreeContextSuccess | TreeContextFailure;

/**
 * Computes the tree context map for an entire rule configuration
 * Traverses the tree from root, computing context at each node
 * 
 * @param config The rule configuration containing the decision tree
 * @param rootInputSchema The schema of data entering the root node
 * @returns A TreeContextMap with context for each node
 */
export function computeTreeContext(
  config: RuleConfiguration,
  rootInputSchema: Schema
): TreeContextResult {
  const contextMap: TreeContextMap = {};
  
  // Track visited nodes to handle convergent flows
  // For convergent nodes, we use the first path that reaches them
  const visited = new Set<string>();

  // Validate root node exists
  if (!config.rootNodeId || !config.nodes[config.rootNodeId]) {
    return {
      success: false,
      error: `Root node '${config.rootNodeId}' not found in configuration`,
    };
  }

  /**
   * Recursive traversal function
   */
  function traverse(
    nodeId: string,
    pathFromRoot: string[],
    currentInputSchema: Schema
  ): void {
    // Skip if already visited (convergent node)
    if (visited.has(nodeId)) {
      return;
    }

    const node = config.nodes[nodeId];
    if (!node) {
      // Node not found, skip
      return;
    }

    visited.add(nodeId);

    // Compute output schema based on node type
    let outputSchema: Schema;

    if (node.type === 'transformation' || node.type === 'terminal') {
      // These nodes can have mappers that transform the schema
      outputSchema = computeNodeOutputSchema(node, currentInputSchema, config.schemas);
    } else {
      // Condition and error nodes pass through the schema unchanged
      outputSchema = currentInputSchema;
    }

    // Create context for this node
    const context: NodeContext = {
      nodeId,
      pathFromRoot: [...pathFromRoot],
      inputSchema: currentInputSchema,
      outputSchema,
    };

    contextMap[nodeId] = context;

    // Traverse children with the output schema as their input
    const nextPath = [...pathFromRoot, nodeId];

    // For condition nodes, traverse both branches
    if (node.trueChildId) {
      traverse(node.trueChildId, nextPath, outputSchema);
    }
    if (node.falseChildId) {
      traverse(node.falseChildId, nextPath, outputSchema);
    }

    // For transformation nodes, traverse to next node
    if (node.nextNodeId) {
      traverse(node.nextNodeId, nextPath, outputSchema);
    }
  }

  // Start traversal from root
  traverse(config.rootNodeId, [], rootInputSchema);

  return {
    success: true,
    contextMap,
  };
}

// ============================================
// Utility Functions
// ============================================

/**
 * Gets the input schema for a specific node from a pre-computed context map
 */
export function getNodeInputSchema(
  contextMap: TreeContextMap,
  nodeId: string
): Schema | undefined {
  return contextMap[nodeId]?.inputSchema;
}

/**
 * Gets the output schema for a specific node from a pre-computed context map
 */
export function getNodeOutputSchema(
  contextMap: TreeContextMap,
  nodeId: string
): Schema | undefined {
  return contextMap[nodeId]?.outputSchema;
}

/**
 * Gets the path from root to a specific node from a pre-computed context map
 */
export function getNodePath(
  contextMap: TreeContextMap,
  nodeId: string
): string[] | undefined {
  return contextMap[nodeId]?.pathFromRoot;
}

/**
 * Checks if a node is reachable from the root in the tree
 */
export function isNodeReachable(
  contextMap: TreeContextMap,
  nodeId: string
): boolean {
  return nodeId in contextMap;
}

/**
 * Gets all node IDs that have been computed in the context map
 */
export function getReachableNodeIds(contextMap: TreeContextMap): string[] {
  return Object.keys(contextMap);
}
