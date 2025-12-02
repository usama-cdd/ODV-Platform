/**
 * Push Notification Service
 * Handles Firebase Cloud Messaging for real-time notifications.
 */

import {Platform} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import PushNotification from 'react-native-push-notification';
import logger from '../utils/logger/LoggerService.js';
import messaging from './firebase/messagingFallback';
import NavigationService from './NavigationService';

class PushNotificationService {
  constructor() {
    this.isInitialized = false;
    this.fcmToken = null;
    this.notificationHandlers = new Map();
  }

  /**
   * Initialize push notification service
   */
  async initialize() {
    if (this.isInitialized) {
      return;
    }

    try {
      if (messaging.isFallback) {
        logger.warn(
          '⚠️ Firebase messaging module not detected. Using fallback stub. Install @react-native-firebase/messaging for production push notifications.',
        );
      }

      // Request permission
      const hasPermission = await this.requestPermission();
      if (!hasPermission) {
        logger.warn('📱 Push notification permission denied');
        return false;
      }

      // Configure local notifications
      this.configureLocalNotifications();

      // Get FCM token
      await this.getFCMToken();

      // Set up message handlers
      this.setupMessageHandlers();

      // Handle background/quit state notifications
      this.handleBackgroundNotifications();

      this.isInitialized = true;
      logger.debug('✅ Push notification service initialized');
      return true;
    } catch (error) {
      logger.error('❌ Failed to initialize push notifications:', error);
      return false;
    }
  }

  /**
   * Request notification permission
   */
  async requestPermission() {
    try {
      const messagingInstance = messaging();
      const authStatus = await messagingInstance.requestPermission();
      const AuthorizationStatus =
        messaging.AuthorizationStatus ||
        (messagingInstance.AuthorizationStatus ?? {});

      const enabled =
        authStatus === AuthorizationStatus.AUTHORIZED ||
        authStatus === AuthorizationStatus.PROVISIONAL ||
        authStatus === true ||
        authStatus === 1;

      if (enabled) {
        logger.debug('✅ Notification permission granted:', authStatus);
        await AsyncStorage.setItem('notificationPermission', 'granted');
      } else {
        logger.debug('❌ Notification permission denied:', authStatus);
        await AsyncStorage.setItem('notificationPermission', 'denied');
      }

      return enabled;
    } catch (error) {
      logger.error('Error requesting notification permission:', error);
      return false;
    }
  }

  /**
   * Configure local notifications
   */
  configureLocalNotifications() {
    PushNotification.configure({
      onRegister: token => {
        logger.debug('📱 Local notification token:', token);
      },

      onNotification: notification => {
        logger.debug('📱 Local notification received:', notification);

        // Handle notification tap
        if (notification.userInteraction) {
          this.handleNotificationTap(notification);
        }
      },

      onAction: async notification => {
        logger.debug('📱 Notification action:', notification.action);
        await this.handleNotificationAction(notification);
      },

      onRegistrationError: err => {
        logger.error('📱 Local notification registration error:', err);
      },

      permissions: {
        alert: true,
        badge: true,
        sound: true,
      },

      popInitialNotification: true,
      requestPermissions: Platform.OS === 'ios',
    });

    // Create notification channels for Android
    if (Platform.OS === 'android') {
      PushNotification.createChannel(
        {
          channelId: 'assignments',
          channelName: 'Assignment Notifications',
          channelDescription: 'Notifications for assignment updates',
          playSound: true,
          soundName: 'default',
          importance: 4,
          vibrate: true,
        },
        created => logger.debug(`Assignment channel created: ${created}`),
      );

      PushNotification.createChannel(
        {
          channelId: 'general',
          channelName: 'General Notifications',
          channelDescription: 'General app notifications',
          playSound: true,
          soundName: 'default',
          importance: 3,
          vibrate: true,
        },
        created => logger.debug(`General channel created: ${created}`),
      );
    }
  }

  /**
   * Get FCM token
   */
  async getFCMToken() {
    try {
      const messagingInstance = messaging();
      if (typeof messagingInstance.getToken !== 'function') {
        logger.warn(
          '⚠️ Firebase messaging getToken unavailable. Ensure native module is linked.',
        );
        return null;
      }

      const token = await messagingInstance.getToken();
      this.fcmToken = token;
      logger.debug('📱 FCM Token:', token);

      // Store token for server registration
      await AsyncStorage.setItem('fcmToken', token);

      return token;
    } catch (error) {
      logger.error('Error getting FCM token:', error);
      return null;
    }
  }

