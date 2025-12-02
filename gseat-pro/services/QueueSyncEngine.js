import AsyncStorage from '@react-native-async-storage/async-storage';
import NetInfo from '@react-native-community/netinfo';
import { supabase } from '../utils/supabase';
import {uploadTicketImage} from './ImageUploadService';
import logger from '../utils/logger/LoggerService.js';

/**
 * Queue Sync Engine - Four-queue system for robust offline functionality
 * Implements the bricksOS sync-engine.md specification
 *
 * Queues:
 * 1. tickets_queue - High priority ticket creation and major updates
 * 2. updates_queue - Medium priority minor updates and status changes
 * 3. media_queue - Low priority photo uploads (can defer to WiFi)
 * 4. logs_queue - Low priority activity logs and audit entries
 */
class QueueSyncEngine {
  constructor() {
    // Queue storage keys
    this.QUEUES = {
      TICKETS: 'sync_queue_tickets',
      UPDATES: 'sync_queue_updates',
      MEDIA: 'sync_queue_media',
      LOGS: 'sync_queue_logs',
    };

    // Queue priorities and retry configurations
    this.QUEUE_CONFIG = {
      [this.QUEUES.TICKETS]: {
        priority: 1,
        maxRetries: 5,
        retryDelay: 1000,
        processSequential: true,
      },
      [this.QUEUES.UPDATES]: {
        priority: 2,
        maxRetries: 10,
        retryDelay: 2000,
        processSequential: false,
      },
      [this.QUEUES.MEDIA]: {
        priority: 3,
        maxRetries: 15,
        retryDelay: 5000,
        processSequential: false,
        wifiOnly: true,
      },
      [this.QUEUES.LOGS]: {
        priority: 4,
        maxRetries: 20,
        retryDelay: 10000,
        processSequential: false,
        batchSize: 50,
      },
    };

    // Sync state
    this.isOnline = true;
    this.connectionType = 'unknown';
    this.syncInProgress = false;
    this.lastSyncTime = null;
    this.syncInterval = null;

    // Initialize
    this.initializeNetworkMonitoring();
    this.loadQueuesFromStorage();
    this.startBackgroundSync();
  }

  /**
   * Initialize network connectivity monitoring
   */
  initializeNetworkMonitoring() {
    NetInfo.addEventListener(state => {
      const wasOnline = this.isOnline;
      this.isOnline = state.isConnected && state.isInternetReachable;
      this.connectionType = state.type;

      logger.debug(
        `📶 Network: ${this.isOnline ? 'ONLINE' : 'OFFLINE'} (${
          this.connectionType
        })`,
      );

      // Trigger sync when coming back online
      if (!wasOnline && this.isOnline) {
        logger.debug('🔄 Connection restored - triggering sync');
        this.processSyncQueues();
      }
    });
  }

  /**
   * Load all queues from AsyncStorage on startup
   */
  async loadQueuesFromStorage() {
    try {
      for (const queueKey of Object.values(this.QUEUES)) {
        const stored = await AsyncStorage.getItem(queueKey);
        if (!stored) {
          await AsyncStorage.setItem(queueKey, JSON.stringify([]));
        }
      }
      logger.debug('✅ Sync queues loaded from storage');
    } catch (error) {
      logger.error('❌ Failed to load sync queues:', error);
    }
  }

  /**
   * Start background sync process
   */
  startBackgroundSync() {
    // Run sync every 30 seconds when app is active
    this.syncInterval = setInterval(() => {
      if (this.isOnline && !this.syncInProgress) {
        this.processSyncQueues();
      }
    }, 30000);

    // Initial sync on startup if last sync was > 5 minutes ago
    const fiveMinutesAgo = Date.now() - 5 * 60 * 1000;
    if (!this.lastSyncTime || this.lastSyncTime < fiveMinutesAgo) {
      this.processSyncQueues();
    }
  }

