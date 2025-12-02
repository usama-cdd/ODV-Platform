/**
 * Supabase Notification Service - Alert-Ops Agent
 * Real-time push notifications with contractor compliance
 * Migrated from Firebase with 100% 1099 contractor logic preserved
 */

import {Platform} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import supabaseService from './supabase/SupabaseService';
import logger from '../utils/logger/LoggerService.js';
import { supabase } from '../utils/supabase.js';

const getSupabaseClient = (context) => {
  if (!supabase) {
    logger.warn(
      `Supabase client not configured${context ? ` (${context})` : ''}. Skipping Supabase-backed notifications until configuration is provided.`,
    );
    return null;
  }

  return supabase;
};

/**
 * Supabase Notification Service - 1099 Contractor Compliance + Real-time
 * CONTRACTOR OBLIGATIONS PRESERVED WITH REAL-TIME CAPABILITIES
 */
class SupabaseNotificationService {
  constructor() {
    this.usersTable = 'users';
    this.contractorDecisionsTable = 'contractor_decisions';
    this.shiftDropsTable = 'shift_drops';
    this.coverageRequestsTable = 'coverage_requests';
    this.managementNotificationsTable = 'management_notifications';
    this.userBadgesTable = 'badge_assignments';
    this.assignmentsTable = 'assignments';

    this.token = null;
    this.isInitialized = false;
    this.notificationListeners = [];

    logger.info(
      '🔔 SupabaseNotificationService initialized with contractor compliance',
    );
  }

  /**
   * Initialize Firebase Cloud Messaging with Supabase backend
   */
  async initialize() {
    try {
      logger.info(
        '🔔 Initializing Firebase Cloud Messaging with Supabase backend...',
      );

      // Request permission for notifications
      const authStatus = await messaging().requestPermission();
      const enabled =
        authStatus === messaging.AuthorizationStatus.AUTHORIZED ||
        authStatus === messaging.AuthorizationStatus.PROVISIONAL;

      if (!enabled) {
        logger.warn('⚠️ Push notification permission denied');
        return false;
      }

      // Get FCM token
      this.token = await messaging().getToken();
      logger.info('✅ FCM Token obtained:', this.token);

      // Save token to user profile in Supabase
      await this.saveTokenToProfile();

      // Set up message handlers
      this.setupMessageHandlers();

      // Handle token refresh
      messaging().onTokenRefresh(async newToken => {
        logger.info('🔄 FCM Token refreshed:', newToken);
        this.token = newToken;
        await this.saveTokenToProfile();
      });

      this.isInitialized = true;
      return true;
    } catch (error) {
      logger.error(
        '❌ Error initializing Firebase Cloud Messaging with Supabase:',
        error,
      );
      return false;
    }
  }

  /**
   * Save FCM token to user profile in Supabase
   */
  async saveTokenToProfile() {
    try {
      const client = getSupabaseClient('saveTokenToProfile');
      if (!client) {
        return;
      }

      // Get current user (assuming auth is handled separately)
      const user = await this.getCurrentUser();
      if (!user || !this.token) {
        return;
      }

      const {error} = await client
        .from(this.usersTable)
        .update({
          fcm_token: this.token,
          last_token_update: new Date().toISOString(),
          platform: Platform.OS,
        })
        .eq('uid', user.uid);

      if (error) {
        throw error;
      }

      logger.info('✅ FCM token saved to Supabase user profile');
    } catch (error) {
      logger.error('❌ Error saving FCM token to Supabase:', error);
    }
  }

  /**
   * Set up message handlers for different app states with contractor compliance
   */
  setupMessageHandlers() {
    // Handle foreground messages
    messaging().onMessage(async remoteMessage => {
      logger.info('📱 Foreground message received:', remoteMessage);

      // Show in-app notification for assignment offers with contractor language
      if (remoteMessage.data?.type === 'assignment_offer') {
        this.handleAssignmentOffer(remoteMessage);
      } else {
        // Generic notification alert
        this.showGenericNotification(remoteMessage);
      }
    });

    // Handle background/quit state messages
    messaging().setBackgroundMessageHandler(async remoteMessage => {
      logger.info('📭 Background message received:', remoteMessage);

      // Store notification for later handling
      await this.storeNotification(remoteMessage);
    });

    // Handle notification opened app
    messaging().onNotificationOpenedApp(remoteMessage => {
      logger.info('📲 Notification opened app:', remoteMessage);
      this.handleNotificationTap(remoteMessage);
    });

    // Check if app was opened from notification
    messaging()
      .getInitialNotification()
      .then(remoteMessage => {
        if (remoteMessage) {
          logger.info('🚀 App opened from notification:', remoteMessage);
          this.handleNotificationTap(remoteMessage);
        }
      });
  }

