/**
 * Schema validation utilities
 * Validates schema structure according to Requirements 1.5
 */

import { FieldDefinition, Schema, FieldType } from './types';

/**
 * Valid field types as a set for O(1) lookup
 */
const VALID_FIELD_TYPES: Set<string> = new Set([
  'string',
  'number',
  'boolean',
  'object',
  'array',
]);

/**
 * Result of schema validation
 */
export interface ValidationResult {
  valid: boolean;
  errors: ValidationError[];
}

/**
 * A single validation error with context
 */
export interface ValidationError {
  path: string;
  message: string;
  code: ValidationErrorCode;
}

/**
 * Error codes for different validation failures
 */
export type ValidationErrorCode =
  | 'INVALID_FIELD_TYPE'
  | 'MISSING_CHILDREN'
  | 'MISSING_ITEMS'
  | 'CIRCULAR_REFERENCE'
  | 'INVALID_FIELD_NAME'
  | 'EMPTY_CHILDREN'
  | 'INVALID_SCHEMA_STRUCTURE';

/**
 * Validates a complete schema structure
 * @param schema The schema to validate
 * @returns ValidationResult with valid flag and any errors
 */
export function validateSchema(schema: Schema): ValidationResult {
  const errors: ValidationError[] = [];

  // Validate basic schema structure
  if (!schema || typeof schema !== 'object') {
    errors.push({
      path: '',
      message: 'Schema must be a non-null object',
      code: 'INVALID_SCHEMA_STRUCTURE',
    });
    return { valid: false, errors };
  }

  if (typeof schema.id !== 'string' || schema.id.trim() === '') {
    errors.push({
      path: 'id',
      message: 'Schema id must be a non-empty string',
      code: 'INVALID_SCHEMA_STRUCTURE',
    });
  }

  if (typeof schema.name !== 'string' || schema.name.trim() === '') {
    errors.push({
      path: 'name',
      message: 'Schema name must be a non-empty string',
      code: 'INVALID_SCHEMA_STRUCTURE',
    });
  }

  if (!Array.isArray(schema.fields)) {
    errors.push({
      path: 'fields',
      message: 'Schema fields must be an array',
      code: 'INVALID_SCHEMA_STRUCTURE',
    });
    return { valid: false, errors };
  }

  // Validate each field
  for (let i = 0; i < schema.fields.length; i++) {
    const fieldErrors = validateFieldDefinition(
      schema.fields[i],
      `fields[${i}]`,
      new Set<FieldDefinition>()
    );
    errors.push(...fieldErrors);
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}

/**
 * Validates a single field definition recursively
 * @param field The field definition to validate
 * @param path The current path for error reporting
 * @param visited Set of visited field definitions for circular reference detection
 * @returns Array of validation errors
 */
export function validateFieldDefinition(
  field: FieldDefinition,
  path: string,
  visited: Set<FieldDefinition>
): ValidationError[] {
  const errors: ValidationError[] = [];

  // Check for null/undefined
  if (!field || typeof field !== 'object') {
    errors.push({
      path,
      message: 'Field definition must be a non-null object',
      code: 'INVALID_SCHEMA_STRUCTURE',
    });
    return errors;
  }

  // Check for circular reference
  if (visited.has(field)) {
    errors.push({
      path,
      message: 'Circular reference detected in field definition',
      code: 'CIRCULAR_REFERENCE',
    });
    return errors;
  }

  // Add to visited set for circular reference detection
  visited.add(field);

  // Validate field name
  if (typeof field.name !== 'string' || field.name.trim() === '') {
    errors.push({
      path: `${path}.name`,
      message: 'Field name must be a non-empty string',
      code: 'INVALID_FIELD_NAME',
    });
  }

  // Validate field type is a valid enum value
  if (!VALID_FIELD_TYPES.has(field.type)) {
    errors.push({
      path: `${path}.type`,
      message: `Invalid field type "${field.type}". Must be one of: string, number, boolean, object, array`,
      code: 'INVALID_FIELD_TYPE',
    });
  }

  // Validate object fields have children array
  if (field.type === 'object') {
    if (!field.children) {
      errors.push({
        path: `${path}.children`,
        message: 'Object fields must have a children array',
        code: 'MISSING_CHILDREN',
      });
    } else if (!Array.isArray(field.children)) {
      errors.push({
        path: `${path}.children`,
        message: 'Children must be an array',
        code: 'MISSING_CHILDREN',
      });
    } else if (field.children.length === 0) {
      errors.push({
        path: `${path}.children`,
        message: 'Object fields must have at least one child field',
        code: 'EMPTY_CHILDREN',
      });
    } else {
      // Recursively validate children
      for (let i = 0; i < field.children.length; i++) {
        const childErrors = validateFieldDefinition(
          field.children[i],
          `${path}.children[${i}]`,
          new Set(visited) // Create new set to allow same structure in different branches
        );
        errors.push(...childErrors);
      }
    }
  }

  // Validate array fields have items definition
  if (field.type === 'array') {
    if (!field.items) {
      errors.push({
        path: `${path}.items`,
        message: 'Array fields must have an items definition',
        code: 'MISSING_ITEMS',
      });
    } else {
      // Recursively validate items
      const itemErrors = validateFieldDefinition(
        field.items,
        `${path}.items`,
        new Set(visited) // Create new set to allow same structure in different branches
      );
      errors.push(...itemErrors);
    }
  }

  // Remove from visited after processing (for sibling fields)
  visited.delete(field);

  return errors;
}

/**
 * Checks if a field type is valid
 * @param type The type string to check
 * @returns true if the type is valid
 */
export function isValidFieldType(type: string): type is FieldType {
  return VALID_FIELD_TYPES.has(type);
}


/**
 * Result of rule configuration validation
 */
export interface RuleConfigValidationResult {
  valid: boolean;
  errors: string[];
}

/**
 * Validates a deserialized rule configuration structure
 * Requirements: 8.4 - Validate structure before execution
 * 
 * @param config The configuration object to validate
 * @returns Validation result with errors if invalid
 */
export function validateRuleConfiguration(config: unknown): RuleConfigValidationResult {
  const errors: string[] = [];

  // Check basic structure
  if (!config || typeof config !== 'object') {
    return { valid: false, errors: ['Configuration must be a non-null object'] };
  }

  const obj = config as Record<string, unknown>;

  // Validate required string fields
  if (typeof obj.id !== 'string' || obj.id.trim() === '') {
    errors.push('Configuration id must be a non-empty string');
  }

  if (typeof obj.name !== 'string' || obj.name.trim() === '') {
    errors.push('Configuration name must be a non-empty string');
  }

  if (typeof obj.rootNodeId !== 'string') {
    errors.push('Configuration rootNodeId must be a string');
  }

  // Validate version
  if (typeof obj.version !== 'number' || !Number.isInteger(obj.version) || obj.version < 1) {
    errors.push('Configuration version must be a positive integer');
  }

  // Validate nodes
  if (!obj.nodes || typeof obj.nodes !== 'object' || Array.isArray(obj.nodes)) {
    errors.push('Configuration nodes must be a non-null object');
  } else {
    const nodesErrors = validateNodes(obj.nodes as Record<string, unknown>);
    errors.push(...nodesErrors);
  }

  // Validate schemas
  if (!obj.schemas || typeof obj.schemas !== 'object' || Array.isArray(obj.schemas)) {
    errors.push('Configuration schemas must be a non-null object');
  } else {
    const schemasErrors = validateSchemas(obj.schemas as Record<string, unknown>);
    errors.push(...schemasErrors);
  }

  // Validate timestamps
  if (typeof obj.createdAt !== 'string') {
    errors.push('Configuration createdAt must be a string');
  }

  if (typeof obj.updatedAt !== 'string') {
    errors.push('Configuration updatedAt must be a string');
  }

  return { valid: errors.length === 0, errors };
}

/**
 * Validates the nodes object in a rule configuration
 */
function validateNodes(nodes: Record<string, unknown>): string[] {
  const errors: string[] = [];
  const validNodeTypes = new Set(['condition', 'transformation', 'error', 'terminal']);

  for (const [nodeId, node] of Object.entries(nodes)) {
    if (!node || typeof node !== 'object') {
      errors.push(`Node '${nodeId}' must be a non-null object`);
      continue;
    }

    const nodeObj = node as Record<string, unknown>;

    if (typeof nodeObj.id !== 'string') {
      errors.push(`Node '${nodeId}' must have a string id`);
    }

    if (typeof nodeObj.type !== 'string' || !validNodeTypes.has(nodeObj.type)) {
      errors.push(`Node '${nodeId}' must have a valid type (condition, transformation, error, terminal)`);
    }

    // Validate condition nodes have condition group or child references
    if (nodeObj.type === 'condition') {
      if (nodeObj.conditionGroup !== undefined && typeof nodeObj.conditionGroup !== 'object') {
        errors.push(`Node '${nodeId}' conditionGroup must be an object if present`);
      }
    }

    // Validate error nodes have error config
    if (nodeObj.type === 'error') {
      if (nodeObj.errorConfig !== undefined) {
        if (typeof nodeObj.errorConfig !== 'object' || nodeObj.errorConfig === null) {
          errors.push(`Node '${nodeId}' errorConfig must be an object`);
        } else {
          const errorConfig = nodeObj.errorConfig as Record<string, unknown>;
          if (typeof errorConfig.errorCode !== 'string') {
            errors.push(`Node '${nodeId}' errorConfig.errorCode must be a string`);
          }
          if (typeof errorConfig.errorMessage !== 'string') {
            errors.push(`Node '${nodeId}' errorConfig.errorMessage must be a string`);
          }
        }
      }
    }
  }

  return errors;
}

/**
 * Validates the schemas object in a rule configuration
 */
function validateSchemas(schemas: Record<string, unknown>): string[] {
  const errors: string[] = [];

  for (const [schemaId, schema] of Object.entries(schemas)) {
    if (!schema || typeof schema !== 'object') {
      errors.push(`Schema '${schemaId}' must be a non-null object`);
      continue;
    }

    const schemaObj = schema as Record<string, unknown>;

    if (typeof schemaObj.id !== 'string') {
      errors.push(`Schema '${schemaId}' must have a string id`);
    }

    if (typeof schemaObj.name !== 'string') {
      errors.push(`Schema '${schemaId}' must have a string name`);
    }

    if (!Array.isArray(schemaObj.fields)) {
      errors.push(`Schema '${schemaId}' must have a fields array`);
    }
  }

  return errors;
}

/**
 * Deserializes and validates a JSON string as a RuleConfiguration
 * Requirements: 8.4 - Deserialization validation
 * 
 * @param json The JSON string to deserialize
 * @returns The validated configuration or validation errors
 */
export function deserializeRuleConfiguration(json: string): 
  | { success: true; config: import('./types').RuleConfiguration }
  | { success: false; errors: string[] } {
  
  // Try to parse JSON
  let parsed: unknown;
  try {
    parsed = JSON.parse(json);
  } catch (e) {
    return { success: false, errors: [`Invalid JSON: ${(e as Error).message}`] };
  }

  // Validate structure
  const validation = validateRuleConfiguration(parsed);
  if (!validation.valid) {
    return { success: false, errors: validation.errors };
  }

  return { success: true, config: parsed as import('./types').RuleConfiguration };
}
