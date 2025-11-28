/**
 * Property-based tests for cache consistency
 * **Feature: rule-engine, Property 13: Cache Consistency**
 * **Validates: Requirements 6.1, 6.2, 6.3, 6.4**
 */

import * as fc from 'fast-check';
import { CacheService } from './CacheService';
import { RuleConfiguration, Schema, TreeNode, FieldDefinition } from '@rule-engine/shared';

// ============================================
// Arbitraries for generating valid types
// ============================================

const simpleFieldTypeArb = fc.constantFrom('string', 'number', 'boolean') as fc.Arbitrary<FieldDefinition['type']>;

const fieldDefinitionArb: fc.Arbitrary<FieldDefinition> = fc.record({
  name: fc.string({ minLength: 1, maxLength: 20 }).filter(s => /^[a-zA-Z_][a-zA-Z0-9_]*$/.test(s)),
  type: simpleFieldTypeArb,
  required: fc.option(fc.boolean(), { nil: undefined }),
});

const schemaArb: fc.Arbitrary<Schema> = fc.record({
  id: fc.uuid(),
  name: fc.string({ minLength: 1, maxLength: 50 }),
  fields: fc.array(fieldDefinitionArb, { minLength: 1, maxLength: 3 }),
});

const treeNodeArb: fc.Arbitrary<TreeNode> = fc.record({
  id: fc.uuid(),
  type: fc.constant('terminal' as const),
});

const ruleConfigurationArb: fc.Arbitrary<RuleConfiguration> = fc
  .tuple(
    fc.uuid(),
    fc.string({ minLength: 1, maxLength: 50 }),
    fc.nat({ max: 1000 }),
    fc.array(treeNodeArb, { minLength: 1, maxLength: 3 }),
    fc.array(schemaArb, { minLength: 1, maxLength: 2 }),
    fc.date(),
    fc.date()
  )
  .map(([id, name, version, nodesList, schemasList, createdAt, updatedAt]) => {
    const nodes: Record<string, TreeNode> = {};
    nodesList.forEach((node) => {
      nodes[node.id] = node;
    });

    const schemas: Record<string, Schema> = {};
    schemasList.forEach((schema) => {
      schemas[schema.id] = schema;
    });

    const rootNodeId = nodesList[0].id;

    return {
      id,
      name,
      version,
      rootNodeId,
      nodes,
      schemas,
      createdAt: createdAt.toISOString(),
      updatedAt: updatedAt.toISOString(),
    };
  });

// Generate a unique cache key
const cacheKeyArb = fc.uuid();

// ============================================
// Helper for deep equality comparison
// ============================================

function deepEqual(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (a === null || b === null) return a === b;
  if (typeof a !== typeof b) return false;
  if (typeof a !== 'object') return a === b;

  if (Array.isArray(a) && Array.isArray(b)) {
    if (a.length !== b.length) return false;
    return a.every((item, index) => deepEqual(item, b[index]));
  }

  if (Array.isArray(a) || Array.isArray(b)) return false;

  const aObj = a as Record<string, unknown>;
  const bObj = b as Record<string, unknown>;
  const aKeys = Object.keys(aObj).filter(k => aObj[k] !== undefined);
  const bKeys = Object.keys(bObj).filter(k => bObj[k] !== undefined);

  if (aKeys.length !== bKeys.length) return false;

  return aKeys.every((key) => deepEqual(aObj[key], bObj[key]));
}

// ============================================
// Property Tests
// ============================================

