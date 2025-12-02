// 📂 /valet-pro/services/realTimeSyncService.js
// Real-time Sync Service - Bidirectional synchronization between mobile and BricksOS

import {db} from './auth/authAdapter';
import { supabase, collection, doc, getDoc, getDocs, addDoc, updateDoc, deleteDoc, onSnapshot } from '../utils/supabase';
import {AppState} from 'react-native';
import AdvancedCacheService from './advancedCacheService';
import logger from '../utils/logger/LoggerService.js';

/**
 * Real-time Sync Service - Advanced bidirectional synchronization
 * Provides real-time updates, conflict resolution, and optimistic updates
 */
class RealTimeSyncService {
  constructor() {
    this.activeListeners = new Map();
    this.pendingUpdates = new Map();
    this.conflictResolution = new Map();
    this.isActive = true;
    this.syncMetrics = {
      totalSyncs: 0,
      successfulSyncs: 0,
      failedSyncs: 0,
      conflictsResolved: 0,
      lastSyncTime: null,
    };

    // Initialize app state monitoring
    this.initializeAppStateMonitoring();
  }

  /**
   * Initialize app state monitoring for sync optimization
   */
  initializeAppStateMonitoring() {
    AppState.addEventListener('change', nextAppState => {
      if (nextAppState === 'active') {
        logger.debug('📱 App became active - resuming real-time sync');
        this.isActive = true;
        this.resumeAllListeners();
      } else if (nextAppState === 'background') {
        logger.debug('📱 App went to background - optimizing sync');
        this.isActive = false;
        this.optimizeForBackground();
      }
    });
  }

