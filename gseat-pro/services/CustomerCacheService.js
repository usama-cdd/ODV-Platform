/**
 * Customer Lookup Cache Service
 * Caches customer lookups by license plate for 5 minutes
 *
 * ⚡ OPTIMIZATION: Reduces repeated customer lookups from 500ms-2s to instant cache hit
 * Impact: When valets create multiple tickets at same location, 2nd-5th tickets skip DB lookup
 *
 * Example: Valet creates 5 tickets
 * - Ticket 1: Miss (500ms lookup) + cache
 * - Ticket 2-5: Hits (instant, <1ms)
 * Total savings: ~2 seconds per service
 */

import logger from '../utils/logger/LoggerService.js';

class CustomerCacheService {
  constructor() {
    // Cache structure: { licensePlate: { data, timestamp } }
    this.cache = {};
    this.TTL = 5 * 60 * 1000; // 5 minutes in milliseconds
  }

  /**
   * Get customer from cache or execute lookup
   * @param {string} licensePlate - License plate to lookup
   * @param {Function} lookupFn - Async function to call if cache miss
   * @returns {Promise<Object|null>} - Customer data or null
   */
  async get(licensePlate, lookupFn) {
    if (!licensePlate) return null;

    const normalizedPlate = licensePlate.replace(/\s+/g, '').toUpperCase();
    const cacheEntry = this.cache[normalizedPlate];
    const now = Date.now();

    // Cache hit - entry exists and not expired
    if (cacheEntry && (now - cacheEntry.timestamp) < this.TTL) {
      logger.debug(`💾 Customer lookup CACHE HIT: ${normalizedPlate}`);
      return cacheEntry.data;
    }

    // Cache miss or expired - fetch from DB
    logger.debug(`💾 Customer lookup CACHE MISS: ${normalizedPlate} (will store for 5 min)`);
    try {
      const result = await lookupFn(normalizedPlate);

      // Store in cache (even if null - prevents repeated failed lookups)
      this.cache[normalizedPlate] = {
        data: result,
        timestamp: now,
      };

      logger.debug(`💾 Cached customer lookup for ${normalizedPlate}`);
      return result;
    } catch (error) {
      logger.error('Error in customer lookup:', error);
      return null;
    }
  }

  /**
   * Clear entire cache (for testing or manual reset)
   */
  clearAll() {
    const size = Object.keys(this.cache).length;
    this.cache = {};
    logger.info(`💾 Cleared customer cache (${size} entries)`);
  }

  /**
   * Clear single entry
   */
  clear(licensePlate) {
    const normalizedPlate = licensePlate.replace(/\s+/g, '').toUpperCase();
    delete this.cache[normalizedPlate];
    logger.debug(`💾 Cleared cache for ${normalizedPlate}`);
  }

  /**
   * Get cache statistics
   */
  getStats() {
    const entries = Object.keys(this.cache).length;
    const now = Date.now();
    let expired = 0;
    let active = 0;

    Object.values(this.cache).forEach(entry => {
      if ((now - entry.timestamp) >= this.TTL) {
        expired++;
      } else {
        active++;
      }
    });

    return { total: entries, active, expired };
  }

  /**
   * Clean up expired entries (run periodically)
   */
  cleanup() {
    const now = Date.now();
    let cleaned = 0;

    Object.entries(this.cache).forEach(([plate, entry]) => {
      if ((now - entry.timestamp) >= this.TTL) {
        delete this.cache[plate];
        cleaned++;
      }
    });

    if (cleaned > 0) {
      logger.debug(`💾 Customer cache cleanup: removed ${cleaned} expired entries`);
    }

    return cleaned;
  }
}

// Export singleton instance
const customerCache = new CustomerCacheService();

// Auto-cleanup every minute
setInterval(() => {
  customerCache.cleanup();
}, 60000);

export default customerCache;
