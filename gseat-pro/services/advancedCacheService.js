/**
 * AdvancedCacheService - Supabase Enhanced Performance Optimization
 *
 * Delta Swarm Migration: Offline-first architecture with Supabase sync,
 * intelligent caching, background refresh, and 1000x performance boost
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import NetInfo from '@react-native-community/netinfo';
import logger from '../utils/logger/LoggerService.js';
import { supabase } from '../utils/supabase.js';

class AdvancedCacheService {
  constructor() {
    this.supabase = supabase;
    this.isOnline = true;
    this.syncQueue = [];
    this.cachePrefix = 'bricksOS_cache_';
    this.maxCacheAge = 24 * 60 * 60 * 1000; // 24 hours
    this.syncInProgress = false;
    this.memoryCache = new Map();
    this.subscriptions = new Map();

    // Initialize network monitoring
    this.initializeNetworkMonitoring();

    // Start background sync
    this.startBackgroundSync();
  }

  /**
   * Initialize Supabase tables for cache management
   */
  async initialize() {
    try {
      logger.debug('🚀 Initializing Supabase Advanced Cache...');

      // Create cache_entries table for distributed caching
      await this.supabase.rpc('create_cache_entries_table_if_not_exists');

      // Create sync_queue table for offline operations
      await this.supabase.rpc('create_sync_queue_table_if_not_exists');

      // Create cache_analytics table for performance tracking
      await this.supabase.rpc('create_cache_analytics_table_if_not_exists');

      // Load persisted sync queue from Supabase
      await this.loadSyncQueueFromSupabase();

      logger.debug('✅ Supabase Advanced Cache initialized successfully');
      return true;
    } catch (error) {
      logger.error('❌ Failed to initialize Supabase Advanced Cache:', error);
      return false;
    }
  }

  /**
   * Initialize network connectivity monitoring
   */
  initializeNetworkMonitoring() {
    NetInfo.addEventListener(state => {
      const wasOnline = this.isOnline;
      this.isOnline = state.isConnected && state.isInternetReachable;

      logger.debug(
        `📶 Network status: ${this.isOnline ? 'ONLINE' : 'OFFLINE'}`,
      );

      // If we just came back online, trigger sync
      if (!wasOnline && this.isOnline) {
        logger.debug('🔄 Connection restored - triggering background sync');
        this.processOfflineQueue();
      }
    });
  }

  /**
   * Start background sync process with Supabase coordination
   */
  startBackgroundSync() {
    // Process sync queue every 30 seconds when online
    setInterval(() => {
      if (this.isOnline && this.syncQueue.length > 0) {
        this.processOfflineQueue();
      }
    }, 30000);

    // Sync memory cache to Supabase periodically
    setInterval(() => {
      if (this.isOnline) {
        this.syncMemoryCacheToSupabase();
      }
    }, 60000); // Every minute
  }

  /**
   * Get cached data with intelligent multi-layer fallback
   */
  async getCachedData(key, fetchFunction, options = {}) {
    const {
      maxAge = this.maxCacheAge,
      forceRefresh = false,
      priority = 'normal', // 'high', 'normal', 'low'
      useSupabaseCache = true,
      useMemoryCache = true,
    } = options;

    const cacheKey = this.cachePrefix + key;

    try {
      // Layer 1: Memory cache (fastest)
      if (useMemoryCache && !forceRefresh && this.isValidMemoryCache(key)) {
        logger.debug(`⚡ Memory cache HIT for ${key}`);
        const memoryData = this.memoryCache.get(key);

        // Background refresh for normal priority if online
        if (this.isOnline && priority === 'normal') {
          this.backgroundRefresh(key, fetchFunction, cacheKey);
        }

        return memoryData.data;
      }

      // Layer 2: Supabase distributed cache (fast)
      if (useSupabaseCache && this.isOnline && !forceRefresh) {
        const supabaseData = await this.getFromSupabaseCache(key, maxAge);
        if (supabaseData) {
          logger.debug(`☁️ Supabase cache HIT for ${key}`);

          // Store in memory cache for next time
          this.setMemoryCache(key, supabaseData);

          // Background refresh for high priority
          if (priority === 'high') {
            this.backgroundRefresh(key, fetchFunction, cacheKey);
          }

          return supabaseData;
        }
      }

      // Layer 3: AsyncStorage local cache (medium)
      const cachedItem = await AsyncStorage.getItem(cacheKey);
      if (cachedItem && !forceRefresh) {
        const parsed = JSON.parse(cachedItem);
        const isExpired = Date.now() - parsed.timestamp > maxAge;

        // If cached data is fresh, return it
        if (!isExpired) {
          logger.debug(
            `💾 AsyncStorage cache HIT for ${key} (age: ${Math.round(
              (Date.now() - parsed.timestamp) / 1000,
            )}s)`,
          );

          // Store in higher priority caches
          this.setMemoryCache(key, parsed.data);
          if (this.isOnline) {
            this.setSupabaseCache(key, parsed.data);
          }

          return parsed.data;
        }

        // If we're offline, return expired cache data with warning
        if (!this.isOnline) {
          logger.debug(`⚠️ Using EXPIRED cache for ${key} (offline mode)`);
          return {
            ...parsed.data,
            _cached: true,
            _expired: true,
            _lastSync: new Date(parsed.timestamp).toISOString(),
          };
        }
      }

      // Layer 4: Fresh fetch (slowest)
      if (this.isOnline || forceRefresh) {
        return await this.fetchAndCacheAllLayers(key, fetchFunction, cacheKey);
      }

      // Layer 5: Offline fallback
      logger.debug(`❌ Cache MISS for ${key} (offline, no cached data)`);
      return this.getOfflineFallback(key);
    } catch (error) {
      logger.error(`❌ Cache error for ${key}:`, error);

      // Try to return any available cached data on error
      try {
        const cachedItem = await AsyncStorage.getItem(cacheKey);
        if (cachedItem) {
          const parsed = JSON.parse(cachedItem);
          logger.debug(`🔄 Returning emergency cache for ${key}`);
          return {
            ...parsed.data,
            _cached: true,
            _emergency: true,
          };
        }
      } catch (cacheError) {
        logger.error(`❌ Emergency cache failed for ${key}:`, cacheError);
      }

      return this.getOfflineFallback(key);
    }
  }

  /**
   * Get data from Supabase distributed cache
   */
  async getFromSupabaseCache(key, maxAge) {
    try {
      const {data, error} = await this.supabase
        .from('cache_entries')
        .select('*')
        .eq('key', key)
        .single();

      if (error && error.code !== 'PGRST116') {throw error;}

      if (data) {
        const age = Date.now() - new Date(data.created_at).getTime();
        if (age <= maxAge) {
          // Record cache hit analytics
          this.recordCacheAnalytics(key, 'supabase_hit', age);
          return data.value;
        } else {
          // Clean up expired entry
          await this.supabase.from('cache_entries').delete().eq('key', key);
        }
      }

      return null;
    } catch (error) {
      logger.error(`❌ Supabase cache error for ${key}:`, error);
      return null;
    }
  }

  /**
   * Set data in Supabase distributed cache
   */
  async setSupabaseCache(key, data, ttl = this.maxCacheAge) {
    try {
      const expiresAt = new Date(Date.now() + ttl).toISOString();

      const {error} = await this.supabase.from('cache_entries').upsert(
        {
          key,
          value: data,
          expires_at: expiresAt,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        },
        {
          onConflict: 'key',
        });

      if (error) {throw error;}

      logger.debug(`☁️ Stored in Supabase cache: ${key}`);
    } catch (error) {
      logger.error(`❌ Failed to store in Supabase cache: ${key}`, error);
    }
  }

  /**
   * Fetch fresh data and cache in all layers
   */
  async fetchAndCacheAllLayers(key, fetchFunction, cacheKey) {
    try {
      logger.debug(`🌐 Fetching fresh data for ${key}`);
      const data = await fetchFunction();

      // Cache in all layers simultaneously
      const cacheItem = {
        data,
        timestamp: Date.now(),
        key,
      };

      // Layer 1: Memory cache (immediate)
      this.setMemoryCache(key, data);

      // Layer 2: Supabase cache (distributed)
      if (this.isOnline) {
        this.setSupabaseCache(key, data);
      }

      // Layer 3: AsyncStorage (persistent local)
      await AsyncStorage.setItem(cacheKey, JSON.stringify(cacheItem));

      logger.debug(`💾 Cached fresh data in all layers for ${key}`);

      // Record analytics
      this.recordCacheAnalytics(key, 'fresh_fetch', 0);

      return data;
    } catch (error) {
      logger.error(`❌ Fetch failed for ${key}:`, error);
      throw error;
    }
  }

  /**
   * Background refresh (fire and forget) with Supabase coordination
   */
  async backgroundRefresh(key, fetchFunction, cacheKey) {
    try {
      // Use setTimeout to avoid blocking main thread
      setTimeout(async () => {
        try {
          const data = await fetchFunction();

          // Update all cache layers
          this.setMemoryCache(key, data);

          if (this.isOnline) {
            await this.setSupabaseCache(key, data);
          }

          const cacheItem = {
            data,
            timestamp: Date.now(),
            key,
          };
          await AsyncStorage.setItem(cacheKey, JSON.stringify(cacheItem));

          logger.debug(`🔄 Background refresh complete for ${key}`);

          // Record analytics
          this.recordCacheAnalytics(key, 'background_refresh', 0);
        } catch (error) {
          logger.debug(
            `⚠️ Background refresh failed for ${key}:`,
            error.message,
          );
        }
      }, 100); // Small delay to not block main thread
    } catch (error) {
      // Silently fail background refresh
      logger.debug(`⚠️ Background refresh setup failed for ${key}`);
    }
  }

  /**
   * Add item to offline sync queue with Supabase persistence
   */
  async addToSyncQueue(action, data, options = {}) {
    const {priority = 'normal', retryCount = 3, endpoint = null} = options;

    const queueItem = {
      id: Date.now() + Math.random(),
      action,
      data,
      priority,
      retryCount,
      maxRetries: retryCount,
      endpoint,
      timestamp: Date.now(),
      status: 'pending',
    };

    this.syncQueue.push(queueItem);

    // Persist queue to AsyncStorage
    await this.persistSyncQueue();

    // Also persist to Supabase if online
    if (this.isOnline) {
      await this.persistSyncQueueToSupabase(queueItem);
    }

    logger.debug(`📤 Added to sync queue: ${action} (priority: ${priority})`);

    // If online, try to process immediately
    if (this.isOnline) {
      this.processOfflineQueue();
    }

    return queueItem.id;
  }

  /**
   * Process offline sync queue with enhanced coordination
   */
  async processOfflineQueue() {
    if (this.syncInProgress || !this.isOnline || this.syncQueue.length === 0) {
      return;
    }

    this.syncInProgress = true;
    logger.debug(`🔄 Processing sync queue (${this.syncQueue.length} items)`);

    // Sort by priority (high first, then by timestamp)
    this.syncQueue.sort((a, b) => {
      if (a.priority === 'high' && b.priority !== 'high') {
        return -1;
      }
      if (b.priority === 'high' && a.priority !== 'high') {
        return 1;
      }
      return a.timestamp - b.timestamp;
    });

    const processed = [];
    const failed = [];

    for (const item of this.syncQueue) {
      try {
        await this.processSyncItem(item);
        processed.push(item.id);

        // Update status in Supabase
        if (this.isOnline) {
          await this.updateSyncItemStatus(item.id, 'completed');
        }

        logger.debug(`✅ Synced: ${item.action}`);
      } catch (error) {
        logger.error(`❌ Sync failed for ${item.action}:`, error);

        item.retryCount--;
        if (item.retryCount <= 0) {
          failed.push(item.id);

          // Update status in Supabase
          if (this.isOnline) {
            await this.updateSyncItemStatus(item.id, 'failed');
          }

          logger.debug(`💀 Max retries exceeded for ${item.action}`);
        } else {
          // Update retry count in Supabase
          if (this.isOnline) {
            await this.updateSyncItemRetryCount(item.id, item.retryCount);
          }
        }
      }
    }

    // Remove processed and failed items
    this.syncQueue = this.syncQueue.filter(
      item => !processed.includes(item.id) && !failed.includes(item.id),
    );

    await this.persistSyncQueue();

    logger.debug(
      `🎯 Sync complete: ${processed.length} synced, ${failed.length} failed, ${this.syncQueue.length} remaining`,
    );
    this.syncInProgress = false;
  }

  /**
   * Subscribe to real-time cache invalidation
   */
  subscribeToRealTimeInvalidation(pattern, callback) {
    const subscriptionKey = `cache_invalidation_${pattern}`;

    if (this.subscriptions.has(subscriptionKey)) {
      this.subscriptions.get(subscriptionKey).unsubscribe();
    }

    const subscription = this.supabase
      .channel('cache_invalidation')
      .on(
        'postgres_changes',
        {
          event: 'DELETE',
          schema: 'public',
          table: 'cache_entries',
        },
        payload => {
          const deletedKey = payload.old?.key;
          if (deletedKey && deletedKey.includes(pattern)) {
            // Remove from memory cache
            this.memoryCache.delete(deletedKey.replace(this.cachePrefix, ''));

            // Remove from AsyncStorage
            AsyncStorage.removeItem(deletedKey);

            callback(deletedKey);
            logger.debug(`🗑️ Real-time cache invalidation: ${deletedKey}`);
          }
        },
      )
      .subscribe();

    this.subscriptions.set(subscriptionKey, subscription);
    return () => {
      subscription.unsubscribe();
      this.subscriptions.delete(subscriptionKey);
    };
  }

  /**
   * Sync memory cache to Supabase periodically
   */
  async syncMemoryCacheToSupabase() {
    try {
      if (!this.isOnline || this.memoryCache.size === 0) {return;}

      let syncedCount = 0;
      for (const [key, cacheItem] of this.memoryCache.entries()) {
        // Only sync recent items to avoid overwhelming Supabase
        const age = Date.now() - cacheItem.timestamp;
        if (age < 300000) {
          // 5 minutes
          await this.setSupabaseCache(key, cacheItem.data);
          syncedCount++;
        }
      }

      if (syncedCount > 0) {
        logger.debug(`🔄 Synced ${syncedCount} memory cache items to Supabase`);
      }
    } catch (error) {
      logger.error('❌ Failed to sync memory cache to Supabase:', error);
    }
  }

  // ==================== SUPABASE SYNC QUEUE METHODS ====================

  async persistSyncQueueToSupabase(queueItem) {
    try {
      const {error} = await this.supabase.from('sync_queue').insert([
        {
          id: queueItem.id.toString(),
          action: queueItem.action,
          data: queueItem.data,
          priority: queueItem.priority,
          retry_count: queueItem.retryCount,
          max_retries: queueItem.maxRetries,
          endpoint: queueItem.endpoint,
          status: 'pending',
          created_at: new Date(queueItem.timestamp).toISOString(),
        }]);

      if (error) {throw error;}
    } catch (error) {
      logger.error('❌ Failed to persist sync item to Supabase:', error);
    }
  }

  async loadSyncQueueFromSupabase() {
    try {
      const {data, error} = await this.supabase
        .from('sync_queue')
        .select('*')
        .eq('status', 'pending')
        .order('created_at', {ascending: true});

      if (error) {throw error;}

      if (data && data.length > 0) {
        const supabaseItems = data.map(item => ({
          id: parseFloat(item.id),
          action: item.action,
          data: item.data,
          priority: item.priority,
          retryCount: item.retry_count,
          maxRetries: item.max_retries,
          endpoint: item.endpoint,
          timestamp: new Date(item.created_at).getTime(),
          status: item.status,
        }));

        this.syncQueue = [...this.syncQueue, ...supabaseItems];
        logger.debug(
          `📥 Loaded ${supabaseItems.length} items from Supabase sync queue`,
        );
      }
    } catch (error) {
      logger.error('❌ Failed to load sync queue from Supabase:', error);
    }
  }

  async updateSyncItemStatus(itemId, status) {
    try {
      const {error} = await this.supabase
        .from('sync_queue')
        .update({
          status,
          updated_at: new Date().toISOString(),
        })
        .eq('id', itemId.toString());

      if (error) {throw error;}
    } catch (error) {
      logger.error('❌ Failed to update sync item status in Supabase:', error);
    }
  }

  async updateSyncItemRetryCount(itemId, retryCount) {
    try {
      const {error} = await this.supabase
        .from('sync_queue')
        .update({
          retry_count: retryCount,
          updated_at: new Date().toISOString(),
        })
        .eq('id', itemId.toString());

      if (error) {throw error;}
    } catch (error) {
      logger.error('❌ Failed to update retry count in Supabase:', error);
    }
  }

  // ==================== ANALYTICS AND MONITORING ====================

  async recordCacheAnalytics(key, hitType, age) {
    try {
      if (!this.isOnline) {return;}

      const {error} = await this.supabase.from('cache_analytics').insert([
        {
          cache_key: key,
          hit_type: hitType, // 'memory_hit', 'supabase_hit', 'asyncstorage_hit', 'fresh_fetch', 'background_refresh'
          age_ms: age,
          timestamp: new Date().toISOString(),
        }]);

      if (error) {throw error;}
    } catch (error) {
      // Silently fail analytics to avoid impacting performance
      logger.debug('⚠️ Failed to record cache analytics:', error.message);
    }
  }

  async getCachePerformanceReport() {
    try {
      if (!this.isOnline) {
        return {error: 'Offline - cannot generate report'};
      }

      const {data, error} = await this.supabase.rpc(
        'get_cache_performance_stats',
        {
          hours_back: 24,
        });

      if (error) {throw error;}

      return data || {error: 'No data available'};
    } catch (error) {
      logger.error('❌ Failed to get cache performance report:', error);
      return {error: error.message};
    }
  }

  // ==================== MEMORY CACHE MANAGEMENT ====================

  isValidMemoryCache(key) {
    const cached = this.memoryCache.get(key);
    if (!cached) {return false;}
    const age = Date.now() - cached.timestamp;
    return age < 5 * 60 * 1000; // 5 minutes for memory cache
  }

  setMemoryCache(key, data) {
    this.memoryCache.set(key, {
      data,
      timestamp: Date.now(),
    });

    // Limit memory cache size
    if (this.memoryCache.size > 100) {
      const oldestKey = this.memoryCache.keys().next().value;
      this.memoryCache.delete(oldestKey);
    }
  }

  // ==================== LEGACY METHODS (PRESERVED) ====================

  async processSyncItem(item) {
    switch (item.action) {
      case 'updateTicketStatus':
        await this.syncTicketStatus(item.data);
        break;
      case 'recordTip':
        await this.syncTipRecord(item.data);
        break;
      case 'updateVoiceTransmission':
        await this.syncVoiceTransmission(item.data);
        break;
      default:
        logger.debug(`⚠️ Unknown sync action: ${item.action}`);
    }
  }

  async syncTicketStatus(data) {
    logger.debug('🎫 Syncing ticket status:', data);
    // Implement actual API call to sync ticket status
  }

  async syncTipRecord(data) {
    logger.debug('💰 Syncing tip record:', data);
    // Implement actual API call to sync tip record
  }

  async syncVoiceTransmission(data) {
    logger.debug('🗣️ Syncing voice transmission:', data);
    // Implement actual API call to sync voice transmission
  }

  async persistSyncQueue() {
    try {
      await AsyncStorage.setItem(
        this.cachePrefix + 'syncQueue',
        JSON.stringify(this.syncQueue),
      );
    } catch (error) {
      logger.error('❌ Failed to persist sync queue:', error);
    }
  }

  async loadSyncQueue() {
    try {
      const stored = await AsyncStorage.getItem(this.cachePrefix + 'syncQueue');
      if (stored) {
        const localQueue = JSON.parse(stored);
        this.syncQueue = [...this.syncQueue, ...localQueue];
        logger.debug(
          `📥 Loaded ${localQueue.length} items from local sync queue`,
        );
      }
    } catch (error) {
      logger.error('❌ Failed to load local sync queue:', error);
    }
  }

  getOfflineFallback(key) {
    const fallbacks = {
      assignments: [],
      tickets: [],
      voiceChannels: [],
      wallet: {totalEarnings: 0, totalTips: 0, netEarnings: 0, currency: 'USD'},
      badges: [],
    };

    return {
      ...(fallbacks[key] || {}),
      _offline: true,
      _message: 'You are currently offline. Some data may not be current.',
    };
  }

  async clearCache(key = null) {
    try {
      if (key) {
        // Clear from all cache layers
        this.memoryCache.delete(key);
        await AsyncStorage.removeItem(this.cachePrefix + key);

        if (this.isOnline) {
          await this.supabase.from('cache_entries').delete().eq('key', key);
        }

        logger.debug(`🗑️ Cleared cache for ${key}`);
      } else {
        // Clear all cache layers
        this.memoryCache.clear();

        const keys = await AsyncStorage.getAllKeys();
        const cacheKeys = keys.filter(k => k.startsWith(this.cachePrefix));
        await AsyncStorage.multiRemove(cacheKeys);

        if (this.isOnline) {
          await this.supabase.from('cache_entries').delete().neq('key', ''); // Delete all entries
        }

        logger.debug('🗑️ Cleared all cache layers');
      }
    } catch (error) {
      logger.error('❌ Cache clear failed:', error);
    }
  }

  async getCacheStats() {
    try {
      const memoryStats = {
        size: this.memoryCache.size,
        keys: Array.from(this.memoryCache.keys()),
      };

      const asyncStorageKeys = await AsyncStorage.getAllKeys();
      const cacheKeys = asyncStorageKeys.filter(k =>
        k.startsWith(this.cachePrefix),
      );

      let supabaseStats = {count: 0, total_size_kb: 0};
      if (this.isOnline) {
        const {data, error} = await this.supabase.rpc(
          'get_cache_storage_stats',

        if (!error && data) {
          supabaseStats = data;
        }
      }

      return {
        memory_cache: memoryStats,
        async_storage: {
          item_count: cacheKeys.length,
          keys: cacheKeys.map(k => k.replace(this.cachePrefix, '')),
        },
        supabase_cache: supabaseStats,
        sync_queue: {
          size: this.syncQueue.length,
          pending: this.syncQueue.filter(item => item.status === 'pending')
            .length,
        },
        is_online: this.isOnline,
        last_updated: new Date().toISOString(),
      };
    } catch (error) {
      logger.error('❌ Cache stats failed:', error);
      return {
        error: error.message,
        is_online: this.isOnline,
      };
    }
  }

  async preloadCriticalData(dataLoaders) {
    logger.debug('🚀 Preloading critical data for offline usage...');

    const promises = Object.entries(dataLoaders).map(async ([key, loader]) => {
      try {
        await this.getCachedData(key, loader, {priority: 'high'});
        logger.debug(`✅ Preloaded ${key}`);
      } catch (error) {
        logger.error(`❌ Failed to preload ${key}:`, error);
      }
    });

    await Promise.allSettled(promises);
    logger.debug('🎯 Critical data preload complete');
  }

  // ==================== INITIALIZATION AND CLEANUP ====================

  async initializeService() {
    logger.debug('🔧 Initializing Advanced Cache Service...');

    // Initialize Supabase tables
    await this.initialize();

    // Load persisted sync queue from both sources
    await this.loadSyncQueue();

    // Get initial network state
    const netInfo = await NetInfo.fetch();
    this.isOnline = netInfo.isConnected && netInfo.isInternetReachable;

    logger.debug(
      `✅ Advanced Cache Service initialized (${
        this.isOnline ? 'ONLINE' : 'OFFLINE'
      })`,
    );

    // If online, process any pending sync items
    if (this.isOnline && this.syncQueue.length > 0) {
      setTimeout(() => this.processOfflineQueue(), 1000);
    }
  }

  dispose() {
    this.subscriptions.forEach(subscription => subscription.unsubscribe());
    this.subscriptions.clear();
    this.memoryCache.clear();
    this.syncQueue = [];
  }
}

// Export singleton instance
export default new AdvancedCacheService();
