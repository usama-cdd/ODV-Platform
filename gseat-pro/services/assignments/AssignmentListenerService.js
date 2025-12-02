/**
 * STARK ASSIGNMENT LISTENER SERVICE
 * Ensures GSeat Pro has listener parity with web platform
 * Handles offline resilience and real-time synchronization
 *
 * @author Stark (GSeat Pro Field Operations Expert)
 */

import supabaseService from '../supabase/SupabaseService';
import AsyncStorage from '@react-native-async-storage/async-storage';
import NetInfo from '@react-native-community/netinfo';
import {DeviceEventEmitter} from 'react-native';
import logger from '../../utils/logger/LoggerService.js';

class AssignmentListenerService {
  constructor() {
    this.listeners = new Map();
    this.offlineQueue = [];
    this.isOnline = true;
    this.lastSyncTime = null;
    this.reconnectAttempts = 0;
    this.maxReconnectAttempts = 5;
    this.reconnectDelay = 1000; // Start with 1 second

    // Event types matching web platform
    this.EVENT_TYPES = {
      CREATED: 'assignmentCreated',
      UPDATED: 'assignmentUpdated',
      DELETED: 'assignmentDeleted',
      PUBLISHED: 'assignmentPublished',
      ACCEPTED: 'assignmentAccepted',
      COMPLETED: 'assignmentCompleted',
      APPROVED: 'assignmentApproved',
    };

    // Initialize network monitoring
    this.initNetworkMonitoring();

    // Initialize offline queue processor
    this.initOfflineQueueProcessor();
  }