  /**
   * Add item to appropriate sync queue
   */
  async addToQueue(queueType, data) {
    try {
      const queueKey = this.QUEUES[queueType.toUpperCase()];
      if (!queueKey) {
        throw new Error(`Invalid queue type: ${queueType}`);
      }

      const { data: { user } } = await supabase.auth.getUser();
      const queueItem = {
        id: `${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
        type: queueType,
        data,
        timestamp: Date.now(),
        retryCount: 0,
        status: 'pending',
        deviceId: await this.getDeviceId(),
        userId: user?.id,
      };

      // Get current queue
      const stored = await AsyncStorage.getItem(queueKey);
      const queue = stored ? JSON.parse(stored) : [];

      // Add new item
      queue.push(queueItem);

      // Save updated queue
      await AsyncStorage.setItem(queueKey, JSON.stringify(queue));

      logger.debug(`📤 Added to ${queueType} queue:`, queueItem.id);

      // Try immediate sync if online
      if (this.isOnline && queueType === 'tickets') {
        setTimeout(() => this.processSyncQueues(), 100);
      }

      return queueItem.id;
    } catch (error) {
      logger.error(`❌ Failed to add to queue ${queueType}:`, error);
      throw error;
    }
  }

  /**
   * Process all sync queues in priority order
   */
  async processSyncQueues() {
    if (this.syncInProgress || !this.isOnline) {
      return;
    }

    this.syncInProgress = true;
    this.lastSyncTime = Date.now();

    logger.debug('🔄 Starting sync process...');

    try {
      // Process queues in priority order
      const queueOrder = Object.entries(this.QUEUE_CONFIG)
        .sort((a, b) => a[1].priority - b[1].priority)
        .map(([key]) => key);

      for (const queueKey of queueOrder) {
        await this.processQueue(queueKey);
      }

      logger.debug('✅ Sync process complete');
    } catch (error) {
      logger.error('❌ Sync process error:', error);
    } finally {
      this.syncInProgress = false;
    }
  }

  /**
   * Process a specific queue
   */
  async processQueue(queueKey) {
    const config = this.QUEUE_CONFIG[queueKey];

    // Check WiFi-only constraint
    if (config.wifiOnly && this.connectionType !== 'wifi') {
      logger.debug(`⏸️ Skipping ${queueKey} - WiFi only`);
      return;
    }

    try {
      // Get queue items
      const stored = await AsyncStorage.getItem(queueKey);
      const queue = stored ? JSON.parse(stored) : [];

      if (queue.length === 0) {
        return;
      }

      logger.debug(`📋 Processing ${queue.length} items from ${queueKey}`);

      const processed = [];
      const failed = [];

      // Process items
      if (config.processSequential) {
        // Sequential processing (tickets queue)
        for (const item of queue) {
          const result = await this.processQueueItem(item, queueKey);
          if (result.success) {
            processed.push(item.id);
          } else {
            failed.push(result);
          }
        }
      } else {
        // Parallel processing with batch support
        const batchSize = config.batchSize || 5;
        for (let i = 0; i < queue.length; i += batchSize) {
          const batch = queue.slice(i, i + batchSize);
          const results = await Promise.allSettled(
            batch.map(item => this.processQueueItem(item, queueKey)),
          );

          results.forEach((result, index) => {
            if (result.status === 'fulfilled' && result.value.success) {
              processed.push(batch[index].id);
            } else {
              failed.push({
                item: batch[index],
                error: result.reason || result.value.error,
              });
            }
          });
        }
      }

      // Update queue - remove processed, update failed
      const remainingQueue = queue.filter(item => {
        if (processed.includes(item.id)) {
          return false;
        }

        const failedItem = failed.find(f => f.item?.id === item.id);
        if (failedItem) {
          item.retryCount++;
          item.lastError = failedItem.error;
          item.lastAttempt = Date.now();

          // Remove if exceeded max retries
          if (item.retryCount >= config.maxRetries) {
            logger.error(`❌ Max retries exceeded for ${item.id}`);
            this.logFailedItem(item, queueKey);
            return false;
          }
        }

        return true;
      });

      // Save updated queue
      await AsyncStorage.setItem(queueKey, JSON.stringify(remainingQueue));

      logger.debug(
        `✅ Processed ${processed.length}/${queue.length} from ${queueKey}`,
      );
    } catch (error) {
      logger.error(`❌ Error processing queue ${queueKey}:`, error);
    }
  }

  /**
   * Process individual queue item
   */
  async processQueueItem(item, queueKey) {
    try {
      logger.debug(`⚙️ Processing ${item.type} item ${item.id}`);

      switch (queueKey) {
        case this.QUEUES.TICKETS:
          return await this.processTicketItem(item);

        case this.QUEUES.UPDATES:
          return await this.processUpdateItem(item);

        case this.QUEUES.MEDIA:
          return await this.processMediaItem(item);

        case this.QUEUES.LOGS:
          return await this.processLogItem(item);

        default:
          throw new Error(`Unknown queue type: ${queueKey}`);
      }
    } catch (error) {
      logger.error(`❌ Failed to process item ${item.id}:`, error);
      return {
        success: false,
        error: error.message,
        item,
      };
    }
  }

  /**
   * Process ticket queue item
   */
  async processTicketItem(item) {
    try {
      const {action, payload} = item.data;

      switch (action) {
        case 'create':
          const { data: ticketData, error: insertError } = await supabase
            .from('tickets')
            .insert({
              ...payload,
              createdAt: new Date().toISOString(),
              syncedAt: new Date().toISOString(),
              offlineId: item.id,
            })
            .select()
            .single();

          if (insertError) throw insertError;

          // Update local reference
          await this.updateLocalTicketReference(item.id, ticketData.id);

          return {success: true, ticketId: ticketData.id};

        case 'update':
          const { error: updateError } = await supabase
            .from('tickets')
            .update({
              ...payload.updates,
              updatedAt: new Date().toISOString(),
              syncedAt: new Date().toISOString(),
            })
            .eq('id', payload.ticketId);

          if (updateError) throw updateError;

          return {success: true};

        default:
          throw new Error(`Unknown ticket action: ${action}`);
      }
    } catch (error) {
      return {
        success: false,
        error: error.message,
      };
    }
  }

  /**
   * Process update queue item
   */
  async processUpdateItem(item) {
    try {
      const {table, docId, updates} = item.data;

      const { error } = await supabase
        .from(table)
        .update({
          ...updates,
          lastSyncedAt: new Date().toISOString(),
        })
        .eq('id', docId);

      if (error) throw error;

      return {success: true};
    } catch (error) {
      return {
        success: false,
        error: error.message,
      };
    }
  }

  /**
   * Process media queue item
   */
  async processMediaItem(item) {
    try {
      const {ticketId, imagePath, imageType} = item.data;

      // Upload image using ImageUploadService
      const uploadResult = await uploadTicketImage(
        ticketId,
        imagePath,
        imageType,
      );

      // Update ticket with image URL
      const { error } = await supabase
        .from('tickets')
        .update({
          [`${imageType}ImageUrl`]: uploadResult.url,
          [`${imageType}ImageUploadedAt`]: new Date().toISOString(),
        })
        .eq('id', ticketId);

      if (error) throw error;

      return {success: true, imageUrl: uploadResult.url};
    } catch (error) {
      return {
        success: false,
        error: error.message,
      };
    }
  }

  /**
   * Process log queue item
   */
  async processLogItem(item) {
    try {
      const {logType, logData} = item.data;

      const { error } = await supabase
        .from('activity_logs')
        .insert({
          type: logType,
          ...logData,
          deviceId: item.deviceId,
          userId: item.userId,
          timestamp: new Date().toISOString(),
          syncedAt: new Date().toISOString(),
        });

      if (error) throw error;

      return {success: true};
    } catch (error) {
      return {
        success: false,
        error: error.message,
      };
    }
  }

  /**
   * Update local ticket reference after successful sync
   */
  async updateLocalTicketReference(offlineId, firestoreId) {
    try {
      const mappingKey = `ticket_mapping_${offlineId}`;
      await AsyncStorage.setItem(mappingKey, firestoreId);
      logger.debug(`📝 Mapped offline ticket ${offlineId} to ${firestoreId}`);
    } catch (error) {
      logger.error('❌ Failed to update ticket mapping:', error);
    }
  }

  /**
   * Get device ID for tracking
   */
  async getDeviceId() {
    try {
      let deviceId = await AsyncStorage.getItem('device_id');
      if (!deviceId) {
        deviceId = `device_${Date.now()}_${Math.random()
          .toString(36)
          .substr(2, 9)}`;
        await AsyncStorage.setItem('device_id', deviceId);
      }
      return deviceId;
    } catch (error) {
      return 'unknown_device';
    }
  }

  /**
   * Log failed items for debugging
   */
  async logFailedItem(item, queueKey) {
    try {
      const failedKey = `failed_sync_${queueKey}`;
      const stored = await AsyncStorage.getItem(failedKey);
      const failures = stored ? JSON.parse(stored) : [];

      failures.push({
        ...item,
        failedAt: Date.now(),
        queueKey,
      });

      // Keep only last 100 failures
      if (failures.length > 100) {
        failures.shift();
      }

      await AsyncStorage.setItem(failedKey, JSON.stringify(failures));
    } catch (error) {
      logger.error('❌ Failed to log failed item:', error);
    }
  }

  /**
   * Get sync status and metrics
   */
  async getSyncStatus() {
    const status = {
      isOnline: this.isOnline,
      connectionType: this.connectionType,
      syncInProgress: this.syncInProgress,
      lastSyncTime: this.lastSyncTime,
      queues: {},
    };

    // Get queue sizes
    for (const [name, key] of Object.entries(this.QUEUES)) {
      try {
        const stored = await AsyncStorage.getItem(key);
        const queue = stored ? JSON.parse(stored) : [];
        status.queues[name.toLowerCase()] = {
          count: queue.length,
          oldestItem: queue[0]?.timestamp || null,
        };
      } catch (error) {
        status.queues[name.toLowerCase()] = {count: 0, error: true};
      }
    }

    return status;
  }

  /**
   * Manual sync trigger
   */
  async syncNow() {
    if (this.isOnline && !this.syncInProgress) {
      logger.debug('⚡ Manual sync triggered');
      return await this.processSyncQueues();
    } else {
      logger.debug('⏸️ Sync not possible:', {
        isOnline: this.isOnline,
        syncInProgress: this.syncInProgress,
      });
      return false;
    }
  }

  /**
   * Clear all queues (for debugging/testing)
   */
  async clearAllQueues() {
    try {
      for (const queueKey of Object.values(this.QUEUES)) {
        await AsyncStorage.setItem(queueKey, JSON.stringify([]));
      }
      logger.debug('🗑️ All sync queues cleared');
      return true;
    } catch (error) {
      logger.error('❌ Failed to clear queues:', error);
      return false;
    }
  }

  /**
   * Cleanup on app termination
   */
  cleanup() {
    if (this.syncInterval) {
      clearInterval(this.syncInterval);
      this.syncInterval = null;
    }
    logger.debug('🧹 Queue Sync Engine cleaned up');
  }
}

// Export singleton instance
export default new QueueSyncEngine();
