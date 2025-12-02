/**
 * Assignment Action Tracking Service
 * Tracks valet actions on assignments (accept, decline, view, timeout)
 * Provides analytics for assignment distribution optimization
 */

import { supabase } from '../../utils/supabase';
import logger from '../../utils/logger/LoggerService.js';
import * as Location from 'expo-location';
import { Platform } from 'react-native';
import Constants from 'expo-constants';

class AssignmentActionTrackingService {
  constructor() {
    this.viewStartTimes = new Map(); // Track when user started viewing assignments
    this.isInitialized = false;
  }

  /**
   * Convert 12-hour time format (11:00 PM) to 24-hour format (23:00:00)
   */
  convertTo24HourFormat(time12h) {
    if (!time12h) return null;

    // If already in 24-hour format (HH:MM:SS or HH:MM), return as-is
    if (!/AM|PM/i.test(time12h)) {
      // Ensure it has seconds
      return time12h.includes(':') && time12h.split(':').length === 2
        ? `${time12h}:00`
        : time12h;
    }

    try {
      const [time, modifier] = time12h.trim().split(' ');
      let [hours, minutes] = time.split(':');

      hours = parseInt(hours, 10);

      if (modifier.toUpperCase() === 'PM' && hours !== 12) {
        hours += 12;
      } else if (modifier.toUpperCase() === 'AM' && hours === 12) {
        hours = 0;
      }

      return `${hours.toString().padStart(2, '0')}:${minutes}:00`;
    } catch (error) {
      logger.warn('⚠️ Failed to convert time format:', time12h, error);
      return null;
    }
  }

  /**
   * Initialize the tracking service
   */
  async initialize() {
    try {
      logger.debug('📊 Initializing Assignment Action Tracking Service');
      this.isInitialized = true;
      logger.debug('✅ Assignment Action Tracking Service initialized');
    } catch (error) {
      logger.error('❌ Error initializing Assignment Action Tracking Service:', error);
      throw error;
    }
  }

  /**
   * Track when a valet starts viewing an assignment
   * @param {string} assignmentId - Assignment ID
   * @param {string} valetId - Valet ID
   * @param {Object} assignment - Assignment data
   */
  async trackAssignmentView(assignmentId, valetId, assignment) {
    try {
      const viewStartTime = Date.now();
      this.viewStartTimes.set(assignmentId, viewStartTime);

      // Get current location (non-blocking)
      const location = await this.getCurrentLocation().catch(() => null);

      // Track the view action
      await this.recordAction({
        assignmentId,
        valetId,
        actionType: 'view',
        assignment,
        location,
        viewDurationSeconds: 0, // Will be updated when view ends
        timeToDecisionSeconds: 0
      });

      logger.debug('📊 Tracked assignment view:', assignmentId);
    } catch (error) {
      logger.error('❌ Error tracking assignment view:', error);
      // Don't throw - tracking shouldn't break the app
    }
  }

  /**
   * Track assignment acceptance
   * @param {string} assignmentId - Assignment ID
   * @param {string} valetId - Valet ID
   * @param {Object} assignment - Assignment data
   */
  async trackAssignmentAccept(assignmentId, valetId, assignment) {
    try {
      const viewStartTime = this.viewStartTimes.get(assignmentId);
      const now = Date.now();
      const viewDuration = viewStartTime ? Math.floor((now - viewStartTime) / 1000) : 0;
      const location = await this.getCurrentLocation().catch(() => null);

      await this.recordAction({
        assignmentId,
        valetId,
        actionType: 'accept',
        assignment,
        location,
        viewDurationSeconds: viewDuration,
        timeToDecisionSeconds: viewDuration
      });

      // Clean up view tracking
      this.viewStartTimes.delete(assignmentId);

      logger.debug('📊 Tracked assignment accept:', assignmentId);
    } catch (error) {
      logger.error('❌ Error tracking assignment accept:', error);
    }
  }

