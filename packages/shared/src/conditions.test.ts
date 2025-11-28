/**
 * Unit tests for condition evaluation
 * Tests comparison operators and condition group evaluation
 */

import {
  evaluateEquals,
  evaluateNotEquals,
  evaluateGreaterThan,
  evaluateLessThan,
  evaluateContains,
  evaluateStartsWith,
  evaluateEndsWith,
  evaluateIsNull,
  evaluateIsArray,
  evaluateIsNumber,
  evaluateRegexMatch,
  evaluateOperator,
  evaluateCondition,
  evaluateConditionGroup,
  resolveComparisonValue,
} from './conditions';
import { Condition, ConditionGroup, ComparisonValue } from './types';

describe('Comparison Operators', () => {
  describe('evaluateEquals', () => {
    it('returns true for equal values', () => {
      expect(evaluateEquals(5, 5)).toBe(true);
      expect(evaluateEquals('hello', 'hello')).toBe(true);
      expect(evaluateEquals(true, true)).toBe(true);
      expect(evaluateEquals(null, null)).toBe(true);
    });

    it('returns false for unequal values', () => {
      expect(evaluateEquals(5, 10)).toBe(false);
      expect(evaluateEquals('hello', 'world')).toBe(false);
      expect(evaluateEquals(5, '5')).toBe(false);
    });
  });

  describe('evaluateNotEquals', () => {
    it('returns true for unequal values', () => {
      expect(evaluateNotEquals(5, 10)).toBe(true);
      expect(evaluateNotEquals('hello', 'world')).toBe(true);
    });

    it('returns false for equal values', () => {
      expect(evaluateNotEquals(5, 5)).toBe(false);
      expect(evaluateNotEquals('hello', 'hello')).toBe(false);
    });
  });


  describe('evaluateGreaterThan', () => {
    it('returns true when source is greater than comparison (numbers)', () => {
      expect(evaluateGreaterThan(10, 5)).toBe(true);
      expect(evaluateGreaterThan(0, -1)).toBe(true);
    });

    it('returns false when source is not greater than comparison (numbers)', () => {
      expect(evaluateGreaterThan(5, 10)).toBe(false);
      expect(evaluateGreaterThan(5, 5)).toBe(false);
    });

    it('works with strings (lexicographic comparison)', () => {
      expect(evaluateGreaterThan('b', 'a')).toBe(true);
      expect(evaluateGreaterThan('a', 'b')).toBe(false);
    });

    it('returns false for incompatible types', () => {
      expect(evaluateGreaterThan('5', 3)).toBe(false);
      expect(evaluateGreaterThan(null, 5)).toBe(false);
    });
  });

  describe('evaluateLessThan', () => {
    it('returns true when source is less than comparison (numbers)', () => {
      expect(evaluateLessThan(5, 10)).toBe(true);
      expect(evaluateLessThan(-1, 0)).toBe(true);
    });

    it('returns false when source is not less than comparison (numbers)', () => {
      expect(evaluateLessThan(10, 5)).toBe(false);
      expect(evaluateLessThan(5, 5)).toBe(false);
    });

    it('works with strings (lexicographic comparison)', () => {
      expect(evaluateLessThan('a', 'b')).toBe(true);
      expect(evaluateLessThan('b', 'a')).toBe(false);
    });
  });

  describe('evaluateContains', () => {
    it('returns true when string contains substring', () => {
      expect(evaluateContains('hello world', 'world')).toBe(true);
      expect(evaluateContains('hello', 'ell')).toBe(true);
    });

    it('returns false when string does not contain substring', () => {
      expect(evaluateContains('hello', 'world')).toBe(false);
    });

    it('returns true when array contains element', () => {
      expect(evaluateContains([1, 2, 3], 2)).toBe(true);
      expect(evaluateContains(['a', 'b', 'c'], 'b')).toBe(true);
    });

    it('returns false when array does not contain element', () => {
      expect(evaluateContains([1, 2, 3], 4)).toBe(false);
    });

    it('returns false for non-string/non-array source', () => {
      expect(evaluateContains(123, '2')).toBe(false);
    });
  });

  describe('evaluateStartsWith', () => {
    it('returns true when string starts with prefix', () => {
      expect(evaluateStartsWith('hello world', 'hello')).toBe(true);
    });

    it('returns false when string does not start with prefix', () => {
      expect(evaluateStartsWith('hello world', 'world')).toBe(false);
    });

    it('returns false for non-string values', () => {
      expect(evaluateStartsWith(123, '1')).toBe(false);
    });
  });

  describe('evaluateEndsWith', () => {
    it('returns true when string ends with suffix', () => {
      expect(evaluateEndsWith('hello world', 'world')).toBe(true);
    });

    it('returns false when string does not end with suffix', () => {
      expect(evaluateEndsWith('hello world', 'hello')).toBe(false);
    });

    it('returns false for non-string values', () => {
      expect(evaluateEndsWith(123, '3')).toBe(false);
    });
  });

  describe('evaluateIsNull', () => {
    it('returns true for null', () => {
      expect(evaluateIsNull(null)).toBe(true);
    });

    it('returns true for undefined', () => {
      expect(evaluateIsNull(undefined)).toBe(true);
    });

    it('returns false for non-null values', () => {
      expect(evaluateIsNull(0)).toBe(false);
      expect(evaluateIsNull('')).toBe(false);
      expect(evaluateIsNull(false)).toBe(false);
    });
  });

  describe('evaluateIsArray', () => {
    it('returns true for arrays', () => {
      expect(evaluateIsArray([])).toBe(true);
      expect(evaluateIsArray([1, 2, 3])).toBe(true);
    });

    it('returns false for non-arrays', () => {
      expect(evaluateIsArray('array')).toBe(false);
      expect(evaluateIsArray({ length: 3 })).toBe(false);
      expect(evaluateIsArray(null)).toBe(false);
    });
  });

  describe('evaluateIsNumber', () => {
    it('returns true for numbers', () => {
      expect(evaluateIsNumber(42)).toBe(true);
      expect(evaluateIsNumber(0)).toBe(true);
      expect(evaluateIsNumber(-5.5)).toBe(true);
    });

    it('returns false for NaN', () => {
      expect(evaluateIsNumber(NaN)).toBe(false);
    });

    it('returns false for non-numbers', () => {
      expect(evaluateIsNumber('42')).toBe(false);
      expect(evaluateIsNumber(null)).toBe(false);
    });
  });

  describe('evaluateRegexMatch', () => {
    it('returns true when string matches regex', () => {
      expect(evaluateRegexMatch('hello123', '\\d+')).toBe(true);
      expect(evaluateRegexMatch('test@email.com', '^[^@]+@[^@]+$')).toBe(true);
    });

    it('returns false when string does not match regex', () => {
      expect(evaluateRegexMatch('hello', '\\d+')).toBe(false);
    });

    it('returns false for invalid regex', () => {
      expect(evaluateRegexMatch('hello', '[')).toBe(false);
    });

    it('returns false for non-string source', () => {
      expect(evaluateRegexMatch(123, '\\d+')).toBe(false);
    });
  });
});


