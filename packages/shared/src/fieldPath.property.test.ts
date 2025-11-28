/**
 * Property-based tests for field path resolution
 * **Feature: rule-engine, Property 3: Field Reference Resolution**
 * **Validates: Requirements 2.6**
 */

import * as fc from 'fast-check';
import { parseFieldPath, resolveFieldPath, fieldPathExists } from './fieldPath';

// ============================================
// Arbitraries for generating test data
// ============================================

/**
 * Generate valid property names (alphanumeric starting with letter/underscore)
 */
const validPropertyNameArb: fc.Arbitrary<string> = fc
  .string({ minLength: 1, maxLength: 10 })
  .filter((s) => /^[a-zA-Z_][a-zA-Z0-9_]*$/.test(s));

/**
 * Generate primitive JSON values
 */
const primitiveValueArb: fc.Arbitrary<unknown> = fc.oneof(
  fc.string(),
  fc.integer(),
  fc.double({ noNaN: true, noDefaultInfinity: true }),
  fc.boolean(),
  fc.constant(null)
);

/**
 * Generate JSON objects with controlled depth
 */
const jsonObjectArb = (maxDepth: number): fc.Arbitrary<Record<string, unknown>> => {
  if (maxDepth <= 0) {
    return fc.dictionary(validPropertyNameArb, primitiveValueArb, { minKeys: 1, maxKeys: 3 });
  }

  const valueArb: fc.Arbitrary<unknown> = fc.oneof(
    primitiveValueArb,
    fc.array(primitiveValueArb, { minLength: 0, maxLength: 3 }),
    jsonObjectArb(maxDepth - 1)
  );

  return fc.dictionary(validPropertyNameArb, valueArb, { minKeys: 1, maxKeys: 3 });
};

/**
 * Generate a payload along with a valid path that exists in it and the expected value
 * This ensures we can test that resolving a known path returns the correct value
 */
const payloadWithKnownPathArb: fc.Arbitrary<{
  payload: Record<string, unknown>;
  path: string;
  expectedValue: unknown;
}> = fc.tuple(
  validPropertyNameArb,
  primitiveValueArb
).chain(([key, value]) => {
  // Create a simple payload with a known key-value pair
  return fc.record({
    payload: fc.constant({ [key]: value } as Record<string, unknown>),
    path: fc.constant(key),
    expectedValue: fc.constant(value),
  });
});

/**
 * Generate nested payload with a known path
 */
const nestedPayloadWithKnownPathArb: fc.Arbitrary<{
  payload: Record<string, unknown>;
  path: string;
  expectedValue: unknown;
}> = fc.tuple(
  validPropertyNameArb,
  validPropertyNameArb,
  primitiveValueArb
).chain(([key1, key2, value]) => {
  return fc.record({
    payload: fc.constant({ [key1]: { [key2]: value } } as Record<string, unknown>),
    path: fc.constant(`${key1}.${key2}`),
    expectedValue: fc.constant(value),
  });
});

/**
 * Generate array payload with a known indexed path
 */
const arrayPayloadWithKnownPathArb: fc.Arbitrary<{
  payload: Record<string, unknown>;
  path: string;
  expectedValue: unknown;
}> = fc.tuple(
  validPropertyNameArb,
  fc.array(primitiveValueArb, { minLength: 1, maxLength: 5 })
).chain(([key, arr]) => {
  const index = Math.floor(Math.random() * arr.length);
  return fc.record({
    payload: fc.constant({ [key]: arr } as Record<string, unknown>),
    path: fc.constant(`${key}[${index}]`),
    expectedValue: fc.constant(arr[index]),
  });
});

/**
 * Generate a path that definitely does not exist in the payload
 */
const nonExistentPathArb: fc.Arbitrary<{
  payload: Record<string, unknown>;
  path: string;
}> = fc.tuple(
  jsonObjectArb(1),
  validPropertyNameArb
).map(([payload, randomKey]) => {
  // Generate a path using a key that doesn't exist
  const nonExistentKey = `__nonexistent_${randomKey}__`;
  return {
    payload,
    path: nonExistentKey,
  };
});

// ============================================
// Property Tests
// ============================================

