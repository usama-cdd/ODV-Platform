/**
 * PAYROLL NOTIFICATION SERVICE
 * Handles push notifications for payroll managers when cashout requests arrive
 * Integrates with Firebase Cloud Messaging (FCM) and Apple Push Notification Service (APNS)
 */

import messaging from '@react-native-firebase/messaging';
import PushNotification from 'react-native-push-notification';
import { Platform } from 'react-native';
import { supabase } from '../utils/supabase';
import logger from '../utils/logger/LoggerService';

class PayrollNotificationService {
  constructor() {
    this.initialized = false;
    this.deviceToken = null;
    this.subscriptions = [];
  }

  /**
   * Initialize push notification service
   * Must be called on app startup
   */
  async initialize() {
    try {
      // Request permissions
      const authStatus = await messaging().requestPermission();
      const enabled =
        authStatus === messaging.AuthorizationStatus.AUTHORIZED ||
        authStatus === messaging.AuthorizationStatus.PROVISIONAL;

      if (!enabled) {
        logger.warn('Push notification permissions not granted');
        return false;
      }

      // Get device token
      this.deviceToken = await messaging().getToken();
      logger.info('Device FCM token:', this.deviceToken);

      // Configure local notifications
      this.configureLocalNotifications();

      // Set up foreground notification handler
      this.setupForegroundHandler();

      // Set up background notification handler
      this.setupBackgroundHandler();

      this.initialized = true;
      return true;
    } catch (error) {
      logger.error('Failed to initialize push notifications:', error);
      return false;
    }
  }

  /**
   * Configure local push notifications (for displaying notifications when app is in foreground)
   */
  configureLocalNotifications() {
    PushNotification.configure({
      onRegister: (token) => {
        logger.info('Local push notification token:', token);
      },

      onNotification: (notification) => {
        logger.info('Local notification received:', notification);

        // Handle notification tap
        if (notification.userInteraction) {
          this.handleNotificationTap(notification.data);
        }

        // Required for iOS
        notification.finish(PushNotification.FetchResult.NoData);
      },

      permissions: {
        alert: true,
        badge: true,
        sound: true
      },

      popInitialNotification: true,
      requestPermissions: Platform.OS === 'ios'
    });

    // Create notification channel for Android
    if (Platform.OS === 'android') {
      PushNotification.createChannel(
        {
          channelId: 'cashout-requests',
          channelName: 'Cashout Requests',
          channelDescription: 'Notifications for new cashout requests',
          playSound: true,
          soundName: 'default',
          importance: 4, // Max importance
          vibrate: true
        },
        (created) => logger.info('Notification channel created:', created)
      );
    }
  }

  /**
   * Set up foreground notification handler
   * Shows notifications when app is open
   */
  setupForegroundHandler() {
    messaging().onMessage(async (remoteMessage) => {
      logger.info('Foreground notification received:', remoteMessage);

      // Display local notification
      PushNotification.localNotification({
        channelId: 'cashout-requests',
        title: remoteMessage.notification?.title || 'New Cashout Request',
        message: remoteMessage.notification?.body || '',
        data: remoteMessage.data,
        playSound: true,
        soundName: 'default',
        vibrate: true,
        vibration: 300,
        priority: 'high',
        visibility: 'public',
        smallIcon: 'ic_notification',
        largeIcon: 'ic_launcher',
        color: '#AEA36D',
        tag: remoteMessage.data?.request_id || 'cashout-request'
      });

      // Update badge count
      this.updateBadgeCount();
    });
  }

  /**
   * Set up background notification handler
   * Handles notifications when app is in background or killed
   */
  setupBackgroundHandler() {
    messaging().setBackgroundMessageHandler(async (remoteMessage) => {
      logger.info('Background notification received:', remoteMessage);

      // Update badge count
      this.updateBadgeCount();

      return Promise.resolve();
    });

    // Handle notification open when app was killed
    messaging()
      .getInitialNotification()
      .then((remoteMessage) => {
        if (remoteMessage) {
          logger.info('Notification opened app from quit state:', remoteMessage);
          this.handleNotificationTap(remoteMessage.data);
        }
      });

    // Handle notification open when app was in background
    messaging().onNotificationOpenedApp((remoteMessage) => {
      logger.info('Notification opened app from background:', remoteMessage);
      this.handleNotificationTap(remoteMessage.data);
    });
  }

  /**
   * Handle notification tap/open
   * Navigate to appropriate screen based on notification type
   */
  handleNotificationTap(data) {
    if (!data) return;

    const { type, request_id } = data;

    // Emit event for navigation
    // You'll need to listen to this event in your navigation setup
    if (type === 'cashout_request' && request_id) {
      // Navigate to payroll approval screen
      logger.info('Navigate to payroll approval screen:', request_id);
      // TODO: Implement navigation
      // NavigationService.navigate('PayrollApproval', { requestId: request_id });
    }
  }

