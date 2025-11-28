/**
 * Property-based tests for condition group evaluation
 * **Feature: rule-engine, Property 2: Condition Group Evaluation**
 * **Validates: Requirements 2.5**
 */

import * as fc from 'fast-check';
import { evaluateConditionGroup, evaluateCondition } from './conditions';
import { Condition, ConditionGroup, LogicalOperator, ComparisonOperator } from './types';

// ============================================
// Arbitraries for generating conditions and groups
// ============================================

/**
 * Generate a valid field name for use in conditions
 */
const fieldNameArb: fc.Arbitrary<string> = fc
  .string({ minLength: 1, maxLength: 10 })
  .filter((s) => /^[a-zA-Z][a-zA-Z0-9]*$/.test(s));

/**
 * Generate a unique ID
 */
const idArb: fc.Arbitrary<string> = fc.uuid();

/**
 * Generate a logical operator (AND/OR)
 */
const logicalOperatorArb: fc.Arbitrary<LogicalOperator> = fc.constantFrom('AND', 'OR');

/**
 * Generate a simple comparison operator that works with numbers
 */
const numericOperatorArb: fc.Arbitrary<ComparisonOperator> = fc.constantFrom(
  'equals',
  'notEquals',
  'greaterThan',
  'lessThan'
);

/**
 * Generate a simple condition that compares a field to a constant number
 * This ensures we can easily compute the expected result
 */
const simpleNumericConditionArb = (fieldName: string): fc.Arbitrary<Condition> =>
  fc.record({
    id: idArb,
    sourceFieldPath: fc.constant(fieldName),
    operator: numericOperatorArb,
    comparisonValue: fc.record({
      type: fc.constant('constant' as const),
      value: fc.integer({ min: -100, max: 100 }),
    }),
  });

/**
 * Generate a payload with numeric values for given field names
 */
const numericPayloadArb = (fieldNames: string[]): fc.Arbitrary<Record<string, number>> =>
  fc.record(
    Object.fromEntries(
      fieldNames.map((name) => [name, fc.integer({ min: -100, max: 100 })])
    )
  );

/**
 * Compute the expected result of a single condition evaluation
 */
function expectedConditionResult(
  condition: Condition,
  payload: Record<string, unknown>
): boolean {
  const sourceValue = payload[condition.sourceFieldPath];
  const comparisonValue = condition.comparisonValue.value;

  switch (condition.operator) {
    case 'equals':
      return sourceValue === comparisonValue;
    case 'notEquals':
      return sourceValue !== comparisonValue;
    case 'greaterThan':
      return (
        typeof sourceValue === 'number' &&
        typeof comparisonValue === 'number' &&
        sourceValue > comparisonValue
      );
    case 'lessThan':
      return (
        typeof sourceValue === 'number' &&
        typeof comparisonValue === 'number' &&
        sourceValue < comparisonValue
      );
    default:
      return false;
  }
}

/**
 * Compute the expected result of a condition group evaluation
 * This is our oracle function that implements the expected boolean logic
 */
function expectedGroupResult(
  group: ConditionGroup,
  payload: Record<string, unknown>
): boolean {
  if (!group.items || group.items.length === 0) {
    return true; // Empty group evaluates to true
  }

  const results = group.items.map((item) => {
    if ('sourceFieldPath' in item) {
      // It's a Condition
      return expectedConditionResult(item as Condition, payload);
    } else {
      // It's a nested ConditionGroup
      return expectedGroupResult(item as ConditionGroup, payload);
    }
  });

  if (group.operator === 'AND') {
    return results.every((r) => r === true);
  } else {
    return results.some((r) => r === true);
  }
}

// ============================================
// Property Tests
// ============================================

