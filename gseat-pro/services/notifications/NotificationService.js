// Migrated from Firebase to pure Supabase
/**
 * STARK NOTIFICATION SERVICE
 * Real-time push notifications for field operations
 * Mirrors web notification behavior for assignment lifecycle
 *
 * @author Stark (GSeat Pro Field Operations Expert)
 */

import supabaseService from '../supabase/SupabaseService';
import notifee, {
  AndroidImportance,
  AndroidStyle,
  EventType,
} from '@notifee/react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {DeviceEventEmitter, Platform, Vibration} from 'react-native';
import logger from '../../utils/logger/LoggerService.js';

class NotificationService {
  constructor() {
    this.fcmToken = null;
    this.notificationChannelId = 'odv-assignments';
    this.highPriorityChannelId = 'odv-urgent';
    this.isInitialized = false;
    this.pendingNotifications = [];
    this.notificationHistory = [];

    // Notification types matching web platform
    this.NOTIFICATION_TYPES = {
      ASSIGNMENT_PUBLISHED: 'assignment_published',
      ASSIGNMENT_URGENT: 'assignment_urgent',
      ASSIGNMENT_ACCEPTED: 'assignment_accepted',
      ASSIGNMENT_CANCELLED: 'assignment_cancelled',
      PAYOUT_READY: 'payout_ready',
      SCHEDULE_REMINDER: 'schedule_reminder',
      SYSTEM_ALERT: 'system_alert',
    };

    // Vibration patterns for different notification types
    this.VIBRATION_PATTERNS = {
      [this.NOTIFICATION_TYPES.ASSIGNMENT_PUBLISHED]: [0, 200, 100, 200],
      [this.NOTIFICATION_TYPES.ASSIGNMENT_URGENT]: [0, 500, 200, 500, 200, 500],
      [this.NOTIFICATION_TYPES.PAYOUT_READY]: [0, 100, 50, 100],
      default: [0, 200],
    };
  }

  /**
   * Initialize notification service
   */
  async initialize() {
    if (this.isInitialized) {return true;}

    try {
      logger.debug('[STARK] Initializing notification service');

      // Request permissions
      await this.requestPermissions();

      // Create notification channels (Android)
      await this.createNotificationChannels();

      // Get FCM token
      await this.registerForPushNotifications();

      // Set up message handlers
      this.setupMessageHandlers();

      // Set up local notification handlers
      this.setupLocalNotificationHandlers();

      // Load notification preferences
      await this.loadPreferences();

      this.isInitialized = true;
      logger.debug('[STARK] Notification service initialized');
      return true;
    } catch (error) {
      logger.error('[STARK] Failed to initialize notifications:', error);
      return false;
    }
  }

  /**
   * Request notification permissions
   */
  async requestPermissions() {
    const authStatus = await messaging().requestPermission();
    const enabled =
      authStatus === messaging.AuthorizationStatus.AUTHORIZED ||
      authStatus === messaging.AuthorizationStatus.PROVISIONAL;

    if (enabled) {
      logger.debug('[STARK] Notification permissions granted');
    } else {
      logger.warn('[STARK] Notification permissions denied');
    }

    return enabled;
  }

  /**
   * Create notification channels for Android
   */
  async createNotificationChannels() {
    if (Platform.OS !== 'android') {return;}

    // Standard assignment channel
    await notifee.createChannel({
      id: this.notificationChannelId,
      name: 'Assignments',
      description: 'New assignment notifications',
      importance: AndroidImportance.HIGH,
      vibration: true,
      sound: 'default',
    });

    // High priority channel for urgent assignments
    await notifee.createChannel({
      id: this.highPriorityChannelId,
      name: 'Urgent Assignments',
      description: 'Time-sensitive assignment alerts',
      importance: AndroidImportance.MAX,
      vibration: true,
      vibrationPattern: [300, 500],
      sound: 'default',
    });

    logger.debug('[STARK] Android notification channels created');
  }

