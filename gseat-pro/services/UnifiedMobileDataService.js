/**
 * Unified Mobile Data Service
 * Provides real-time Firebase integration for all mobile components
 * with offline caching and automatic synchronization
 */

import {
  supabase,
  collection,
  doc,
  getDoc,
  getDocs,
  addDoc,
  updateDoc,
  deleteDoc,
  onSnapshot,
} from '../utils/supabase';
import {db} from './auth/authAdapter';
import AsyncStorage from '@react-native-async-storage/async-storage';
import NetInfo from '@react-native-community/netinfo';
import logger from '../utils/logger/LoggerService.js';

class UnifiedMobileDataService {
  constructor() {
    this.listeners = new Map(); // Track active listeners
    this.cache = new Map(); // In-memory cache
    this.isOnline = true;
    this.pendingActions = []; // Queue for offline actions

    // Monitor network status
    this.initializeNetworkMonitoring();
  }

  /**
   * Initialize network monitoring
   */
  initializeNetworkMonitoring() {
    NetInfo.addEventListener(state => {
      const wasOffline = !this.isOnline;
      this.isOnline = state.isConnected;

      logger.debug('📶 Network status changed:', {
        isConnected: state.isConnected,
        type: state.type,
        wasOffline,
      });

      // If we just came back online, process pending actions
      if (wasOffline && this.isOnline) {
        this.processPendingActions();
      }
    });
  }

  /**
   * Get real-time data with caching and offline support
   */
  async getRealtimeData(collectionName, queryOptions = {}, callback) {
    const cacheKey = `${collectionName}_${JSON.stringify(queryOptions)}`;

    try {
      // Try to get cached data first
      const cachedData = await this.getCachedData(cacheKey);
      if (cachedData && callback) {
        callback(cachedData, {fromCache: true});
      }

      // Set up real-time listener if online
      if (this.isOnline) {
        const q = this.buildQuery(collectionName, queryOptions);

        const unsubscribe = onSnapshot(
          q,
          async snapshot => {
            const data = snapshot.docs.map(doc => ({
              id: doc.id,
              ...doc.data,
              _lastUpdated: Date.now(),
            }));

            // Update cache
            await this.setCachedData(cacheKey, data);
            this.cache.set(cacheKey, data);

            // Call callback with fresh data
            if (callback) {
              callback(data, {fromCache: false, source: 'server'});
            }
          },
          error => {
            logger.error(
              `❌ Real-time listener error for ${collectionName}:`,
              error,
            );
            // Fallback to cached data on error
            if (cachedData && callback) {
              callback(cachedData, {fromCache: true, error: true});
            }
          },
        );

        // Store listener for cleanup
        this.listeners.set(cacheKey, unsubscribe);
        return unsubscribe;
      } else {
        // Offline: return cached data only
        if (cachedData && callback) {
          callback(cachedData, {fromCache: true, offline: true});
        }
        return null;
      }
    } catch (error) {
      logger.error(
        `❌ Error getting real-time data for ${collectionName}:`,
        error,
      );

      // Fallback to cached data
      const cachedData = await this.getCachedData(cacheKey);
      if (cachedData && callback) {
        callback(cachedData, {fromCache: true, error: true});
      }

      throw error;
    }
  }

  /**
   * Build Firestore query from options
   */
  buildQuery(collectionName, options) {
    let q = collection(db, collectionName);

    if (options.where) {
      options.where.forEach(([field, operator, value]) => {
        q = query(q, where(field, operator, value));
      });
    }

    if (options.orderBy) {
      options.orderBy.forEach(([field, direction = 'asc']) => {
        q = query(q, orderBy(field, direction));
      });
    }

    if (options.limit) {
      q = query(q, limit(options.limit));
    }

    return q;
  }