  /**
   * Subscribe to real-time updates with conflict resolution
   */
  subscribeToUpdates(collectionName, query, options = {}) {
    const {
      onUpdate,
      onError,
      enableConflictResolution = true,
      cacheKey = null,
      priority = 'normal',
    } = options;

    const listenerId = `${collectionName}_${Date.now()}_${Math.random()}`;

    logger.debug(`🔄 Setting up real-time listener for ${collectionName}`);

    try {
      const unsubscribe = onSnapshot(
        query, snapshot => {
          this.handleSnapshotUpdate(
            snapshot,
            collectionName,
            onUpdate,
            enableConflictResolution,
            cacheKey,
          );
        },
        error => {
          logger.error(
            `❌ Real-time sync error for ${collectionName}:`,
            error,
          );
          if (onError) {onError(error);}
          this.handleSyncError(collectionName, error);
        },
      );

      // Store listener reference
      this.activeListeners.set(listenerId, {
        unsubscribe,
        collectionName,
        priority,
        isActive: true,
        lastUpdate: Date.now(),
      });

      logger.debug(
        `✅ Real-time listener active for ${collectionName} (ID: ${listenerId})`,

      return () => {
        unsubscribe();
        this.activeListeners.delete(listenerId);
        logger.debug(
          `🔌 Unsubscribed from ${collectionName} (ID: ${listenerId})`,
        );
      };
    } catch (error) {
      logger.error(
        `❌ Failed to set up listener for ${collectionName}:`,
        error,
      );
      if (onError) {onError(error);}
      return () => {}; // Return empty cleanup function
    }
  }

  /**
   * Handle snapshot updates with optimistic updates and conflict resolution
   */
  async handleSnapshotUpdate(
    snapshot,
    collectionName,
    onUpdate,
    enableConflictResolution,
    cacheKey,
  ) {
    try {
      const changes = [];
      const conflicts = [];

      snapshot.docChanges().forEach(change => {
        const data = {
          id: change.doc.id,
          ...change.doc.data,
          _syncTimestamp: Date.now(),
          _changeType: change.type,
        };

        // Check for conflicts if enabled
        if (
          enableConflictResolution &&
          this.pendingUpdates.has(change.doc.id)
        ) {
          const pendingUpdate = this.pendingUpdates.get(change.doc.id);
          if (this.detectConflict(pendingUpdate, data)) {
            conflicts.push({pendingUpdate, serverData: data});
            return;
          }
        }

        changes.push(data);
      });

      // Handle conflicts
      if (conflicts.length > 0) {
        logger.debug(`⚠️ Detected ${conflicts.length} conflicts in ${collectionName}`,
);
 );
        await this.resolveConflicts(conflicts, collectionName);
      }

      // Update cache if specified
      if (cacheKey && changes.length > 0) {
        await this.updateCache(cacheKey, changes, collectionName);
      }

      // Notify callback
      if (onUpdate && changes.length > 0) {
        onUpdate(changes);
      }

      // Update metrics
      this.syncMetrics.totalSyncs++;
      this.syncMetrics.successfulSyncs++;
      this.syncMetrics.lastSyncTime = Date.now();

      logger.debug(`🔄 Real-time sync: ${changes.length} changes in ${collectionName}`,
);
 );
    } catch (error) {
      logger.error(
        `❌ Error handling snapshot update for ${collectionName}:`,
        error,
      );
      this.syncMetrics.failedSyncs++;
    }
  }

  /**
   * Perform optimistic update with rollback capability
   */
  async performOptimisticUpdate(docPath, updateData, options = {}) {
    const {
      rollbackTimeout = 10000, // 10 seconds
      onSuccess,
      onError,
      onRollback,
    } = options;

    const updateId = `${docPath}_${Date.now()}`;

    try {
      logger.debug(`⚡ Performing optimistic update: ${docPath}`);

      // Store pending update for conflict detection
      this.pendingUpdates.set(docPath, {
        updateId,
        data: updateData,
        timestamp: Date.now(),
        originalData: null, // Would store original data for rollback
      });

      // Perform optimistic UI update immediately
      if (onSuccess) {
        onSuccess({...updateData, _optimistic: true});
      }

      // Perform actual Firebase update
      const docRef = doc(db, docPath);
      await await docRef.update({
        ...updateData,
        lastModified: new Date().toISOString().select().single(),
        updatedBy: 'mobile_app',
      });

      // Remove from pending updates on success
      this.pendingUpdates.delete(docPath);

      logger.debug(`✅ Optimistic update confirmed: ${docPath}`);

      return true;
    } catch (error) {
      logger.error(`❌ Optimistic update failed for ${docPath}:`, error);

      // Rollback optimistic update
      setTimeout(() => {
        if (this.pendingUpdates.has(docPath)) {
          this.pendingUpdates.delete(docPath);

          if (onRollback) {
            onRollback(error);
          }

          logger.debug(`🔄 Rolled back optimistic update: ${docPath}`);
        }
      }, rollbackTimeout);

      if (onError) {onError(error);}

      return false;
    }
  }

  /**
   * Detect conflicts between pending updates and server data
   */
  detectConflict(pendingUpdate, serverData) {
    // Simple conflict detection based on timestamps
    // In a real implementation, this would be more sophisticated
    const serverTimestamp = serverData.lastModified?.toMillis?.() || 0;
    const pendingTimestamp = pendingUpdate.timestamp;

    // If server data was modified after our pending update started
    return serverTimestamp > pendingTimestamp;
  }

  /**
   * Resolve conflicts using configurable strategies
   */
  async resolveConflicts(conflicts, collectionName) {
    for (const conflict of conflicts) {
      try {
        const resolution = await this.resolveConflict(
          conflict.pendingUpdate,
          conflict.serverData,
          collectionName,
        );

        logger.debug(`🔧 Conflict resolved for ${conflict.serverData.id}: ${resolution.strategy}`,
);
 );
        this.syncMetrics.conflictsResolved++;
      } catch (error) {
        logger.error('❌ Failed to resolve conflict:', error);
      }
    }
  }

  /**
   * Resolve individual conflict using various strategies
   */
  async resolveConflict(pendingUpdate, serverData, collectionName) {
    // Get conflict resolution strategy for collection
    const strategy = this.getConflictResolutionStrategy(collectionName);

    switch (strategy) {
      case 'server_wins':
        // Server data takes precedence
        this.pendingUpdates.delete(serverData.id);
        return {strategy: 'server_wins', result: serverData};

      case 'client_wins':
        // Client data takes precedence - retry update
        try {
          await this.performOptimisticUpdate(
            `${collectionName}/${serverData.id}`,
            pendingUpdate.data,
          );
          return {strategy: 'client_wins', result: pendingUpdate.data};
        } catch (error) {
          // Fall back to server wins
          this.pendingUpdates.delete(serverData.id);
          return {strategy: 'fallback_server_wins', result: serverData};
        }

      case 'merge':
        // Attempt to merge changes
        const merged = this.mergeData(pendingUpdate.data, serverData);
        try {
          await this.performOptimisticUpdate(
            `${collectionName}/${serverData.id}`,
            merged,
          );
          return {strategy: 'merge', result: merged};
        } catch (error) {
          // Fall back to server wins
          this.pendingUpdates.delete(serverData.id);
          return {strategy: 'fallback_server_wins', result: serverData};
        }

      case 'last_write_wins':
      default:
        // Most recent timestamp wins
        if (
          pendingUpdate.timestamp > (serverData.lastModified?.toMillis?.() || 0)
        ) {
          try {
            await this.performOptimisticUpdate(
              `${collectionName}/${serverData.id}`,
              pendingUpdate.data,
            );
            return {
              strategy: 'last_write_wins_client',
              result: pendingUpdate.data,
            };
          } catch (error) {
            this.pendingUpdates.delete(serverData.id);
            return {strategy: 'fallback_server_wins', result: serverData};
          }
        } else {
          this.pendingUpdates.delete(serverData.id);
          return {strategy: 'last_write_wins_server', result: serverData};
        }
    }
  }

  /**
   * Get conflict resolution strategy for collection
   */
  getConflictResolutionStrategy(collectionName) {
    const strategies = {
      tickets: 'last_write_wins', // Field updates are critical
      assignments: 'server_wins', // Server authority for scheduling
      voice_transmissions: 'client_wins', // Client voice data is authoritative
      tips: 'merge', // Tip data can be merged
      valet_disbursements: 'server_wins', // Financial data needs server authority
    };

    return strategies[collectionName] || 'last_write_wins';
  }

  /**
   * Merge data for conflict resolution
   */
  mergeData(clientData, serverData) {
    // Simple merge strategy - can be enhanced based on data structure
    return {
      ...serverData,
      ...clientData,
      _merged: true,
      _mergeTimestamp: Date.now(),
    };
  }

  /**
   * Update cache with real-time changes
   */
  async updateCache(cacheKey, changes, collectionName) {
    try {
      // Get existing cached data
      const existingData = await AdvancedCacheService.getCachedData(
        cacheKey,
        () => Promise.resolve([]),
        {maxAge: 0}, // Force cache read
      );

      // Apply changes to cached data
      const updatedData = this.applyChangesToCache(existingData, changes);

      // Update cache
      await AdvancedCacheService.getCachedData(
        cacheKey,
        () => Promise.resolve(updatedData),
        {forceRefresh: true},
      );

      logger.debug(`💾 Updated cache for ${cacheKey} with ${changes.length} changes`,
);
 );
    } catch (error) {
      logger.error(`❌ Failed to update cache for ${cacheKey}:`, error);
    }
  }

  /**
   * Apply real-time changes to cached data
   */
  applyChangesToCache(existingData, changes) {
    let updatedData = [...existingData];

    changes.forEach(change => {
      const existingIndex = updatedData.findIndex(
        item => item.id === change.id,
      );

      switch (change._changeType) {
        case 'added':
          if (existingIndex === -1) {
            updatedData.push(change);
          }
          break;

        case 'modified':
          if (existingIndex !== -1) {
            updatedData[existingIndex] = {
              ...updatedData[existingIndex],
              ...change,
            };
          } else {
            updatedData.push(change);
          }
          break;

        case 'removed':
          if (existingIndex !== -1) {
            updatedData.splice(existingIndex, 1);
          }
          break;
      }
    });

    return updatedData;
  }

  /**
   * Handle sync errors with retry logic
   */
  async handleSyncError(collectionName, error) {
    logger.error(`🚨 Sync error for ${collectionName}:`, error);

    // Add error to offline queue for retry
    await AdvancedCacheService.addToSyncQueue(
      'retrySync',
      {
        collectionName,
        error: error.message,
        timestamp: Date.now(),
      },
      {priority: 'low', retryCount: 3},
    );

    this.syncMetrics.failedSyncs++;
  }

  /**
   * Optimize listeners for background mode
   */
  optimizeForBackground() {
    logger.debug('🔋 Optimizing real-time sync for background mode...');

    // Reduce update frequency for low-priority listeners
    this.activeListeners.forEach((listener, id) => {
      if (listener.priority === 'low') {
        listener.unsubscribe();
        listener.isActive = false;
        logger.debug(`⏸️ Paused low-priority listener: ${listener.collectionName}`,
);
 );
      }
    });
  }

  /**
   * Resume all listeners when app becomes active
   */
  resumeAllListeners() {
    logger.debug('▶️ Resuming all real-time sync listeners...');

    // This would need to re-establish paused listeners
    // Implementation depends on how listeners are stored and recreated
    this.activeListeners.forEach((listener, id) => {
      if (!listener.isActive) {
        logger.debug(`▶️ Resuming listener: ${listener.collectionName}`);
        listener.isActive = true;
      }
    });
  }

  /**
   * Get sync performance metrics
   */
  getSyncMetrics() {
    const activeListenerCount = Array.from(
      this.activeListeners.values(),
    ).filter(listener => listener.isActive).length;

    return {
      ...this.syncMetrics,
      activeListeners: activeListenerCount,
      pendingUpdates: this.pendingUpdates.size,
      conflictResolutionStrategies: this.conflictResolution.size,
      isActive: this.isActive,
      averageSuccessRate:
        this.syncMetrics.totalSyncs > 0
          ? (
              (this.syncMetrics.successfulSyncs / this.syncMetrics.totalSyncs) *
              100
            ).toFixed(1)
          : 0,
    };
  }

  /**
   * Cleanup all listeners and resources
   */
  cleanup() {
    logger.debug('🧹 Cleaning up Real-time Sync Service...');

    // Unsubscribe from all active listeners
    this.activeListeners.forEach(listener => {
      try {
        listener.unsubscribe();
      } catch (error) {
        logger.error('❌ Error unsubscribing listener:', error);
      }
    });

    this.activeListeners.clear();
    this.pendingUpdates.clear();
    this.conflictResolution.clear();

    logger.debug('✅ Real-time Sync Service cleanup complete');
  }
}

// Export singleton instance
export default new RealTimeSyncService();)
