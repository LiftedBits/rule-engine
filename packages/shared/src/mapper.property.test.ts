/**
 * Property-based tests for mapper functionality
 * **Feature: rule-engine, Property 4: Mapping Output Conformance**
 * **Validates: Requirements 3.5**
 * 
 * **Feature: rule-engine, Property 5: Cascading Transformation Sequence**
 * **Validates: Requirements 3.6**
 * 
 * **Feature: rule-engine, Property 15: Modifier Invocation**
 * **Validates: Requirements 7.3**
 */

import * as fc from 'fast-check';
import { applyMapper, applyCascadingMappers } from './mapper';
import { Schema, FieldDefinition, FieldType, Mapper, FieldMapping } from './types';

// ============================================
// Arbitraries for generating valid schemas
// ============================================

const simpleFieldTypeArb: fc.Arbitrary<FieldType> = fc.constantFrom(
  'string',
  'number',
  'boolean'
);

const validFieldNameArb: fc.Arbitrary<string> = fc
  .string({ minLength: 1, maxLength: 15 })
  .filter((s) => /^[a-zA-Z][a-zA-Z0-9]*$/.test(s));

/**
 * Generate valid field definitions with controlled depth
 * Only generates simple types to keep tests focused
 */
const simpleFieldDefinitionArb: fc.Arbitrary<FieldDefinition> = fc.record({
  name: validFieldNameArb,
  type: simpleFieldTypeArb,
  required: fc.option(fc.boolean(), { nil: undefined }),
});

/**
 * Generate a simple flat schema (no nesting) for cleaner property testing
 */
const flatSchemaArb: fc.Arbitrary<Schema> = fc
  .record({
    id: fc.uuid(),
    name: fc.string({ minLength: 1, maxLength: 30 }).filter((s) => s.trim().length > 0),
    fields: fc.array(simpleFieldDefinitionArb, { minLength: 1, maxLength: 5 }),
  })
  .map((schema) => {
    // Ensure unique field names
    const seenNames = new Set<string>();
    const uniqueFields = schema.fields.filter((f) => {
      if (seenNames.has(f.name)) return false;
      seenNames.add(f.name);
      return true;
    });
    return { ...schema, fields: uniqueFields.length > 0 ? uniqueFields : [schema.fields[0]] };
  });

// ============================================
// Generate data that conforms to a schema
// ============================================

/**
 * Generate a value that matches a field type
 */
function valueForType(type: FieldType): fc.Arbitrary<unknown> {
  switch (type) {
    case 'string':
      return fc.string({ minLength: 0, maxLength: 50 });
    case 'number':
      return fc.oneof(fc.integer(), fc.float());
    case 'boolean':
      return fc.boolean();
    case 'object':
      return fc.constant({});
    case 'array':
      return fc.constant([]);
    default:
      return fc.constant(null);
  }
}

/**
 * Generate input data that conforms to a schema
 */
function dataForSchema(schema: Schema): fc.Arbitrary<Record<string, unknown>> {
  if (schema.fields.length === 0) {
    return fc.constant({});
  }

  // Build a record of field arbitraries
  const fieldArbs: Record<string, fc.Arbitrary<unknown>> = {};
  for (const field of schema.fields) {
    fieldArbs[field.name] = valueForType(field.type);
  }

  return fc.record(fieldArbs);
}

// ============================================
// Generate valid mapper configurations
// ============================================

/**
 * Generate a mapper that maps fields from input schema to output schema
 * Each output field is mapped from a compatible input field (same type)
 * Returns null if no valid mappings can be created
 */
