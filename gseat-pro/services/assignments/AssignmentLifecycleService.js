/**
 * ASSIGNMENT LIFECYCLE SERVICE - GSeat Pro Native
 * Core service for valet assignment operations
 * Handles accept, decline, check-in, check-out, documentation
 * 
 * Critical for Friday launch - 90% of platform usage
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import NetInfo from '@react-native-community/netinfo';
import { Platform } from 'react-native';
import Geolocation from '@react-native-community/geolocation';
import { supabase } from '../../utils/supabase';
import { enhancedActivityService } from '../activity/EnhancedActivityService';
import logger from '../../utils/logger/LoggerService';
import PersonalCalendarService from '../../../bricksOS/calendar/logic/PersonalCalendarService';
import AssignmentRadioIntegrationService from '../AssignmentRadioIntegrationService.js';
import SoundService from '../SoundService';

const ASSIGNMENT_STATUS = {
  DRAFT: 'draft',
  PUBLISHED: 'published',
  OFFERED: 'offered',
  ACCEPTED: 'accepted',
  CONFIRMED: 'confirmed',
  IN_PROGRESS: 'in_progress',
  COMPLETED: 'completed',
  APPROVED: 'approved',
  DECLINED: 'declined',
  DROPPED: 'dropped',
  CANCELLED: 'cancelled'
};

class AssignmentLifecycleService {
  constructor() {
    this.offlineQueue = [];
    this.isOnline = true;
    this.currentLocation = null;
    
    // Initialize network monitoring
    this.initNetworkMonitoring();
    
    // Load offline queue on startup
    this.loadOfflineQueue();
    
    // Setup location tracking
    this.initLocationTracking();
  }

  /**
   * Initialize network monitoring
   */
  initNetworkMonitoring() {
    NetInfo.addEventListener(state => {
      const wasOffline = !this.isOnline;
      this.isOnline = state.isConnected && state.isInternetReachable;
      
      if (wasOffline && this.isOnline) {
        // Process queued operations when back online
        this.processOfflineQueue();
      }
    });
  }

  /**
   * Initialize location tracking
   */
  initLocationTracking() {
    // Request permission and get initial location
    Geolocation.requestAuthorization();
    
    // Watch position for real-time updates
    this.locationWatcher = Geolocation.watchPosition(
      position => {
        this.currentLocation = {
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
          accuracy: position.coords.accuracy,
          timestamp: position.timestamp
        };
      },
      error => logger.warn('Location error:', error),
      {
        enableHighAccuracy: true,
        distanceFilter: 10,
        interval: 5000
      }
    );
  }

  /**
   * Accept an assignment
   */
  async acceptAssignment(assignmentId, valetId, valetName) {
    try {
      const updateData = {
        status: ASSIGNMENT_STATUS.ACCEPTED,
        valetId,
        valetName,
        acceptedAt: new Date().toISOString(),
        acceptedLocation: this.currentLocation
      };

      if (this.isOnline) {
        // Direct update to Supabase
        const { data, error } = await supabase
          .from('assignments')
          .update(updateData)
          .eq('id', assignmentId)
          .select()
          .single();

        if (error) throw error;

        // 🪙 Play coin sound for accepting assignment (XP earned!)
        SoundService.playCoin();

        // Log activity
        await enhancedActivityService.logActivity({
          type: 'assignment_accepted',
          entityType: 'assignment',
          entityId: assignmentId,
          userId: valetId,
          description: `Assignment accepted by ${valetName}`,
          metadata: { location: this.currentLocation }
        });

        // Cache for offline access
        await this.cacheAssignment(data);

        // Auto check-in and join location channel
        await this.autoCheckInAndJoinChannel(data, valetId, valetName);

        // Sync to valet's personal calendar (non-blocking)
        this.syncToPersonalCalendar(data, valetId).catch(error => {
          logger.warn('⚠️ Calendar sync failed (assignment still accepted):', error);
        });

        return data;
      } else {
        // Queue for offline processing
        this.queueOfflineOperation({
          type: 'ACCEPT_ASSIGNMENT',
          assignmentId,
          data: updateData,
          timestamp: Date.now()
        });

        // Update local cache
        await this.updateLocalAssignment(assignmentId, updateData);

        // 🪙 Play coin sound even in offline mode
        SoundService.playCoin();

        return { ...updateData, id: assignmentId, offline: true };
      }
    } catch (error) {
      logger.error('Failed to accept assignment:', error);
      throw error;
    }
  }

  /**
   * Decline an assignment
   */
  async declineAssignment(assignmentId, valetId, reason = '') {
    try {
      const updateData = {
        status: ASSIGNMENT_STATUS.DECLINED,
        declinedBy: valetId,
        declinedAt: new Date().toISOString(),
        declineReason: reason
      };

      if (this.isOnline) {
        const { data, error } = await supabase
          .from('assignments')
          .update(updateData)
          .eq('id', assignmentId)
          .select()
          .single();

        if (error) throw error;

        // 🧱 Play brick smash sound for declining assignment
        SoundService.playBrickSmash();

        await enhancedActivityService.logActivity({
          type: 'assignment_declined',
          entityType: 'assignment',
          entityId: assignmentId,
          userId: valetId,
          description: `Assignment declined${reason ? ': ' + reason : ''}`,
        });

        return data;
      } else {
        this.queueOfflineOperation({
          type: 'DECLINE_ASSIGNMENT',
          assignmentId,
          data: updateData,
          timestamp: Date.now()
        });

        await this.updateLocalAssignment(assignmentId, updateData);

        // 🧱 Play brick smash sound even in offline mode
        SoundService.playBrickSmash();

        return { ...updateData, id: assignmentId, offline: true };
      }
    } catch (error) {
      logger.error('Failed to decline assignment:', error);
      throw error;
    }
  }

  /**
   * Check in to start an assignment
   */
  async checkInAssignment(assignmentId, valetId, metadata = {}) {
    try {
      const updateData = {
        status: ASSIGNMENT_STATUS.IN_PROGRESS,
        actualStartTime: new Date().toISOString(),
        checkInLocation: this.currentLocation,
        checkInMetadata: {
          ...metadata,
          device: Platform.OS,
          timestamp: Date.now()
        }
      };

      if (this.isOnline) {
        const { data, error } = await supabase
          .from('assignments')
          .update(updateData)
          .eq('id', assignmentId)
          .select()
          .single();

        if (error) throw error;

        await enhancedActivityService.logActivity({
          type: 'assignment_checked_in',
          entityType: 'assignment',
          entityId: assignmentId,
          userId: valetId,
          description: 'Checked in to assignment',
          metadata: { location: this.currentLocation }
        });

        // Start tracking work time
        await this.startWorkTracking(assignmentId, valetId);
        
        return data;
      } else {
        this.queueOfflineOperation({
          type: 'CHECK_IN_ASSIGNMENT',
          assignmentId,
          data: updateData,
          timestamp: Date.now()
        });
        
        await this.updateLocalAssignment(assignmentId, updateData);
        return { ...updateData, id: assignmentId, offline: true };
      }
    } catch (error) {
      logger.error('Failed to check in:', error);
      throw error;
    }
  }

  /**
   * Check out to complete an assignment
   */
  async checkOutAssignment(assignmentId, valetId, completionData = {}) {
    try {
      const { notes, photos = [], actualHours, tipAmount = 0 } = completionData;
      
      // Calculate actual hours if not provided
      const assignment = await this.getLocalAssignment(assignmentId);
      const startTime = assignment?.actualStartTime || assignment?.checkInMetadata?.timestamp;
      const endTime = new Date().toISOString();
      const calculatedHours = actualHours || (startTime ? 
        (new Date(endTime) - new Date(startTime)) / (1000 * 60 * 60) : 
        assignment?.hours || 8);

      const updateData = {
        status: ASSIGNMENT_STATUS.COMPLETED,
        actualEndTime: endTime,
        actualHours: calculatedHours,
        completionNotes: notes,
        completionPhotos: photos,
        tipAmount,
        checkOutLocation: this.currentLocation,
        checkOutMetadata: {
          device: Platform.OS,
          timestamp: Date.now()
        }
      };

      if (this.isOnline) {
        // Upload photos if any
        if (photos.length > 0) {
          updateData.completionPhotos = await this.uploadPhotos(photos, assignmentId);
        }

        const { data, error } = await supabase
          .from('assignments')
          .update(updateData)
          .eq('id', assignmentId)
          .select()
          .single();

        if (error) throw error;

        await enhancedActivityService.logActivity({
          type: 'assignment_completed',
          entityType: 'assignment',
          entityId: assignmentId,
          userId: valetId,
          description: `Assignment completed (${calculatedHours.toFixed(1)} hours)`,
          metadata: { 
            location: this.currentLocation,
            hours: calculatedHours,
            hasPhotos: photos.length > 0,
            hasNotes: !!notes
          }
        });

        // Stop work tracking
        await this.stopWorkTracking(assignmentId, valetId);

        // Handle radio integration for check-out
        try {
          if (AssignmentRadioIntegrationService.isInitialized) {
            await AssignmentRadioIntegrationService.handleAssignmentCheckOut(data, valetId);
          }
        } catch (radioError) {
          logger.error('❌ Radio integration error during check-out:', radioError);
          // Don't fail the check-out if radio integration fails
        }

        return data;
      } else {
        this.queueOfflineOperation({
          type: 'CHECK_OUT_ASSIGNMENT',
          assignmentId,
          data: updateData,
          timestamp: Date.now(),
          photos // Store photos locally for later upload
        });
        
        await this.updateLocalAssignment(assignmentId, updateData);
        return { ...updateData, id: assignmentId, offline: true };
      }
    } catch (error) {
      logger.error('Failed to check out:', error);
      throw error;
    }
  }

  /**
   * Drop an assignment (emergency cancellation)
   */
  async dropAssignment(assignmentId, valetId, reason) {
    try {
      const updateData = {
        status: ASSIGNMENT_STATUS.DROPPED,
        droppedBy: valetId,
        droppedAt: new Date().toISOString(),
        dropReason: reason,
        dropLocation: this.currentLocation
      };

      if (this.isOnline) {
        const { data, error } = await supabase
          .from('assignments')
          .update(updateData)
          .eq('id', assignmentId)
          .select()
          .single();

        if (error) throw error;

        await enhancedActivityService.logActivity({
          type: 'assignment_dropped',
          entityType: 'assignment',
          entityId: assignmentId,
          userId: valetId,
          description: `Assignment dropped: ${reason}`,
          metadata: { location: this.currentLocation }
        });

        // Notify KOT immediately
        await this.notifyKOTOfDrop(assignmentId, valetId, reason);
        
        return data;
      } else {
        this.queueOfflineOperation({
          type: 'DROP_ASSIGNMENT',
          assignmentId,
          data: updateData,
          timestamp: Date.now()
        });
        
        await this.updateLocalAssignment(assignmentId, updateData);
        return { ...updateData, id: assignmentId, offline: true };
      }
    } catch (error) {
      logger.error('Failed to drop assignment:', error);
      throw error;
    }
  }

  /**
   * Add documentation to an assignment (photos, notes, incidents)
   */
  async addDocumentation(assignmentId, valetId, documentation) {
    try {
      const { type, content, metadata = {} } = documentation;
      
      const docEntry = {
        id: `doc_${Date.now()}`,
        type, // 'photo', 'note', 'incident', 'customer_feedback'
        content,
        metadata: {
          ...metadata,
          location: this.currentLocation,
          timestamp: Date.now(),
          addedBy: valetId
        }
      };

      if (this.isOnline) {
        // Get current assignment
        const { data: assignment, error: fetchError } = await supabase
          .from('assignments')
          .select('documentation')
          .eq('id', assignmentId)
          .single();

        if (fetchError) throw fetchError;

        const currentDocs = assignment.documentation || [];
        currentDocs.push(docEntry);

        const { data, error } = await supabase
          .from('assignments')
          .update({ documentation: currentDocs })
          .eq('id', assignmentId)
          .select()
          .single();

        if (error) throw error;

        await enhancedActivityService.logActivity({
          type: `documentation_added_${type}`,
          entityType: 'assignment',
          entityId: assignmentId,
          userId: valetId,
          description: `Added ${type} documentation`,
          metadata: docEntry
        });

        return data;
      } else {
        this.queueOfflineOperation({
          type: 'ADD_DOCUMENTATION',
          assignmentId,
          data: docEntry,
          timestamp: Date.now()
        });
        
        // Update local cache
        const assignment = await this.getLocalAssignment(assignmentId);
        const docs = assignment.documentation || [];
        docs.push(docEntry);
        await this.updateLocalAssignment(assignmentId, { documentation: docs });
        
        return { documentation: docs, id: assignmentId, offline: true };
      }
    } catch (error) {
      logger.error('Failed to add documentation:', error);
      throw error;
    }
  }

  /**
   * Upload photos to storage
   */
  async uploadPhotos(photos, assignmentId) {
    const uploadedUrls = [];
    
    for (const photo of photos) {
      try {
        const fileName = `assignments/${assignmentId}/${Date.now()}_${photo.name || 'photo.jpg'}`;
        
        const { data, error } = await supabase.storage
          .from('assignment-photos')
          .upload(fileName, photo.data, {
            contentType: photo.type || 'image/jpeg'
          });

        if (error) throw error;

        const { data: urlData } = supabase.storage
          .from('assignment-photos')
          .getPublicUrl(fileName);

        uploadedUrls.push(urlData.publicUrl);
      } catch (error) {
        logger.error('Failed to upload photo:', error);
      }
    }
    
    return uploadedUrls;
  }

  /**
   * Start tracking work time
   */
  async startWorkTracking(assignmentId, valetId) {
    const trackingKey = `@work_tracking_${assignmentId}`;
    const trackingData = {
      assignmentId,
      valetId,
      startTime: Date.now(),
      checkpoints: []
    };
    
    await AsyncStorage.setItem(trackingKey, JSON.stringify(trackingData));
    
    // Set up periodic checkpoint saves (every 5 minutes)
    this.trackingIntervals = this.trackingIntervals || {};
    this.trackingIntervals[assignmentId] = setInterval(async () => {
      const data = await AsyncStorage.getItem(trackingKey);
      if (data) {
        const tracking = JSON.parse(data);
        tracking.checkpoints.push({
          time: Date.now(),
          location: this.currentLocation
        });
        await AsyncStorage.setItem(trackingKey, JSON.stringify(tracking));
      }
    }, 5 * 60 * 1000);
  }

  /**
   * Stop tracking work time
   */
  async stopWorkTracking(assignmentId, valetId) {
    // Clear tracking interval
    if (this.trackingIntervals?.[assignmentId]) {
      clearInterval(this.trackingIntervals[assignmentId]);
      delete this.trackingIntervals[assignmentId];
    }
    
    // Save final tracking data
    const trackingKey = `@work_tracking_${assignmentId}`;
    const data = await AsyncStorage.getItem(trackingKey);
    if (data) {
      const tracking = JSON.parse(data);
      tracking.endTime = Date.now();
      tracking.totalHours = (tracking.endTime - tracking.startTime) / (1000 * 60 * 60);
      
      // Store in completed tracking
      const completedKey = `@completed_tracking_${assignmentId}`;
      await AsyncStorage.setItem(completedKey, JSON.stringify(tracking));
      
      // Clear active tracking
      await AsyncStorage.removeItem(trackingKey);
    }
  }

  /**
   * Cache assignment locally
   */
  async cacheAssignment(assignment) {
    const key = `@assignment_${assignment.id}`;
    await AsyncStorage.setItem(key, JSON.stringify({
      ...assignment,
      cachedAt: Date.now()
    }));
  }

  /**
   * Get local assignment
   */
  async getLocalAssignment(assignmentId) {
    const key = `@assignment_${assignmentId}`;
    const data = await AsyncStorage.getItem(key);
    return data ? JSON.parse(data) : null;
  }

  /**
   * Update local assignment
   */
  async updateLocalAssignment(assignmentId, updates) {
    const assignment = await this.getLocalAssignment(assignmentId) || { id: assignmentId };
    const updated = { ...assignment, ...updates, updatedAt: Date.now() };
    await this.cacheAssignment(updated);
    return updated;
  }

  /**
   * Queue offline operation
   */
  async queueOfflineOperation(operation) {
    this.offlineQueue.push(operation);
    await this.persistOfflineQueue();
    logger.info(`Queued offline operation: ${operation.type}`);
  }

  /**
   * Process offline queue
   */
  async processOfflineQueue() {
    if (this.offlineQueue.length === 0) return;
    
    logger.info(`Processing ${this.offlineQueue.length} offline operations`);
    const processed = [];
    const failed = [];
    
    for (const operation of this.offlineQueue) {
      try {
        await this.executeQueuedOperation(operation);
        processed.push(operation);
      } catch (error) {
        logger.error('Failed to process queued operation:', error);
        failed.push(operation);
      }
    }
    
    this.offlineQueue = failed;
    await this.persistOfflineQueue();
    
    logger.info(`Processed ${processed.length} operations, ${failed.length} failed`);
  }

  /**
   * Execute queued operation
   */
  async executeQueuedOperation(operation) {
    const { type, assignmentId, data } = operation;
    
    switch (type) {
      case 'ACCEPT_ASSIGNMENT':
        return supabase.from('assignments').update(data).eq('id', assignmentId);
      
      case 'DECLINE_ASSIGNMENT':
        return supabase.from('assignments').update(data).eq('id', assignmentId);
      
      case 'CHECK_IN_ASSIGNMENT':
        return supabase.from('assignments').update(data).eq('id', assignmentId);
      
      case 'CHECK_OUT_ASSIGNMENT':
        // Upload photos first if any
        if (operation.photos?.length > 0) {
          data.completionPhotos = await this.uploadPhotos(operation.photos, assignmentId);
        }
        return supabase.from('assignments').update(data).eq('id', assignmentId);
      
      case 'DROP_ASSIGNMENT':
        await this.notifyKOTOfDrop(assignmentId, data.droppedBy, data.dropReason);
        return supabase.from('assignments').update(data).eq('id', assignmentId);
      
      case 'ADD_DOCUMENTATION':
        const { data: assignment } = await supabase
          .from('assignments')
          .select('documentation')
          .eq('id', assignmentId)
          .single();
        
        const docs = assignment.documentation || [];
        docs.push(data);
        
        return supabase
          .from('assignments')
          .update({ documentation: docs })
          .eq('id', assignmentId);
      
      default:
        throw new Error(`Unknown operation type: ${type}`);
    }
  }

  /**
   * Persist offline queue
   */
  async persistOfflineQueue() {
    await AsyncStorage.setItem('@offline_queue', JSON.stringify(this.offlineQueue));
  }

  /**
   * Load offline queue
   */
  async loadOfflineQueue() {
    const queue = await AsyncStorage.getItem('@offline_queue');
    if (queue) {
      this.offlineQueue = JSON.parse(queue);
      logger.info(`Loaded ${this.offlineQueue.length} queued operations`);
    }
  }

  /**
   * Notify KOT of dropped assignment
   */
  async notifyKOTOfDrop(assignmentId, valetId, reason) {
    // Send push notification to KOTs
    // This would integrate with your push notification service
    logger.info(`Notifying KOT of dropped assignment: ${assignmentId}`);
  }

  /**
   * Get assignment statistics for valet
   */
  async getValetStats(valetId, dateRange = 'today') {
    try {
      let startDate, endDate;
      const now = new Date();
      
      switch (dateRange) {
        case 'today':
          startDate = new Date(now.setHours(0, 0, 0, 0)).toISOString();
          endDate = new Date(now.setHours(23, 59, 59, 999)).toISOString();
          break;
        case 'week':
          startDate = new Date(now.setDate(now.getDate() - 7)).toISOString();
          endDate = new Date().toISOString();
          break;
        case 'month':
          startDate = new Date(now.setMonth(now.getMonth() - 1)).toISOString();
          endDate = new Date().toISOString();
          break;
      }

      const { data, error } = await supabase
        .from('assignments')
        .select('*')
        .eq('valetId', valetId)
        .gte('date', startDate)
        .lte('date', endDate);

      if (error) throw error;

      const stats = {
        total: data.length,
        completed: data.filter(a => a.status === ASSIGNMENT_STATUS.COMPLETED).length,
        inProgress: data.filter(a => a.status === ASSIGNMENT_STATUS.IN_PROGRESS).length,
        upcoming: data.filter(a => a.status === ASSIGNMENT_STATUS.CONFIRMED).length,
        totalHours: data.reduce((sum, a) => sum + (a.actualHours || a.hours || 0), 0),
        totalEarnings: data.reduce((sum, a) => sum + (a.valetEarnings || 0), 0),
        avgRating: 4.8 // Placeholder - would come from reviews
      };

      return stats;
    } catch (error) {
      logger.error('Failed to get valet stats:', error);
      return null;
    }
  }

  /**
   * Cleanup on service destruction
   */
  cleanup() {
    if (this.locationWatcher) {
      Geolocation.clearWatch(this.locationWatcher);
    }
    
    // Clear all tracking intervals
    if (this.trackingIntervals) {
      Object.values(this.trackingIntervals).forEach(interval => clearInterval(interval));
    }
  }

  /**
   * Auto check-in and join location channel when assignment is accepted
   */
  async autoCheckInAndJoinChannel(assignment, valetId, valetName) {
    try {
      logger.debug('🎯 Auto check-in and channel join for assignment:', assignment.id);

      // 1. Auto check-in to assignment
      await this.autoCheckIn(assignment, valetId, valetName);

      // 2. Initialize radio integration service if needed
      if (!AssignmentRadioIntegrationService.isInitialized) {
        await AssignmentRadioIntegrationService.initialize();
      }

      // 3. Handle assignment check-in for radio integration
      await AssignmentRadioIntegrationService.handleAssignmentCheckIn(assignment, valetId);

      // 4. Update valet status and location
      await this.updateValetLocationStatus(assignment, valetId);

      logger.debug('✅ Auto check-in and channel join completed');
    } catch (error) {
      logger.error('❌ Error in auto check-in and channel join:', error);
      // Don't throw - assignment acceptance should still succeed
    }
  }

  /**
   * Sync assignment to valet's personal calendar (Google or Apple)
   */
  async syncToPersonalCalendar(assignment, valetId) {
    try {
      logger.debug('📅 Syncing assignment to personal calendar:', assignment.id);

      // Fetch valet's calendar settings
      const { data: calendarSettings, error: fetchError } = await supabase
        .from('valet_calendar_settings')
        .select('*')
        .eq('valet_id', valetId)
        .single();

      if (fetchError) {
        // No calendar settings found - skip sync
        if (fetchError.code === 'PGRST116') {
          logger.debug('No calendar settings configured for valet:', valetId);
          return;
        }
        throw fetchError;
      }

      // Check if calendar sync is enabled and auto-sync is on
      if (!calendarSettings.sync_enabled || !calendarSettings.auto_sync_on_accept) {
        logger.debug('Calendar sync disabled for valet:', valetId);
        return;
      }

      // Check if provider is configured
      if (calendarSettings.provider === 'none' || !calendarSettings.provider) {
        logger.debug('No calendar provider configured for valet:', valetId);
        return;
      }

      // Initialize calendar service
      const calendarService = new PersonalCalendarService(calendarSettings);

      // Sync assignment to calendar
      const result = await calendarService.syncAssignment(assignment, 'create');

      if (result && result.id) {
        // Store calendar event ID in assignment
        await supabase
          .from('assignments')
          .update({
            valet_calendar_synced: true,
            valet_calendar_event_id: result.id
          })
          .eq('id', assignment.id);

        logger.debug('✅ Assignment synced to personal calendar:', result.id);

        // Log activity
        await enhancedActivityService.logActivity({
          type: 'assignment_calendar_synced',
          entityType: 'assignment',
          entityId: assignment.id,
          userId: valetId,
          description: `Assignment synced to ${calendarSettings.provider} calendar`,
          metadata: {
            provider: calendarSettings.provider,
            calendarEventId: result.id
          }
        });
      }

      return result;
    } catch (error) {
      logger.error('❌ Error syncing to personal calendar:', error);
      // Don't throw - assignment acceptance should still succeed even if calendar sync fails
    }
  }

  /**
   * Auto check-in to assignment
   */
  async autoCheckIn(assignment, valetId, valetName) {
    try {
      logger.debug('📍 Auto checking in to assignment:', assignment.id);

      const checkInData = {
        status: ASSIGNMENT_STATUS.IN_PROGRESS,
        checkedInAt: new Date().toISOString(),
        checkedInLocation: this.currentLocation,
        autoCheckedIn: true // Flag to indicate this was automatic
      };

      // Update assignment status to in_progress
      const { data, error } = await supabase
        .from('assignments')
        .update(checkInData)
        .eq('id', assignment.id)
        .select()
        .single();

      if (error) throw error;

      // Log activity
      await enhancedActivityService.logActivity({
        type: 'assignment_auto_checked_in',
        entityType: 'assignment',
        entityId: assignment.id,
        userId: valetId,
        description: `Auto checked in to assignment by ${valetName}`,
        metadata: {
          location: this.currentLocation,
          autoCheckedIn: true,
          assignmentLocation: assignment.location
        }
      });

      // Start work tracking
      await this.startWorkTracking(assignment.id, valetId);

      logger.debug('✅ Auto check-in completed');
      return data;
    } catch (error) {
      logger.error('❌ Error in auto check-in:', error);
      throw error;
    }
  }

  /**
   * Join location-based radio channel
   */
  async joinLocationChannel(assignment, valetId) {
    try {
      logger.debug('📻 Joining location channel for assignment:', assignment.id);

      // Get or create location channel
      const locationChannel = await this.getOrCreateLocationChannel(assignment);

      // Add valet to channel
      await this.addValetToChannel(locationChannel.id, valetId);

      // Store current channel for RealRap Radio
      await this.setActiveRadioChannel(locationChannel, valetId);

      logger.debug('✅ Joined location channel:', locationChannel.name);
      return locationChannel;
    } catch (error) {
      logger.error('❌ Error joining location channel:', error);
      throw error;
    }
  }

  /**
   * Get or create location-based radio channel
   */
  async getOrCreateLocationChannel(assignment) {
    try {
      const channelName = `${assignment.location} - Live`;
      const channelKey = assignment.location.toLowerCase().replace(/[^a-z0-9]/g, '-');

      // Check if channel exists
      let { data: existingChannel, error } = await supabase
        .from('radio_channels')
        .select('*')
        .eq('location', assignment.location)
        .eq('type', 'location')
        .single();

      if (existingChannel) {
        return existingChannel;
      }

      // Create new location channel
      const { data: newChannel, error: createError } = await supabase
        .from('radio_channels')
        .insert({
          id: `loc_${channelKey}_${Date.now()}`,
          name: channelName,
          description: `Live radio for ${assignment.location} location`,
          type: 'location',
          location: assignment.location,
          is_active: true,
          created_at: new Date().toISOString()
        })
        .select()
        .single();

      if (createError) throw createError;

      logger.debug('✅ Created new location channel:', newChannel.name);
      return newChannel;
    } catch (error) {
      logger.error('❌ Error getting/creating location channel:', error);
      throw error;
    }
  }

  /**
   * Add valet to radio channel
   */
  async addValetToChannel(channelId, valetId) {
    try {
      // Check if already a member
      const { data: existingMember } = await supabase
        .from('radio_channel_members')
        .select('*')
        .eq('channel_id', channelId)
        .eq('valet_id', valetId)
        .single();

      if (existingMember) {
        // Update to active
        await supabase
          .from('radio_channel_members')
          .update({
            is_active: true,
            joined_at: new Date().toISOString()
          })
          .eq('id', existingMember.id);
      } else {
        // Add as new member
        await supabase
          .from('radio_channel_members')
          .insert({
            channel_id: channelId,
            valet_id: valetId,
            is_active: true,
            joined_at: new Date().toISOString()
          });
      }

      logger.debug('✅ Added valet to channel:', channelId);
    } catch (error) {
      logger.error('❌ Error adding valet to channel:', error);
      throw error;
    }
  }

  /**
   * Set active radio channel for RealRap Radio
   */
  async setActiveRadioChannel(channel, valetId) {
    try {
      // Store in AsyncStorage for RealRap Radio to pick up
      const channelData = {
        id: channel.id,
        name: channel.name,
        type: 'location',
        location: channel.location,
        autoJoined: true,
        joinedAt: new Date().toISOString()
      };

      await AsyncStorage.setItem('activeRadioChannel', JSON.stringify(channelData));
      await AsyncStorage.setItem('lastActiveRealRap', JSON.stringify({
        channelId: channel.id,
        conversationId: null,
        type: 'channel',
        timestamp: new Date().toISOString()
      }));

      logger.debug('✅ Set active radio channel:', channel.name);
    } catch (error) {
      logger.error('❌ Error setting active radio channel:', error);
      throw error;
    }
  }

  /**
   * Update valet location status
   */
  async updateValetLocationStatus(assignment, valetId) {
    try {
      // Update valet's current location and status
      await supabase
        .from('valets')
        .update({
          current_location: assignment.location,
          location_id: assignment.location_id,
          status: 'on_assignment',
          updated_at: new Date().toISOString()
        })
        .eq('id', valetId);

      logger.debug('✅ Updated valet location status');
    } catch (error) {
      logger.error('❌ Error updating valet location status:', error);
      throw error;
    }
  }
}

// Export singleton instance
export default new AssignmentLifecycleService();