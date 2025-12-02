/**
 * Pure Supabase Notification Service
 * Real-time notifications using only Supabase - NO Firebase dependencies
 * Handles push notifications via native React Native push notification
 */

import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import PushNotification from 'react-native-push-notification';
import { supabase } from '../utils/supabase.js';
import logger from '../utils/logger/LoggerService.js';

class PureSupabaseNotificationService {
  constructor() {
    this.isInitialized = false;
    this.deviceToken = null;
    this.userId = null;
    this.notificationHandlers = new Map();
    this.realtimeSubscription = null;
  }

  /**
   * Initialize pure Supabase notification service
   */
  async initialize() {
    if (this.isInitialized) {
      return true;
    }

    try {
      // Get current user
      const { data: { user }, error: userError } = await supabase.auth.getUser();
      if (userError || !user) {
        logger.warn('No authenticated user for notifications');
        return false;
      }

      this.userId = user.id;

      // Initialize local push notifications
      await this.initializeLocalNotifications();

      // Set up real-time subscription for notifications
      await this.setupRealtimeSubscription();

      // Save device info to user profile
      await this.saveDeviceInfo();

      this.isInitialized = true;
      logger.info('✅ Pure Supabase notification service initialized');
      return true;
    } catch (error) {
      logger.error('❌ Error initializing Pure Supabase notifications:', error);
      return false;
    }
  }

  /**
   * Initialize local push notifications (no Firebase)
   */
  async initializeLocalNotifications() {
    return new Promise((resolve) => {
      PushNotification.configure({
        // Called when token is generated
        onRegister: (token) => {
          logger.info('📱 Device token obtained:', token.token);
          this.deviceToken = token.token;
          resolve();
        },

        // Called when a remote notification is received
        onNotification: (notification) => {
          logger.info('📨 Notification received:', notification);
          this.handleNotification(notification);
        },

        // Called when a remote notification is received while app is in background
        onAction: (notification) => {
          logger.info('📨 Notification action:', notification);
        },

        // Should the initial notification be popped automatically
        popInitialNotification: true,

        // Request permissions on iOS
        requestPermissions: Platform.OS === 'ios',
      });

      // Create notification channels for Android
      if (Platform.OS === 'android') {
        PushNotification.createChannel(
          {
            channelId: 'odv-assignments',
            channelName: 'Assignment Notifications',
            channelDescription: 'Notifications for new assignments and updates',
            playSound: true,
            soundName: 'default',
            importance: 4,
            vibrate: true,
          },
          (created) => logger.info('📱 Assignment channel created:', created)
        );

        PushNotification.createChannel(
          {
            channelId: 'odv-general',
            channelName: 'General Notifications',
            channelDescription: 'General app notifications',
            playSound: true,
            soundName: 'default',
            importance: 3,
            vibrate: true,
          },
          (created) => logger.info('📱 General channel created:', created)
        );
      }
    });
  }

  /**
   * Set up real-time subscription for user notifications
   */
  async setupRealtimeSubscription() {
    if (!this.userId) {
      logger.warn('No user ID for real-time subscription');
      return;
    }

    // Subscribe to user-specific notifications
    this.realtimeSubscription = supabase
      .channel('user-notifications')
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'user_notifications',
          filter: `user_id=eq.${this.userId}`,
        },
        (payload) => {
          logger.info('📨 Real-time notification received:', payload);
          this.handleRealtimeNotification(payload.new);
        }
      )
      .subscribe();

    logger.info('✅ Real-time notification subscription active');
  }

  /**
   * Handle real-time notification from Supabase
   */
  async handleRealtimeNotification(notification) {
    try {
      // Show local notification
      PushNotification.localNotification({
        id: notification.id,
        title: notification.title || 'ODV Notification',
        message: notification.message || notification.body || '',
        channelId: notification.type === 'assignment' ? 'odv-assignments' : 'odv-general',
        playSound: true,
        soundName: 'default',
        vibrate: true,
        data: notification.data || {},
      });

      // Mark as delivered
      await supabase
        .from('user_notifications')
        .update({ 
          delivered_at: new Date().toISOString(),
          status: 'delivered' 
        })
        .eq('id', notification.id);

    } catch (error) {
      logger.error('Error handling real-time notification:', error);
    }
  }

  /**
   * Handle local notification tap/interaction
   */
  handleNotification(notification) {
    // Handle notification based on type
    const data = notification.data || {};
    
    switch (data.type) {
      case 'assignment':
        this.handleAssignmentNotification(data);
        break;
      case 'message':
        this.handleMessageNotification(data);
        break;
      default:
        logger.info('Generic notification handled');
    }
  }

  /**
   * Save device info to user profile
   */
  async saveDeviceInfo() {
    if (!this.userId || !this.deviceToken) {
      return;
    }

    try {
      const deviceInfo = {
        device_token: this.deviceToken,
        platform: Platform.OS,
        app_version: '1.0.0', // You can get this from package.json
        updated_at: new Date().toISOString(),
      };

      await supabase
        .from('user_devices')
        .upsert({
          user_id: this.userId,
          ...deviceInfo,
        }, {
          onConflict: 'user_id,device_token'
        });

      logger.info('✅ Device info saved to Supabase');
    } catch (error) {
      logger.error('Error saving device info:', error);
    }
  }

  /**
   * Send notification to specific user (server-side function)
   */
  async sendNotificationToUser(userId, notification) {
    try {
      const { data, error } = await supabase
        .from('user_notifications')
        .insert({
          user_id: userId,
          title: notification.title,
          message: notification.message,
          type: notification.type || 'general',
          data: notification.data || {},
          status: 'pending',
          created_at: new Date().toISOString(),
        });

      if (error) throw error;

      logger.info('✅ Notification queued for user:', userId);
      return data;
    } catch (error) {
      logger.error('Error sending notification:', error);
      throw error;
    }
  }

  /**
   * Handle assignment-specific notifications
   */
  handleAssignmentNotification(data) {
    logger.info('📋 Assignment notification:', data);
    // Navigate to assignments screen or specific assignment
    // This would integrate with your navigation system
  }

  /**
   * Handle message notifications
   */
  handleMessageNotification(data) {
    logger.info('💬 Message notification:', data);
    // Navigate to messages or specific conversation
  }

  /**
   * Clean up subscriptions
   */
  async cleanup() {
    if (this.realtimeSubscription) {
      await supabase.removeChannel(this.realtimeSubscription);
      this.realtimeSubscription = null;
    }
    
    this.isInitialized = false;
    logger.info('🧹 Notification service cleaned up');
  }

  /**
   * Record user activity (replaces Firebase Analytics)
   */
  async recordActivity(activityType, activityData = {}) {
    if (!this.userId) return;

    try {
      await supabase
        .from('user_activity_logs')
        .insert({
          user_id: this.userId,
          activity_type: activityType,
          activity_data: activityData,
          timestamp: new Date().toISOString(),
        });
    } catch (error) {
      logger.warn('Failed to record user activity:', error);
    }
  }
}

// Export singleton instance
const pureSupabaseNotificationService = new PureSupabaseNotificationService();
export default pureSupabaseNotificationService;
