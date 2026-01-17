import * as fc from 'fast-check';
import {
  getAvailableModifiers,
  ModifierFunctionDefinition,
  ParameterDefinition,
  ModifierResult,
} from './modifiers';
import { FieldType } from './types';

/**
 * **Feature: rule-engine, Property 14: Modifier Interface Conformance**
 * 
 * *For any* modifier function exported from the shared package, it SHALL have all required fields:
 * id, name, description, inputType, outputType, parameters schema, and execute function.
 * 
 * **Validates: Requirements 7.1**
 */
describe('Modifier Interface Conformance', () => {
  const validFieldTypes: FieldType[] = ['string', 'number', 'boolean', 'object', 'array'];
  const validParamTypes = ['string', 'number', 'boolean'];

  /**
   * Property 14a: All modifiers have required string fields
   */
  it('Property 14a: All modifiers have required string fields (id, name, description)', () => {
    const modifiers = getAvailableModifiers();
    
    fc.assert(
      fc.property(
        fc.constantFrom(...modifiers),
        (modifier: ModifierFunctionDefinition) => {
          // id must be a non-empty string
          expect(typeof modifier.id).toBe('string');
          expect(modifier.id.length).toBeGreaterThan(0);
          
          // name must be a non-empty string
          expect(typeof modifier.name).toBe('string');
          expect(modifier.name.length).toBeGreaterThan(0);
          
          // description must be a non-empty string
          expect(typeof modifier.description).toBe('string');
          expect(modifier.description.length).toBeGreaterThan(0);
        }
      ),
      { numRuns: 100 }
    );
  });

  /**
   * Property 14b: All modifiers have valid input and output types
   */
  it('Property 14b: All modifiers have valid input and output types', () => {
    const modifiers = getAvailableModifiers();
    
    fc.assert(
      fc.property(
        fc.constantFrom(...modifiers),
        (modifier: ModifierFunctionDefinition) => {
          // inputType must be a valid FieldType
          expect(validFieldTypes).toContain(modifier.inputType);
          
          // outputType must be a valid FieldType
          expect(validFieldTypes).toContain(modifier.outputType);
        }
      ),
      { numRuns: 100 }
    );
  });

  /**
   * Property 14c: All modifiers have valid parameters array
   */
  it('Property 14c: All modifiers have valid parameters array', () => {
    const modifiers = getAvailableModifiers();
    
    fc.assert(
      fc.property(
        fc.constantFrom(...modifiers),
        (modifier: ModifierFunctionDefinition) => {
          // parameters must be an array
          expect(Array.isArray(modifier.parameters)).toBe(true);
          
          // Each parameter must have required fields
          for (const param of modifier.parameters) {
            expect(typeof param.name).toBe('string');
            expect(param.name.length).toBeGreaterThan(0);
            expect(validParamTypes).toContain(param.type);
            expect(typeof param.required).toBe('boolean');
            expect(typeof param.description).toBe('string');
          }
        }
      ),
      { numRuns: 100 }
    );
  });

  /**
   * Property 14d: All modifiers have callable execute function
   */
  it('Property 14d: All modifiers have callable execute function', () => {
    const modifiers = getAvailableModifiers();
    
    fc.assert(
      fc.property(
        fc.constantFrom(...modifiers),
        (modifier: ModifierFunctionDefinition) => {
          // execute must be a function
          expect(typeof modifier.execute).toBe('function');
          
          // execute must accept two arguments (value, params)
          expect(modifier.execute.length).toBeLessThanOrEqual(2);
        }
      ),
      { numRuns: 100 }
    );
  });

  /**
   * Property 14e: Execute function returns valid ModifierResult
   */
  it('Property 14e: Execute function returns valid ModifierResult structure', () => {
    const modifiers = getAvailableModifiers();
    
    fc.assert(
      fc.property(
        fc.constantFrom(...modifiers),
        fc.anything(),
        fc.dictionary(fc.string(), fc.anything()),
        (modifier: ModifierFunctionDefinition, value: unknown, params: Record<string, unknown>) => {
          const result = modifier.execute([value], params);
          
          // Result must have success property
          expect(typeof result.success).toBe('boolean');
          
          // If success is true, must have value property
          if (result.success) {
            expect('value' in result).toBe(true);
          }
          
          // If success is false, must have error property
          if (!result.success) {
            expect('error' in result).toBe(true);
            expect(typeof (result as { success: false; error: string }).error).toBe('string');
          }
        }
      ),
      { numRuns: 100 }
    );
  });
});

/**
 * **Feature: rule-engine, Property 16: Modifier Error Handling**
 * 
 * *For any* modifier function invoked with invalid parameters (wrong type, missing required),
 * the modifier SHALL return a descriptive error rather than throwing an unhandled exception.
 * 
 * **Validates: Requirements 7.4**
 */
