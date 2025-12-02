// Migrated from Firebase to pure Supabase
/**
 * Real-time Response Tracking System
 * Monitors and tracks all operational responses in real-time
 * Part of Voice Intelligence Command Center Phase 4
 */

import supabaseService from '../supabase/SupabaseService';
import UnifiedAuthService from '../UnifiedAuthService';
import BricksOSService from '../bricksOSService';
import {logVoiceIntent} from '../voice/voiceLoggerService';
import logger from '../../utils/logger/LoggerService.js';

class RealTimeResponseTracker {
  constructor() {
    this.responseTypes = {
      emergency: {
        name: 'Emergency Response',
        expectedResponseTime: 300, // 5 minutes
        criticalThreshold: 180, // 3 minutes
        escalationTime: 600, // 10 minutes
        priority: 'critical',
        autoTrack: true,
      },
      assignment: {
        name: 'Assignment Response',
        expectedResponseTime: 900, // 15 minutes
        criticalThreshold: 600, // 10 minutes
        escalationTime: 1800, // 30 minutes
        priority: 'high',
        autoTrack: true,
      },
      client_request: {
        name: 'Client Request Response',
        expectedResponseTime: 1200, // 20 minutes
        criticalThreshold: 900, // 15 minutes
        escalationTime: 2400, // 40 minutes
        priority: 'medium',
        autoTrack: true,
      },
      maintenance: {
        name: 'Maintenance Response',
        expectedResponseTime: 1800, // 30 minutes
        criticalThreshold: 1200, // 20 minutes
        escalationTime: 3600, // 60 minutes
        priority: 'low',
        autoTrack: false,
      },
      voice_command: {
        name: 'Voice Command Response',
        expectedResponseTime: 60, // 1 minute
        criticalThreshold: 30, // 30 seconds
        escalationTime: 120, // 2 minutes
        priority: 'high',
        autoTrack: true,
      }
    };

    this.trackingStatus = {
      pending: {color: '#FFA500', message: 'Response pending'},
      in_progress: {color: '#00BFFF', message: 'Response in progress'},
      completed: {color: '#32CD32', message: 'Response completed'},
      delayed: {color: '#FF6347', message: 'Response delayed'},
      escalated: {color: '#FF0000', message: 'Response escalated'},
      failed: {color: '#8B0000', message: 'Response failed'},
    };

    this.activeTrackers = new Map();
    this.responseHistory = new Map();
    this.performanceMetrics = new Map();
    this.alertSubscriptions = new Map();
  }