  /**
   * Register for push notifications and get FCM token
   */
  async registerForPushNotifications() {
    try {
      // Get the token
      this.fcmToken = await messaging().getToken();

      logger.debug('[STARK] FCM Token obtained:', this.fcmToken);

      // Save token to AsyncStorage
      await AsyncStorage.setItem('@fcm_token', this.fcmToken);

      // Update token in Firestore (valet profile)
      await this.updateDeviceToken(this.fcmToken);

      // Listen for token refresh
      messaging().onTokenRefresh(async token => {
        logger.debug('[STARK] FCM Token refreshed:', token);
        this.fcmToken = token;
        await AsyncStorage.setItem('@fcm_token', token);
        await this.updateDeviceToken(token);
      });
    } catch (error) {
      logger.error('[STARK] Failed to register for push notifications:', error);
    }
  }

  /**
   * Update device token in Supabase
   */
  async updateDeviceToken(token) {
    try {
      const userId = await AsyncStorage.getItem('@user_id');
      if (userId) {
        await supabaseService.update('valets', userId, {
          fcmToken: token,
          devicePlatform: Platform.OS,
          lastTokenUpdate: new Date().toISOString(),
        });
      }
    } catch (error) {
      logger.error('[STARK] Failed to update device token:', error);
    }
  }

  /**
   * Set up FCM message handlers
   */
  setupMessageHandlers() {
    // Foreground message handler
    messaging().onMessage(async remoteMessage => {
      logger.debug('[STARK] Foreground notification received:', remoteMessage);
      await this.handleIncomingNotification(remoteMessage, true);
    });

    // Background message handler
    messaging().setBackgroundMessageHandler(async remoteMessage => {
      logger.debug('[STARK] Background notification received:', remoteMessage);
      await this.handleIncomingNotification(remoteMessage, false);
    });

    // Handle notification opened from quit state
    messaging()
      .getInitialNotification()
      .then(remoteMessage => {
        if (remoteMessage) {
          logger.debug('[STARK] App opened from notification:', remoteMessage);
          this.handleNotificationOpen(remoteMessage);
        }
      });

    // Handle notification opened from background
    messaging().onNotificationOpenedApp(remoteMessage => {
      logger.debug(
        '[STARK] Notification opened app from background:',
        remoteMessage,
      );
      this.handleNotificationOpen(remoteMessage);
    });
  }

  /**
   * Subscribe to published assignment notifications for a valet and clients
   */
  async subscribeToAssignmentNotifications(clientIds = [], valetId) {
    try {
      if (!this.isInitialized) {
        await this.initialize();
      }

      const topics = [];

      if (Array.isArray(clientIds)) {
        for (const clientId of clientIds) {
          if (!clientId) {continue;}
          const topic = `client_${clientId}`;
          await messaging().subscribeToTopic(topic);
          topics.push(topic);
        }
      }

      if (valetId) {
        const valetTopic = `valet_${valetId}`;
        await messaging().subscribeToTopic(valetTopic);
        topics.push(valetTopic);
      }

      if (topics.length) {
        logger.debug('[STARK] Subscribed to assignment topics:', topics);
      }

      return true;
    } catch (error) {
      logger.error('[STARK] Failed to subscribe to assignment notifications:', error);
      return false;
    }
  }

  /**
   * Set up local notification handlers (Notifee)
   */
  setupLocalNotificationHandlers() {
    notifee.onForegroundEvent(({type, detail}) => {
      switch (type) {
        case EventType.DISMISSED:
          logger.debug('[STARK] Notification dismissed:', detail.notification);
          break;
        case EventType.PRESS:
          logger.debug('[STARK] Notification pressed:', detail.notification);
          this.handleLocalNotificationPress(detail.notification);
          break;
        case EventType.ACTION_PRESS:
          logger.debug(
            '[STARK] Notification action pressed:',
            detail.pressAction,
          );
          this.handleNotificationAction(
            detail.notification,
            detail.pressAction,
          );
          break;
      }
    });
  }

