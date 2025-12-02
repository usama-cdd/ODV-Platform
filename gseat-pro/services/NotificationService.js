import { Alert, Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { supabase } from '../utils/supabase';
import logger from '../utils/logger/LoggerService.js';
import PushNotification from 'react-native-push-notification';

/**
 * NotificationService - React Native Push Notifications with Supabase integration for GSeat-Pro
 * Handles push notifications for assignment offers, updates, and 1099 contractor obligations
 */
class NotificationService {
  constructor() {
    this.token = null;
    this.isInitialized = false;
    this.notificationListeners = [];
  }

  /**
   * Initialize Push Notifications using react-native-push-notification
   */
  async initialize() {
    try {
      logger.debug('🔔 Initializing Push Notifications...');

      // Configure push notifications
      PushNotification.configure({
        onRegister: (token) => {
          this.token = token.token;
          logger.debug('Push token received:', token);
          this.savePushToken(token.token);
        },

        onNotification: (notification) => {
          logger.debug('Notification received:', notification);
          this.handleNotification(notification);
          notification.finish('backgroundFetchResultNewData');
        },

        permissions: {
          alert: true,
          badge: true,
          sound: true,
        },

        popInitialNotification: true,
        requestPermissions: false, // We'll request manually for Android 13+
      });

      // Create notification channel for Android
      if (Platform.OS === 'android') {
        PushNotification.createChannel(
          {
            channelId: 'gseat-default',
            channelName: 'GSeat Notifications',
            channelDescription: 'Notifications for assignments and updates',
            importance: 4, // HIGH importance
            vibrate: true,
          },
          (created) => logger.debug(`Notification channel created: ${created}`)
        );

        // Request permissions for Android 13+
        PushNotification.requestPermissions();
      }

      this.isInitialized = true;
      logger.info('✅ Notification service initialized');
      return true;
    } catch (error) {
      logger.error('❌ Failed to initialize notifications:', error);
      return false;
    }
  }

  /**
   * Get Expo Push Token (mock for compatibility)
   */
  async getExpoPushToken() {
    try {
      // Return mock token for now - replace with actual FCM/APNS token
      const mockToken = 'ExponentPushToken[mock-token-' + Date.now() + ']';
      return { data: mockToken };
    } catch (error) {
      logger.error('Error getting push token:', error);
      throw error;
    }
  }

  /**
   * Save push token to AsyncStorage and Supabase
   */
  async savePushToken(token) {
    try {
      await AsyncStorage.setItem('pushToken', token);

      // Save to Supabase if user is authenticated
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        await supabase
          .from('user_push_tokens')
          .upsert({
            user_id: user.id,
            token: token,
            platform: Platform.OS,
            updated_at: new Date().toISOString()
          });
      }

      logger.debug('Push token saved successfully');
    } catch (error) {
      logger.error('Error saving push token:', error);
    }
  }

  /**
   * Handle incoming notification
   */
  handleNotification(notification) {
    // Notify listeners
    this.notificationListeners.forEach(listener => {
      try {
        listener(notification);
      } catch (error) {
        logger.error('Error in notification listener:', error);
      }
    });
  }

  /**
   * Send local notification
   */
  async scheduleNotification(title, body, data = {}) {
    try {
      PushNotification.localNotification({
        title,
        message: body,
        userInfo: data,
        playSound: true,
        soundName: 'default',
      });
    } catch (error) {
      logger.error('Error scheduling notification:', error);
    }
  }

  /**
   * Add notification listener
   */
  addNotificationListener(listener) {
    this.notificationListeners.push(listener);
    return () => {
      this.notificationListeners = this.notificationListeners.filter(l => l !== listener);
    };
  }

  /**
   * Request notification permissions
   */
  async requestPermissions() {
    try {
      PushNotification.requestPermissions();
      return true;
    } catch (error) {
      logger.error('Error requesting permissions:', error);
      return false;
    }
  }

  /**
   * Check notification permissions
   */
  async checkPermissions() {
    return new Promise((resolve) => {
      PushNotification.checkPermissions((permissions) => {
        resolve(permissions);
      });
    });
  }

  /**
   * Clear all notifications
   */
  clearAllNotifications() {
    PushNotification.removeAllDeliveredNotifications();
  }

  /**
   * Get badge count
   */
  async getBadgeCount() {
    return new Promise((resolve) => {
      PushNotification.getApplicationIconBadgeNumber((count) => {
        resolve(count);
      });
    });
  }

  /**
   * Set badge count
   */
  setBadgeCount(count) {
    PushNotification.setApplicationIconBadgeNumber(count);
  }
}

export default new NotificationService();