function mapperForSchemas(
  inputSchema: Schema,
  outputSchema: Schema
): fc.Arbitrary<Mapper> | null {
  // Create mappings: for each output field, pick a source from input fields with same type
  const mappingArbs: fc.Arbitrary<FieldMapping>[] = [];
  
  for (const outputField of outputSchema.fields) {
    // Find compatible input fields (must have same type for valid mapping)
    const compatibleInputFields = inputSchema.fields.filter(
      (inputField) => inputField.type === outputField.type
    );

    if (compatibleInputFields.length === 0) {
      // No compatible field - skip this output field
      continue;
    }

    // Pick a random compatible input field
    mappingArbs.push(
      fc.constantFrom(...compatibleInputFields).map((inputField) => ({
        sourceFieldPath: inputField.name,
        targetFieldPath: outputField.name,
      } as FieldMapping))
    );
  }

  // If no valid mappings can be created, return null
  if (mappingArbs.length === 0) {
    return null;
  }

  return fc.tuple(...mappingArbs).chain((mappings) =>
    fc.record({
      id: fc.uuid(),
      inputSchemaId: fc.constant(inputSchema.id),
      outputSchemaId: fc.constant(outputSchema.id),
      mappings: fc.constant(mappings),
    })
  );
}

// ============================================
// Schema conformance checker
// ============================================

/**
 * Check if a value conforms to a field type
 */
function valueConformsToType(value: unknown, type: FieldType): boolean {
  if (value === undefined || value === null) {
    // Undefined/null values are allowed (field may be optional or source missing)
    return true;
  }

  switch (type) {
    case 'string':
      return typeof value === 'string';
    case 'number':
      return typeof value === 'number' && !isNaN(value);
    case 'boolean':
      return typeof value === 'boolean';
    case 'object':
      return typeof value === 'object' && !Array.isArray(value);
    case 'array':
      return Array.isArray(value);
    default:
      return false;
  }
}

/**
 * Check if output data conforms to the output schema structure
 * This checks that all fields present in the output have the correct type
 */
function outputConformsToSchema(
  output: Record<string, unknown>,
  schema: Schema
): { conforms: boolean; reason?: string } {
  // Build a map of expected field types
  const fieldTypes = new Map<string, FieldType>();
  for (const field of schema.fields) {
    fieldTypes.set(field.name, field.type);
  }

  // Check each field in the output
  for (const [fieldName, value] of Object.entries(output)) {
    const expectedType = fieldTypes.get(fieldName);
    
    if (expectedType === undefined) {
      // Field not in schema - this is okay, mapper may create extra fields
      continue;
    }

    if (!valueConformsToType(value, expectedType)) {
      return {
        conforms: false,
        reason: `Field '${fieldName}' has value of type '${typeof value}' but expected '${expectedType}'`,
      };
    }
  }

  return { conforms: true };
}

// ============================================
// Property Tests
// ============================================

