// Migrated from Firebase to pure Supabase
/**
 * STARK CHECK-IN/OUT SERVICE
 * Field-hardened service for reliable check-in/out with offline resilience
 * Handles GPS validation, conflict resolution, and idempotent operations
 *
 * @author Stark (GSeat Pro Field Operations Expert)
 */

import supabaseService from '../supabase/SupabaseService';
import Geolocation from '@react-native-community/geolocation';
import AsyncStorage from '@react-native-async-storage/async-storage';
import NetInfo from '@react-native-community/netinfo';
import {DeviceEventEmitter, Platform} from 'react-native';
import logger from '../../utils/logger/LoggerService.js';

class CheckInOutService {
  constructor() {
    this.pendingOperations = new Map();
    this.conflictResolutionQueue = [];
    this.isProcessing = false;
    this.currentLocation = null;
    this.locationWatchId = null;

    // Configuration
    this.config = {
      maxRetries: 3,
      retryDelay: 1000,
      locationTimeout: 10000,
      locationMaxAge: 5000,
      geofenceRadius: 500, // meters
      conflictWindow: 60000, // 1 minute window for duplicate detection
    };

    // Initialize services
    this.initLocationTracking();
    this.initOfflineQueue();
    this.initNetworkMonitoring();
  }

  /**
   * Initialize continuous location tracking
   */
  initLocationTracking() {
    this.locationWatchId = Geolocation.watchPosition(
      position => {
        this.currentLocation = {
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
          accuracy: position.coords.accuracy,
          timestamp: position.timestamp,
        };
        logger.debug('[STARK] Location updated:', this.currentLocation);
      },
      error => {
        logger.error('[STARK] Location error:', error);
      },
      {
        enableHighAccuracy: true,
        distanceFilter: 10,
        interval: 5000,
        fastestInterval: 2000,
      }
    );
  }

  /**
   * Initialize offline queue
   */
  async initOfflineQueue() {
    try {
      const queue = await AsyncStorage.getItem('@checkin_queue');
      if (queue) {
        const operations = JSON.parse(queue);
        operations.forEach(op => {
          this.pendingOperations.set(op.idempotencyKey, op);
        });
        logger.debug(
          `[STARK] Loaded ${operations.length} pending check-in/out operations`,
        );
      }
    } catch (error) {
      logger.error('[STARK] Failed to load offline queue:', error);
    }
  }

  /**
   * Initialize network monitoring
   */
  initNetworkMonitoring() {
    NetInfo.addEventListener(state => {
      if (state.isConnected && state.isInternetReachable) {
        this.processOfflineQueue();
      }
    });
  }

  /**
   * Perform check-in with full validation and offline support
   */
  async checkIn(assignmentId, clientId, options = {}) {
    const idempotencyKey = `checkin-${assignmentId}-${Date.now()}`;

    logger.debug(`[STARK] Initiating check-in for assignment ${assignmentId}`);

    try {
      // Get current location with validation
      const location = await this.getCurrentLocationWithValidation();

      // Validate geofence if client location is provided
      if (options.clientLocation) {
        const isWithinGeofence = this.validateGeofence(
          location,
          options.clientLocation,
        );
        if (!isWithinGeofence && !options.overrideGeofence) {
          throw new Error('Outside client geofence. Move closer to check in.');
        }
      }

      // Check for conflicts
      const hasConflict = await this.checkForConflicts(assignmentId, 'checkin');
      if (hasConflict) {
        logger.warn(`[STARK] Conflict detected for check-in ${assignmentId}`);
        return this.resolveConflict(assignmentId, 'checkin', idempotencyKey);
      }

      // Prepare check-in data
      const checkInData = {
        assignmentId,
        clientId,
        type: 'checkin',
        timestamp: new Date().toISOString(),
        location: { latitude: location.latitude, longitude: location.longitude },
        accuracy: location.accuracy,
        deviceInfo: {
          platform: Platform.OS,
          version: Platform.Version,
          model: options.deviceModel || 'unknown',
        },
        idempotencyKey,
        valetId: options.valetId,
        shiftStartTime: options.shiftStartTime,
        notes: options.notes || '',
      };

      // Try to execute online
      const result = await this.executeCheckInOut(checkInData);

      if (result.success) {
        // Emit success event
        DeviceEventEmitter.emit('checkInSuccess', {
          assignmentId,
          timestamp: Date.now(),
        });

        // Start shift timer
        this.startShiftTimer(assignmentId);

        return result;
      } else {
        // If not successful, provide detailed error
        const errorMessage = result.error || 'Check-in failed';
        logger.error('[STARK] Check-in not successful:', result);
        
        // Queue for offline processing if network error
        if (result.code === 'NETWORK_ERROR' || this.isNetworkError(new Error(result.error))) {
          return this.queueOfflineOperation(checkInData);
        }
        
        // Otherwise throw with specific error
        throw new Error(errorMessage);
      }

    } catch (error) {
      logger.error('[STARK] Check-in failed:', {
        error: error.message,
        assignmentId,
        stack: error.stack
      });

      // Queue for offline if network error
      if (this.isNetworkError(error)) {
        logger.debug('[STARK] Queuing check-in for offline processing');
        return this.queueOfflineOperation({
          ...checkInData,
          error: error.message,
        });
      }

      // Re-throw with more context
      throw new Error(`Check-in failed: ${error.message}`);
    }
  }