describe('Condition Group Evaluation', () => {
  /**
   * **Feature: rule-engine, Property 2: Condition Group Evaluation**
   * **Validates: Requirements 2.5**
   *
   * For any condition group with AND operator, the evaluation result
   * SHALL be true only when ALL conditions are true.
   */
  it('Property 2a: AND groups require all conditions to be true', () => {
    const fieldNames = ['a', 'b', 'c'];

    fc.assert(
      fc.property(
        fc.array(
          fc.oneof(...fieldNames.map((name) => simpleNumericConditionArb(name))),
          { minLength: 1, maxLength: 5 }
        ),
        numericPayloadArb(fieldNames),
        (conditions, payload) => {
          const group: ConditionGroup = {
            id: 'test-group',
            operator: 'AND',
            items: conditions,
          };

          const actual = evaluateConditionGroup(group, payload);
          const expected = expectedGroupResult(group, payload);

          return actual === expected;
        }
      ),
      { numRuns: 100 }
    );
  });

  /**
   * **Feature: rule-engine, Property 2: Condition Group Evaluation**
   * **Validates: Requirements 2.5**
   *
   * For any condition group with OR operator, the evaluation result
   * SHALL be true when AT LEAST ONE condition is true.
   */
  it('Property 2b: OR groups require at least one condition to be true', () => {
    const fieldNames = ['x', 'y', 'z'];

    fc.assert(
      fc.property(
        fc.array(
          fc.oneof(...fieldNames.map((name) => simpleNumericConditionArb(name))),
          { minLength: 1, maxLength: 5 }
        ),
        numericPayloadArb(fieldNames),
        (conditions, payload) => {
          const group: ConditionGroup = {
            id: 'test-group',
            operator: 'OR',
            items: conditions,
          };

          const actual = evaluateConditionGroup(group, payload);
          const expected = expectedGroupResult(group, payload);

          return actual === expected;
        }
      ),
      { numRuns: 100 }
    );
  });

  /**
   * **Feature: rule-engine, Property 2: Condition Group Evaluation**
   * **Validates: Requirements 2.5**
   *
   * For any nested condition groups, the evaluation SHALL respect
   * the grouping structure and apply operators correctly at each level.
   */
  it('Property 2c: Nested groups respect grouping structure', () => {
    const fieldNames = ['p', 'q', 'r', 's'];

    // Generate a nested structure: (p op1 q) op2 (r op3 s)
    fc.assert(
      fc.property(
        simpleNumericConditionArb('p'),
        simpleNumericConditionArb('q'),
        simpleNumericConditionArb('r'),
        simpleNumericConditionArb('s'),
        logicalOperatorArb,
        logicalOperatorArb,
        logicalOperatorArb,
        numericPayloadArb(fieldNames),
        (condP, condQ, condR, condS, op1, op2, op3, payload) => {
          const innerGroup1: ConditionGroup = {
            id: 'inner1',
            operator: op1,
            items: [condP, condQ],
          };

          const innerGroup2: ConditionGroup = {
            id: 'inner2',
            operator: op3,
            items: [condR, condS],
          };

          const outerGroup: ConditionGroup = {
            id: 'outer',
            operator: op2,
            items: [innerGroup1, innerGroup2],
          };

          const actual = evaluateConditionGroup(outerGroup, payload);
          const expected = expectedGroupResult(outerGroup, payload);

          return actual === expected;
        }
      ),
      { numRuns: 100 }
    );
  });

  /**
   * **Feature: rule-engine, Property 2: Condition Group Evaluation**
   * **Validates: Requirements 2.5**
   *
   * Empty condition groups SHALL evaluate to true.
   */
  it('Property 2d: Empty groups evaluate to true', () => {
    fc.assert(
      fc.property(
        logicalOperatorArb,
        fc.dictionary(fieldNameArb, fc.integer()),
        (operator, payload) => {
          const group: ConditionGroup = {
            id: 'empty-group',
            operator,
            items: [],
          };

          return evaluateConditionGroup(group, payload) === true;
        }
      ),
      { numRuns: 100 }
    );
  });

  /**
   * **Feature: rule-engine, Property 2: Condition Group Evaluation**
   * **Validates: Requirements 2.5**
   *
   * Evaluation is deterministic - evaluating the same group with
   * the same payload produces the same result.
   */
  it('Property 2e: Evaluation is deterministic', () => {
    const fieldNames = ['m', 'n'];

    fc.assert(
      fc.property(
        fc.array(
          fc.oneof(...fieldNames.map((name) => simpleNumericConditionArb(name))),
          { minLength: 1, maxLength: 3 }
        ),
        logicalOperatorArb,
        numericPayloadArb(fieldNames),
        (conditions, operator, payload) => {
          const group: ConditionGroup = {
            id: 'test-group',
            operator,
            items: conditions,
          };

          const result1 = evaluateConditionGroup(group, payload);
          const result2 = evaluateConditionGroup(group, payload);

          return result1 === result2;
        }
      ),
      { numRuns: 100 }
    );
  });

  /**
   * **Feature: rule-engine, Property 2: Condition Group Evaluation**
   * **Validates: Requirements 2.5**
   *
   * Mixed groups with both conditions and nested groups SHALL
   * evaluate correctly according to boolean logic.
   */
  it('Property 2f: Mixed groups with conditions and nested groups evaluate correctly', () => {
    const fieldNames = ['f1', 'f2', 'f3'];

    fc.assert(
      fc.property(
        simpleNumericConditionArb('f1'),
        simpleNumericConditionArb('f2'),
        simpleNumericConditionArb('f3'),
        logicalOperatorArb,
        logicalOperatorArb,
        numericPayloadArb(fieldNames),
        (cond1, cond2, cond3, innerOp, outerOp, payload) => {
          // Create a mixed group: cond1 outerOp (cond2 innerOp cond3)
          const innerGroup: ConditionGroup = {
            id: 'inner',
            operator: innerOp,
            items: [cond2, cond3],
          };

          const mixedGroup: ConditionGroup = {
            id: 'mixed',
            operator: outerOp,
            items: [cond1, innerGroup],
          };

          const actual = evaluateConditionGroup(mixedGroup, payload);
          const expected = expectedGroupResult(mixedGroup, payload);

          return actual === expected;
        }
      ),
      { numRuns: 100 }
    );
  });
});
