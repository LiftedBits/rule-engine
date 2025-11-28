/**
 * Condition evaluation utilities
 * Implements comparison operators and condition group evaluation
 * Requirements: 2.2, 2.4, 2.5, 2.6
 */

import {
  ComparisonOperator,
  Condition,
  ConditionGroup,
  ComparisonValue,
  isCondition,
} from './types';
import { resolveFieldPath } from './fieldPath';

// ============================================
// Comparison Operators
// ============================================

/**
 * Evaluates the 'equals' operator
 * Returns true if sourceValue strictly equals comparisonValue
 */
export function evaluateEquals(sourceValue: unknown, comparisonValue: unknown): boolean {
  return sourceValue === comparisonValue;
}

/**
 * Evaluates the 'notEquals' operator
 * Returns true if sourceValue does not strictly equal comparisonValue
 */
export function evaluateNotEquals(sourceValue: unknown, comparisonValue: unknown): boolean {
  return sourceValue !== comparisonValue;
}

/**
 * Evaluates the 'greaterThan' operator
 * Returns true if sourceValue is greater than comparisonValue
 * Works with numbers and strings
 */
export function evaluateGreaterThan(sourceValue: unknown, comparisonValue: unknown): boolean {
  if (typeof sourceValue === 'number' && typeof comparisonValue === 'number') {
    return sourceValue > comparisonValue;
  }
  if (typeof sourceValue === 'string' && typeof comparisonValue === 'string') {
    return sourceValue > comparisonValue;
  }
  return false;
}

/**
 * Evaluates the 'lessThan' operator
 * Returns true if sourceValue is less than comparisonValue
 * Works with numbers and strings
 */
export function evaluateLessThan(sourceValue: unknown, comparisonValue: unknown): boolean {
  if (typeof sourceValue === 'number' && typeof comparisonValue === 'number') {
    return sourceValue < comparisonValue;
  }
  if (typeof sourceValue === 'string' && typeof comparisonValue === 'string') {
    return sourceValue < comparisonValue;
  }
  return false;
}

/**
 * Evaluates the 'contains' operator
 * Returns true if sourceValue (string or array) contains comparisonValue
 */
export function evaluateContains(sourceValue: unknown, comparisonValue: unknown): boolean {
  if (typeof sourceValue === 'string' && typeof comparisonValue === 'string') {
    return sourceValue.includes(comparisonValue);
  }
  if (Array.isArray(sourceValue)) {
    return sourceValue.includes(comparisonValue);
  }
  return false;
}

/**
 * Evaluates the 'startsWith' operator
 * Returns true if sourceValue (string) starts with comparisonValue
 */
export function evaluateStartsWith(sourceValue: unknown, comparisonValue: unknown): boolean {
  if (typeof sourceValue === 'string' && typeof comparisonValue === 'string') {
    return sourceValue.startsWith(comparisonValue);
  }
  return false;
}

/**
 * Evaluates the 'endsWith' operator
 * Returns true if sourceValue (string) ends with comparisonValue
 */
export function evaluateEndsWith(sourceValue: unknown, comparisonValue: unknown): boolean {
  if (typeof sourceValue === 'string' && typeof comparisonValue === 'string') {
    return sourceValue.endsWith(comparisonValue);
  }
  return false;
}

/**
 * Evaluates the 'isNull' operator
 * Returns true if sourceValue is null or undefined
 * comparisonValue is ignored for this operator
 */
export function evaluateIsNull(sourceValue: unknown): boolean {
  return sourceValue === null || sourceValue === undefined;
}

/**
 * Evaluates the 'isArray' operator
 * Returns true if sourceValue is an array
 * comparisonValue is ignored for this operator
 */
export function evaluateIsArray(sourceValue: unknown): boolean {
  return Array.isArray(sourceValue);
}

/**
 * Evaluates the 'isNumber' operator
 * Returns true if sourceValue is a number (and not NaN)
 * comparisonValue is ignored for this operator
 */
export function evaluateIsNumber(sourceValue: unknown): boolean {
  return typeof sourceValue === 'number' && !isNaN(sourceValue);
}