  /**
   * Perform check-out with validation
   */
  async checkOut(assignmentId, clientId, options = {}) {
    const idempotencyKey = `checkout-${assignmentId}-${Date.now()}`;

    logger.debug(`[STARK] Initiating check-out for assignment ${assignmentId}`);

    try {
      // Get current location
      const location = await this.getCurrentLocationWithValidation();

      // Check for conflicts
      const hasConflict = await this.checkForConflicts(
        assignmentId,
        'checkout',
      );
      if (hasConflict) {
        return this.resolveConflict(assignmentId, 'checkout', idempotencyKey);
      }

      // Calculate shift duration
      const shiftDuration = await this.calculateShiftDuration(assignmentId);

      // Prepare check-out data
      const checkOutData = {
        assignmentId,
        clientId,
        type: 'checkout',
        timestamp: new Date().toISOString(),
        location: { latitude: location.latitude, longitude: location.longitude },
        accuracy: location.accuracy,
        shiftDuration,
        idempotencyKey,
        valetId: options.valetId,
        ticketsParked: options.ticketsParked || 0,
        tipsReceived: options.tipsReceived || 0,
        notes: options.notes || '',
      };

      // Try to execute online
      const result = await this.executeCheckInOut(checkOutData);

      if (result.success) {
        // Emit success event
        DeviceEventEmitter.emit('checkOutSuccess', {
          assignmentId,
          duration: shiftDuration,
          timestamp: Date.now(),
        });

        // Stop shift timer
        this.stopShiftTimer(assignmentId);

        return result;
      } else {
        // Queue for offline processing
        return this.queueOfflineOperation(checkOutData);
      }

    } catch (error) {
      logger.error('[STARK] Check-out failed:', error);

      if (this.isNetworkError(error)) {
        return this.queueOfflineOperation({
          ...checkOutData,
          error: error.message,
        });
      }

      throw error;
    }
  }

  /**
   * Execute check-in/out operation with retries
   */
  async executeCheckInOut(data, retryCount = 0) {
    try {
      // Check if operation already exists (idempotency)
      const existing = await this.checkIdempotency(data.idempotencyKey);
      if (existing) {
        logger.debug(
          `[STARK] Operation ${data.idempotencyKey} already processed`,
        );
        return {success: true, duplicate: true, data: existing};
      }

      // Create time entry (handle both snake_case and camelCase)
      const timeEntry = await supabaseService.create('time_entries', {
        assignment_id: data.assignmentId,
        valet_id: data.valetId,
        type: data.type,
        timestamp: data.timestamp,
        location: data.location,
        accuracy: data.accuracy,
        device_info: data.deviceInfo,
        idempotency_key: data.idempotencyKey,
        notes: data.notes || '',
        shift_start_time: data.shiftStartTime,
        shift_duration: data.shiftDuration,
        tickets_parked: data.ticketsParked,
        tips_received: data.tipsReceived
      });

      // Update assignment status with proper column names
      const updateData = {
        status: data.type === 'checkin' ? 'in_progress' : 'completed',
        updated_at: new Date().toISOString(),
      };

      // Add check-in/check-out specific fields
      if (data.type === 'checkin') {
        updateData.check_in_time = data.timestamp;
        updateData.check_in_location = data.location;
        updateData.actual_start_time = data.timestamp;
      } else if (data.type === 'checkout') {
        updateData.check_out_time = data.timestamp;
        updateData.check_out_location = data.location;
        updateData.actual_end_time = data.timestamp;
      }

      // Update assignment with proper error handling
      logger.debug(`[STARK] Updating assignment ${data.assignmentId} with:`, updateData);

      const updateResult = await supabaseService.update('assignments', data.assignmentId, updateData);

      if (updateResult.error) {
        logger.error(`[STARK] Assignment update failed:`, updateResult.error);
        throw new Error(`Failed to update assignment: ${updateResult.error.message}`);
      }

      logger.debug(`[STARK] Assignment updated successfully:`, updateResult);

      // Record idempotency key
      await this.recordIdempotencyKey(data.idempotencyKey, timeEntry.id);

      logger.debug(`[STARK] ${data.type} successful for ${data.assignmentId}`);

      return {
        success: true,
        timeEntryId: timeEntry.id,
        timestamp: Date.now(),
      };

    } catch (error) {
      logger.error('[STARK] Execute check-in/out failed:', {
        error: error.message,
        code: error.code,
        details: error.details,
        hint: error.hint,
        type: data.type,
        assignmentId: data.assignmentId,
        retryCount
      });

      if (retryCount < this.config.maxRetries) {
        const delay = this.config.retryDelay * Math.pow(2, retryCount);
        logger.debug(
          `[STARK] Retrying in ${delay}ms (attempt ${retryCount + 1})`,
        );
        await new Promise(resolve => setTimeout(resolve, delay));
        return this.executeCheckInOut(data, retryCount + 1);
      }

      return {
        success: false, 
        error: error.message || 'Check-in/out failed',
        code: error.code,
        details: error.details
      };
    }
  }

