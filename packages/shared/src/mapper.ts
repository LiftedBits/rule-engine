/**
 * Field mapper and transformation logic
 * Maps source fields to target fields with optional modifier functions
 * Requirements: 3.2, 3.5, 3.6, 7.3
 */

import { FieldMapping, Mapper, Schema } from './types';
import { resolveFieldPath, parseFieldPath } from './fieldPath';
import { getModifier } from './modifiers';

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
      current[key] = typeof nextSegment === 'number' ? [] : {};
    }

    current = current[key] as Record<string, unknown>;
  }

  const lastSegment = segments[segments.length - 1];
  current[String(lastSegment)] = value;
}

// ============================================
// Helper: Get source field paths (backward compatible)
// ============================================

/**
 * Gets the source field paths from a mapping, supporting both old and new format
 */
function getSourceFieldPaths(mapping: FieldMapping): string[] {
  if (mapping.sourceFieldPaths && mapping.sourceFieldPaths.length > 0) {
    return mapping.sourceFieldPaths;
  }
  // Backward compatibility: use deprecated sourceFieldPath if sourceFieldPaths is empty
  if (mapping.sourceFieldPath) {
    return [mapping.sourceFieldPath];
  }
  return [];
}

// ============================================
// Single Field Mapping
// ============================================

/**
 * Applies a single field mapping to transform source value(s) to a target value
 * Supports multiple source fields when a modifier requires them
 */
export function applyFieldMapping(
  mapping: FieldMapping,
  sourceData: Record<string, unknown>
): MapperResult<unknown> {
  const sourcePaths = getSourceFieldPaths(mapping);

  if (sourcePaths.length === 0) {
    return {
      success: false,
      error: 'No source field paths specified',
      fieldPath: mapping.targetFieldPath,
    };
  }

  // Resolve all source values
  const sourceValues = sourcePaths.map((path) => resolveFieldPath(sourceData, path));

  // If no modifier, return the first source value directly (simple mapping)
  if (!mapping.modifierFunctionId) {
    return { success: true, value: sourceValues[0] };
  }

  // Get the modifier function
  const modifier = getModifier(mapping.modifierFunctionId);
  if (!modifier) {
    return {
      success: false,
      error: `Modifier function '${mapping.modifierFunctionId}' not found`,
      fieldPath: mapping.targetFieldPath,
    };
  }

  // Execute the modifier with all source values
  const params = mapping.modifierParams ?? {};
  const result = modifier.execute(sourceValues, params);

  if (!result.success) {
    return {
      success: false,
      error: `Modifier '${mapping.modifierFunctionId}' failed: ${result.error}`,
      fieldPath: mapping.targetFieldPath,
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
 */
function splitArrayPath(path: string): { before: string; after: string } | null {
  const idx = path.indexOf('[]');
  if (idx === -1) return null;

  const before = path.slice(0, idx);
  let after = path.slice(idx + 2);
  if (after.startsWith('.')) {
    after = after.slice(1);
  }
  return { before, after };
}

/**
 * Applies mappings to array items
 * Handles the case where source paths contain [] for array iteration
 */
function applyArrayMapping(
  mapping: FieldMapping,
  sourceData: Record<string, unknown>
): MapperResult<unknown[]> {
  const sourcePaths = getSourceFieldPaths(mapping);

  if (sourcePaths.length === 0) {
    return { success: false, error: 'No source field paths specified' };
  }

  // For array mapping, we use the first source path to determine the array
  const firstSourcePath = sourcePaths[0];
  const sourceSplit = splitArrayPath(firstSourcePath);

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

    // Resolve values from all source paths for this array item
    const sourceValues: unknown[] = [];

    for (const sourcePath of sourcePaths) {
      const pathSplit = splitArrayPath(sourcePath);
      if (!pathSplit) {
        // Non-array path - resolve from root
        sourceValues.push(resolveFieldPath(sourceData, sourcePath));
      } else if (pathSplit.after) {
        if (typeof item !== 'object' || item === null) {
          return {
            success: false,
            error: `Array item at index ${i} is not an object`,
            fieldPath: sourcePath,
          };
        }
        sourceValues.push(resolveFieldPath(item as Record<string, unknown>, pathSplit.after));
      } else {
        sourceValues.push(item);
      }
    }

    // Apply modifier if specified
    if (mapping.modifierFunctionId) {
      const modifier = getModifier(mapping.modifierFunctionId);
      if (!modifier) {
        return {
          success: false,
          error: `Modifier function '${mapping.modifierFunctionId}' not found`,
          fieldPath: mapping.targetFieldPath,
        };
      }

      const params = mapping.modifierParams ?? {};
      const result = modifier.execute(sourceValues, params);

      if (!result.success) {
        return {
          success: false,
          error: `Modifier '${mapping.modifierFunctionId}' failed at index ${i}: ${result.error}`,
          fieldPath: mapping.targetFieldPath,
        };
      }

      results.push(result.value);
    } else {
      // No modifier - use first source value
      results.push(sourceValues[0]);
    }
  }

  return { success: true, value: results };
}

// ============================================
// Full Mapper Application
// ============================================

/**
 * Applies a complete mapper configuration to transform input data
 */
export function applyMapper(
  mapper: Mapper,
  inputData: Record<string, unknown>,
  _schemas?: Record<string, Schema>
): MapperResult {
  const output: Record<string, unknown> = {};

  for (const mapping of mapper.mappings) {
    const sourcePaths = getSourceFieldPaths(mapping);
    const firstSourcePath = sourcePaths[0] || '';

    // Check if this is an array item mapping
    if (isArrayItemPath(firstSourcePath)) {
      const targetSplit = splitArrayPath(mapping.targetFieldPath);

      const arrayResult = applyArrayMapping(mapping, inputData);
      if (!arrayResult.success) {
        return arrayResult as MapperResult;
      }

      if (targetSplit) {
        setFieldValue(output, targetSplit.before, arrayResult.value);
      } else {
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
        fieldPath: result.fieldPath,
      };
    }

    currentData = result.value;
  }

  return { success: true, value: currentData };
}

// ============================================
// Mapper Creation Helpers
// ============================================

/**
 * Creates a mapper configuration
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
    mappings,
  };
}

/**
 * Creates a simple field mapping without a modifier
 */
export function createFieldMapping(
  sourceFieldPath: string,
  targetFieldPath: string
): FieldMapping {
  return {
    sourceFieldPaths: [sourceFieldPath],
    targetFieldPath,
  };
}

/**
 * Creates a field mapping with multiple sources (for multi-input modifiers)
 */
export function createMultiSourceFieldMapping(
  sourceFieldPaths: string[],
  targetFieldPath: string,
  modifierFunctionId: string,
  modifierParams?: Record<string, unknown>
): FieldMapping {
  return {
    sourceFieldPaths,
    targetFieldPath,
    modifierFunctionId,
    modifierParams,
  };
}

/**
 * Creates a field mapping with a modifier function
 */
export function createFieldMappingWithModifier(
  sourceFieldPath: string,
  targetFieldPath: string,
  modifierFunctionId: string,
  modifierParams?: Record<string, unknown>
): FieldMapping {
  return {
    sourceFieldPaths: [sourceFieldPath],
    targetFieldPath,
    modifierFunctionId,
    modifierParams,
  };
}