/**
 * Evaluates the 'regexMatch' operator
 * Returns true if sourceValue (string) matches the regex pattern in comparisonValue
 */
export function evaluateRegexMatch(sourceValue: unknown, comparisonValue: unknown): boolean {
  if (typeof sourceValue !== 'string') {
    return false;
  }
  if (typeof comparisonValue !== 'string') {
    return false;
  }
  try {
    const regex = new RegExp(comparisonValue);
    return regex.test(sourceValue);
  } catch {
    // Invalid regex pattern
    return false;
  }
}

/**
 * Evaluates a comparison operator with the given values
 * 
 * @param operator The comparison operator to evaluate
 * @param sourceValue The source value (left side of comparison)
 * @param comparisonValue The comparison value (right side of comparison)
 * @returns The result of the comparison
 */
export function evaluateOperator(
  operator: ComparisonOperator,
  sourceValue: unknown,
  comparisonValue: unknown
): boolean {
  switch (operator) {
    case 'equals':
      return evaluateEquals(sourceValue, comparisonValue);
    case 'notEquals':
      return evaluateNotEquals(sourceValue, comparisonValue);
    case 'greaterThan':
      return evaluateGreaterThan(sourceValue, comparisonValue);
    case 'lessThan':
      return evaluateLessThan(sourceValue, comparisonValue);
    case 'contains':
      return evaluateContains(sourceValue, comparisonValue);
    case 'startsWith':
      return evaluateStartsWith(sourceValue, comparisonValue);
    case 'endsWith':
      return evaluateEndsWith(sourceValue, comparisonValue);
    case 'isNull':
      return evaluateIsNull(sourceValue);
    case 'isArray':
      return evaluateIsArray(sourceValue);
    case 'isNumber':
      return evaluateIsNumber(sourceValue);
    case 'regexMatch':
      return evaluateRegexMatch(sourceValue, comparisonValue);
    default:
      return false;
  }
}


// ============================================
// Condition Group Evaluation
// ============================================

/**
 * Resolves a comparison value to its actual value
 * For constants, returns the value directly
 * For field references, resolves the value from the payload
 * 
 * @param comparisonValue The comparison value configuration
 * @param payload The data payload to resolve field references from
 * @returns The resolved value
 */
export function resolveComparisonValue(
  comparisonValue: ComparisonValue,
  payload: Record<string, unknown>
): unknown {
  if (comparisonValue.type === 'constant') {
    return comparisonValue.value;
  }
  
  if (comparisonValue.type === 'fieldReference' && comparisonValue.fieldPath) {
    return resolveFieldPath(payload, comparisonValue.fieldPath);
  }
  
  return undefined;
}

/**
 * Evaluates a single condition against a data payload
 * 
 * @param condition The condition to evaluate
 * @param payload The data payload to evaluate against
 * @returns The result of the condition evaluation
 */
export function evaluateCondition(
  condition: Condition,
  payload: Record<string, unknown>
): boolean {
  // Resolve the source field value from the payload
  const sourceValue = resolveFieldPath(payload, condition.sourceFieldPath);
  
  // Resolve the comparison value (constant or field reference)
  const comparisonValue = resolveComparisonValue(condition.comparisonValue, payload);
  
  // Evaluate the operator
  return evaluateOperator(condition.operator, sourceValue, comparisonValue);
}

/**
 * Evaluates a condition group against a data payload
 * Handles AND/OR logic and nested condition groups recursively
 * 
 * @param group The condition group to evaluate
 * @param payload The data payload to evaluate against
 * @returns The result of the condition group evaluation
 */
export function evaluateConditionGroup(
  group: ConditionGroup,
  payload: Record<string, unknown>
): boolean {
  if (!group.items || group.items.length === 0) {
    // Empty group evaluates to true (no conditions to fail)
    return true;
  }

  const results = group.items.map((item) => {
    if (isCondition(item)) {
      return evaluateCondition(item, payload);
    } else {
      // Recursively evaluate nested condition groups
      return evaluateConditionGroup(item, payload);
    }
  });

  if (group.operator === 'AND') {
    // All conditions must be true
    return results.every((result) => result === true);
  } else {
    // OR: At least one condition must be true
    return results.some((result) => result === true);
  }
}