  /**
   * Start tracking a response
   */
  async startResponseTracking(responseRequest) {
    try {
      logger.debug('🔄 Starting response tracking:', responseRequest);

      const currentUser = UnifiedAuthService.getCurrentUser();
      const trackingId = `tracking_${responseRequest.type}_${Date.now()}`;

      const responseType = this.responseTypes[responseRequest.type];
      if (!responseType) {
        throw new Error(`Unknown response type: ${responseRequest.type}`);
      }

      // Create tracking record
      const trackingRecord = {
        id: trackingId,
        responseType: responseRequest.type,
        requestId: responseRequest.id,
        requestDetails: responseRequest,
        startTime: new Date().toISOString(),
        expectedResponseTime: responseType.expectedResponseTime,
        criticalThreshold: responseType.criticalThreshold,
        escalationTime: responseType.escalationTime,
        priority: responseType.priority,
        status: 'pending',
        assignedTo: responseRequest.assignedTo || null,
        assignedToName: responseRequest.assignedToName || null,
        location: responseRequest.location || null,
        timeline: [
          {
            timestamp: new Date().toISOString(),
            event: 'tracking_started',
            user: currentUser?.displayName || 'System',
            details: 'Response tracking initiated',
          },
        ],
        metrics: {
          responseTime: null,
          firstContactTime: null,
          resolutionTime: null,
          escalationCount: 0,
          statusChanges: 0,
        }
      };

      // Save to Firestore
      await this.saveTrackingRecord(trackingRecord);

      // Add to active trackers
      this.activeTrackers.set(trackingId, trackingRecord);

      // Set up monitoring timers
      this.setupTrackingTimers(trackingRecord);

      // Set up real-time listener
      this.setupRealTimeListener(trackingRecord);

      // Log the tracking start
      await logVoiceIntent({
        transcription: `Response tracking started for ${responseRequest.type}`,
        parsedIntent: 'response_tracking_started',
        fulfilled: true,
        confidence: 1.0,
        extractedEntities: {
          trackingId,
          responseType: responseRequest.type,
          priority: responseType.priority,
        }
      });

      return {
        success: true,
        trackingId: trackingId,
        message: `Response tracking started for ${responseRequest.type}`,
        expectedResponseTime: responseType.expectedResponseTime,
        priority: responseType.priority,
        trackingUrl: `response-tracker/${trackingId}`,
        actions: [
          {
            type: 'response_tracking_started',
            trackingId: trackingId,
            responseType: responseRequest.type,
          },
        ],

    } catch (error) {
      logger.error('❌ Error starting response tracking:', error);
      return {
        success: false,
        message: 'Failed to start response tracking',
        error: error.message,
      };
    }
  }

  /**
   * Update response status
   */
  async updateResponseStatus(trackingId, status, details = {}) {
    try {
      const trackingRecord = this.activeTrackers.get(trackingId);
      if (!trackingRecord) {
        throw new Error(`Tracking record not found: ${trackingId}`);
      }

      const currentUser = UnifiedAuthService.getCurrentUser();
      const timestamp = new Date().toISOString();

      // Update status
      trackingRecord.status = status;
      trackingRecord.lastUpdated = timestamp;

      // Add timeline entry
      trackingRecord.timeline.push({
        timestamp: timestamp,
        event: 'status_updated',
        user: currentUser?.displayName || 'System',
        details: `Status changed to ${status}`,
        additionalInfo: details,
      });

      // Update metrics
      trackingRecord.metrics.statusChanges++;

      const startTime = new Date(trackingRecord.startTime);
      const currentTime = new Date();
      const elapsedTime = (currentTime - startTime) / 1000; // seconds

      switch (status) {
        case 'in_progress':
          if (!trackingRecord.metrics.firstContactTime) {
            trackingRecord.metrics.firstContactTime = elapsedTime;
          }
          break;

        case 'completed':
          trackingRecord.metrics.responseTime = elapsedTime;
          trackingRecord.metrics.resolutionTime = elapsedTime;
          trackingRecord.completedAt = timestamp;
          // Remove from active trackers
          this.activeTrackers.delete(trackingId);
          break;

        case 'escalated':
          trackingRecord.metrics.escalationCount++;
          trackingRecord.escalatedAt = timestamp;
          break;

        case 'failed':
          trackingRecord.metrics.responseTime = elapsedTime;
          trackingRecord.failedAt = timestamp;
          // Remove from active trackers
          this.activeTrackers.delete(trackingId);
          break;
      }

      // Save updated record
      await this.updateTrackingRecord(trackingId, trackingRecord);

      // Send notifications for critical status changes
      if (status === 'escalated' || status === 'failed') {
        await this.sendCriticalStatusAlert(trackingRecord);
      }

      logger.debug('✅ Response status updated:', {
        trackingId,
        status,
        elapsedTime,

      return {
        success: true,
        trackingId: trackingId,
        status: status,
        elapsedTime: elapsedTime,
        message: `Response status updated to ${status}`,
      };

    } catch (error) {
      logger.error('❌ Error updating response status:', error);
      return {
        success: false,
        message: 'Failed to update response status',
        error: error.message,
      };
    }
  }

  /**
   * Get real-time response dashboard data
   */
  async getRealTimeDashboard() {
    try {
      const activeResponses = Array.from(this.activeTrackers.values());
      const recentResponses = await this.getRecentResponses(20);

      // Calculate dashboard metrics
      const dashboardMetrics = {
        totalActiveResponses: activeResponses.length,
        criticalResponses: activeResponses.filter(
          r => r.priority === 'critical',
        ).length,
        delayedResponses: activeResponses.filter(r => r.status === 'delayed')
          .length,
        escalatedResponses: activeResponses.filter(
          r => r.status === 'escalated',
        ).length,
        averageResponseTime: this.calculateAverageResponseTime(recentResponses),
        responsesByType: this.groupResponsesByType(activeResponses),
        responsesByStatus: this.groupResponsesByStatus(activeResponses),
        performanceTrends: await this.getPerformanceTrends(),
        alertCount: activeResponses.filter(
          r => r.status === 'delayed' || r.status === 'escalated',
        ).length,
      };

      return {
        success: true,
        dashboard: {
          metrics: dashboardMetrics,
          activeResponses: activeResponses.slice(0, 10), // Top 10
          recentResponses: recentResponses.slice(0, 10), // Top 10
          alerts: this.getActiveAlerts(),
          lastUpdated: new Date().toISOString(),
        }
      };
    } catch (error) {
      logger.error('❌ Error getting real-time dashboard:', error);
      return {
        success: false,
        message: 'Failed to get dashboard data',
        error: error.message,
      };
    }
  }

  /**
   * Setup tracking timers for monitoring
   */
  setupTrackingTimers(trackingRecord) {
    const trackingId = trackingRecord.id;

    // Critical threshold timer
    const criticalTimer = setTimeout(() => {
      this.handleCriticalThreshold(trackingId);
    }, trackingRecord.criticalThreshold * 1000);

    // Escalation timer
    const escalationTimer = setTimeout(() => {
      this.handleEscalationThreshold(trackingId);
    }, trackingRecord.escalationTime * 1000);

    // Store timers for cleanup
    trackingRecord.timers = {
      critical: criticalTimer,
      escalation: escalationTimer,
    };
  }

  /**
   * Setup real-time listener for tracking record
   */
  setupRealTimeListener(trackingRecord) {
    const trackingId = trackingRecord.id;

    // Listen for changes to the tracking record via Supabase realtime
    const subscription = supabaseService.subscribe(
      'response_tracking',
      (payload) => {
        if (payload.new && payload.new.id === trackingId) {
          const updatedRecord = payload.new;
          this.activeTrackers.set(trackingId, updatedRecord);

          // Emit update event (for UI components)
          this.emitTrackingUpdate(trackingId, updatedRecord);
        }
      },
      `id=eq.${trackingId}`
    );

    // Store subscription for cleanup
    this.alertSubscriptions.set(trackingId, subscription);
  }

  /**
   * Handle critical threshold reached
   */
  async handleCriticalThreshold(trackingId) {
    try {
      const trackingRecord = this.activeTrackers.get(trackingId);
      if (!trackingRecord || trackingRecord.status !== 'pending') {
        return;
      }

      await this.updateResponseStatus(trackingId, 'delayed', {
        reason: 'Critical threshold exceeded',
        thresholdTime: trackingRecord.criticalThreshold,
      });

      // Send critical alert
      await this.sendCriticalAlert(trackingRecord, 'threshold_exceeded');

      logger.debug('⚠️ Critical threshold reached:', trackingId);

    } catch (error) {
      logger.error('❌ Error handling critical threshold:', error);
    }
  }

  /**
   * Handle escalation threshold reached
   */
  async handleEscalationThreshold(trackingId) {
    try {
      const trackingRecord = this.activeTrackers.get(trackingId);
      if (!trackingRecord || trackingRecord.status === 'completed') {
        return;
      }

      await this.updateResponseStatus(trackingId, 'escalated', {
        reason: 'Escalation threshold exceeded',
        escalationTime: trackingRecord.escalationTime,
      });

      // Send escalation alert
      await this.sendEscalationAlert(trackingRecord);

      logger.debug('🚨 Escalation threshold reached:', trackingId);
    } catch (error) {
      logger.error('❌ Error handling escalation threshold:', error);
    }
  }

  /**
   * Send critical alert
   */
  async sendCriticalAlert(trackingRecord, alertType) {
    try {
      const alertRecord = {
        id: `alert_${trackingRecord.id}_${Date.now()}`,
        type: 'critical_response_alert',
        alertType: alertType,
        trackingId: trackingRecord.id,
        responseType: trackingRecord.responseType,
        priority: 'critical',
        message: `Critical response threshold exceeded for ${trackingRecord.responseType}`,
        details: trackingRecord.requestDetails,
        timestamp: new Date().toISOString(),
        status: 'active',
      };

      await supabaseService.create('response_alerts', alertRecord);

      logger.debug('🚨 Critical alert sent:', alertRecord.id);
    } catch (error) {
      logger.error('❌ Error sending critical alert:', error);
    }
  }

  /**
   * Send escalation alert
   */
  async sendEscalationAlert(trackingRecord) {
    try {
      const escalationRecord = {
        id: `escalation_${trackingRecord.id}_${Date.now()}`,
        type: 'response_escalation',
        trackingId: trackingRecord.id,
        responseType: trackingRecord.responseType,
        originalRequest: trackingRecord.requestDetails,
        escalationReason: 'Time threshold exceeded',
        escalationTime: new Date().toISOString(),
        escalationLevel: trackingRecord.metrics.escalationCount + 1,
        priority: 'high',
        status: 'active',
      };

      await supabaseService.create('response_escalations', escalationRecord);

      logger.debug('📈 Escalation alert sent:', escalationRecord.id);

    } catch (error) {
      logger.error('❌ Error sending escalation alert:', error);
    }
  }

  /**
   * Utility methods
   */
  async saveTrackingRecord(trackingRecord) {
    try {
      await supabaseService.upsert('response_tracking', trackingRecord, trackingRecord.id);

      logger.debug('✅ Tracking record saved:', trackingRecord.id);
    } catch (error) {
      logger.error('❌ Error saving tracking record:', error);
      throw error;
    }
  }

  async updateTrackingRecord(trackingId, trackingRecord) {
    try {
      await supabaseService.update('response_tracking', trackingId, {
        ...trackingRecord,
        lastUpdated: new Date().toISOString(),
      });

      logger.debug('✅ Tracking record updated:', trackingId);
    } catch (error) {
      logger.error('❌ Error updating tracking record:', error);
      throw error;
    }
  }

  async getRecentResponses(limit = 20) {
    try {
      return await supabaseService.getMany('response_tracking', {}, {
        orderBy: 'startTime',
        order: 'desc',
        limit: limit,
      });
    } catch (error) {
      logger.error('❌ Error getting recent responses:', error);
      return [];
    }
  }

  calculateAverageResponseTime(responses) {
    const completedResponses = responses.filter(r => r.metrics.responseTime);
    if (completedResponses.length === 0) {return 0;}

    const totalTime = completedResponses.reduce(
      (sum, r) => sum + r.metrics.responseTime,
      0,
    );
    return totalTime / completedResponses.length;
  }

  groupResponsesByType(responses) {
    const grouped = {};
    responses.forEach(response => {
      const type = response.responseType;
      grouped[type] = (grouped[type] || 0) + 1;
    });
    return grouped;
  }

  groupResponsesByStatus(responses) {
    const grouped = {};
    responses.forEach(response => {
      const status = response.status;
      grouped[status] = (grouped[status] || 0) + 1;
    });
    return grouped;
  }

  async getPerformanceTrends() {
    // Return mock trends for now
    // In production, this would analyze historical data
    return {
      responseTimesTrend: 'improving',
      escalationsTrend: 'stable',
      completionRateTrend: 'improving',
      averageResponseTime: 450, // seconds
      completionRate: 0.92,
      escalationRate: 0.08,
    };
  }

  getActiveAlerts() {
    const alerts = [];

    this.activeTrackers.forEach((tracking, id) => {
      if (tracking.status === 'delayed' || tracking.status === 'escalated') {
        alerts.push({
          id: id,
          type: tracking.responseType,
          status: tracking.status,
          priority: tracking.priority,
          elapsedTime: (new Date() - new Date(tracking.startTime)) / 1000,
          message: `${tracking.responseType} response ${tracking.status}`,
        });
      }
    });

    return alerts;
  }

  emitTrackingUpdate(trackingId, trackingRecord) {
    // Emit update event for UI components
    // This would integrate with your app's event system
    logger.debug('📡 Tracking update emitted:', {
      trackingId,
      status: trackingRecord.status,
    });
  }

  /**
   * Cleanup tracking resources
   */
  cleanupTracking(trackingId) {
    const trackingRecord = this.activeTrackers.get(trackingId);
    if (trackingRecord && trackingRecord.timers) {
      clearTimeout(trackingRecord.timers.critical);
      clearTimeout(trackingRecord.timers.escalation);
    }

    const subscription = this.alertSubscriptions.get(trackingId);
    if (subscription) {
      subscription();
      this.alertSubscriptions.delete(trackingId);
    }

    this.activeTrackers.delete(trackingId);

    logger.debug('🧹 Tracking cleanup completed:', trackingId);
  }

  /**
   * Get tracking record by ID
   */
  async getTrackingRecord(trackingId) {
    try {
      return await supabaseService.getById('response_tracking', trackingId);
    } catch (error) {
      logger.error('❌ Error getting tracking record:', error);
      return null;
    }
  }

  /**
   * Get performance analytics
   */
  async getPerformanceAnalytics(timeframe = 'last_24_hours') {
    try {
      const now = new Date();
      let startTime;

      switch (timeframe) {
        case 'last_24_hours':
          startTime = new Date(now.getTime() - 24 * 60 * 60 * 1000);
          break;
        case 'last_7_days':
          startTime = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
          break;
        case 'last_30_days':
          startTime = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
          break;
        default:
          startTime = new Date(now.getTime() - 24 * 60 * 60 * 1000);
      }

      const responses = await supabaseService.getMany('response_tracking', {
        startTime_gte: startTime.toISOString(),
      });

      return {
        timeframe: timeframe,
        totalResponses: responses.length,
        averageResponseTime: this.calculateAverageResponseTime(responses),
        completionRate:
          responses.filter(r => r.status === 'completed').length /
          responses.length,
        escalationRate:
          responses.filter(r => r.status === 'escalated').length /
          responses.length,
        responsesByType: this.groupResponsesByType(responses),
        responsesByStatus: this.groupResponsesByStatus(responses),
        performanceTrends: await this.getPerformanceTrends(),
      };
    } catch (error) {
      logger.error('❌ Error getting performance analytics:', error);
      return {
        success: false,
        message: 'Failed to get performance analytics',
        error: error.message,
      };
    }
  }
}

export default new RealTimeResponseTracker();