describe('evaluateOperator', () => {
  it('dispatches to correct operator function', () => {
    expect(evaluateOperator('equals', 5, 5)).toBe(true);
    expect(evaluateOperator('notEquals', 5, 10)).toBe(true);
    expect(evaluateOperator('greaterThan', 10, 5)).toBe(true);
    expect(evaluateOperator('lessThan', 5, 10)).toBe(true);
    expect(evaluateOperator('contains', 'hello', 'ell')).toBe(true);
    expect(evaluateOperator('startsWith', 'hello', 'hel')).toBe(true);
    expect(evaluateOperator('endsWith', 'hello', 'llo')).toBe(true);
    expect(evaluateOperator('isNull', null, undefined)).toBe(true);
    expect(evaluateOperator('isArray', [], undefined)).toBe(true);
    expect(evaluateOperator('isNumber', 42, undefined)).toBe(true);
    expect(evaluateOperator('regexMatch', 'test123', '\\d+')).toBe(true);
  });

  it('returns false for unknown operator', () => {
    expect(evaluateOperator('unknown' as any, 5, 5)).toBe(false);
  });
});

describe('resolveComparisonValue', () => {
  it('returns constant value directly', () => {
    const comparisonValue: ComparisonValue = { type: 'constant', value: 42 };
    expect(resolveComparisonValue(comparisonValue, {})).toBe(42);
  });

  it('resolves field reference from payload', () => {
    const comparisonValue: ComparisonValue = {
      type: 'fieldReference',
      value: null,
      fieldPath: 'user.age',
    };
    const payload = { user: { age: 30 } };
    expect(resolveComparisonValue(comparisonValue, payload)).toBe(30);
  });

  it('returns undefined for missing field reference', () => {
    const comparisonValue: ComparisonValue = {
      type: 'fieldReference',
      value: null,
      fieldPath: 'missing.field',
    };
    expect(resolveComparisonValue(comparisonValue, {})).toBe(undefined);
  });
});

