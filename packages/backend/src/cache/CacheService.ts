import { RuleConfiguration } from '@rule-engine/shared';

/**
 * Cache entry with data and timestamp for TTL tracking
 */
interface CacheEntry<T> {
  data: T;
  timestamp: number;
}

/**
 * In-memory cache service for rule configurations
 * Implements TTL-based expiration to ensure cache freshness
 * 
 * Requirements: 6.1, 6.2, 6.3, 6.4
 */
export class CacheService {
  private cache: Map<string, CacheEntry<RuleConfiguration>> = new Map();
  private ttlMs: number;

  /**
   * Creates a new CacheService instance
   * @param ttlMs Time-to-live in milliseconds (default: 5 minutes)
   */
  constructor(ttlMs: number = 5 * 60 * 1000) {
    this.ttlMs = ttlMs;
  }

  /**
   * Retrieves a configuration from cache if it exists and hasn't expired
   * Requirements: 6.1 - Check cache before querying database
   * 
   * @param key The cache key (typically rule configuration ID)
   * @returns The cached configuration or null if not found/expired
   */
  get(key: string): RuleConfiguration | null {
    const entry = this.cache.get(key);
    
    if (!entry) {
      return null;
    }

    // Check if entry has expired
    if (Date.now() - entry.timestamp > this.ttlMs) {
      this.cache.delete(key);
      return null;
    }

    return entry.data;
  }

  /**
   * Stores a configuration in the cache with current timestamp
   * Requirements: 6.2 - Populate cache after fetching from database
   * 
   * @param key The cache key (typically rule configuration ID)
   * @param data The rule configuration to cache
   */
  set(key: string, data: RuleConfiguration): void {
    this.cache.set(key, {
      data,
      timestamp: Date.now(),
    });
  }

  /**
   * Removes a configuration from the cache
   * Requirements: 6.3, 6.4 - Invalidate cache when configuration is updated
   * 
   * @param key The cache key to invalidate
   */
  invalidate(key: string): void {
    this.cache.delete(key);
  }

  /**
   * Clears all entries from the cache
   * Useful for testing or complete cache reset
   */
  clear(): void {
    this.cache.clear();
  }

  /**
   * Returns the current number of entries in the cache
   * Useful for monitoring and testing
   */
  size(): number {
    return this.cache.size;
  }

  /**
   * Checks if a key exists in the cache (regardless of expiration)
   * Note: This does NOT check TTL - use get() for TTL-aware access
   */
  has(key: string): boolean {
    return this.cache.has(key);
  }

  /**
   * Gets the configured TTL in milliseconds
   */
  getTtlMs(): number {
    return this.ttlMs;
  }
}