describe('Mapping Output Conformance', () => {
  /**
   * **Feature: rule-engine, Property 4: Mapping Output Conformance**
   * **Validates: Requirements 3.5**
   *
   * For any valid input matching the input schema and any valid mapper
   * configuration, the output produced by applying the mapper SHALL
   * conform to the output schema structure.
   */
  it('Property 4: Mapping output conforms to output schema structure', () => {
    fc.assert(
      fc.property(
        flatSchemaArb,
        flatSchemaArb,
        (inputSchema, outputSchema) => {
          // Try to create a valid mapper for these schemas
          const mapperArb = mapperForSchemas(inputSchema, outputSchema);
          
          // If no valid mapper can be created (no compatible types), skip this case
          if (mapperArb === null) {
            return true;
          }

          // Generate input data that conforms to input schema
          return fc.assert(
            fc.property(
              dataForSchema(inputSchema),
              mapperArb,
              (inputData, mapper) => {
                // Apply the mapper
                const result = applyMapper(mapper, inputData);

                // If mapping failed, that's okay - we're testing successful mappings
                if (!result.success) {
                  return true;
                }

                // Check that output conforms to output schema
                const conformance = outputConformsToSchema(result.value, outputSchema);
                
                if (!conformance.conforms) {
                  console.log('Conformance failure:', conformance.reason);
                  console.log('Input:', JSON.stringify(inputData, null, 2));
                  console.log('Output:', JSON.stringify(result.value, null, 2));
                  console.log('Output Schema:', JSON.stringify(outputSchema, null, 2));
                  console.log('Mapper:', JSON.stringify(mapper, null, 2));
                }

                return conformance.conforms;
              }
            ),
            { numRuns: 10 } // Inner runs per schema pair
          );
        }
      ),
      { numRuns: 10 } // Outer runs for schema pairs
    );
  });

  /**
   * Property 4a: Simple field mappings preserve type
   * When mapping a field without a modifier, the output field type
   * should match the source field type.
   */
  it('Property 4a: Simple field mappings preserve source type', () => {
    fc.assert(
      fc.property(
        flatSchemaArb,
        (inputSchema) => {
          // Create output schema with same fields as input
          const outputSchema: Schema = {
            id: 'output-schema',
            name: 'Output',
            fields: inputSchema.fields.map((f) => ({ ...f })),
          };

          // Create identity mapper (same field paths)
          const mapper: Mapper = {
            id: 'identity-mapper',
            inputSchemaId: inputSchema.id,
            outputSchemaId: outputSchema.id,
            mappings: inputSchema.fields.map((f) => ({
              sourceFieldPath: f.name,
              targetFieldPath: f.name,
            })),
          };

          return fc.assert(
            fc.property(dataForSchema(inputSchema), (inputData) => {
              const result = applyMapper(mapper, inputData);

              if (!result.success) {
                return true; // Skip failed mappings
              }

              // Each output field should have same type as input
              for (const field of inputSchema.fields) {
                const inputValue = inputData[field.name];
                const outputValue = result.value[field.name];

                // If input is defined, output should have same type
                if (inputValue !== undefined && inputValue !== null) {
                  if (typeof outputValue !== typeof inputValue) {
                    return false;
                  }
                }
              }

              return true;
            }),
            { numRuns: 20 }
          );
        }
      ),
      { numRuns: 10 }
    );
  });

  /**
   * Property 4b: All mapped target fields exist in output
   * For every mapping in the mapper, the target field should exist in the output.
   */
  it('Property 4b: All mapped target fields exist in output', () => {
    fc.assert(
      fc.property(
        flatSchemaArb,
        flatSchemaArb,
        (inputSchema, outputSchema) => {
          // Try to create a valid mapper for these schemas
          const mapperArb = mapperForSchemas(inputSchema, outputSchema);
          
          // If no valid mapper can be created, skip this case
          if (mapperArb === null) {
            return true;
          }

          return fc.assert(
            fc.property(
              dataForSchema(inputSchema),
              mapperArb,
              (inputData, mapper) => {
                const result = applyMapper(mapper, inputData);

                if (!result.success) {
                  return true; // Skip failed mappings
                }

                // Every target field path in mappings should exist in output
                for (const mapping of mapper.mappings) {
                  const targetPath = mapping.targetFieldPath;
                  // For simple paths (no dots), check direct property
                  if (!targetPath.includes('.')) {
                    if (!(targetPath in result.value)) {
                      console.log(`Missing target field: ${targetPath}`);
                      return false;
                    }
                  }
                }

                return true;
              }
            ),
            { numRuns: 10 }
          );
        }
      ),
      { numRuns: 10 }
    );
  });

  /**
   * Property 4c: Empty mapper produces empty output
   * A mapper with no mappings should produce an empty object.
   */
  it('Property 4c: Empty mapper produces empty output', () => {
    fc.assert(
      fc.property(
        flatSchemaArb,
        fc.dictionary(validFieldNameArb, fc.oneof(fc.string(), fc.integer(), fc.boolean())),
        (inputSchema, inputData) => {
          const emptyMapper: Mapper = {
            id: 'empty-mapper',
            inputSchemaId: inputSchema.id,
            outputSchemaId: 'output',
            mappings: [],
          };

          const result = applyMapper(emptyMapper, inputData);

          if (!result.success) {
            return false;
          }

          // Output should be empty object
          return Object.keys(result.value).length === 0;
        }
      ),
      { numRuns: 100 }
    );
  });
});


// ============================================
// Cascading Transformation Property Tests
// ============================================