describe('evaluateCondition', () => {
  it('evaluates a simple equals condition', () => {
    const condition: Condition = {
      id: 'c1',
      sourceFieldPath: 'status',
      operator: 'equals',
      comparisonValue: { type: 'constant', value: 'active' },
    };
    expect(evaluateCondition(condition, { status: 'active' })).toBe(true);
    expect(evaluateCondition(condition, { status: 'inactive' })).toBe(false);
  });

  it('evaluates condition with field reference comparison', () => {
    const condition: Condition = {
      id: 'c1',
      sourceFieldPath: 'price',
      operator: 'greaterThan',
      comparisonValue: { type: 'fieldReference', value: null, fieldPath: 'minPrice' },
    };
    expect(evaluateCondition(condition, { price: 100, minPrice: 50 })).toBe(true);
    expect(evaluateCondition(condition, { price: 30, minPrice: 50 })).toBe(false);
  });

  it('evaluates nested field paths', () => {
    const condition: Condition = {
      id: 'c1',
      sourceFieldPath: 'user.profile.verified',
      operator: 'equals',
      comparisonValue: { type: 'constant', value: true },
    };
    expect(evaluateCondition(condition, { user: { profile: { verified: true } } })).toBe(true);
    expect(evaluateCondition(condition, { user: { profile: { verified: false } } })).toBe(false);
  });
});

describe('evaluateConditionGroup', () => {
  it('evaluates empty group as true', () => {
    const group: ConditionGroup = { id: 'g1', operator: 'AND', items: [] };
    expect(evaluateConditionGroup(group, {})).toBe(true);
  });

  it('evaluates AND group - all must be true', () => {
    const group: ConditionGroup = {
      id: 'g1',
      operator: 'AND',
      items: [
        { id: 'c1', sourceFieldPath: 'a', operator: 'equals', comparisonValue: { type: 'constant', value: 1 } },
        { id: 'c2', sourceFieldPath: 'b', operator: 'equals', comparisonValue: { type: 'constant', value: 2 } },
      ],
    };
    expect(evaluateConditionGroup(group, { a: 1, b: 2 })).toBe(true);
    expect(evaluateConditionGroup(group, { a: 1, b: 3 })).toBe(false);
    expect(evaluateConditionGroup(group, { a: 0, b: 2 })).toBe(false);
  });

  it('evaluates OR group - at least one must be true', () => {
    const group: ConditionGroup = {
      id: 'g1',
      operator: 'OR',
      items: [
        { id: 'c1', sourceFieldPath: 'a', operator: 'equals', comparisonValue: { type: 'constant', value: 1 } },
        { id: 'c2', sourceFieldPath: 'b', operator: 'equals', comparisonValue: { type: 'constant', value: 2 } },
      ],
    };
    expect(evaluateConditionGroup(group, { a: 1, b: 0 })).toBe(true);
    expect(evaluateConditionGroup(group, { a: 0, b: 2 })).toBe(true);
    expect(evaluateConditionGroup(group, { a: 1, b: 2 })).toBe(true);
    expect(evaluateConditionGroup(group, { a: 0, b: 0 })).toBe(false);
  });

  it('evaluates nested condition groups', () => {
    // (a == 1 AND b == 2) OR c == 3
    const group: ConditionGroup = {
      id: 'g1',
      operator: 'OR',
      items: [
        {
          id: 'g2',
          operator: 'AND',
          items: [
            { id: 'c1', sourceFieldPath: 'a', operator: 'equals', comparisonValue: { type: 'constant', value: 1 } },
            { id: 'c2', sourceFieldPath: 'b', operator: 'equals', comparisonValue: { type: 'constant', value: 2 } },
          ],
        },
        { id: 'c3', sourceFieldPath: 'c', operator: 'equals', comparisonValue: { type: 'constant', value: 3 } },
      ],
    };
    expect(evaluateConditionGroup(group, { a: 1, b: 2, c: 0 })).toBe(true);
    expect(evaluateConditionGroup(group, { a: 0, b: 0, c: 3 })).toBe(true);
    expect(evaluateConditionGroup(group, { a: 1, b: 0, c: 0 })).toBe(false);
  });

  it('handles deeply nested groups', () => {
    // ((a == 1 OR b == 2) AND c == 3)
    const group: ConditionGroup = {
      id: 'g1',
      operator: 'AND',
      items: [
        {
          id: 'g2',
          operator: 'OR',
          items: [
            { id: 'c1', sourceFieldPath: 'a', operator: 'equals', comparisonValue: { type: 'constant', value: 1 } },
            { id: 'c2', sourceFieldPath: 'b', operator: 'equals', comparisonValue: { type: 'constant', value: 2 } },
          ],
        },
        { id: 'c3', sourceFieldPath: 'c', operator: 'equals', comparisonValue: { type: 'constant', value: 3 } },
      ],
    };
    expect(evaluateConditionGroup(group, { a: 1, b: 0, c: 3 })).toBe(true);
    expect(evaluateConditionGroup(group, { a: 0, b: 2, c: 3 })).toBe(true);
    expect(evaluateConditionGroup(group, { a: 1, b: 2, c: 0 })).toBe(false);
  });
});