  /**
   * Setup message handlers
   */
  setupMessageHandlers() {
    const messagingInstance = messaging();

    // Foreground message handler
    if (typeof messagingInstance.onMessage === 'function') {
      messagingInstance.onMessage(async remoteMessage => {
        logger.debug('📱 Foreground message received:', remoteMessage);

        this.showLocalNotification(remoteMessage);
        this.handleMessageData(remoteMessage?.data);
      });
    }

    // Background message handler
    if (typeof messagingInstance.setBackgroundMessageHandler === 'function') {
      messagingInstance.setBackgroundMessageHandler(async remoteMessage => {
        logger.debug('📱 Background message received:', remoteMessage);
        this.handleMessageData(remoteMessage?.data);
      });
    }

    // Token refresh handler
    if (typeof messagingInstance.onTokenRefresh === 'function') {
      messagingInstance.onTokenRefresh(token => {
        logger.debug('📱 FCM Token refreshed:', token);
        this.fcmToken = token;
        AsyncStorage.setItem('fcmToken', token);
        this.registerTokenWithServer(token);
      });
    }
  }

  /**
   * Handle background/quit state notifications
   */
  async handleBackgroundNotifications() {
    // Check if app was opened from notification
    const messagingInstance = messaging();
    const initialNotification =
      typeof messagingInstance.getInitialNotification === 'function'
        ? await messagingInstance.getInitialNotification()
        : null;
    if (initialNotification) {
      logger.debug('📱 App opened from notification:', initialNotification);
      this.handleNotificationTap(initialNotification);
    }

    // Handle notification tap when app is in background
    if (typeof messagingInstance.onNotificationOpenedApp === 'function') {
      messagingInstance.onNotificationOpenedApp(remoteMessage => {
        logger.debug('📱 Notification opened app:', remoteMessage);
        this.handleNotificationTap(remoteMessage);
      });
    }
  }

  /**
   * Show local notification
   */
  showLocalNotification(remoteMessage) {
    const {notification, data} = remoteMessage;

    PushNotification.localNotification({
      channelId: data?.type === 'assignment' ? 'assignments' : 'general',
      title: notification?.title || 'ODV Notification',
      message: notification?.body || 'You have a new notification',
      playSound: true,
      soundName: 'default',
      actions: data?.actions ? JSON.parse(data.actions) : [],
      userInfo: data || {},
      largeIcon: 'ic_launcher',
      smallIcon: 'ic_notification',
    });
  }

  /**
   * Handle notification tap
   */
  handleNotificationTap(notification) {
    const data = notification.data || notification.userInfo || {};

    // Navigate based on notification type
    switch (data.type) {
      case 'assignment':
        this.navigateToAssignment(data.assignmentId);
        break;
      case 'payout':
        this.navigateToPayout(data.payoutId);
        break;
      case 'ticket':
        this.navigateToTicket(data.ticketId);
        break;
      default:
        logger.debug('📱 Unknown notification type:', data.type);
    }
  }