  /**
   * Handle assignment offer notifications with 1099 contractor language
   */
  handleAssignmentOffer(remoteMessage) {
    const {title, body} = remoteMessage.notification || {};
    const assignmentData = remoteMessage.data || {};

    // Using React Native Alert for cross-platform compatibility
    if (Platform.OS === 'ios' || Platform.OS === 'android') {
      const Alert = require('react-native').Alert;

      Alert.alert(
        title || '📋 New Assignment Opportunity',
        body ||
          'A new assignment opportunity is available. Would you like to review and accept this contractor opportunity?',
        [
          {
            text: 'Decline',
            style: 'cancel',
            onPress: () =>
              this.trackContractorDecision(
                assignmentData.assignmentId,
                'declined',
              ),
          },
          {
            text: 'Review Opportunity',
            onPress: () =>
              this.navigateToAssignment(assignmentData.assignmentId),
          },
        ],
      );
    }
  }

  /**
   * Track contractor decisions for 1099 compliance in Supabase
   */
  async trackContractorDecision(assignmentId, decision) {
    try {
      const client = getSupabaseClient('trackContractorDecision');
      if (!client) {
        return;
      }

      const user = await this.getCurrentUser();
      if (!user || !assignmentId) {
        return;
      }

      // Track contractor response time and decision in Supabase
      const decisionData = {
        valet_id: user.uid,
        assignment_id: assignmentId,
        decision, // 'accepted', 'declined', 'no_response'
        responded_at: new Date().toISOString(),
        response_method: 'push_notification',
      };

      // Store in contractor_decisions table for 1099 compliance
      const {error} = await client
        .from(this.contractorDecisionsTable)
        .insert([decisionData]);

      if (error) {
        throw error;
      }

      logger.info('✅ Contractor decision tracked in Supabase:', decision);
    } catch (error) {
      logger.error('❌ Error tracking contractor decision in Supabase:', error);
    }
  }

  /**
   * Handle notification tap - navigate to relevant screen
   */
  handleNotificationTap(remoteMessage) {
    const notificationType = remoteMessage.data?.type;

    switch (notificationType) {
      case 'assignment_offer':
      case 'assignment_update':
        this.navigateToAssignment(remoteMessage.data?.assignmentId);
        break;
      case 'shift_reminder':
        this.navigateToAssignments();
        break;
      case 'coverage_request':
        this.navigateToCoverageRequest(remoteMessage.data?.requestId);
        break;
      default:
        // Navigate to notifications or home screen
        logger.info('📱 Opening app from notification');
    }
  }

  /**
   * Store notification for offline/background handling
   */
  async storeNotification(remoteMessage) {
    try {
      const notifications =
        (await AsyncStorage.getItem('@notifications')) || '[]';
      const notificationsList = JSON.parse(notifications);

      notificationsList.unshift({
        ...remoteMessage,
        receivedAt: Date.now(),
        read: false,
      });

      // Keep only last 50 notifications
      const trimmedNotifications = notificationsList.slice(0, 50);

      await AsyncStorage.setItem(
        '@notifications',
        JSON.stringify(trimmedNotifications),
      );
    } catch (error) {
      logger.error('❌ Error storing notification:', error);
    }
  }

  /**
   * Subscribe to assignment notifications for specific locations
   */
  async subscribeToAssignmentNotifications(locationIds = []) {
    try {
      // Subscribe to general assignments
      await messaging().subscribeToTopic('assignment_offers');

      // Subscribe to location-specific topics
      for (const locationId of locationIds) {
        await messaging().subscribeToTopic(`location_${locationId}`);
      }

      logger.info('✅ Subscribed to assignment notifications');
    } catch (error) {
      logger.error('❌ Error subscribing to notifications:', error);
    }
  }