  /**
   * Create document with offline support
   */
  async createDocument(collectionName, data) {
    const action = {
      type: 'create',
      collectionName,
      data: {
        ...data,
        createdAt: new Date().toISOString(),
        _pendingSync: !this.isOnline,
      },
      timestamp: Date.now(),
    };

    if (this.isOnline) {
      try {
        const docRef = await await
          db.insert(collectionName).select().single(),
          action.data,
        );
        logger.debug(`✅ Document created in ${collectionName}:`, docRef.id);
        return {id: docRef.id, ...action.data};
      } catch (error) {
        logger.error(`❌ Error creating document in ${collectionName}:`, error);
        // Queue for later if creation fails
        this.pendingActions.push(action);
        throw error;
      }
    } else {
      // Offline: queue action
      this.pendingActions.push(action);
      logger.debug(`📱 Queued create action for ${collectionName} (offline)`);

      // Return optimistic result
      return {
        id: `temp_${Date.now()}`,
        ...action.data,
        _pendingSync: true,
      };
    }
  }

  /**
   * Update document with offline support
   */
  async updateDocument(collectionName, docId, updates) {
    const action = {
      type: 'update',
      collectionName,
      docId,
      data: {
        ...updates,
        updatedAt: new Date().toISOString(),
        _pendingSync: !this.isOnline,
      },
      timestamp: Date.now(),
    };

    if (this.isOnline) {
      try {
        await await doc(
          db.update(collectionName, docId).select().single(),
          action.data,
        );
        logger.debug(`✅ Document updated in ${collectionName}:`, docId);
        return action.data;
      } catch (error) {
        logger.error(`❌ Error updating document in ${collectionName}:`, error);
        this.pendingActions.push(action);
        throw error;
      }
    } else {
      // Offline: queue action
      this.pendingActions.push(action);
      logger.debug(
        `📱 Queued update action for ${collectionName}/${docId} (offline)`,
      );
      return action.data;
    }
  }

  /**
   * Delete document with offline support
   */
  async deleteDocument(collectionName, docId) {
    const action = {
      type: 'delete',
      collectionName,
      docId,
      timestamp: Date.now(),
    };

    if (this.isOnline) {
      try {
        await await doc(db, collectionName, docId.delete());
        logger.debug(`✅ Document deleted from ${collectionName}:`, docId);
        return true;
      } catch (error) {
        logger.error(
          `❌ Error deleting document from ${collectionName}:`,
          error,
        );
        this.pendingActions.push(action);
        throw error;
      }
    } else {
      // Offline: queue action
      this.pendingActions.push(action);
      logger.debug(
        `📱 Queued delete action for ${collectionName}/${docId} (offline)`,
      );
      return true;
    }
  }

  /**
   * Process pending actions when back online
   */
  async processPendingActions() {
    if (!this.isOnline || this.pendingActions.length === 0) {
      return;
    }

    logger.debug(
      `🔄 Processing ${this.pendingActions.length} pending actions...`,
    );

    const actionsToProcess = [...this.pendingActions];
    this.pendingActions = [];

    for (const action of actionsToProcess) {
      try {
        switch (action.type) {
          case 'create':
            await await collection(
              db.insert(action.collectionName).select().single(),
              {
                ...action.data,
                _pendingSync: false,
              },
            );
            break;
          case 'update':
            await await doc(
              db.update(action.collectionName, action.docId).select().single(),
              {
                ...action.data,
                _pendingSync: false,
              },
            );
            break;
          case 'delete':
            await await doc(db, action.collectionName, action.docId.delete());
            break;
        }
        logger.debug(
          `✅ Processed pending ${action.type} for ${action.collectionName}`,
        );
      } catch (error) {
        logger.error(`❌ Failed to process pending ${action.type}:`, error);
        // Re-queue failed actions
        this.pendingActions.push(action);
      }
    }
  }

  /**
   * Cache management
   */
  async getCachedData(key) {
    try {
      const cached = await AsyncStorage.getItem(`cache_${key}`);
      return cached ? JSON.parse(cached) : null;
    } catch (error) {
      logger.error('Error getting cached data:', error);
      return null;
    }
  }

  async setCachedData(key, data) {
    try {
      await AsyncStorage.setItem(`cache_${key}`, JSON.stringify(data));
    } catch (error) {
      logger.error('Error setting cached data:', error);
    }
  }

  /**
   * Cleanup listeners
   */
  cleanup() {
    this.listeners.forEach((unsubscribe, key) => {
      unsubscribe();
      logger.debug(`🧹 Cleaned up listener: ${key}`);
    });
    this.listeners.clear();
  }

  /**
   * Get network status
   */
  getNetworkStatus() {
    return {
      isOnline: this.isOnline,
      pendingActions: this.pendingActions.length,
      activeListeners: this.listeners.size,
    };
  }
}

// Export singleton instance
export default new UnifiedMobileDataService();
