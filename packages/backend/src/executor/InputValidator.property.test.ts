/**
 * Property-based tests for input validation
 * **Feature: rule-engine, Property 9: Input Validation Correctness**
 * **Validates: Requirements 5.1, 5.5**
 */

import * as fc from 'fast-check';
import { validateInput, InputValidationResult } from './InputValidator';
import { Schema, FieldDefinition, FieldType } from '@rule-engine/shared';

// ============================================
// Arbitraries for generating schemas and data
// ============================================

const simpleFieldTypeArb: fc.Arbitrary<FieldType> = fc.constantFrom(
  'string',
  'number',
  'boolean'
);

// Reserved JavaScript property names to exclude
const RESERVED_NAMES = new Set([
  'constructor', 'toString', 'valueOf', 'hasOwnProperty', 'isPrototypeOf',
  'propertyIsEnumerable', 'toLocaleString', '__proto__', '__defineGetter__',
  '__defineSetter__', '__lookupGetter__', '__lookupSetter__',
]);

const validFieldNameArb: fc.Arbitrary<string> = fc
  .string({ minLength: 1, maxLength: 20 })
  .filter((s) => /^[a-zA-Z_][a-zA-Z0-9_]*$/.test(s) && !RESERVED_NAMES.has(s));

/**
 * Generate a value that matches a given field type
 */
function generateValueForType(type: FieldType): fc.Arbitrary<unknown> {
  switch (type) {
    case 'string':
      return fc.string();
    case 'number':
      return fc.double({ noNaN: true });
    case 'boolean':
      return fc.boolean();
    case 'object':
      return fc.object();
    case 'array':
      return fc.array(fc.anything());
    default:
      return fc.anything();
  }
}

/**
 * Generate a value that does NOT match a given field type
 */
function generateWrongValueForType(type: FieldType): fc.Arbitrary<unknown> {
  switch (type) {
    case 'string':
      return fc.oneof(fc.integer(), fc.boolean(), fc.constant(null));
    case 'number':
      return fc.oneof(fc.string(), fc.boolean(), fc.constant(null));
    case 'boolean':
      return fc.oneof(fc.string(), fc.integer(), fc.constant(null));
    case 'object':
      return fc.oneof(fc.string(), fc.integer(), fc.array(fc.anything()));
    case 'array':
      return fc.oneof(fc.string(), fc.integer(), fc.object());
    default:
      return fc.constant(null);
  }
}


/**
 * Generate valid field definitions with controlled depth
 */
const validFieldDefinitionArb = (maxDepth: number): fc.Arbitrary<FieldDefinition> => {
  if (maxDepth <= 0) {
    return fc.record({
      name: validFieldNameArb,
      type: simpleFieldTypeArb,
      required: fc.option(fc.boolean(), { nil: undefined }),
    });
  }

  return fc.oneof(
    fc.record({
      name: validFieldNameArb,
      type: simpleFieldTypeArb,
      required: fc.option(fc.boolean(), { nil: undefined }),
    }),
    fc.record({
      name: validFieldNameArb,
      type: fc.constant('object' as FieldType),
      required: fc.option(fc.boolean(), { nil: undefined }),
      children: fc.array(validFieldDefinitionArb(maxDepth - 1), { minLength: 1, maxLength: 2 }),
    }),
    fc.record({
      name: validFieldNameArb,
      type: fc.constant('array' as FieldType),
      required: fc.option(fc.boolean(), { nil: undefined }),
      items: validFieldDefinitionArb(maxDepth - 1),
    })
  );
};

/**
 * Generate a simple schema with only primitive fields and unique field names
 */
const simpleSchemaArb: fc.Arbitrary<Schema> = fc.record({
  id: fc.string({ minLength: 1, maxLength: 20 }).filter((s) => s.trim().length > 0),
  name: fc.string({ minLength: 1, maxLength: 20 }).filter((s) => s.trim().length > 0),
  fields: fc.array(
    fc.record({
      name: validFieldNameArb,
      type: simpleFieldTypeArb,
      required: fc.boolean(),
    }),
    { minLength: 1, maxLength: 3 }
  ).filter((fields) => {
    // Ensure unique field names
    const names = fields.map(f => f.name);
    return new Set(names).size === names.length;
  }),
});

/**
 * Generate input data that conforms to a schema
 */
function generateConformingInput(schema: Schema): fc.Arbitrary<Record<string, unknown>> {
  const fieldArbs: Record<string, fc.Arbitrary<unknown>> = {};
  
  for (const field of schema.fields) {
    fieldArbs[field.name] = generateValueForField(field);
  }
  
  return fc.record(fieldArbs);
}

/**
 * Generate a value that conforms to a field definition
 */
function generateValueForField(field: FieldDefinition): fc.Arbitrary<unknown> {
  if (!field.required) {
    // For optional fields, sometimes return undefined
    return fc.oneof(
      generateValueForType(field.type),
      fc.constant(undefined)
    );
  }
  return generateValueForType(field.type);
}