  /**
   * Handle incoming notification
   */
  async handleIncomingNotification(remoteMessage, isForeground) {
    const {data, notification} = remoteMessage;

    // Store in history
    this.notificationHistory.unshift({
      ...remoteMessage,
      receivedAt: Date.now(),
      wasInForeground: isForeground,
    });

    // Limit history size
    if (this.notificationHistory.length > 50) {
      this.notificationHistory = this.notificationHistory.slice(0, 50);
    }

    // Emit event for UI updates
    DeviceEventEmitter.emit('notificationReceived', {
      data,
      notification,
      isForeground,
    });

    // Handle based on notification type
    const notificationType = data?.type || this.NOTIFICATION_TYPES.SYSTEM_ALERT;

    // Vibrate based on type
    const pattern =
      this.VIBRATION_PATTERNS[notificationType] ||
      this.VIBRATION_PATTERNS.default;
    Vibration.vibrate(pattern);

    // Show local notification if in foreground
    if (isForeground) {
      await this.showLocalNotification(remoteMessage);
    }

    // Handle specific notification types
    switch (notificationType) {
      case this.NOTIFICATION_TYPES.ASSIGNMENT_PUBLISHED:
        await this.handleAssignmentPublished(data);
        break;
      case this.NOTIFICATION_TYPES.ASSIGNMENT_URGENT:
        await this.handleUrgentAssignment(data);
        break;
      case this.NOTIFICATION_TYPES.PAYOUT_READY:
        await this.handlePayoutReady(data);
        break;
    }
  }

  /**
   * Show local notification using Notifee
   */
  async showLocalNotification(remoteMessage) {
    const {data, notification} = remoteMessage;
    const notificationType = data?.type || this.NOTIFICATION_TYPES.SYSTEM_ALERT;
    const isUrgent =
      notificationType === this.NOTIFICATION_TYPES.ASSIGNMENT_URGENT;

    const localNotification = {
      id: remoteMessage.messageId,
      title: notification?.title || 'ODV Notification',
      body: notification?.body || '',
      android: {
        channelId: isUrgent
          ? this.highPriorityChannelId
          : this.notificationChannelId,
        pressAction: {
          id: 'default',
        },
        importance: isUrgent ? AndroidImportance.MAX : AndroidImportance.HIGH,
        smallIcon: 'ic_notification',
        color: '#AEA36D',
      },
      ios: {
        sound: 'default',
        critical: isUrgent,
        criticalVolume: 1.0,
      },
      data,
    };

    // Add actions for assignment notifications
    if (notificationType === this.NOTIFICATION_TYPES.ASSIGNMENT_PUBLISHED) {
      localNotification.android.actions = [
        {
          title: 'View',
          pressAction: {id: 'view_assignment'},
        },
        {
          title: 'Accept',
          pressAction: {id: 'accept_assignment'},
        },
      ];
    }

    await notifee.displayNotification(localNotification);
  }

  /**
   * Handle assignment published notification
   */
  async handleAssignmentPublished(data) {
    logger.debug('[STARK] Assignment published:', data);

    // Emit event for assignment screen
    DeviceEventEmitter.emit('assignmentPublished', {
      assignmentId: data.assignmentId,
      clientName: data.clientName,
      shiftTime: data.shiftTime,
      rate: data.rate,
    });

    // Prefetch assignment data for quick display
    if (data.assignmentId) {
      this.prefetchAssignmentData(data.assignmentId);
    }
  }

  /**
   * Handle urgent assignment notification
   */
  async handleUrgentAssignment(data) {
    logger.debug('[STARK] Urgent assignment:', data);

    // Multiple vibrations for urgent
    Vibration.vibrate(
      this.VIBRATION_PATTERNS[this.NOTIFICATION_TYPES.ASSIGNMENT_URGENT],
    );

    // Emit urgent event
    DeviceEventEmitter.emit('urgentAssignment', {
      assignmentId: data.assignmentId,
      deadline: data.deadline,
      bonus: data.bonus,
    });
  }

  /**
   * Handle payout ready notification
   */
  async handlePayoutReady(data) {
    logger.debug('[STARK] Payout ready:', data);

    DeviceEventEmitter.emit('payoutReady', {
      amount: data.amount,
      method: data.method,
      transactionId: data.transactionId,
    });
  }

