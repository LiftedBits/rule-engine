/**
 * Field mapper and transformation logic
 * Maps source fields to target fields with optional modifier functions
 * Requirements: 3.2, 3.5, 3.6, 7.3
 */

import { FieldMapping, Mapper, Schema, FieldDefinition } from './types';
import { resolveFieldPath, parseFieldPath } from './fieldPath';
import { getModifier, ModifierResult } from './modifiers';

// ============================================
// Mapper Result Types
// ============================================

/**
 * Result of a mapping operation
 */
export type MapperResult<T = Record<string, unknown>> =
  | { success: true; value: T }
  | { success: false; error: string; fieldPath?: string };

// ============================================
// Field Value Setting
// ============================================

/**
 * Sets a value at a nested path in an object, creating intermediate objects/arrays as needed
 * 
 * @param obj The object to set the value in
 * @param path The target field path (dot notation with optional array indices)
 * @param value The value to set
 */
export function setFieldValue(
  obj: Record<string, unknown>,
  path: string,
  value: unknown
): void {
  const segments = parseFieldPath(path);
  
  if (segments.length === 0) {
    return;
  }

  let current: Record<string, unknown> = obj;

  for (let i = 0; i < segments.length - 1; i++) {
    const segment = segments[i];
    const nextSegment = segments[i + 1];
    const key = String(segment);

    if (current[key] === undefined || current[key] === null) {
      // Create intermediate structure based on next segment type
      current[key] = typeof nextSegment === 'number' ? [] : {};
    }

    current = current[key] as Record<string, unknown>;
  }

  const lastSegment = segments[segments.length - 1];
  current[String(lastSegment)] = value;
}


// ============================================
// Single Field Mapping
// ============================================

/**
 * Applies a single field mapping to transform a source value to a target value
 * Optionally applies a modifier function if specified
 * 
 * @param mapping The field mapping configuration
 * @param sourceData The source data to read from
 * @returns The transformed value or an error
 */
export function applyFieldMapping(
  mapping: FieldMapping,
  sourceData: Record<string, unknown>
): MapperResult<unknown> {
  // Resolve the source value
  const sourceValue = resolveFieldPath(sourceData, mapping.sourceFieldPath);

  // If no modifier, return the source value directly
  if (!mapping.modifierFunctionId) {
    return { success: true, value: sourceValue };
  }

  // Get the modifier function
  const modifier = getModifier(mapping.modifierFunctionId);
  if (!modifier) {
    return {
      success: false,
      error: `Modifier function '${mapping.modifierFunctionId}' not found`,
      fieldPath: mapping.targetFieldPath
    };
  }

  // Execute the modifier
  const params = mapping.modifierParams ?? {};
  const result = modifier.execute(sourceValue, params);

  if (!result.success) {
    return {
      success: false,
      error: `Modifier '${mapping.modifierFunctionId}' failed: ${result.error}`,
      fieldPath: mapping.targetFieldPath
    };
  }

  return { success: true, value: result.value };
}

// ============================================
// Array Item Mapping
// ============================================

/**
 * Checks if a field path targets array items (contains [] without index)
 */
function isArrayItemPath(path: string): boolean {
  return path.includes('[]');
}

/**
 * Splits a path at the first array item marker
 * Returns the path before [], the array marker, and the path after
 */
function splitArrayPath(path: string): { before: string; after: string } | null {
  const idx = path.indexOf('[]');
  if (idx === -1) return null;
  
  const before = path.slice(0, idx);
  let after = path.slice(idx + 2);
  // Remove leading dot if present
  if (after.startsWith('.')) {
    after = after.slice(1);
  }
  return { before, after };
}

/**
 * Applies mappings to array items
 * Handles the case where source and target paths contain [] for array iteration
 */
function applyArrayMapping(
  mapping: FieldMapping,
  sourceData: Record<string, unknown>
): MapperResult<unknown[]> {
  const sourceSplit = splitArrayPath(mapping.sourceFieldPath);
  
  if (!sourceSplit) {
    return { success: false, error: 'Invalid array mapping: source path must contain []' };
  }

  // Get the source array
  const sourceArray = resolveFieldPath(sourceData, sourceSplit.before);
  
  if (!Array.isArray(sourceArray)) {
    return { success: false, error: `Source path '${sourceSplit.before}' is not an array` };
  }

  const results: unknown[] = [];

  for (let i = 0; i < sourceArray.length; i++) {
    const item = sourceArray[i];
    
    // Resolve the value from the array item
    let sourceValue: unknown;
    if (sourceSplit.after) {
      if (typeof item !== 'object' || item === null) {
        return {
          success: false,
          error: `Array item at index ${i} is not an object`,
          fieldPath: mapping.sourceFieldPath
        };
      }
      sourceValue = resolveFieldPath(item as Record<string, unknown>, sourceSplit.after);
    } else {
      sourceValue = item;
    }

    // Apply modifier if specified
    if (mapping.modifierFunctionId) {
      const modifier = getModifier(mapping.modifierFunctionId);
      if (!modifier) {
        return {
          success: false,
          error: `Modifier function '${mapping.modifierFunctionId}' not found`,
          fieldPath: mapping.targetFieldPath
        };
      }

      const params = mapping.modifierParams ?? {};
      const result = modifier.execute(sourceValue, params);

      if (!result.success) {
        return {
          success: false,
          error: `Modifier '${mapping.modifierFunctionId}' failed at index ${i}: ${result.error}`,
          fieldPath: mapping.targetFieldPath
        };
      }

      results.push(result.value);
    } else {
      results.push(sourceValue);
    }
  }

  return { success: true, value: results };
}


