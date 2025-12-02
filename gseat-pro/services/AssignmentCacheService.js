/**
 * Assignment Verification Cache Service
 * Caches active assignment checks for 5 minutes
 *
 * ⚡ OPTIMIZATION: Reduces GPS proximity checks from 500-2000ms to instant cache hit
 * Impact: Valets creating multiple tickets skip GPS check on tickets 2-5 within 5 min
 *
 * Safety: Cache stores successful verifications only
 * Location changes auto-invalidate cache (valet can manually clear if needed)
 *
 * Example: Valet checks in and creates 5 tickets
 * - Ticket 1: GPS check (500-2000ms) + cache
 * - Ticket 2-5: Cache hit (instant)
 * Total savings: 2-8 seconds per service
 */

import logger from '../utils/logger/LoggerService.js';

class AssignmentCacheService {
  constructor() {
    // Cache structure: { key: { result, timestamp } }
    // key format: "valetId:locationId"
    this.cache = {};
    this.TTL = 5 * 60 * 1000; // 5 minutes
  }

  /**
   * Generate cache key from valet and location
   */
  _getKey(valetId, locationId) {
    return `${valetId}:${locationId}`;
  }

  /**
   * Get assignment verification from cache or execute check
   * @param {string} valetId - Valet ID
   * @param {string} locationId - Location ID
   * @param {Function} checkFn - Async function to call if cache miss
   * @returns {Promise<Object>} - Assignment result
   */
  async get(valetId, locationId, checkFn) {
    if (!valetId || !locationId) {
      logger.warn('AssignmentCache: Missing valetId or locationId');
      return null;
    }

    const key = this._getKey(valetId, locationId);
    const cacheEntry = this.cache[key];
    const now = Date.now();

    // Cache hit - entry exists and not expired
    if (cacheEntry && (now - cacheEntry.timestamp) < this.TTL) {
      logger.debug(`⏱️ Assignment check CACHE HIT: ${key} (age: ${Math.round((now - cacheEntry.timestamp) / 1000)}s)`);
      return cacheEntry.result;
    }

    // Cache miss or expired - execute verification
    logger.debug(`⏱️ Assignment check CACHE MISS: ${key} (GPS check required)`);
    try {
      const result = await checkFn(valetId, locationId);

      // Only cache successful results
      if (result && result.success) {
        this.cache[key] = {
          result,
          timestamp: now,
        };
        logger.debug(`⏱️ Cached successful assignment check for ${key}`);
      }

      return result;
    } catch (error) {
      logger.error('Error in assignment verification:', error);
      return { success: false, error: error.message };
    }
  }

  /**
   * Invalidate assignment cache for specific location
   * Call this when valet switches locations
   */
  invalidateLocation(locationId) {
    let count = 0;
    Object.keys(this.cache).forEach(key => {
      if (key.endsWith(`:${locationId}`)) {
        delete this.cache[key];
        count++;
      }
    });

    if (count > 0) {
      logger.info(`⏱️ Invalidated ${count} assignment cache entries for location ${locationId}`);
    }

    return count;
  }

  /**
   * Invalidate cache for specific valet
   */
  invalidateValet(valetId) {
    let count = 0;
    Object.keys(this.cache).forEach(key => {
      if (key.startsWith(`${valetId}:`)) {
        delete this.cache[key];
        count++;
      }
    });

    if (count > 0) {
      logger.info(`⏱️ Invalidated ${count} assignment cache entries for valet ${valetId}`);
    }

    return count;
  }

  /**
   * Clear entire cache
   */
  clearAll() {
    const size = Object.keys(this.cache).length;
    this.cache = {};
    logger.info(`⏱️ Cleared assignment cache (${size} entries)`);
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
   * Clean up expired entries
   */
  cleanup() {
    const now = Date.now();
    let cleaned = 0;

    Object.entries(this.cache).forEach(([key, entry]) => {
      if ((now - entry.timestamp) >= this.TTL) {
        delete this.cache[key];
        cleaned++;
      }
    });

    if (cleaned > 0) {
      logger.debug(`⏱️ Assignment cache cleanup: removed ${cleaned} expired entries`);
    }

    return cleaned;
  }
}

// Export singleton instance
const assignmentCache = new AssignmentCacheService();

// Auto-cleanup every minute
setInterval(() => {
  assignmentCache.cleanup();
}, 60000);

export default assignmentCache;