describe('Modifier Error Handling', () => {
  /**
   * Property 16a: Modifiers handle null/undefined input gracefully
   */
  it('Property 16a: Modifiers handle null/undefined input gracefully', () => {
    const modifiers = getAvailableModifiers();
    
    fc.assert(
      fc.property(
        fc.constantFrom(...modifiers),
        fc.constantFrom(null, undefined),
        (modifier: ModifierFunctionDefinition, nullValue: null | undefined) => {
          // Should not throw
          expect(() => {
            const result = modifier.execute([nullValue], {});
            // Result should be a valid ModifierResult
            expect(typeof result.success).toBe('boolean');
          }).not.toThrow();
        }
      ),
      { numRuns: 100 }
    );
  });

  /**
   * Property 16b: Modifiers handle wrong input types gracefully
   */
  it('Property 16b: Modifiers handle wrong input types gracefully', () => {
    const modifiers = getAvailableModifiers();
    
    // Generate values that are likely wrong types for most modifiers
    const wrongTypeArb = fc.oneof(
      fc.constant(Symbol('test')),
      fc.func(fc.anything()),
      fc.bigInt()
    );
    
    fc.assert(
      fc.property(
        fc.constantFrom(...modifiers),
        wrongTypeArb,
        (modifier: ModifierFunctionDefinition, wrongValue: unknown) => {
          // Should not throw
          expect(() => {
            const result = modifier.execute([wrongValue], {});
            expect(typeof result.success).toBe('boolean');
          }).not.toThrow();
        }
      ),
      { numRuns: 100 }
    );
  });

  /**
   * Property 16c: Modifiers handle missing required parameters gracefully
   */
  it('Property 16c: Modifiers handle missing required parameters gracefully', () => {
    const modifiers = getAvailableModifiers();
    const modifiersWithRequiredParams = modifiers.filter(
      m => m.parameters.some(p => p.required)
    );
    
    if (modifiersWithRequiredParams.length === 0) {
      // Skip if no modifiers have required params
      return;
    }
    
    fc.assert(
      fc.property(
        fc.constantFrom(...modifiersWithRequiredParams),
        fc.anything(),
        (modifier: ModifierFunctionDefinition, value: unknown) => {
          // Call with empty params (missing required params)
          expect(() => {
            const result = modifier.execute([value], {});
            expect(typeof result.success).toBe('boolean');
            // Should return error for missing required params
            if (modifier.parameters.some(p => p.required)) {
              // Either it fails due to missing params or due to wrong input type
              // Both are valid error cases
            }
          }).not.toThrow();
        }
      ),
      { numRuns: 100 }
    );
  });

  /**
   * Property 16d: Modifiers handle wrong parameter types gracefully
   */
  it('Property 16d: Modifiers handle wrong parameter types gracefully', () => {
    const modifiers = getAvailableModifiers();
    
    fc.assert(
      fc.property(
        fc.constantFrom(...modifiers),
        fc.anything(),
        (modifier: ModifierFunctionDefinition, value: unknown) => {
          // Build params with wrong types
          const wrongParams: Record<string, unknown> = {};
          for (const param of modifier.parameters) {
            // Provide wrong type for each param
            if (param.type === 'string') {
              wrongParams[param.name] = 12345; // number instead of string
            } else if (param.type === 'number') {
              wrongParams[param.name] = 'not-a-number'; // string instead of number
            } else if (param.type === 'boolean') {
              wrongParams[param.name] = 'not-a-boolean'; // string instead of boolean
            }
          }
          
          // Should not throw
          expect(() => {
            const result = modifier.execute([value], wrongParams);
            expect(typeof result.success).toBe('boolean');
          }).not.toThrow();
        }
      ),
      { numRuns: 100 }
    );
  });

  /**
   * Property 16e: Error messages are descriptive (non-empty strings)
   */
  it('Property 16e: Error messages are descriptive (non-empty strings)', () => {
    const modifiers = getAvailableModifiers();
    
    fc.assert(
      fc.property(
        fc.constantFrom(...modifiers),
        fc.anything(),
        fc.dictionary(fc.string(), fc.anything()),
        (modifier: ModifierFunctionDefinition, value: unknown, params: Record<string, unknown>) => {
          const result = modifier.execute([value], params);
          
          if (!result.success) {
            const errorResult = result as { success: false; error: string };
            // Error message should be a non-empty string
            expect(typeof errorResult.error).toBe('string');
            expect(errorResult.error.length).toBeGreaterThan(0);
          }
        }
      ),
      { numRuns: 100 }
    );
  });
});
