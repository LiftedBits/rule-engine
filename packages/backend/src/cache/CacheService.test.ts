import { CacheService } from './CacheService';
import { RuleConfiguration } from '@rule-engine/shared';

describe('CacheService', () => {
  let cacheService: CacheService;

  // Helper to create a mock RuleConfiguration
  const createMockConfig = (id: string): RuleConfiguration => ({
    id,
    name: `Rule ${id}`,
    version: 1,
    rootNodeId: 'root',
    nodes: {},
    schemas: {},
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  });

  beforeEach(() => {
    cacheService = new CacheService();
  });

  describe('constructor', () => {
    it('should use default TTL of 5 minutes', () => {
      expect(cacheService.getTtlMs()).toBe(5 * 60 * 1000);
    });

    it('should accept custom TTL', () => {
      const customTtl = 10 * 60 * 1000; // 10 minutes
      const customCache = new CacheService(customTtl);
      expect(customCache.getTtlMs()).toBe(customTtl);
    });
  });

  describe('set and get', () => {
    it('should store and retrieve a configuration', () => {
      const config = createMockConfig('rule-1');
      cacheService.set('rule-1', config);
      
      const retrieved = cacheService.get('rule-1');
      expect(retrieved).toEqual(config);
    });

    it('should return null for non-existent key', () => {
      const result = cacheService.get('non-existent');
      expect(result).toBeNull();
    });

    it('should overwrite existing entry with same key', () => {
      const config1 = createMockConfig('rule-1');
      const config2 = { ...createMockConfig('rule-1'), name: 'Updated Rule' };
      
      cacheService.set('rule-1', config1);
      cacheService.set('rule-1', config2);
      
      const retrieved = cacheService.get('rule-1');
      expect(retrieved?.name).toBe('Updated Rule');
    });
  });

  describe('TTL expiration', () => {
    it('should return null for expired entries', () => {
      // Use a very short TTL for testing
      const shortTtlCache = new CacheService(50); // 50ms TTL
      const config = createMockConfig('rule-1');
      
      shortTtlCache.set('rule-1', config);
      
      // Entry should be available immediately
      expect(shortTtlCache.get('rule-1')).toEqual(config);
      
      // Wait for TTL to expire
      return new Promise<void>((resolve) => {
        setTimeout(() => {
          expect(shortTtlCache.get('rule-1')).toBeNull();
          resolve();
        }, 60);
      });
    });

    it('should remove expired entry from cache on get', () => {
      const shortTtlCache = new CacheService(50);
      const config = createMockConfig('rule-1');
      
      shortTtlCache.set('rule-1', config);
      
      return new Promise<void>((resolve) => {
        setTimeout(() => {
          // Get should return null and remove the entry
          shortTtlCache.get('rule-1');
          // has() checks raw existence, should be false after cleanup
          expect(shortTtlCache.has('rule-1')).toBe(false);
          resolve();
        }, 60);
      });
    });
  });

  describe('invalidate', () => {
    it('should remove entry from cache', () => {
      const config = createMockConfig('rule-1');
      cacheService.set('rule-1', config);
      
      expect(cacheService.get('rule-1')).toEqual(config);
      
      cacheService.invalidate('rule-1');
      
      expect(cacheService.get('rule-1')).toBeNull();
    });

    it('should not throw when invalidating non-existent key', () => {
      expect(() => cacheService.invalidate('non-existent')).not.toThrow();
    });
  });

  describe('clear', () => {
    it('should remove all entries from cache', () => {
      cacheService.set('rule-1', createMockConfig('rule-1'));
      cacheService.set('rule-2', createMockConfig('rule-2'));
      cacheService.set('rule-3', createMockConfig('rule-3'));
      
      expect(cacheService.size()).toBe(3);
      
      cacheService.clear();
      
      expect(cacheService.size()).toBe(0);
      expect(cacheService.get('rule-1')).toBeNull();
      expect(cacheService.get('rule-2')).toBeNull();
      expect(cacheService.get('rule-3')).toBeNull();
    });
  });

  describe('size', () => {
    it('should return 0 for empty cache', () => {
      expect(cacheService.size()).toBe(0);
    });

    it('should return correct count of entries', () => {
      cacheService.set('rule-1', createMockConfig('rule-1'));
      expect(cacheService.size()).toBe(1);
      
      cacheService.set('rule-2', createMockConfig('rule-2'));
      expect(cacheService.size()).toBe(2);
    });
  });

  describe('has', () => {
    it('should return true for existing key', () => {
      cacheService.set('rule-1', createMockConfig('rule-1'));
      expect(cacheService.has('rule-1')).toBe(true);
    });

    it('should return false for non-existent key', () => {
      expect(cacheService.has('non-existent')).toBe(false);
    });
  });
});