describe('Cascading Transformation Sequence', () => {
  /**
   * **Feature: rule-engine, Property 5: Cascading Transformation Sequence**
   * **Validates: Requirements 3.6**
   *
   * For any node with multiple field mappings, applying the transformations
   * in the defined sequence SHALL produce the same result as applying them
   * individually in that order.
   */
  it('Property 5: Cascading transformations produce same result as sequential application', () => {
    // Generate a sequence of compatible mappers
    // Each mapper transforms data in a way that the next mapper can consume
    
    fc.assert(
      fc.property(
        // Generate 2-4 mappers in a chain
        fc.integer({ min: 2, max: 4 }),
        fc.array(validFieldNameArb, { minLength: 2, maxLength: 5 }),
        fc.dictionary(validFieldNameArb, fc.oneof(
          fc.string({ minLength: 1, maxLength: 20 }),
          fc.integer({ min: -1000, max: 1000 }),
          fc.boolean()
        ), { minKeys: 1, maxKeys: 5 }),
        (numMappers, fieldNames, initialData) => {
          // Ensure we have unique field names
          const uniqueFieldNames = [...new Set(fieldNames)];
          if (uniqueFieldNames.length < 2) {
            return true; // Skip if not enough unique names
          }

          // Create a chain of mappers that rename fields
          // Each mapper takes the output of the previous and renames fields
          const mappers: Mapper[] = [];
          
          // Get the field names from initial data
          const dataFieldNames = Object.keys(initialData);
          if (dataFieldNames.length === 0) {
            return true; // Skip empty data
          }

          // Create mappers that progressively transform the data
          let currentFieldNames = dataFieldNames;
          
          for (let i = 0; i < numMappers; i++) {
            const mappings: FieldMapping[] = currentFieldNames.map((fieldName, idx) => {
              // Create a new target field name by appending a suffix
              const targetName = `${fieldName}_v${i + 1}`;
              return {
                sourceFieldPath: fieldName,
                targetFieldPath: targetName,
              };
            });

            mappers.push({
              id: `mapper-${i}`,
              inputSchemaId: `schema-${i}`,
              outputSchemaId: `schema-${i + 1}`,
              mappings,
            });

            // Update current field names for next mapper
            currentFieldNames = currentFieldNames.map(name => `${name}_v${i + 1}`);
          }

          // Apply cascading mappers using the function
          const cascadingResult = applyCascadingMappers(mappers, initialData);

          // Apply mappers sequentially (manually)
          let sequentialData: Record<string, unknown> = initialData;
          let sequentialSuccess = true;
          
          for (const mapper of mappers) {
            const result = applyMapper(mapper, sequentialData);
            if (!result.success) {
              sequentialSuccess = false;
              break;
            }
            sequentialData = result.value;
          }

          // Both should succeed or both should fail
          if (cascadingResult.success !== sequentialSuccess) {
            return false;
          }

          // If both succeeded, results should be equal
          if (cascadingResult.success && sequentialSuccess) {
            const cascadingOutput = JSON.stringify(cascadingResult.value, Object.keys(cascadingResult.value).sort());
            const sequentialOutput = JSON.stringify(sequentialData, Object.keys(sequentialData).sort());
            
            if (cascadingOutput !== sequentialOutput) {
              console.log('Cascading output:', cascadingResult.value);
              console.log('Sequential output:', sequentialData);
              return false;
            }
          }

          return true;
        }
      ),
      { numRuns: 100 }
    );
  });

  /**
   * Property 5a: Empty mapper sequence returns input unchanged
   * Applying an empty array of mappers should return the input data as-is.
   */
  it('Property 5a: Empty mapper sequence returns input unchanged', () => {
    fc.assert(
      fc.property(
        fc.dictionary(validFieldNameArb, fc.oneof(
          fc.string(),
          fc.integer(),
          fc.boolean()
        )),
        (inputData) => {
          const result = applyCascadingMappers([], inputData);

          if (!result.success) {
            return false;
          }

          // Output should equal input
          return JSON.stringify(result.value) === JSON.stringify(inputData);
        }
      ),
      { numRuns: 100 }
    );
  });

  /**
   * Property 5b: Single mapper in cascade equals direct application
   * Applying a single mapper via cascading should produce the same result
   * as applying it directly.
   */
  it('Property 5b: Single mapper in cascade equals direct application', () => {
    fc.assert(
      fc.property(
        flatSchemaArb,
        (inputSchema) => {
          // Create a simple identity-like mapper
          const mapper: Mapper = {
            id: 'single-mapper',
            inputSchemaId: inputSchema.id,
            outputSchemaId: 'output',
            mappings: inputSchema.fields.map((f) => ({
              sourceFieldPath: f.name,
              targetFieldPath: `out_${f.name}`,
            })),
          };

          return fc.assert(
            fc.property(dataForSchema(inputSchema), (inputData) => {
              const directResult = applyMapper(mapper, inputData);
              const cascadingResult = applyCascadingMappers([mapper], inputData);

              // Both should have same success status
              if (directResult.success !== cascadingResult.success) {
                return false;
              }

              // If both succeeded, outputs should be equal
              if (directResult.success && cascadingResult.success) {
                return JSON.stringify(directResult.value) === JSON.stringify(cascadingResult.value);
              }

              // If both failed, that's consistent
              return true;
            }),
            { numRuns: 20 }
          );
        }
      ),
      { numRuns: 10 }
    );
  });

  /**
   * Property 5c: Cascading with modifiers applies transformations in order
   * When mappers include modifiers, the transformations should be applied
   * in the correct sequence.
   */
  it('Property 5c: Cascading with modifiers applies transformations in order', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 100 }),
        (initialValue) => {
          // Create a chain: number -> string -> string with prefix
          const mapper1: Mapper = {
            id: 'mapper1',
            inputSchemaId: 'input',
            outputSchemaId: 'intermediate',
            mappings: [{
              sourceFieldPath: 'value',
              targetFieldPath: 'stringValue',
              modifierFunctionId: 'toString',
            }],
          };

          const mapper2: Mapper = {
            id: 'mapper2',
            inputSchemaId: 'intermediate',
            outputSchemaId: 'output',
            mappings: [{
              sourceFieldPath: 'stringValue',
              targetFieldPath: 'prefixedValue',
              modifierFunctionId: 'concatenate',
              modifierParams: { prefix: 'NUM_' },
            }],
          };

          const inputData = { value: initialValue };

          // Apply cascading
          const cascadingResult = applyCascadingMappers([mapper1, mapper2], inputData);

          // Apply sequentially
          const step1 = applyMapper(mapper1, inputData);
          if (!step1.success) {
            return cascadingResult.success === false;
          }
          const step2 = applyMapper(mapper2, step1.value);

          // Both should succeed
          if (!cascadingResult.success || !step2.success) {
            return cascadingResult.success === step2.success;
          }

          // Results should match
          const expectedValue = `NUM_${initialValue}`;
          return (
            cascadingResult.value.prefixedValue === expectedValue &&
            step2.value.prefixedValue === expectedValue
          );
        }
      ),
      { numRuns: 100 }
    );
  });

  /**
   * Property 5d: Failure in any mapper fails the cascade
   * If any mapper in the sequence fails, the entire cascade should fail.
   */
  it('Property 5d: Failure in any mapper fails the cascade', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 2 }),
        (failAtIndex) => {
          // Create a chain of 3 mappers where one uses an invalid modifier
          const mappers: Mapper[] = [
            {
              id: 'mapper0',
              inputSchemaId: 'input',
              outputSchemaId: 'step1',
              mappings: [{
                sourceFieldPath: 'value',
                targetFieldPath: 'step1Value',
              }],
            },
            {
              id: 'mapper1',
              inputSchemaId: 'step1',
              outputSchemaId: 'step2',
              mappings: [{
                sourceFieldPath: 'step1Value',
                targetFieldPath: 'step2Value',
              }],
            },
            {
              id: 'mapper2',
              inputSchemaId: 'step2',
              outputSchemaId: 'output',
              mappings: [{
                sourceFieldPath: 'step2Value',
                targetFieldPath: 'finalValue',
              }],
            },
          ];

          // Make one mapper fail by using an invalid modifier
          mappers[failAtIndex].mappings[0].modifierFunctionId = 'nonExistentModifier';

          const inputData = { value: 'test' };
          const result = applyCascadingMappers(mappers, inputData);

          // The cascade should fail
          if (result.success) {
            return false;
          }

          // Error message should indicate which step failed
          return result.error.includes(`step ${failAtIndex + 1}`);
        }
      ),
      { numRuns: 100 }
    );
  });
});