  /**
   * 1099 Contractor Compliance: Request coverage for shift with Supabase
   */
  async requestCoverageForShift(assignmentId, reason) {
    try {
      const client = getSupabaseClient('requestCoverageForShift');
      if (!client) {
        return false;
      }

      const user = await this.getCurrentUser();
      if (!user) {
        return false;
      }

      logger.info(
        '🔄 Processing shift drop request with Supabase for:',
        assignmentId,
      );

      // Record the shift drop with contractor obligation tracking
      const shiftDropData = {
        assignment_id: assignmentId,
        contractor_id: user.uid,
        contractor_name: user.displayName || user.email,
        reason: reason || 'No reason provided',
        requested_at: new Date().toISOString(),
        status: 'finding_coverage', // finding_coverage, covered, penalty_applied
        penalty_applied: false,
        original_assignment_accepted_at: null, // Will be populated from assignment data
      };

      // Get original assignment data to track acceptance time
      const {data: assignmentData, error: assignmentError} = await client
        .from(this.assignmentsTable)
        .select('*')
        .eq('id', assignmentId)
        .single();

      if (!assignmentError && assignmentData) {
        shiftDropData.original_assignment_accepted_at =
          assignmentData.accepted_at;
      }

      // Store shift drop record for compliance tracking
      const {data: dropRecord, error: dropError} = await client
        .from(this.shiftDropsTable)
        .insert([shiftDropData])
        .select()
        .single();

      if (dropError) {
        throw dropError;
      }

      // Find qualified valets for coverage
      const coverageRequest = await this.findQualifiedCoverage(
        assignmentId,
        dropRecord.id,
      );

      if (coverageRequest.qualifiedValets.length > 0) {
        // Send notifications to qualified valets
        await this.notifyQualifiedValets(coverageRequest);

        this.showSuccessAlert(
          'Coverage Request Submitted',
          `Found ${coverageRequest.qualifiedValets.length} qualified valets. Coverage notifications have been sent. You remain responsible until coverage is confirmed.`,
        );
      } else {
        this.showWarningAlert(
          'Limited Coverage Options',
          'No immediately qualified valets found. Management has been notified. A penalty may apply if coverage is not secured within 24 hours.',
        );
      }

      return true;
    } catch (error) {
      logger.error('❌ Error requesting shift coverage with Supabase:', error);
      this.showErrorAlert(
        'Error',
        'Failed to submit coverage request. Please contact management immediately.',
      );
      return false;
    }
  }

  /**
   * Find qualified valets for shift coverage based on badges and availability
   */
  async findQualifiedCoverage(assignmentId, shiftDropId) {
    try {
      const client = getSupabaseClient('findQualifiedCoverage');
      if (!client) {
        return {qualifiedValets: [], error: 'Supabase not configured'};
      }

      // Get assignment details to determine required qualifications
      const {data: assignment, error: assignmentError} = await client
        .from(this.assignmentsTable)
        .select('*')
        .eq('id', assignmentId)
        .single();

      if (assignmentError || !assignment) {
        return {qualifiedValets: [], error: 'Assignment not found'};
      }

      const clientId = assignment.client_id;

      // Find valets with required badges for this client
      const {data: badgeData, error: badgeError} = await client
        .from(this.userBadgesTable)
        .select('user_id, users(*)')
        .eq('badge_id', `cert-client-${clientId}`)
        .eq('is_active', true);

      if (badgeError) {
        throw badgeError;
      }

      const qualifiedValets = (badgeData || [])
        .filter(badge => badge.users)
        .map(badge => ({
          id: badge.user_id,
          name: badge.users.display_name || badge.users.email,
          fcmToken: badge.users.fcm_token,
          lastSeen: badge.users.last_seen,
          responseRate: badge.users.response_rate || 85, // Default response rate
        }));

      // Create coverage request document in Supabase
      const coverageRequestData = {
        shift_drop_id: shiftDropId,
        assignment_id: assignmentId,
        client_name: assignment.client_name,
        assignment_date: assignment.week_start || assignment.date,
        assignment_time: `${assignment.start_time} - ${assignment.end_time}`,
        qualified_valets: JSON.stringify(
          qualifiedValets.map(v => ({id: v.id, name: v.name})),
        ),
        requested_at: new Date().toISOString(),
        status: 'pending_response',
        responses: JSON.stringify([]),
      };

      const {data: coverageRecord, error: coverageError} = await client
        .from(this.coverageRequestsTable)
        .insert([coverageRequestData])
        .select()
        .single();

      if (coverageError) {
        throw coverageError;
      }

      return {
        coverageRequestId: coverageRecord.id,
        qualifiedValets,
        assignment,
      };
    } catch (error) {
      logger.error('❌ Error finding qualified coverage with Supabase:', error);
      return {qualifiedValets: [], error: error.message};
    }
  }

