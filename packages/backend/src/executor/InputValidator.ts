/**
 * Input validation for rule execution
 * Validates input JSON against the root input schema
 * Requirements: 5.1, 5.5
 */

import { Schema, FieldDefinition, ErrorResponse } from '@rule-engine/shared';

/**
 * Result of input validation
 */
export interface InputValidationResult {
  valid: boolean;
  errors: InputValidationError[];
}

/**
 * A single input validation error
 */
export interface InputValidationError {
  path: string;
  message: string;
  expected?: string;
  actual?: string;
}

/**
 * Validates input data against a schema
 * Returns descriptive validation errors for mismatches
 * 
 * @param input The input data to validate
 * @param schema The schema to validate against
 * @returns Validation result with any errors
 */
export function validateInput(
  input: unknown,
  schema: Schema
): InputValidationResult {
  const errors: InputValidationError[] = [];

  if (input === null || input === undefined) {
    errors.push({
      path: '',
      message: 'Input must be a non-null object',
      expected: 'object',
      actual: input === null ? 'null' : 'undefined',
    });
    return { valid: false, errors };
  }

  if (typeof input !== 'object' || Array.isArray(input)) {
    errors.push({
      path: '',
      message: 'Input must be an object',
      expected: 'object',
      actual: Array.isArray(input) ? 'array' : typeof input,
    });
    return { valid: false, errors };
  }

  // Validate each field in the schema
  for (const field of schema.fields) {
    const fieldErrors = validateField(
      (input as Record<string, unknown>)[field.name],
      field,
      field.name
    );
    errors.push(...fieldErrors);
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}


/**
 * Validates a single field value against its definition
 * 
 * @param value The value to validate
 * @param field The field definition
 * @param path The current path for error reporting
 * @returns Array of validation errors
 */
export function validateField(
  value: unknown,
  field: FieldDefinition,
  path: string
): InputValidationError[] {
  const errors: InputValidationError[] = [];

  // Check required fields
  if (field.required && (value === undefined || value === null)) {
    errors.push({
      path,
      message: `Required field '${path}' is missing`,
      expected: field.type,
      actual: value === null ? 'null' : 'undefined',
    });
    return errors;
  }

  // Skip validation for optional fields that are not present
  if (value === undefined || value === null) {
    return errors;
  }

  // Validate type
  const typeErrors = validateFieldType(value, field, path);
  errors.push(...typeErrors);

  return errors;
}

/**
 * Validates the type of a field value
 * 
 * @param value The value to validate (non-null)
 * @param field The field definition
 * @param path The current path for error reporting
 * @returns Array of validation errors
 */
function validateFieldType(
  value: unknown,
  field: FieldDefinition,
  path: string
): InputValidationError[] {
  const errors: InputValidationError[] = [];
  const actualType = getActualType(value);

  switch (field.type) {
    case 'string':
      if (typeof value !== 'string') {
        errors.push({
          path,
          message: `Expected string at '${path}', got ${actualType}`,
          expected: 'string',
          actual: actualType,
        });
      }
      break;

    case 'number':
      if (typeof value !== 'number' || isNaN(value)) {
        errors.push({
          path,
          message: `Expected number at '${path}', got ${actualType}`,
          expected: 'number',
          actual: actualType,
        });
      }
      break;

    case 'boolean':
      if (typeof value !== 'boolean') {
        errors.push({
          path,
          message: `Expected boolean at '${path}', got ${actualType}`,
          expected: 'boolean',
          actual: actualType,
        });
      }
      break;

    case 'object':
      if (typeof value !== 'object' || Array.isArray(value)) {
        errors.push({
          path,
          message: `Expected object at '${path}', got ${actualType}`,
          expected: 'object',
          actual: actualType,
        });
      } else if (field.children) {
        // Validate nested object fields
        for (const childField of field.children) {
          const childValue = (value as Record<string, unknown>)[childField.name];
          const childErrors = validateField(
            childValue,
            childField,
            `${path}.${childField.name}`
          );
          errors.push(...childErrors);
        }
      }
      break;

    case 'array':
      if (!Array.isArray(value)) {
        errors.push({
          path,
          message: `Expected array at '${path}', got ${actualType}`,
          expected: 'array',
          actual: actualType,
        });
      } else if (field.items) {
        // Validate array items
        for (let i = 0; i < value.length; i++) {
          const itemErrors = validateField(
            value[i],
            field.items,
            `${path}[${i}]`
          );
          errors.push(...itemErrors);
        }
      }
      break;
  }

  return errors;
}

/**
 * Gets a human-readable type name for a value
 */
function getActualType(value: unknown): string {
  if (value === null) return 'null';
  if (value === undefined) return 'undefined';
  if (Array.isArray(value)) return 'array';
  if (typeof value === 'number' && isNaN(value)) return 'NaN';
  return typeof value;
}

/**
 * Creates an ErrorResponse from validation errors
 * 
 * @param errors Array of validation errors
 * @returns ErrorResponse object
 */
export function createValidationErrorResponse(
  errors: InputValidationError[]
): ErrorResponse {
  const firstError = errors[0];
  return {
    error: {
      code: 'VALIDATION_ERROR',
      message: firstError?.message || 'Input validation failed',
      details: firstError ? {
        field: firstError.path,
        expected: firstError.expected,
        actual: firstError.actual,
      } : undefined,
    },
  };
}