// ============================================
// Modifier Invocation Property Tests
// ============================================

describe('Modifier Invocation', () => {
  /**
   * **Feature: rule-engine, Property 15: Modifier Invocation**
   * **Validates: Requirements 7.3**
   *
   * For any field mapping with a modifier function specified, executing the
   * mapping SHALL invoke the modifier function with the source value and
   * configured parameters.
   */
  it('Property 15: Modifier function is invoked with source value and configured parameters', () => {
    fc.assert(
      fc.property(
        // Generate a number to convert to string using toString modifier
        fc.integer({ min: -10000, max: 10000 }),
        validFieldNameArb,
        validFieldNameArb,
        (sourceValue, sourceFieldName, targetFieldName) => {
          // Ensure different field names
          const actualTargetName = sourceFieldName === targetFieldName 
            ? `${targetFieldName}_out` 
            : targetFieldName;

          const inputData: Record<string, unknown> = {
            [sourceFieldName]: sourceValue,
          };

          // Create a mapping with toString modifier
          const mapper: Mapper = {
            id: 'test-mapper',
            inputSchemaId: 'input',
            outputSchemaId: 'output',
            mappings: [{
              sourceFieldPath: sourceFieldName,
              targetFieldPath: actualTargetName,
              modifierFunctionId: 'toString',
              modifierParams: {},
            }],
          };

          const result = applyMapper(mapper, inputData);

          // Mapping should succeed
          if (!result.success) {
            return false;
          }

          // The output should contain the stringified value
          const outputValue = result.value[actualTargetName];
          
          // toString modifier converts number to string
          return outputValue === String(sourceValue);
        }
      ),
      { numRuns: 100 }
    );
  });

  /**
   * Property 15a: Modifier receives correct parameters
   * When a modifier is configured with parameters, those exact parameters
   * should be passed to the modifier function.
   */
  it('Property 15a: Modifier receives correct parameters', () => {
    fc.assert(
      fc.property(
        fc.string({ minLength: 1, maxLength: 50 }),
        fc.string({ minLength: 0, maxLength: 20 }),
        fc.string({ minLength: 0, maxLength: 20 }),
        (inputValue, prefix, suffix) => {
          const inputData = { text: inputValue };

          // Create a mapping with concatenate modifier and specific params
          const mapper: Mapper = {
            id: 'test-mapper',
            inputSchemaId: 'input',
            outputSchemaId: 'output',
            mappings: [{
              sourceFieldPath: 'text',
              targetFieldPath: 'result',
              modifierFunctionId: 'concatenate',
              modifierParams: { prefix, suffix },
            }],
          };

          const result = applyMapper(mapper, inputData);

          if (!result.success) {
            return false;
          }

          // Build expected result based on concatenate modifier behavior
          const parts: string[] = [];
          if (prefix) parts.push(prefix);
          parts.push(inputValue);
          if (suffix) parts.push(suffix);
          const expected = parts.join('');

          return result.value.result === expected;
        }
      ),
      { numRuns: 100 }
    );
  });

  /**
   * Property 15b: Modifier transforms value according to its definition
   * The toNumber modifier should convert string numbers to actual numbers.
   */
  it('Property 15b: toNumber modifier converts string to number', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: -10000, max: 10000 }),
        (numValue) => {
          const inputData = { numString: String(numValue) };

          const mapper: Mapper = {
            id: 'test-mapper',
            inputSchemaId: 'input',
            outputSchemaId: 'output',
            mappings: [{
              sourceFieldPath: 'numString',
              targetFieldPath: 'numValue',
              modifierFunctionId: 'toNumber',
              modifierParams: {},
            }],
          };

          const result = applyMapper(mapper, inputData);

          if (!result.success) {
            return false;
          }

          // Output should be the numeric value
          return result.value.numValue === numValue;
        }
      ),
      { numRuns: 100 }
    );
  });

  /**
   * Property 15c: sumArray modifier is invoked correctly for array inputs
   * The sumArray modifier should sum numeric values in an array.
   */
  it('Property 15c: sumArray modifier sums array values', () => {
    fc.assert(
      fc.property(
        fc.array(fc.integer({ min: -1000, max: 1000 }), { minLength: 0, maxLength: 20 }),
        (numbers) => {
          const inputData = { values: numbers };

          const mapper: Mapper = {
            id: 'test-mapper',
            inputSchemaId: 'input',
            outputSchemaId: 'output',
            mappings: [{
              sourceFieldPath: 'values',
              targetFieldPath: 'total',
              modifierFunctionId: 'sumArray',
              modifierParams: {},
            }],
          };

          const result = applyMapper(mapper, inputData);

          if (!result.success) {
            return false;
          }

          // Output should be the sum of all numbers
          const expectedSum = numbers.reduce((acc, n) => acc + n, 0);
          return result.value.total === expectedSum;
        }
      ),
      { numRuns: 100 }
    );
  });

  /**
   * Property 15d: Mapping without modifier passes value unchanged
   * When no modifier is specified, the source value should be passed through.
   */
  it('Property 15d: Mapping without modifier passes value unchanged', () => {
    fc.assert(
      fc.property(
        fc.oneof(
          fc.string(),
          fc.integer(),
          fc.boolean(),
          fc.constant(null)
        ),
        validFieldNameArb,
        (sourceValue, fieldName) => {
          const inputData = { [fieldName]: sourceValue };

          const mapper: Mapper = {
            id: 'test-mapper',
            inputSchemaId: 'input',
            outputSchemaId: 'output',
            mappings: [{
              sourceFieldPath: fieldName,
              targetFieldPath: 'output',
              // No modifierFunctionId - value should pass through
            }],
          };

          const result = applyMapper(mapper, inputData);

          if (!result.success) {
            return false;
          }

          // Output should equal input value
          return result.value.output === sourceValue;
        }
      ),
      { numRuns: 100 }
    );
  });

  /**
   * Property 15e: Invalid modifier ID returns error
   * When a non-existent modifier is specified, the mapping should fail with an error.
   */
  it('Property 15e: Invalid modifier ID returns error', () => {
    fc.assert(
      fc.property(
        fc.string({ minLength: 1, maxLength: 30 }).filter(s => 
          !['dateFormat', 'sumArray', 'toString', 'toNumber', 'concatenate'].includes(s)
        ),
        fc.anything(),
        (invalidModifierId, sourceValue) => {
          const inputData = { value: sourceValue };

          const mapper: Mapper = {
            id: 'test-mapper',
            inputSchemaId: 'input',
            outputSchemaId: 'output',
            mappings: [{
              sourceFieldPath: 'value',
              targetFieldPath: 'output',
              modifierFunctionId: invalidModifierId,
              modifierParams: {},
            }],
          };

          const result = applyMapper(mapper, inputData);

          // Should fail with error about modifier not found
          if (result.success) {
            return false;
          }

          return result.error.includes('not found') || result.error.includes(invalidModifierId);
        }
      ),
      { numRuns: 100 }
    );
  });

  /**
   * Property 15f: dateFormat modifier is invoked with format parameter
   * The dateFormat modifier should format dates according to the format parameter.
   */
  it('Property 15f: dateFormat modifier formats dates correctly', () => {
    fc.assert(
      fc.property(
        // Generate valid date components
        fc.integer({ min: 2000, max: 2030 }),
        fc.integer({ min: 1, max: 12 }),
        fc.integer({ min: 1, max: 28 }), // Use 28 to avoid month-end issues
        (year, month, day) => {
          const dateStr = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
          const inputData = { date: dateStr };

          const mapper: Mapper = {
            id: 'test-mapper',
            inputSchemaId: 'input',
            outputSchemaId: 'output',
            mappings: [{
              sourceFieldPath: 'date',
              targetFieldPath: 'formattedDate',
              modifierFunctionId: 'dateFormat',
              modifierParams: { format: 'MM/DD/YYYY' },
            }],
          };

          const result = applyMapper(mapper, inputData);

          if (!result.success) {
            return false;
          }

          // Expected format: MM/DD/YYYY
          const expected = `${String(month).padStart(2, '0')}/${String(day).padStart(2, '0')}/${year}`;
          return result.value.formattedDate === expected;
        }
      ),
      { numRuns: 100 }
    );
  });
});