describe('Cache Consistency Properties', () => {
  /**
   * **Feature: rule-engine, Property 13: Cache Consistency**
   * **Validates: Requirements 6.1, 6.2, 6.3, 6.4**
   *
   * For any rule configuration:
   * - A cache hit SHALL return the cached configuration without database access
   * - A cache miss SHALL fetch from database and populate cache
   * - An update SHALL invalidate the cache entry
   */

  describe('Property 13: Cache Consistency', () => {
    /**
     * Property 13a: Cache hit returns exact cached data
     * Requirement 6.1: Check cache before querying database
     * 
     * For any configuration stored in cache, retrieving it SHALL return
     * the exact same configuration that was stored.
     */
    it('cache hit returns exact cached configuration', () => {
      fc.assert(
        fc.property(cacheKeyArb, ruleConfigurationArb, (key, config) => {
          const cache = new CacheService();
          
          // Store configuration in cache
          cache.set(key, config);
          
          // Retrieve from cache (cache hit)
          const retrieved = cache.get(key);
          
          // Should return the exact same configuration
          return retrieved !== null && deepEqual(config, retrieved);
        }),
        { numRuns: 100 }
      );
    });

    /**
     * Property 13b: Cache miss returns null
     * Requirement 6.2: Fetch from database when not in cache
     * 
     * For any key not in cache, get SHALL return null, indicating
     * the caller should fetch from database.
     */
    it('cache miss returns null for non-existent keys', () => {
      fc.assert(
        fc.property(cacheKeyArb, (key) => {
          const cache = new CacheService();
          
          // Cache is empty, so any key should miss
          const result = cache.get(key);
          
          return result === null;
        }),
        { numRuns: 100 }
      );
    });

    /**
     * Property 13c: Invalidation removes entry
     * Requirement 6.3: Invalidate cache when configuration is updated
     * 
     * For any configuration in cache, after invalidation, get SHALL
     * return null for that key.
     */
    it('invalidation removes entry from cache', () => {
      fc.assert(
        fc.property(cacheKeyArb, ruleConfigurationArb, (key, config) => {
          const cache = new CacheService();
          
          // Store configuration
          cache.set(key, config);
          
          // Verify it's in cache
          const beforeInvalidate = cache.get(key);
          if (beforeInvalidate === null) return false;
          
          // Invalidate the entry
          cache.invalidate(key);
          
          // Should now return null (cache miss)
          const afterInvalidate = cache.get(key);
          
          return afterInvalidate === null;
        }),
        { numRuns: 100 }
      );
    });

    /**
     * Property 13d: Updated configuration replaces old
     * Requirement 6.4: Fetch updated configuration on next execution
     * 
     * For any two configurations with the same key, setting the second
     * SHALL replace the first, and get SHALL return the new configuration.
     */
    it('setting new configuration replaces old one', () => {
      fc.assert(
        fc.property(
          cacheKeyArb,
          ruleConfigurationArb,
          ruleConfigurationArb,
          (key, config1, config2) => {
            const cache = new CacheService();
            
            // Store first configuration
            cache.set(key, config1);
            
            // Store second configuration with same key
            cache.set(key, config2);
            
            // Should return the second configuration
            const retrieved = cache.get(key);
            
            return retrieved !== null && deepEqual(config2, retrieved);
          }
        ),
        { numRuns: 100 }
      );
    });

    /**
     * Property 13e: TTL expiration causes cache miss
     * 
     * For any configuration stored in cache, after TTL expires,
     * get SHALL return null (simulating need to fetch from database).
     */
    it('expired entries return null', async () => {
      // Use a very short TTL for testing
      const shortTtl = 10; // 10ms
      
      await fc.assert(
        fc.asyncProperty(cacheKeyArb, ruleConfigurationArb, async (key, config) => {
          const cache = new CacheService(shortTtl);
          
          // Store configuration
          cache.set(key, config);
          
          // Verify it's in cache immediately
          const immediate = cache.get(key);
          if (immediate === null) return false;
          
          // Wait for TTL to expire
          await new Promise(resolve => setTimeout(resolve, shortTtl + 5));
          
          // Should now return null (expired)
          const afterExpiry = cache.get(key);
          
          return afterExpiry === null;
        }),
        { numRuns: 20 } // Fewer runs due to async nature
      );
    });

    /**
     * Property 13f: Invalidation of non-existent key is safe
     * 
     * Invalidating a key that doesn't exist SHALL not throw and
     * SHALL not affect other entries.
     */
    it('invalidating non-existent key does not affect other entries', () => {
      fc.assert(
        fc.property(
          cacheKeyArb,
          cacheKeyArb,
          ruleConfigurationArb,
          (existingKey, nonExistentKey, config) => {
            // Ensure keys are different
            if (existingKey === nonExistentKey) return true;
            
            const cache = new CacheService();
            
            // Store configuration with existing key
            cache.set(existingKey, config);
            
            // Invalidate a different key that doesn't exist
            cache.invalidate(nonExistentKey);
            
            // Original entry should still be accessible
            const retrieved = cache.get(existingKey);
            
            return retrieved !== null && deepEqual(config, retrieved);
          }
        ),
        { numRuns: 100 }
      );
    });

    /**
     * Property 13g: Multiple entries are independent
     * 
     * For any set of configurations with different keys, each entry
     * SHALL be independently accessible and invalidatable.
     */
    it('multiple entries are independent', () => {
      fc.assert(
        fc.property(
          fc.array(fc.tuple(cacheKeyArb, ruleConfigurationArb), { minLength: 2, maxLength: 5 }),
          (entries) => {
            // Ensure all keys are unique
            const keys = entries.map(([k]) => k);
            if (new Set(keys).size !== keys.length) return true;
            
            const cache = new CacheService();
            
            // Store all configurations
            entries.forEach(([key, config]) => {
              cache.set(key, config);
            });
            
            // Verify all can be retrieved
            const allRetrievable = entries.every(([key, config]) => {
              const retrieved = cache.get(key);
              return retrieved !== null && deepEqual(config, retrieved);
            });
            
            if (!allRetrievable) return false;
            
            // Invalidate first entry
            cache.invalidate(entries[0][0]);
            
            // First should be null, others should still be accessible
            const firstIsNull = cache.get(entries[0][0]) === null;
            const othersAccessible = entries.slice(1).every(([key, config]) => {
              const retrieved = cache.get(key);
              return retrieved !== null && deepEqual(config, retrieved);
            });
            
            return firstIsNull && othersAccessible;
          }
        ),
        { numRuns: 100 }
      );
    });
  });
});