  /**
   * Update app badge count with pending cashout requests
   */
  async updateBadgeCount() {
    try {
      const { data, error } = await supabase
        .from('cashout_requests')
        .select('id', { count: 'exact', head: true })
        .eq('status', 'pending');

      if (error) throw error;

      const count = data?.length || 0;

      // Update badge
      PushNotification.setApplicationIconBadgeNumber(count);

      if (Platform.OS === 'ios') {
        PushNotification.setApplicationIconBadgeNumber(count);
      }

      logger.info('Badge count updated:', count);
    } catch (error) {
      logger.error('Failed to update badge count:', error);
    }
  }

  /**
   * Register device token for a specific valet (payroll manager)
   * Call this after user logs in
   */
  async registerDeviceForPayrollManager(valetId) {
    try {
      if (!this.deviceToken) {
        logger.warn('No device token available');
        return false;
      }

      // Store device token in database
      const { error } = await supabase
        .from('device_tokens')
        .upsert({
          valet_id: valetId,
          token: this.deviceToken,
          platform: Platform.OS,
          notification_types: ['cashout_request'],
          updated_at: new Date().toISOString()
        }, {
          onConflict: 'valet_id,token'
        });

      if (error) throw error;

      logger.info('Device registered for payroll notifications:', valetId);
      return true;
    } catch (error) {
      logger.error('Failed to register device:', error);
      return false;
    }
  }

  /**
   * Subscribe to realtime cashout request events
   * Triggers local notifications for new requests
   */
  subscribeToPayrollEvents(valetId) {
    // Subscribe to new cashout requests
    const subscription = supabase
      .channel('payroll_notifications')
      .on('postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'cashout_requests',
          filter: `status=eq.pending`
        },
        async (payload) => {
          logger.info('New cashout request detected:', payload);

          // Show local notification
          await this.showCashoutRequestNotification(payload.new);

          // Update badge
          await this.updateBadgeCount();
        }
      )
      .subscribe();

    this.subscriptions.push(subscription);

    logger.info('Subscribed to payroll events for valet:', valetId);
  }

  /**
   * Show local notification for new cashout request
   */
  async showCashoutRequestNotification(request) {
    try {
      // Fetch valet details
      const { data: valet, error } = await supabase
        .from('valets')
        .select('first_name, last_name')
        .eq('id', request.valet_id)
        .single();

      if (error) throw error;

      const valetName = `${valet.first_name} ${valet.last_name}`;
      const amount = parseFloat(request.net_amount || request.amount).toFixed(2);

      PushNotification.localNotification({
        channelId: 'cashout-requests',
        title: '💰 New Cashout Request',
        message: `${valetName} is requesting $${amount} early cashout`,
        data: {
          type: 'cashout_request',
          request_id: request.id,
          valet_id: request.valet_id
        },
        playSound: true,
        soundName: 'default',
        vibrate: true,
        vibration: 300,
        priority: 'high',
        visibility: 'public',
        smallIcon: 'ic_notification',
        largeIcon: 'ic_launcher',
        color: '#AEA36D',
        tag: request.id,
        actions: ['Approve', 'Reject', 'View']
      });

      logger.info('Cashout request notification shown:', request.id);
    } catch (error) {
      logger.error('Failed to show cashout notification:', error);
    }
  }

  /**
   * Unsubscribe from all realtime events
   */
  unsubscribeAll() {
    this.subscriptions.forEach(sub => {
      sub.unsubscribe();
    });
    this.subscriptions = [];
    logger.info('Unsubscribed from all payroll events');
  }

  /**
   * Clear all notifications
   */
  clearAllNotifications() {
    PushNotification.cancelAllLocalNotifications();
    PushNotification.setApplicationIconBadgeNumber(0);
    logger.info('All notifications cleared');
  }

  /**
   * Check if user has payroll manager permissions
   */
  async isPayrollManager(valetId) {
    try {
      const { data, error } = await supabase
        .from('badge_assignments')
        .select(`
          badge_type,
          badge_definitions (
            badge_key,
            badge_name,
            metadata
          )
        `)
        .eq('valet_id', valetId)
        .eq('is_active', true);

      if (error) throw error;

      // Check if any badge grants payroll manager permissions
      return data?.some(badge => {
        const metadata = badge.badge_definitions?.metadata;
        return metadata?.permissions?.is_payroll_manager === true ||
               metadata?.permissions?.can_approve_payouts === true;
      }) || false;
    } catch (error) {
      logger.error('Failed to check payroll manager status:', error);
      return false;
    }
  }
}

// Export singleton instance
export default new PayrollNotificationService();