// ============================================
// Full Mapper Application
// ============================================

/**
 * Applies a complete mapper configuration to transform input data
 * Maps all fields from source to target according to the mapping configuration
 * 
 * @param mapper The mapper configuration
 * @param inputData The input data to transform
 * @param schemas Optional schemas for validation (not used in basic mapping)
 * @returns The transformed output data or an error
 */
export function applyMapper(
  mapper: Mapper,
  inputData: Record<string, unknown>,
  _schemas?: Record<string, Schema>
): MapperResult {
  const output: Record<string, unknown> = {};

  for (const mapping of mapper.mappings) {
    // Check if this is an array item mapping
    if (isArrayItemPath(mapping.sourceFieldPath)) {
      const targetSplit = splitArrayPath(mapping.targetFieldPath);
      
      const arrayResult = applyArrayMapping(mapping, inputData);
      if (!arrayResult.success) {
        return arrayResult as MapperResult;
      }

      if (targetSplit) {
        // Target is also an array path - set the array at the target location
        setFieldValue(output, targetSplit.before, arrayResult.value);
      } else {
        // Target is a simple path - set the array directly
        setFieldValue(output, mapping.targetFieldPath, arrayResult.value);
      }
    } else {
      // Simple field mapping
      const result = applyFieldMapping(mapping, inputData);
      if (!result.success) {
        return result as MapperResult;
      }

      setFieldValue(output, mapping.targetFieldPath, result.value);
    }
  }

  return { success: true, value: output };
}

// ============================================
// Cascading Transformations
// ============================================

/**
 * Applies multiple mappers in sequence (cascading transformations)
 * The output of each mapper becomes the input to the next
 * 
 * @param mappers Array of mapper configurations to apply in sequence
 * @param inputData The initial input data
 * @param schemas Optional schemas for validation
 * @returns The final transformed output or an error
 */
export function applyCascadingMappers(
  mappers: Mapper[],
  inputData: Record<string, unknown>,
  schemas?: Record<string, Schema>
): MapperResult {
  if (mappers.length === 0) {
    return { success: true, value: inputData };
  }

  let currentData = inputData;

  for (let i = 0; i < mappers.length; i++) {
    const mapper = mappers[i];
    const result = applyMapper(mapper, currentData, schemas);

    if (!result.success) {
      return {
        success: false,
        error: `Cascading transformation failed at step ${i + 1}: ${result.error}`,
        fieldPath: result.fieldPath
      };
    }

    currentData = result.value;
  }

  return { success: true, value: currentData };
}

// ============================================
// Nested Object Mapping Helpers
// ============================================

/**
 * Creates a mapper for nested object transformation
 * Useful when mapping complex nested structures
 * 
 * @param mappings Array of field mappings
 * @param inputSchemaId ID of the input schema
 * @param outputSchemaId ID of the output schema
 * @returns A Mapper configuration
 */
export function createMapper(
  mappings: FieldMapping[],
  inputSchemaId: string = 'input',
  outputSchemaId: string = 'output'
): Mapper {
  return {
    id: `mapper-${Date.now()}`,
    inputSchemaId,
    outputSchemaId,
    mappings
  };
}

/**
 * Creates a simple field mapping without a modifier
 * 
 * @param sourceFieldPath Path to the source field
 * @param targetFieldPath Path to the target field
 * @returns A FieldMapping configuration
 */
export function createFieldMapping(
  sourceFieldPath: string,
  targetFieldPath: string
): FieldMapping {
  return {
    sourceFieldPath,
    targetFieldPath
  };
}

/**
 * Creates a field mapping with a modifier function
 * 
 * @param sourceFieldPath Path to the source field
 * @param targetFieldPath Path to the target field
 * @param modifierFunctionId ID of the modifier function to apply
 * @param modifierParams Parameters for the modifier function
 * @returns A FieldMapping configuration
 */
export function createFieldMappingWithModifier(
  sourceFieldPath: string,
  targetFieldPath: string,
  modifierFunctionId: string,
  modifierParams?: Record<string, unknown>
): FieldMapping {
  return {
    sourceFieldPath,
    targetFieldPath,
    modifierFunctionId,
    modifierParams
  };
}