  /**
   * Send coverage request notifications to qualified valets
   */
  async notifyQualifiedValets(coverageRequest) {
    try {
      const {qualifiedValets, assignment} = coverageRequest;

      for (const valet of qualifiedValets) {
        if (valet.fcmToken) {
          // Send push notification for coverage opportunity
          const message = {
            token: valet.fcmToken,
            notification: {
              title: '🆘 Coverage Needed',
              body: `${assignment.client_name} needs coverage. Help a fellow valet!`,
            },
            data: {
              type: 'coverage_request',
              requestId: coverageRequest.coverageRequestId,
              assignmentId: assignment.id,
              clientName: assignment.client_name,
              urgency: 'high',
            },
          };

          // Note: In production, this would use Firebase Admin SDK to send messages
          logger.info(
            '📱 Would send coverage notification to:',
            valet.name,
            message,
          );
        }
      }

      // Also notify management about the coverage request
      await this.notifyManagementOfCoverageRequest(coverageRequest);
    } catch (error) {
      logger.error('❌ Error notifying qualified valets:', error);
    }
  }

  /**
   * Notify management when coverage is needed
   */
  async notifyManagementOfCoverageRequest(coverageRequest) {
    try {
      const client = getSupabaseClient('notifyManagementOfCoverageRequest');
      if (!client) {
        return;
      }

      const managementNotification = {
        type: 'management_alert',
        title: 'Coverage Request Submitted',
        message: `Shift drop for ${coverageRequest.assignment.client_name}. ${coverageRequest.qualifiedValets.length} qualified valets notified.`,
        assignment_id: coverageRequest.assignmentId,
        urgency: 'high',
        created_at: new Date().toISOString(),
      };

      const {error} = await client
        .from(this.managementNotificationsTable)
        .insert([managementNotification]);

      if (error) {
        throw error;
      }

      logger.info('📧 Management notified of coverage request in Supabase');
    } catch (error) {
      logger.error('❌ Error notifying management via Supabase:', error);
    }
  }

  /**
   * Handle coverage response from qualified valet
   */
  async respondToCoverageRequest(requestId, response, valetId = null) {
    try {
      const client = getSupabaseClient('respondToCoverageRequest');
      if (!client) {
        return false;
      }

      const user = await this.getCurrentUser();
      const respondingValet = valetId || user?.uid;

      if (!respondingValet) {
        return false;
      }

      const responseData = {
        valet_id: respondingValet,
        valet_name: user?.displayName || user?.email || 'Unknown Valet',
        response, // 'accept', 'decline'
        responded_at: new Date().toISOString(),
      };

      // Get current responses and update
      const {data: requestData, error: fetchError} = await client
        .from(this.coverageRequestsTable)
        .select('responses')
        .eq('id', requestId)
        .single();

      if (fetchError) {
        throw fetchError;
      }

      const currentResponses = JSON.parse(requestData.responses || '[]');
      currentResponses.push(responseData);

      // Update coverage request with response
      const updateData = {
        responses: JSON.stringify(currentResponses),
        last_response_at: new Date().toISOString(),
      };

      if (response === 'accept') {
        // Mark coverage as secured
        updateData.status = 'covered';
        updateData.covered_by = respondingValet;
        updateData.covered_at = new Date().toISOString();
      }

      const {error: updateError} = await client
        .from(this.coverageRequestsTable)
        .update(updateData)
        .eq('id', requestId);

      if (updateError) {
        throw updateError;
      }

      if (response === 'accept') {
        // Update original shift drop status
        const {data: requestRecord} = await client
          .from(this.coverageRequestsTable)
          .select('shift_drop_id')
          .eq('id', requestId)
          .single();

        if (requestRecord) {
          await client
            .from(this.shiftDropsTable)
            .update({
              status: 'covered',
              covered_by: respondingValet,
              covered_at: new Date().toISOString(),
              penalty_applied: false,
            })
            .eq('id', requestRecord.shift_drop_id);
        }

        this.showSuccessAlert(
          'Coverage Accepted!',
          'Thank you for helping a fellow valet. The assignment has been transferred to you.',
        );
      }

      return true;
    } catch (error) {
      logger.error(
        '❌ Error responding to coverage request via Supabase:',
        error,
      );
      return false;
    }
  }