  /**
   * Get current location with validation
   */
  getCurrentLocationWithValidation() {
    return new Promise((resolve, reject) => {
      // First try cached location if recent
      if (this.currentLocation) {
        const age = Date.now() - this.currentLocation.timestamp;
        if (age < this.config.locationMaxAge) {
          resolve(this.currentLocation);
          return;
        }
      }

      // Get fresh location
      Geolocation.getCurrentPosition(
        position => {
          const location = {
            latitude: position.coords.latitude,
            longitude: position.coords.longitude,
            accuracy: position.coords.accuracy,
            timestamp: position.timestamp,
          };

          // Validate accuracy
          if (position.coords.accuracy > 100) {
            logger.warn(
              '[STARK] Low location accuracy:',
              position.coords.accuracy,
            );
          }

          this.currentLocation = location;
          resolve(location);
        },
        error => {
          logger.error('[STARK] Location error:', error);

          // Fallback to last known location if available
          if (this.currentLocation) {
            logger.debug('[STARK] Using last known location');
            resolve(this.currentLocation);
          } else {
            reject(new Error('Unable to determine location'));
          }
        },
        {
          enableHighAccuracy: true,
          timeout: this.config.locationTimeout,
          maximumAge: this.config.locationMaxAge,
        }
      );
    });
  }

  /**
   * Validate geofence
   */
  validateGeofence(userLocation, clientLocation) {
    const distance = this.calculateDistance(
      userLocation.latitude,
      userLocation.longitude,
      clientLocation.latitude,
      clientLocation.longitude,
    );

    logger.debug(`[STARK] Distance to client: ${distance}m`);

    return distance <= this.config.geofenceRadius;
  }