  /**
   * Track assignment decline
   * @param {string} assignmentId - Assignment ID
   * @param {string} valetId - Valet ID
   * @param {Object} assignment - Assignment data
   * @param {string} reason - Decline reason
   * @param {string} category - Decline category
   */
  async trackAssignmentDecline(assignmentId, valetId, assignment, reason, category) {
    try {
      const viewStartTime = this.viewStartTimes.get(assignmentId);
      const now = Date.now();
      const viewDuration = viewStartTime ? Math.floor((now - viewStartTime) / 1000) : 0;
      const location = await this.getCurrentLocation().catch(() => null);

      await this.recordAction({
        assignmentId,
        valetId,
        actionType: 'decline',
        assignment,
        location,
        viewDurationSeconds: viewDuration,
        timeToDecisionSeconds: viewDuration,
        declineReason: reason,
        declineCategory: category
      });

      // Clean up view tracking
      this.viewStartTimes.delete(assignmentId);

      logger.debug('📊 Tracked assignment decline:', assignmentId, 'Reason:', reason);
    } catch (error) {
      logger.error('❌ Error tracking assignment decline:', error);
    }
  }

  /**
   * Track assignment timeout (when offer expires)
   * @param {string} assignmentId - Assignment ID
   * @param {string} valetId - Valet ID
   * @param {Object} assignment - Assignment data
   */
  async trackAssignmentTimeout(assignmentId, valetId, assignment) {
    try {
      const viewStartTime = this.viewStartTimes.get(assignmentId);
      const now = Date.now();
      const viewDuration = viewStartTime ? Math.floor((now - viewStartTime) / 1000) : 0;

      await this.recordAction({
        assignmentId,
        valetId,
        actionType: 'timeout',
        assignment,
        location: null,
        viewDurationSeconds: viewDuration,
        timeToDecisionSeconds: 0 // Timeout means no decision was made
      });

      // Clean up view tracking
      this.viewStartTimes.delete(assignmentId);

      logger.debug('📊 Tracked assignment timeout:', assignmentId);
    } catch (error) {
      logger.error('❌ Error tracking assignment timeout:', error);
    }
  }

  /**
   * Record an action to the database
   * @param {Object} actionData - Action data to record
   */
  async recordAction(actionData) {
    try {
      const {
        assignmentId,
        valetId,
        actionType,
        assignment,
        location,
        viewDurationSeconds = 0,
        timeToDecisionSeconds = 0,
        declineReason = null,
        declineCategory = null
      } = actionData;

      const actionRecord = {
        assignment_id: assignmentId,
        valet_id: valetId,
        action_type: actionType,
        assignment_status: assignment?.status || 'unknown',
        client_id: assignment?.client_id || null,
        location_id: assignment?.location_id || null,
        assignment_date: assignment?.date || null,
        assignment_start_time: this.convertTo24HourFormat(assignment?.start_time),
        assignment_end_time: this.convertTo24HourFormat(assignment?.end_time),
        base_rate: assignment?.base_rate || null,
        view_duration_seconds: viewDurationSeconds,
        time_to_decision_seconds: timeToDecisionSeconds,
        decline_reason: declineReason,
        decline_category: declineCategory,
        device_type: Platform.OS === 'ios' ? 'mobile' : Platform.OS === 'android' ? 'mobile' : 'web',
        app_version: Constants.expoConfig?.version || 'unknown',
        location_when_actioned: location ? {
          latitude: location.latitude,
          longitude: location.longitude,
          accuracy: location.accuracy,
          timestamp: location.timestamp
        } : null,
        metadata: {
          platform: Platform.OS,
          appVersion: Constants.expoConfig?.version,
          timestamp: new Date().toISOString()
        },
        created_at: new Date().toISOString()
      };

      const { data, error } = await supabase
        .from('assignment_actions')
        .insert([actionRecord])
        .select()
        .single();

      if (error) {
        logger.error('❌ Error recording assignment action:', error);
        throw error;
      }

      logger.debug('✅ Assignment action recorded:', actionType, assignmentId);
      return data;
    } catch (error) {
      logger.error('❌ Error in recordAction:', error);
      throw error;
    }
  }

  /**
   * Get current location (non-blocking)
   */
  async getCurrentLocation() {
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        return null;
      }