  /**
   * Initialize network state monitoring
   */
  initNetworkMonitoring() {
    NetInfo.addEventListener(state => {
      const wasOffline = !this.isOnline;
      this.isOnline = state.isConnected && state.isInternetReachable;

      logger.debug(
        `[STARK] Network state changed: ${
          this.isOnline ? 'ONLINE' : 'OFFLINE'
        }`,

      if (wasOffline && this.isOnline) {
        // Coming back online - process queue and resync
        this.processOfflineQueue();
        this.resyncAssignments();
      }
    });
  }

  /**
   * Initialize offline queue processor
   */
  initOfflineQueueProcessor() {
    // Check queue every 30 seconds when online
    setInterval(() => {
      if (this.isOnline && this.offlineQueue.length > 0) {
        this.processOfflineQueue();
      }
    }, 30000);
  }

  /**
   * Subscribe to assignment changes for a specific client/week
   */
  subscribeToAssignments(clientId, weekId, callbacks = {}) {
    const listenerId = `${clientId}-${weekId}`;

    // Clean up existing listener if any
    this.unsubscribe(listenerId);

    logger.debug(`[STARK] Subscribing to assignments: ${listenerId}`);

    try {
      // Primary listener: Service week document
      const serviceWeekListener = supabaseService.subscribe(
        'clientServiceWeeks',
        weekId,
        (data) => {
          if (data) {
            this.handleServiceWeekUpdate(data, callbacks);
            this.updateLastSyncTime();
          }
        },
        (error) => {
          logger.error('[STARK] Service week listener error:', error);
          this.handleListenerError(error, listenerId, callbacks);
        }
      );

      // Backup listener: Direct assignments collection
      const directAssignmentsListener = supabaseService.subscribeToQuery(
        'assignments',
        {
          filters: [
            {column: 'clientId', operator: 'eq', value: clientId},
            {column: 'serviceWeekId', operator: 'eq', value: weekId},
          ],
        },
        (assignments) => {
          this.handleDirectAssignmentsUpdate(assignments || [], callbacks);
          this.updateLastSyncTime();
        },
        (error) => {
          logger.error('[STARK] Direct assignments listener error:', error);
        }
      );

      // Store listeners for cleanup
      this.listeners.set(listenerId, {
        serviceWeek: serviceWeekListener,
        directAssignments: directAssignmentsListener,
        callbacks,
        clientId,
        weekId,
      });

      return listenerId;
    } catch (error) {
      logger.error('[STARK] Failed to subscribe to assignments:', error);
      throw error;
    }
  }

  /**
   * Handle service week update
   */
  handleServiceWeekUpdate(data, callbacks) {
    if (!data?.assignments) {return;}

    const assignments = Array.isArray(data.assignments)
      ? data.assignments
      : Object.values(data.assignments);

    logger.debug(
      `[STARK] Service week updated: ${assignments.length} assignments`,

    // Emit events for UI updates
    DeviceEventEmitter.emit('assignmentsUpdated', assignments);

    // Call provided callback
    if (callbacks.onUpdate) {
      callbacks.onUpdate(assignments);
    }

    // Cache for offline access
    this.cacheAssignments(assignments);
  }

  /**
   * Handle direct assignments update (backup)
   */
  handleDirectAssignmentsUpdate(assignments, callbacks) {
    logger.debug(
      `[STARK] Direct assignments updated: ${assignments.length} items`,

    // Only use if no service week data
    if (!this.hasRecentServiceWeekData()) {
      DeviceEventEmitter.emit('assignmentsUpdated', assignments);

      if (callbacks.onUpdate) {
        callbacks.onUpdate(assignments);
      }

      this.cacheAssignments(assignments);
    }
  }

  /**
   * Handle specific assignment events
   */
  emitAssignmentEvent(eventType, assignmentData) {
    logger.debug(`[STARK] Emitting event: ${eventType}`, assignmentData);

    // Emit to match web platform events
    DeviceEventEmitter.emit(eventType, {detail: assignmentData});

    // Also emit typed events for mobile-specific handling
    switch (eventType) {
      case this.EVENT_TYPES.PUBLISHED:
        DeviceEventEmitter.emit('showNotification', {
          title: 'New Assignment Available',
          body: `${assignmentData.clientName} - ${assignmentData.shiftTime}`,
          data: assignmentData,
        });
        break;

      case this.EVENT_TYPES.ACCEPTED:
        DeviceEventEmitter.emit('assignmentAccepted', assignmentData);
        break;

      case this.EVENT_TYPES.APPROVED:
        DeviceEventEmitter.emit('payoutTriggered', assignmentData);
        break;
    }
  }

  /**
   * Cache assignments for offline access
   */
  async cacheAssignments(assignments) {
    try {
      const cacheKey = '@assignments_cache';
      const cacheData = {
        assignments,
        timestamp: Date.now(),
      };
      await AsyncStorage.setItem(cacheKey, JSON.stringify(cacheData));
      logger.debug(`[STARK] Cached ${assignments.length} assignments`);
    } catch (error) {
      logger.error('[STARK] Failed to cache assignments:', error);
    }
  }

  /**
   * Load cached assignments (for offline mode)
   */
  async loadCachedAssignments() {
    try {
      const cacheKey = '@assignments_cache';
      const cached = await AsyncStorage.getItem(cacheKey);

      if (cached) {
        const {assignments, timestamp} = JSON.parse(cached);
        const age = Date.now() - timestamp;
        const maxAge = 24 * 60 * 60 * 1000; // 24 hours

        if (age < maxAge) {
          logger.debug(
            `[STARK] Loaded ${assignments.length} cached assignments`,
          );
          return assignments;
        }
      }
    } catch (error) {
      logger.error('[STARK] Failed to load cached assignments:', error);
    }
    return [];
  }

  /**
   * Queue operation for offline processing
   */
  queueOfflineOperation(operation) {
    const queueItem = {
      ...operation,
      timestamp: Date.now(),
      retryCount: 0,
    };

    this.offlineQueue.push(queueItem);
    logger.debug('[STARK] Queued offline operation:', operation.type);

    // Persist queue
    this.persistOfflineQueue();
  }

  /**
   * Process offline queue when back online
   */
  async processOfflineQueue() {
    if (this.offlineQueue.length === 0) {return;}

    logger.debug(
      `[STARK] Processing ${this.offlineQueue.length} offline operations`,

    const processed = [];
    const failed = [];

    for (const operation of this.offlineQueue) {
      try {
        await this.executeQueuedOperation(operation);
        processed.push(operation);
      } catch (error) {
        logger.error('[STARK] Failed to process queued operation:', error);
        operation.retryCount++;

        if (operation.retryCount < 3) {
          failed.push(operation);
        }
      }
    }

    // Update queue with failed items
    this.offlineQueue = failed;
    this.persistOfflineQueue();

    logger.debug(
      `[STARK] Processed ${processed.length} operations, ${failed.length} failed`,
    );
  }

  /**
   * Execute a queued operation
   */
  async executeQueuedOperation(operation) {
    switch (operation.type) {
      case 'UPDATE_ASSIGNMENT':
        return supabaseService.update(
          'assignments',
          operation.assignmentId,
          operation.data
        );

      case 'ACCEPT_ASSIGNMENT':
        return supabaseService.update('assignments', operation.assignmentId, {
          status: 'accepted',
          acceptedBy: operation.valetId,
          acceptedAt: new Date().toISOString(),
        });

      case 'COMPLETE_ASSIGNMENT':
        return supabaseService.update('assignments', operation.assignmentId, {
          status: 'completed',
          completedAt: new Date().toISOString(),
        });

      default:
        logger.warn(`[STARK] Unknown operation type: ${operation.type}`);
    }
  }

  /**
   * Persist offline queue to storage
   */
  async persistOfflineQueue() {
    try {
      await AsyncStorage.setItem(
        '@offline_queue',
        JSON.stringify(this.offlineQueue),
      );
    } catch (error) {
      logger.error('[STARK] Failed to persist offline queue:', error);
    }
  }

  /**
   * Load offline queue from storage
   */
  async loadOfflineQueue() {
    try {
      const queue = await AsyncStorage.getItem('@offline_queue');
      if (queue) {
        this.offlineQueue = JSON.parse(queue);
        logger.debug(
          `[STARK] Loaded ${this.offlineQueue.length} queued operations`,
        );
      }
    } catch (error) {
      logger.error('[STARK] Failed to load offline queue:', error);
    }
  }

  /**
   * Resync assignments after coming back online
   */
  async resyncAssignments() {
    logger.debug('[STARK] Resyncing assignments after reconnection');

    // Re-establish all active listeners
    for (const [listenerId, listenerData] of this.listeners) {
      const {clientId, weekId, callbacks} = listenerData;
      this.subscribeToAssignments(clientId, weekId, callbacks);
    }
  }

  /**
   * Handle listener error with reconnection logic
   */
  handleListenerError(error, listenerId, callbacks) {
    if (this.reconnectAttempts < this.maxReconnectAttempts) {
      this.reconnectAttempts++;
      const delay =
        this.reconnectDelay * Math.pow(2, this.reconnectAttempts - 1);

      logger.debug(
        `[STARK] Reconnecting listener ${listenerId} in ${delay}ms (attempt ${this.reconnectAttempts})`,

      setTimeout(() => {
        const listener = this.listeners.get(listenerId);
        if (listener) {
          this.subscribeToAssignments(
            listener.clientId,
            listener.weekId,
            callbacks,
          );
        }
      }, delay);
    } else {
      logger.error(
        `[STARK] Max reconnection attempts reached for ${listenerId}`,

      if (callbacks.onError) {
        callbacks.onError(error);
      }
    }
  }

  /**
   * Check if we have recent service week data
   */
  hasRecentServiceWeekData() {
    if (!this.lastSyncTime) {return false;}
    const age = Date.now() - this.lastSyncTime;
    return age < 5000; // Consider data recent if less than 5 seconds old
  }

  /**
   * Update last sync timestamp
   */
  updateLastSyncTime() {
    this.lastSyncTime = Date.now();
    this.reconnectAttempts = 0; // Reset reconnect counter on successful sync
  }

  /**
   * Unsubscribe from a specific listener
   */
  unsubscribe(listenerId) {
    const listener = this.listeners.get(listenerId);
    if (listener) {
      if (listener.serviceWeek) {listener.serviceWeek();}
      if (listener.directAssignments) {listener.directAssignments();}
      this.listeners.delete(listenerId);
      logger.debug(`[STARK] Unsubscribed from ${listenerId}`);
    }
  }

  /**
   * Unsubscribe from all listeners
   */
  unsubscribeAll() {
    for (const [listenerId] of this.listeners) {
      this.unsubscribe(listenerId);
    }
    logger.debug('[STARK] Unsubscribed from all listeners');
  }

  /**
   * Get listener metrics for monitoring
   */
  getMetrics() {
    return {
      activeListeners: this.listeners.size,
      offlineQueueSize: this.offlineQueue.length,
      isOnline: this.isOnline,
      lastSyncTime: this.lastSyncTime,
      reconnectAttempts: this.reconnectAttempts,
    };
  }
}

// Export singleton instance
export default new AssignmentListenerService();