  /**
   * Calculate distance between two coordinates (Haversine formula)
   */
  calculateDistance(lat1, lon1, lat2, lon2) {
    const R = 6371e3; // Earth's radius in meters
    const φ1 = (lat1 * Math.PI) / 180;
    const φ2 = (lat2 * Math.PI) / 180;
    const Δφ = ((lat2 - lat1) * Math.PI) / 180;
    const Δλ = ((lon2 - lon1) * Math.PI) / 180;

    const a =
      Math.sin(Δφ / 2) * Math.sin(Δφ / 2) +
      Math.cos(φ1) * Math.cos(φ2) * Math.sin(Δλ / 2) * Math.sin(Δλ / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

    return R * c;
  }

  /**
   * Check for conflicts (duplicate check-ins)
   */
  async checkForConflicts(assignmentId, type) {
    try {
      const recentEntries = await supabaseService.query('timeEntries', {
        filters: [
          { field: 'assignmentId', operator: 'eq', value: assignmentId },
          { field: 'type', operator: 'eq', value: type },
          { field: 'timestamp', operator: 'gt', value: new Date(Date.now() - this.config.conflictWindow).toISOString() }
        ]
      });

      return recentEntries.length > 0;
    } catch (error) {
      logger.error('[STARK] Conflict check failed:', error);
      return false;
    }
  }

  /**
   * Resolve conflicts
   */
  async resolveConflict(assignmentId, type, idempotencyKey) {
    logger.debug(`[STARK] Resolving conflict for ${type} on ${assignmentId}`);

    // Add to conflict resolution queue
    this.conflictResolutionQueue.push({
      assignmentId,
      type,
      idempotencyKey,
      timestamp: Date.now(),
    });

    // Process queue
    this.processConflictQueue();

    return {
      success: false,
      conflict: true,
      message: 'Conflict detected. Resolution in progress.',
    };
  }

  /**
   * Process conflict resolution queue
   */
  async processConflictQueue() {
    if (this.isProcessing || this.conflictResolutionQueue.length === 0) {return;}

    this.isProcessing = true;

    while (this.conflictResolutionQueue.length > 0) {
      const conflict = this.conflictResolutionQueue.shift();

      try {
        // Verify if conflict still exists
        const stillConflicted = await this.checkForConflicts(
          conflict.assignmentId,
          conflict.type,
        );

        if (!stillConflicted) {
          // Conflict resolved, retry operation
          logger.debug(
            `[STARK] Conflict resolved for ${conflict.assignmentId}`,
          );
        } else {
          // Alert user for manual resolution
          DeviceEventEmitter.emit('conflictNeedsResolution', conflict);
        }
      } catch (error) {
        logger.error('[STARK] Conflict resolution failed:', error);
      }
    }

    this.isProcessing = false;
  }

  /**
   * Queue operation for offline processing
   */
  async queueOfflineOperation(operation) {
    operation.queuedAt = Date.now();
    operation.retryCount = 0;

    this.pendingOperations.set(operation.idempotencyKey, operation);

    // Persist to storage
    await this.persistOfflineQueue();

    logger.debug(`[STARK] Queued ${operation.type} for offline processing`);

    return {
      success: false,
      queued: true,
      message: 'Operation queued for when connection is restored',
    };
  }

  /**
   * Process offline queue
   */
  async processOfflineQueue() {
    if (this.pendingOperations.size === 0) {return;}

    logger.debug(
      `[STARK] Processing ${this.pendingOperations.size} offline operations`
    );

    for (const [key, operation] of this.pendingOperations) {
      try {
        const result = await this.executeCheckInOut(operation);

        if (result.success) {
          this.pendingOperations.delete(key);

          // Emit success event
          DeviceEventEmitter.emit(`${operation.type}Success`, {
            assignmentId: operation.assignmentId,
            timestamp: Date.now(),
            wasOffline: true,
          });
        }
      } catch (error) {
        logger.error('[STARK] Failed to process offline operation:', error);
        operation.retryCount++;

        if (operation.retryCount >= this.config.maxRetries) {
          this.pendingOperations.delete(key);
        }
      }
    }

    // Persist updated queue
    await this.persistOfflineQueue();
  }

  /**
   * Persist offline queue to storage
   */
  async persistOfflineQueue() {
    try {
      const operations = Array.from(this.pendingOperations.values());
      await AsyncStorage.setItem('@checkin_queue', JSON.stringify(operations));
    } catch (error) {
      logger.error('[STARK] Failed to persist offline queue:', error);
    }
  }

  /**
   * Check idempotency
   */
  async checkIdempotency(key) {
    try {
      const record = await supabaseService.getById('idempotencyKeys', key);
      return record || null;
    } catch (error) {
      logger.error('[STARK] Idempotency check failed:', error);
      return null;
    }
  }

  /**
   * Record idempotency key
   */
  async recordIdempotencyKey(key, referenceId) {
    try {
      await supabaseService.upsert('idempotencyKeys', {
        id: key,
        referenceId,
        createdAt: new Date().toISOString(),
        expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(), // 24 hours
      }, key);
    } catch (error) {
      logger.error('[STARK] Failed to record idempotency key:', error);
    }
  }

  /**
   * Calculate shift duration
   */
  async calculateShiftDuration(assignmentId) {
    try {
      const checkIns = await supabaseService.query('timeEntries', {
        filters: [
          { field: 'assignmentId', operator: 'eq', value: assignmentId },
          { field: 'type', operator: 'eq', value: 'checkin' }
        ],
        orderBy: { field: 'timestamp', ascending: false },
        limit: 1
      });

      if (checkIns.length > 0) {
        const checkInTime = new Date(checkIns[0].timestamp);
        const duration = Date.now() - checkInTime.getTime();
        return Math.round(duration / 1000); // Return in seconds
      }

      return 0;
    } catch (error) {
      logger.error('[STARK] Failed to calculate shift duration:', error);
      return 0;
    }
  }

  /**
   * Start shift timer
   */
  startShiftTimer(assignmentId) {
    AsyncStorage.setItem(`@shift_start_${assignmentId}`, Date.now().toString());
  }

  /**
   * Stop shift timer
   */
  stopShiftTimer(assignmentId) {
    AsyncStorage.removeItem(`@shift_start_${assignmentId}`);
  }

  /**
   * Check if error is network-related
   */
  isNetworkError(error) {
    return (
      error.code === 'unavailable' ||
      error.code === 'network-request-failed' ||
      error.message.includes('network')
    );
  }

  /**
   * Get service metrics
   */
  getMetrics() {
    return {
      pendingOperations: this.pendingOperations.size,
      conflictQueue: this.conflictResolutionQueue.length,
      currentLocation: this.currentLocation,
      isProcessing: this.isProcessing,
    };
  }

  /**
   * Cleanup service
   */
  cleanup() {
    if (this.locationWatchId) {
      Geolocation.clearWatch(this.locationWatchId);
    }
  }
}

// Export singleton instance
export default new CheckInOutService();