  /**
   * Handle notification open/tap
   */
  handleNotificationOpen(remoteMessage) {
    const {data} = remoteMessage;
    const notificationType = data?.type;

    // Navigate based on notification type
    switch (notificationType) {
      case this.NOTIFICATION_TYPES.ASSIGNMENT_PUBLISHED:
      case this.NOTIFICATION_TYPES.ASSIGNMENT_URGENT:
        DeviceEventEmitter.emit('navigateToAssignment', {
          assignmentId: data.assignmentId,
        });
        break;
      case this.NOTIFICATION_TYPES.PAYOUT_READY:
        DeviceEventEmitter.emit('navigateToWallet');
        break;
      default:
        DeviceEventEmitter.emit('navigateToHome');
    }
  }

  /**
   * Handle local notification press
   */
  handleLocalNotificationPress(notification) {
    if (notification.data) {
      this.handleNotificationOpen({data: notification.data});
    }
  }

  /**
   * Handle notification action button press
   */
  async handleNotificationAction(notification, action) {
    const {data} = notification;

    switch (action.id) {
      case 'view_assignment':
        DeviceEventEmitter.emit('navigateToAssignment', {
          assignmentId: data.assignmentId,
        });
        break;
      case 'accept_assignment':
        DeviceEventEmitter.emit('acceptAssignment', {
          assignmentId: data.assignmentId,
        });
        break;
    }
  }

  /**
   * Prefetch assignment data for quick display
   */
  async prefetchAssignmentData(assignmentId) {
    try {
      const assignment = await supabaseService.getById('assignments', assignmentId);

      if (assignment) {
        // Cache assignment data
        await AsyncStorage.setItem(
          `@assignment_${assignmentId}`,
          JSON.stringify({
            ...assignment,
            id: assignmentId,
            cachedAt: Date.now(),
          }),
        );
      }
    } catch (error) {
      logger.error('[STARK] Failed to prefetch assignment:', error);
    }
  }

  /**
   * Load notification preferences
   */
  async loadPreferences() {
    try {
      const prefs = await AsyncStorage.getItem('@notification_preferences');
      if (prefs) {
        this.preferences = JSON.parse(prefs);
      } else {
        // Default preferences
        this.preferences = {
          assignments: true,
          urgent: true,
          payouts: true,
          reminders: true,
          quietHours: {
            enabled: false,
            start: '22:00',
            end: '07:00',
          }
        };
      }
    } catch (error) {
      logger.error('[STARK] Failed to load preferences:', error);
    }
  }

  /**
   * Update notification preferences
   */
  async updatePreferences(preferences) {
    this.preferences = {...this.preferences, ...preferences};
    await AsyncStorage.setItem(
      '@notification_preferences',
      JSON.stringify(this.preferences),
    );
  }

  /**
   * Send test notification
   */
  async sendTestNotification() {
    await this.showLocalNotification({
      messageId: 'test-' + Date.now(),
      notification: {
        title: '🚗 New Assignment Available!',
        body: 'Harvest Daily Vine - Tonight 6PM-10PM - $35/hr',
      },
      data: {
        type: this.NOTIFICATION_TYPES.ASSIGNMENT_PUBLISHED,
        assignmentId: 'test-assignment',
        clientName: 'Harvest Daily Vine',
        shiftTime: '6PM-10PM',
        rate: 35,
      }
    });
  }

  /**
   * Get notification history
   */
  getNotificationHistory() {
    return this.notificationHistory;
  }

  /**
   * Clear notification history
   */
  clearNotificationHistory() {
    this.notificationHistory = [];
  }

  /**
   * Get notification metrics
   */
  getMetrics() {
    return {
      isInitialized: this.isInitialized,
      fcmToken: this.fcmToken ? 'Set' : 'Not set',
      historyCount: this.notificationHistory.length,
      preferences: this.preferences,
    };
  }
}

// Export singleton instance
export default new NotificationService();