describe('Field Reference Resolution', () => {
  /**
   * **Feature: rule-engine, Property 3: Field Reference Resolution**
   * **Validates: Requirements 2.6**
   *
   * For any JSON payload and any valid field path (dot notation),
   * resolving the field reference SHALL return the exact value at that path.
   */
  it('Property 3a: Resolving a known path returns the exact value', () => {
    fc.assert(
      fc.property(payloadWithKnownPathArb, ({ payload, path, expectedValue }) => {
        const result = resolveFieldPath(payload, path);
        
        // Handle special case for NaN (NaN !== NaN)
        if (typeof expectedValue === 'number' && isNaN(expectedValue)) {
          return typeof result === 'number' && isNaN(result);
        }
        
        return result === expectedValue;
      }),
      { numRuns: 100 }
    );
  });

  /**
   * **Feature: rule-engine, Property 3: Field Reference Resolution**
   * **Validates: Requirements 2.6**
   *
   * For nested paths, resolving returns the exact nested value.
   */
  it('Property 3b: Resolving nested paths returns the exact nested value', () => {
    fc.assert(
      fc.property(nestedPayloadWithKnownPathArb, ({ payload, path, expectedValue }) => {
        const result = resolveFieldPath(payload, path);
        
        if (typeof expectedValue === 'number' && isNaN(expectedValue)) {
          return typeof result === 'number' && isNaN(result);
        }
        
        return result === expectedValue;
      }),
      { numRuns: 100 }
    );
  });

  /**
   * **Feature: rule-engine, Property 3: Field Reference Resolution**
   * **Validates: Requirements 2.6**
   *
   * For non-existent paths, resolving returns undefined.
   */
  it('Property 3c: Non-existent paths return undefined', () => {
    fc.assert(
      fc.property(nonExistentPathArb, ({ payload, path }) => {
        const result = resolveFieldPath(payload, path);
        return result === undefined;
      }),
      { numRuns: 100 }
    );
  });

  /**
   * **Feature: rule-engine, Property 3: Field Reference Resolution**
   * **Validates: Requirements 2.6**
   *
   * fieldPathExists returns true iff resolveFieldPath returns non-undefined
   * (except for explicit null values which should exist but resolve to null)
   */
  it('Property 3d: fieldPathExists is consistent with resolveFieldPath', () => {
    fc.assert(
      fc.property(
        fc.oneof(payloadWithKnownPathArb, nestedPayloadWithKnownPathArb),
        ({ payload, path, expectedValue }) => {
          const exists = fieldPathExists(payload, path);
          const resolved = resolveFieldPath(payload, path);
          
          // If path exists, resolveFieldPath should return the value (including null)
          // If path doesn't exist, resolveFieldPath should return undefined
          if (exists) {
            // Path exists - resolved should equal expected value
            if (expectedValue === null) {
              return resolved === null;
            }
            if (typeof expectedValue === 'number' && isNaN(expectedValue)) {
              return typeof resolved === 'number' && isNaN(resolved);
            }
            return resolved === expectedValue;
          } else {
            // Path doesn't exist - resolved should be undefined
            return resolved === undefined;
          }
        }
      ),
      { numRuns: 100 }
    );
  });

  /**
   * **Feature: rule-engine, Property 3: Field Reference Resolution**
   * **Validates: Requirements 2.6**
   *
   * Parsing and resolving are consistent - parsing a path and manually
   * traversing should yield the same result as resolveFieldPath.
   */
  it('Property 3e: parseFieldPath and resolveFieldPath are consistent', () => {
    fc.assert(
      fc.property(payloadWithKnownPathArb, ({ payload, path }) => {
        const segments = parseFieldPath(path);
        const resolvedValue = resolveFieldPath(payload, path);
        
        // Manually traverse using parsed segments
        let current: unknown = payload;
        for (const segment of segments) {
          if (current === null || current === undefined) {
            current = undefined;
            break;
          }
          if (typeof segment === 'number') {
            if (!Array.isArray(current)) {
              current = undefined;
              break;
            }
            current = current[segment];
          } else {
            if (typeof current !== 'object' || current === null) {
              current = undefined;
              break;
            }
            current = (current as Record<string, unknown>)[segment];
          }
        }
        
        // Handle NaN comparison
        if (typeof resolvedValue === 'number' && isNaN(resolvedValue)) {
          return typeof current === 'number' && isNaN(current);
        }
        
        return current === resolvedValue;
      }),
      { numRuns: 100 }
    );
  });

  /**
   * **Feature: rule-engine, Property 3: Field Reference Resolution**
   * **Validates: Requirements 2.6**
   *
   * Null/undefined payloads always return undefined.
   */
  it('Property 3f: Null or undefined payloads return undefined', () => {
    fc.assert(
      fc.property(
        fc.oneof(fc.constant(null), fc.constant(undefined)),
        validPropertyNameArb,
        (payload, path) => {
          const result = resolveFieldPath(payload, path);
          return result === undefined;
        }
      ),
      { numRuns: 100 }
    );
  });

  /**
   * **Feature: rule-engine, Property 3: Field Reference Resolution**
   * **Validates: Requirements 2.6**
   *
   * Empty or invalid paths return undefined.
   */
  it('Property 3g: Empty or invalid paths return undefined', () => {
    fc.assert(
      fc.property(
        jsonObjectArb(1),
        fc.oneof(fc.constant(''), fc.constant(null as unknown as string), fc.constant(undefined as unknown as string)),
        (payload, path) => {
          const result = resolveFieldPath(payload, path);
          return result === undefined;
        }
      ),
      { numRuns: 100 }
    );
  });

  /**
   * **Feature: rule-engine, Property 3: Field Reference Resolution**
   * **Validates: Requirements 2.6**
   *
   * Array index access works correctly.
   */
  it('Property 3h: Array index access returns correct element', () => {
    fc.assert(
      fc.property(
        validPropertyNameArb,
        fc.array(primitiveValueArb, { minLength: 1, maxLength: 10 }),
        fc.nat(),
        (key, arr, indexSeed) => {
          const index = indexSeed % arr.length;
          const payload = { [key]: arr };
          const path = `${key}[${index}]`;
          
          const result = resolveFieldPath(payload, path);
          const expected = arr[index];
          
          // Handle NaN comparison
          if (typeof expected === 'number' && isNaN(expected)) {
            return typeof result === 'number' && isNaN(result);
          }
          
          return result === expected;
        }
      ),
      { numRuns: 100 }
    );
  });

  /**
   * **Feature: rule-engine, Property 3: Field Reference Resolution**
   * **Validates: Requirements 2.6**
   *
   * Out-of-bounds array access returns undefined.
   */
  it('Property 3i: Out-of-bounds array index returns undefined', () => {
    fc.assert(
      fc.property(
        validPropertyNameArb,
        fc.array(primitiveValueArb, { minLength: 1, maxLength: 5 }),
        (key, arr) => {
          const outOfBoundsIndex = arr.length + 10;
          const payload = { [key]: arr };
          const path = `${key}[${outOfBoundsIndex}]`;
          
          const result = resolveFieldPath(payload, path);
          return result === undefined;
        }
      ),
      { numRuns: 100 }
    );
  });
});