      const location = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
        timeout: 5000 // 5 second timeout
      });

      return {
        latitude: location.coords.latitude,
        longitude: location.coords.longitude,
        accuracy: location.coords.accuracy,
        timestamp: location.timestamp
      };
    } catch (error) {
      logger.warn('⚠️ Could not get current location for tracking:', error);
      return null;
    }
  }

  /**
   * Get valet assignment metrics
   * @param {string} valetId - Valet ID
   */
  async getValetMetrics(valetId) {
    try {
      const { data, error } = await supabase
        .from('valet_assignment_metrics')
        .select('*')
        .eq('valet_id', valetId)
        .single();

      if (error && error.code !== 'PGRST116') { // PGRST116 = no rows returned
        logger.error('❌ Error getting valet metrics:', error);
        throw error;
      }

      return data || {
        valet_id: valetId,
        total_accepts: 0,
        total_declines: 0,
        total_views: 0,
        acceptance_rate_percent: 0,
        total_actions: 0
      };
    } catch (error) {
      logger.error('❌ Error in getValetMetrics:', error);
      throw error;
    }
  }

  /**
   * Get assignment analytics
   * @param {string} assignmentId - Assignment ID
   */
  async getAssignmentAnalytics(assignmentId) {
    try {
      const { data, error } = await supabase
        .from('assignment_action_analytics')
        .select('*')
        .eq('assignment_id', assignmentId)
        .single();

      if (error && error.code !== 'PGRST116') {
        logger.error('❌ Error getting assignment analytics:', error);
        throw error;
      }

      return data || {
        assignment_id: assignmentId,
        total_views: 0,
        total_accepts: 0,
        total_declines: 0,
        was_accepted: false,
        unique_valets_interacted: 0
      };
    } catch (error) {
      logger.error('❌ Error in getAssignmentAnalytics:', error);
      throw error;
    }
  }

  /**
   * Get decline reasons for analytics
   * @param {Object} filters - Filter options
   */
  async getDeclineReasons(filters = {}) {
    try {
      const {
        valetId = null,
        clientId = null,
        startDate = null,
        endDate = null,
        limit = 100
      } = filters;

      let query = supabase
        .from('assignment_actions')
        .select(`
          decline_reason,
          decline_category,
          assignment_date,
          base_rate,
          client_id,
          created_at
        `)
        .eq('action_type', 'decline')
        .not('decline_reason', 'is', null)
        .order('created_at', { ascending: false })
        .limit(limit);

      if (valetId) {
        query = query.eq('valet_id', valetId);
      }
      if (clientId) {
        query = query.eq('client_id', clientId);
      }
      if (startDate) {
        query = query.gte('created_at', startDate);
      }
      if (endDate) {
        query = query.lte('created_at', endDate);
      }

      const { data, error } = await query;

      if (error) {
        logger.error('❌ Error getting decline reasons:', error);
        throw error;
      }

      return data || [];
    } catch (error) {
      logger.error('❌ Error in getDeclineReasons:', error);
      throw error;
    }
  }

  /**
   * Get top decline categories
   */
  async getTopDeclineCategories(days = 30) {
    try {
      const startDate = new Date();
      startDate.setDate(startDate.getDate() - days);

      const { data, error } = await supabase
        .from('assignment_actions')
        .select('decline_category')
        .eq('action_type', 'decline')
        .not('decline_category', 'is', null)
        .gte('created_at', startDate.toISOString());

      if (error) {
        logger.error('❌ Error getting decline categories:', error);
        throw error;
      }

      // Count categories
      const categoryCounts = {};
      (data || []).forEach(item => {
        const category = item.decline_category;
        categoryCounts[category] = (categoryCounts[category] || 0) + 1;
      });

      // Convert to sorted array
      return Object.entries(categoryCounts)
        .map(([category, count]) => ({ category, count }))
        .sort((a, b) => b.count - a.count);
    } catch (error) {
      logger.error('❌ Error in getTopDeclineCategories:', error);
      throw error;
    }
  }
}

export default new AssignmentActionTrackingService();