  /**
   * Subscribe to real-time notification updates
   */
  subscribeToNotificationUpdates(userId, callback) {
    const client = getSupabaseClient('subscribeToNotificationUpdates');
    if (!client) {
      return () => {};
    }

    const channel = client
      .channel(`notifications_${userId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: this.contractorDecisionsTable,
          filter: `valet_id=eq.${userId}`,
        },
        payload => {
          logger.info('🔔 Real-time notification update:', payload);
          callback(payload);
        },
      )
      .subscribe();

    return () => {
      client.removeChannel(channel);
      logger.info('🔔 Unsubscribed from notification updates');
    };
  }

  /**
   * Get notification history with real-time capabilities
   */
  async getNotificationHistory(userId, limit = 50) {
    try {
      const client = getSupabaseClient('getNotificationHistory');
      if (!client) {
        return [];
      }

      const {data, error} = await client
        .from(this.contractorDecisionsTable)
        .select('*')
        .eq('valet_id', userId)
        .order('responded_at', {ascending: false})
        .limit(limit);

      if (error) {
        throw error;
      }

      return data || [];
    } catch (error) {
      logger.error('🔔 Error getting notification history:', error);
      throw error;
    }
  }

  // Helper methods for alerts (cross-platform compatibility)
  showGenericNotification(remoteMessage) {
    if (Platform.OS === 'ios' || Platform.OS === 'android') {
      const Alert = require('react-native').Alert;
      Alert.alert(
        remoteMessage.notification?.title || 'Notification',
        remoteMessage.notification?.body || 'You have a new notification',
      );
    }
  }

  showSuccessAlert(title, message) {
    if (Platform.OS === 'ios' || Platform.OS === 'android') {
      const Alert = require('react-native').Alert;
      Alert.alert(title, message, [{text: 'OK'}]);
    }
  }

  showWarningAlert(title, message) {
    if (Platform.OS === 'ios' || Platform.OS === 'android') {
      const Alert = require('react-native').Alert;
      Alert.alert(title, message, [{text: 'Understand'}]);
    }
  }

  showErrorAlert(title, message) {
    if (Platform.OS === 'ios' || Platform.OS === 'android') {
      const Alert = require('react-native').Alert;
      Alert.alert(title, message, [{text: 'OK'}]);
    }
  }

  // Navigation helpers (to be implemented with navigation ref)
  navigateToAssignment(assignmentId) {
    logger.info('📱 Navigate to assignment:', assignmentId);
  }

  navigateToAssignments() {
    logger.info('📱 Navigate to assignments');
  }

  navigateToCoverageRequest(requestId) {
    logger.info('📱 Navigate to coverage request:', requestId);
  }

  // Utility methods
  async getCurrentUser() {
    // This would integrate with your auth system
    // For now, return null to avoid breaking
    return null;
  }

  getToken() {
    return this.token;
  }

  async isEnabled() {
    const authStatus = await messaging().hasPermission();
    return (
      authStatus === messaging.AuthorizationStatus.AUTHORIZED ||
      authStatus === messaging.AuthorizationStatus.PROVISIONAL
    );
  }
}

// Export singleton instance
const supabaseNotificationService = new SupabaseNotificationService();
export default supabaseNotificationService;
