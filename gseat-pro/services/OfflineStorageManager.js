// Migrated from Firebase to pure Supabase
/**
 * Offline Storage Manager
 * Handles local data storage, caching, and synchronization for offline mode
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import NetInfo from '@react-native-community/netinfo';
import {Alert} from 'react-native';
import logger from '../utils/logger/LoggerService.js';

class OfflineStorageManager {
  constructor() {
    this.isOnline = true;
    this.syncQueue = [];
    this.cacheKeys = new Set();
    this.maxCacheSize = 50 * 1024 * 1024; // 50MB cache limit
    this.syncInProgress = false;

    this.initializeNetworkMonitoring();
  }

  /**
   * Initialize network monitoring
   */
  initializeNetworkMonitoring() {
    NetInfo.addEventListener(state => {
      const wasOffline = !this.isOnline;
      this.isOnline = state.isConnected;

      logger.debug('🌐 Network status changed:', {
        isConnected: state.isConnected,
        type: state.type,
        wasOffline,
      });

      // Auto-sync when coming back online
      if (wasOffline && this.isOnline) {
        this.autoSync();
      }
    });
  }

  /**
   * Store data with offline support
   */
  async storeData(key, data, options = {}) {
    try {
      const storageItem = {
        data,
        timestamp: Date.now(),
        version: options.version || 1,
        ttl: options.ttl || null, // Time to live in milliseconds
        syncRequired: options.syncRequired || false,
        metadata: options.metadata || {},
      };

      const serializedData = JSON.stringify(storageItem);
      await AsyncStorage.setItem(`offline_${key}`, serializedData);

      this.cacheKeys.add(key);

      // Add to sync queue if sync is required
      if (options.syncRequired) {
        this.addToSyncQueue(key, data, options.syncAction || 'update');
      }

      logger.debug(`💾 Stored offline data: ${key}`);
      return true;
    } catch (error) {
      logger.error(`❌ Error storing offline data for ${key}:`, error);
      return false;
    }
  }

  /**
   * Retrieve data with cache validation
   */
  async getData(key, options = {}) {
    try {
      const serializedData = await AsyncStorage.getItem(`offline_${key}`);

      if (!serializedData) {
        return null;
      }

      const storageItem = JSON.parse(serializedData);

      // Check TTL expiration
      if (
        storageItem.ttl &&
        Date.now() > storageItem.timestamp + storageItem.ttl
      ) {
        logger.debug(`⏰ Cache expired for ${key}, removing...`);
        await this.removeData(key);
        return null;
      }

      // Return data with metadata
      return {
        data: storageItem.data,
        timestamp: storageItem.timestamp,
        version: storageItem.version,
        fromCache: true,
        metadata: storageItem.metadata,
      };
    } catch (error) {
      logger.error(`❌ Error retrieving offline data for ${key}:`, error);
      return null;
    }
  }

  /**
   * Remove data from offline storage
   */
  async removeData(key) {
    try {
      await AsyncStorage.removeItem(`offline_${key}`);
      this.cacheKeys.delete(key);
      logger.debug(`🗑️ Removed offline data: ${key}`);
      return true;
    } catch (error) {
      logger.error(`❌ Error removing offline data for ${key}:`, error);
      return false;
    }
  }

  /**
   * Store collection data with pagination support
   */
  async storeCollection(collectionName, data, options = {}) {
    const key = `collection_${collectionName}`;
    const page = options.page || 1;
    const pageKey = `${key}_page_${page}`;

    // Store individual page
    await this.storeData(pageKey, data, {
      ...options,
      metadata: {
        ...options.metadata,
        collectionName,
        page,
        totalItems: data.length,
      }
    });

    // Update collection index
    const indexKey = `${key}_index`;
    const existingIndex = await this.getData(indexKey);
    const index = existingIndex?.data || {
      pages: [],
      totalPages: 0,
      lastUpdated: Date.now(),

    if (!index.pages.includes(page)) {
      index.pages.push(page);
      index.totalPages = Math.max(index.totalPages, page);
    }
    index.lastUpdated = Date.now();

    await this.storeData(indexKey, index);

    logger.debug(`📚 Stored collection ${collectionName}, page ${page}`);
    return true;
  }

  /**
   * Retrieve collection data with pagination
   */
  async getCollection(collectionName, options = {}) {
    const key = `collection_${collectionName}`;
    const page = options.page || 1;

    if (options.allPages) {
      // Get all pages
      const indexKey = `${key}_index`;
      const index = await this.getData(indexKey);

      if (!index?.data) {
        return null;
      }

      const allData = [];
      for (const pageNum of index.data.pages) {
        const pageData = await this.getData(`${key}_page_${pageNum}`);
        if (pageData?.data) {
          allData.push(...pageData.data);
        }
      }

      return {
        data: allData,
        totalPages: index.data.totalPages,
        lastUpdated: index.data.lastUpdated,
        fromCache: true,
      };
    } else {
      // Get specific page
      const pageKey = `${key}_page_${page}`;
      return await this.getData(pageKey);
    }
  }

  /**
   * Add action to sync queue
   */
  addToSyncQueue(key, data, action, priority = 'normal') {
    const syncItem = {
      id: `${key}_${Date.now()}`,
      key,
      data,
      action, // 'create', 'update', 'delete'
      priority, // 'high', 'normal', 'low'
      timestamp: Date.now(),
      retryCount: 0,
      maxRetries: 3,
    };

    // Insert based on priority
    if (priority === 'high') {
      this.syncQueue.unshift(syncItem);
    } else {
      this.syncQueue.push(syncItem);
    }

    logger.debug(
      `📤 Added to sync queue: ${action} ${key} (priority: ${priority})`,

    // Auto-sync if online
    if (this.isOnline && !this.syncInProgress) {
      this.autoSync();
    }
  }

  /**
   * Process sync queue
   */
  async processSyncQueue() {
    if (!this.isOnline || this.syncInProgress || this.syncQueue.length === 0) {
      return;
    }

    this.syncInProgress = true;
    logger.debug(`🔄 Processing sync queue: ${this.syncQueue.length} items`);

    const failedItems = [];

    for (const item of this.syncQueue) {
      try {
        const success = await this.syncItem(item);

        if (!success) {
          item.retryCount++;
          if (item.retryCount < item.maxRetries) {
            failedItems.push(item);
            logger.debug(
              `⚠️ Sync failed for ${item.key}, retry ${item.retryCount}/${item.maxRetries}`,
            );
          } else {
            logger.error(
              `❌ Sync permanently failed for ${item.key} after ${item.maxRetries} retries`,
            );
          }
        } else {
          logger.debug(`✅ Successfully synced: ${item.action} ${item.key}`);
        }
      } catch (error) {
        logger.error(`❌ Error syncing ${item.key}:`, error);
        item.retryCount++;
        if (item.retryCount < item.maxRetries) {
          failedItems.push(item);
        }
      }
    }

    // Update sync queue with failed items
    this.syncQueue = failedItems;
    this.syncInProgress = false;

    logger.debug(
      `✅ Sync completed. ${failedItems.length} items remaining in queue`,
    );
  }

  /**
   * Sync individual item with real Firebase integration
   */
  async syncItem(item) {
    try {
      logger.debug('🔄 Syncing item:', item);

      // Import auth service dynamically to avoid circular dependencies
      const UnifiedAuthService = require('./UnifiedAuthService').default;

      const user = UnifiedAuthService.getCurrentUser();
      if (!user) {
        logger.warn('User not authenticated for sync');
        return false;
      }

      // Determine collection and document based on item key
      const {collection: collectionName, docId} = this.parseItemKey(item.key);

      switch (item.action) {
        case 'create':
          // Create new document
          const createData = {
            ...item.data,
            syncedAt: new Date().toISOString(),
            lastModified: new Date().toISOString(),
          };

          if (docId) {
            await supabaseService.upsert(collectionName, createData, docId);
          } else {
            await supabaseService.create(collectionName, createData);
          }
          break;

        case 'update':
          if (!docId) {
            throw new Error('Document ID required for update operation');
          }

          // Check for conflicts first
          const serverDoc = await supabaseService.getById(collectionName, docId);
          const conflictResolution = await this.resolveConflict(
            item.data,
            serverDoc || null,
          );

          await supabaseService.update(collectionName, docId, {
            ...conflictResolution.data,
            syncedAt: new Date().toISOString(),
            lastModified: new Date().toISOString(),
          });
          break;

        case 'delete':
          if (!docId) {
            throw new Error('Document ID required for delete operation');
          }
          await supabaseService.delete(collectionName, docId);
          break;

        default:
          throw new Error(`Unknown sync action: ${item.action}`);
      }

      logger.debug(`✅ Successfully synced: ${item.action} ${item.key}`);
      return true;
    } catch (error) {
      logger.error(`❌ Error syncing ${item.key}:`, error);
      return false;
    }
  }

  /**
   * Parse item key to determine collection and document ID
   */
  parseItemKey(key) {
    // Expected format: collection_documentId or collection_type_id
    const parts = key.split('_');

    if (parts.length >= 2) {
      const collection = parts[0];
      const docId = parts.slice(1).join('_');
      return {collection, docId: docId || null};
    }

    // Fallback for simple keys
    return {collection: 'app_data', docId: key};
  }

  /**
   * Resolve conflicts between local and server data
   */
  async resolveConflict(localData, serverData) {
    if (!serverData) {
      // No server data, use local
      return {
        data: localData,
        resolution: 'local_wins_no_server_data',
      };
    }

    const localTimestamp = new Date(localData.lastModified || localData.updatedAt || 0).getTime();
    const serverTimestamp = new Date(serverData.lastModified || serverData.updatedAt || 0).getTime();

    // Simple timestamp-based resolution
    if (localTimestamp > serverTimestamp) {
      // Local is newer
      return {
        data: localData,
        resolution: 'local_wins_newer',
      };
    } else if (serverTimestamp > localTimestamp) {
      // Server is newer
      return {
        data: serverData,
        resolution: 'server_wins_newer',
      };
    } else {
      // Timestamps equal, merge data intelligently
      const mergedData = this.mergeData(localData, serverData);
      return {
        data: mergedData,
        resolution: 'merged_equal_timestamps',
      };
    }
  }

  /**
   * Intelligent data merging for conflicts
   */
  mergeData(localData, serverData) {
    const merged = {...serverData}; // Start with server data as base

    // Priority fields that local changes should override
    const localPriorityFields = [
      'status',
      'notes',
      'location',
      'checkInTime',
      'checkOutTime',
      'images',
      'rating',
    ];

    localPriorityFields.forEach(field => {
      if (localData.hasOwnProperty(field)) {
        merged[field] = localData[field];
      }
    });

    // Merge arrays (like images, notes)
    if (Array.isArray(localData.images) && Array.isArray(serverData.images)) {
      const allImages = [
        ...new Set([...serverData.images, ...localData.images]),
      ];
      merged.images = allImages;
    }

    // Add conflict metadata
    merged._conflictResolved = true;
    merged._conflictTimestamp = new Date().toISOString();
    merged._localData = localData;
    merged._serverData = serverData;

    return merged;
  }

  /**
   * Auto-sync when conditions are met
   */
  async autoSync() {
    if (!this.isOnline || this.syncQueue.length === 0) {
      return;
    }

    logger.debug('🚀 Auto-sync triggered');
    await this.processSyncQueue();
  }

  /**
   * Manual sync with user feedback
   */
  async manualSync() {
    if (!this.isOnline) {
      Alert.alert(
        'No Internet Connection',
        'Please check your internet connection and try again.',
        [{text: 'OK'}],
      );
      return false;
    }

    if (this.syncQueue.length === 0) {
      Alert.alert('Nothing to Sync', 'All your data is already up to date.', [
        {text: 'OK'},
      ]);
      return true;
    }

    try {
      await this.processSyncQueue();

      if (this.syncQueue.length === 0) {
        Alert.alert(
          'Sync Complete',
          'All your data has been synchronized successfully.',
          [{text: 'OK'}],
        );
        return true;
      } else {
        Alert.alert(
          'Partial Sync',
          `${this.syncQueue.length} items could not be synchronized. They will be retried automatically.`,
          [{text: 'OK'}],
        );
        return false;
      }
    } catch (error) {
      Alert.alert(
        'Sync Error',
        'An error occurred while synchronizing your data. Please try again later.',
        [{text: 'OK'}],
      );
      return false;
    }
  }

  /**
   * Get cache statistics
   */
  async getCacheStats() {
    try {
      const keys = await AsyncStorage.getAllKeys();
      const offlineKeys = keys.filter(key => key.startsWith('offline_'));

      let totalSize = 0;
      for (const key of offlineKeys) {
        const data = await AsyncStorage.getItem(key);
        if (data) {
          totalSize += data.length;
        }
      }

      return {
        totalItems: offlineKeys.length,
        totalSize,
        maxSize: this.maxCacheSize,
        usagePercentage: (totalSize / this.maxCacheSize) * 100,
        syncQueueSize: this.syncQueue.length,
        isOnline: this.isOnline,
      };
    } catch (error) {
      logger.error('Error getting cache stats:', error);
      return null;
    }
  }

  /**
   * Clear cache with options
   */
  async clearCache(options = {}) {
    try {
      const keys = await AsyncStorage.getAllKeys();
      const offlineKeys = keys.filter(key => key.startsWith('offline_'));

      if (options.olderThan) {
        // Clear items older than specified time
        const cutoffTime = Date.now() - options.olderThan;
        for (const key of offlineKeys) {
          const data = await this.getData(key.replace('offline_', ''));
          if (data && data.timestamp < cutoffTime) {
            await AsyncStorage.removeItem(key);
          }
        }
      } else {
        // Clear all offline data
        await AsyncStorage.multiRemove(offlineKeys);
      }

      this.cacheKeys.clear();
      logger.debug('🧹 Cache cleared');
      return true;
    } catch (error) {
      logger.error('Error clearing cache:', error);
      return false;
    }
  }

  /**
   * Get network and sync status
   */
  getStatus() {
    return {
      isOnline: this.isOnline,
      syncQueueSize: this.syncQueue.length,
      syncInProgress: this.syncInProgress,
      cacheSize: this.cacheKeys.size,
    };
  }
}

// Export singleton instance
export default new OfflineStorageManager();