  /**
   * Handle notification action (Accept/Decline from banner)
   */
  async handleNotificationAction(notification) {
    const { action, data } = notification;
    const userInfo = data || notification.userInfo || {};

    logger.debug('📱 Handling notification action:', { action, data: userInfo });

    // Only handle assignment actions
    if (userInfo.type !== 'assignment' || !userInfo.assignmentId) {
      logger.warn('⚠️ Invalid notification action data');
      return;
    }

    try {
      // Get current valet ID from storage
      const valetId = await AsyncStorage.getItem('valetId');
      const valetName = await AsyncStorage.getItem('valetName');

      if (!valetId) {
        logger.error('❌ No valet ID found in storage');
        this.sendLocalNotification('Error', 'Please log in to accept assignments');
        return;
      }

      // Lazy load AssignmentLifecycleService to avoid circular deps
      const AssignmentLifecycleService = require('./assignments/AssignmentLifecycleService').default;

      if (action === 'accept') {
        // Accept the assignment
        logger.debug('✅ Accepting assignment from notification:', userInfo.assignmentId);

        await AssignmentLifecycleService.acceptAssignment(
          userInfo.assignmentId,
          valetId,
          valetName || 'Valet'
        );

        // Show success notification
        const earnings = userInfo.expectedEarnings || '0';
        const client = userInfo.clientName || 'Client';
        this.sendLocalNotification(
          '✅ Assignment Accepted!',
          `${client} • $${earnings} confirmed`,
          { type: 'success' }
        );

        // Navigate to assignment details
        this.navigateToAssignment(userInfo.assignmentId);

      } else if (action === 'decline') {
        // Decline the assignment
        logger.debug('❌ Declining assignment from notification:', userInfo.assignmentId);

        await AssignmentLifecycleService.declineAssignment(
          userInfo.assignmentId,
          valetId,
          'Declined via notification'
        );

        // Show confirmation notification
        this.sendLocalNotification(
          '❌ Assignment Declined',
          'Assignment has been declined',
          { type: 'info' }
        );
      }
    } catch (error) {
      logger.error('❌ Error handling notification action:', error);
      this.sendLocalNotification(
        'Error',
        `Failed to ${action} assignment. Please try again.`,
        { type: 'error' }
      );
    }
  }

  /**
   * Handle message data
   */
  handleMessageData(data) {
    if (!data) {
      return;
    }

    // Trigger registered handlers
    const handler = this.notificationHandlers.get(data.type);
    if (handler) {
      handler(data);
    }

    // Update local cache if needed
    this.updateLocalCache(data);
  }

  /**
   * Register notification handler
   */
  registerHandler(type, handler) {
    this.notificationHandlers.set(type, handler);
    logger.debug(`📱 Registered handler for: ${type}`);
  }

  /**
   * Send local notification
   */
  sendLocalNotification(title, message, data = {}) {
    PushNotification.localNotification({
      channelId: data.type === 'assignment' ? 'assignments' : 'general',
      title,
      message,
      playSound: true,
      soundName: 'default',
      userInfo: data,
    });
  }

  /**
   * Schedule local notification
   */
  scheduleNotification(title, message, date, data = {}) {
    PushNotification.localNotificationSchedule({
      channelId: data.type === 'assignment' ? 'assignments' : 'general',
      title,
      message,
      date,
      playSound: true,
      soundName: 'default',
      userInfo: data,
    });
  }

  /**
   * Cancel all notifications
   */
  cancelAllNotifications() {
    PushNotification.cancelAllLocalNotifications();
  }

  /**
   * Register FCM token with server
   */
  async registerTokenWithServer(token) {
    try {
      // This would send the token to your backend
      logger.debug('📱 Registering token with server:', token);

      // Example API call:
      // await fetch('/api/register-fcm-token', {
      //   method: 'POST',
      //   headers: { 'Content-Type': 'application/json' },
      //   body: JSON.stringify({ token, userId: currentUserId })
      // });
    } catch (error) {
      logger.error('Error registering token with server:', error);
    }
  }

  /**
   * Navigation helpers
   */
  navigateToAssignment(assignmentId) {
    logger.debug('📱 Navigate to assignment:', assignmentId);
    NavigationService.navigateToAssignment(assignmentId);
  }

  navigateToPayout(payoutId) {
    logger.debug('📱 Navigate to payout:', payoutId);
    NavigationService.navigateToWallet(payoutId);
  }

  navigateToTicket(ticketId) {
    logger.debug('📱 Navigate to ticket:', ticketId);
    NavigationService.navigateToTicket(ticketId);
  }

  /**
   * Update local cache based on notification data
   */
  updateLocalCache(data) {
    // This would update your local data cache
    logger.debug('📱 Updating local cache with:', data);
  }

  /**
   * Get current FCM token
   */
  getToken() {
    return this.fcmToken;
  }

  /**
   * Check if notifications are enabled
   */
  async isEnabled() {
    try {
      const permission = await AsyncStorage.getItem('notificationPermission');
      return permission === 'granted';
    } catch (error) {
      return false;
    }
  }
}

// Export singleton instance
export default new PushNotificationService();