// ============================================
// Property Tests
// ============================================

describe('Input Validation Correctness', () => {
  /**
   * **Feature: rule-engine, Property 9: Input Validation Correctness**
   * **Validates: Requirements 5.1, 5.5**
   *
   * For any input JSON and configured input schema, if the input conforms
   * to the schema the validation SHALL pass.
   */
  it('Property 9a: Conforming input passes validation', () => {
    fc.assert(
      fc.property(simpleSchemaArb, (schema) => {
        // Generate input that conforms to the schema
        const input: Record<string, unknown> = {};
        for (const field of schema.fields) {
          if (field.required) {
            switch (field.type) {
              case 'string':
                input[field.name] = 'test';
                break;
              case 'number':
                input[field.name] = 42;
                break;
              case 'boolean':
                input[field.name] = true;
                break;
            }
          }
        }

        const result = validateInput(input, schema);
        return result.valid === true && result.errors.length === 0;
      }),
      { numRuns: 100 }
    );
  });

  /**
   * **Feature: rule-engine, Property 9: Input Validation Correctness**
   * **Validates: Requirements 5.1, 5.5**
   *
   * For any input JSON and configured input schema, if the input does not
   * conform the validation SHALL fail with a descriptive error.
   */
  it('Property 9b: Non-conforming input fails with descriptive error', () => {
    fc.assert(
      fc.property(
        fc.record({
          id: fc.string({ minLength: 1, maxLength: 20 }).filter((s) => s.trim().length > 0),
          name: fc.string({ minLength: 1, maxLength: 20 }).filter((s) => s.trim().length > 0),
          fields: fc.constant([
            { name: 'requiredField', type: 'string' as FieldType, required: true },
          ]),
        }),
        (schema) => {
          // Provide wrong type for required field
          const input = { requiredField: 123 }; // number instead of string

          const result = validateInput(input, schema);
          return (
            result.valid === false &&
            result.errors.length > 0 &&
            result.errors.every(
              (error) =>
                typeof error.message === 'string' &&
                error.message.length > 0 &&
                typeof error.path === 'string'
            )
          );
        }
      ),
      { numRuns: 100 }
    );
  });

  /**
   * **Feature: rule-engine, Property 9: Input Validation Correctness**
   * **Validates: Requirements 5.1, 5.5**
   *
   * Missing required fields cause validation to fail.
   */
  it('Property 9c: Missing required fields fail validation', () => {
    fc.assert(
      fc.property(
        validFieldNameArb,
        simpleFieldTypeArb,
        (fieldName, fieldType) => {
          const schema: Schema = {
            id: 'test-schema',
            name: 'Test Schema',
            fields: [{ name: fieldName, type: fieldType, required: true }],
          };

          // Empty input - missing required field
          const input = {};

          const result = validateInput(input, schema);
          return (
            result.valid === false &&
            result.errors.some((e) => e.path === fieldName)
          );
        }
      ),
      { numRuns: 100 }
    );
  });

  /**
   * **Feature: rule-engine, Property 9: Input Validation Correctness**
   * **Validates: Requirements 5.1, 5.5**
   *
   * Optional fields can be omitted without causing validation failure.
   */
  it('Property 9d: Optional fields can be omitted', () => {
    fc.assert(
      fc.property(
        validFieldNameArb,
        simpleFieldTypeArb,
        (fieldName, fieldType) => {
          const schema: Schema = {
            id: 'test-schema',
            name: 'Test Schema',
            fields: [{ name: fieldName, type: fieldType, required: false }],
          };

          // Empty input - optional field omitted
          const input = {};

          const result = validateInput(input, schema);
          return result.valid === true && result.errors.length === 0;
        }
      ),
      { numRuns: 100 }
    );
  });

  /**
   * **Feature: rule-engine, Property 9: Input Validation Correctness**
   * **Validates: Requirements 5.1, 5.5**
   *
   * Validation is deterministic - same input and schema always produce same result.
   */
  it('Property 9e: Validation is deterministic', () => {
    fc.assert(
      fc.property(simpleSchemaArb, fc.object(), (schema, input) => {
        const result1 = validateInput(input, schema);
        const result2 = validateInput(input, schema);

        return (
          result1.valid === result2.valid &&
          result1.errors.length === result2.errors.length
        );
      }),
      { numRuns: 100 }
    );
  });

  /**
   * **Feature: rule-engine, Property 9: Input Validation Correctness**
   * **Validates: Requirements 5.1, 5.5**
   *
   * Non-object inputs fail validation.
   */
  it('Property 9f: Non-object inputs fail validation', () => {
    fc.assert(
      fc.property(
        simpleSchemaArb,
        fc.oneof(fc.string(), fc.integer(), fc.boolean(), fc.constant(null)),
        (schema, input) => {
          const result = validateInput(input, schema);
          return result.valid === false && result.errors.length > 0;
        }
      ),
      { numRuns: 100 }
    );
  });
});
