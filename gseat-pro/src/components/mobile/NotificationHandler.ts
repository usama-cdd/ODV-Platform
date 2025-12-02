import PushNotification, {Importance} from 'react-native-push-notification';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {Platform, Alert, AppState, AppStateStatus} from 'react-native';

// Use messaging fallback for Firebase compatibility
let messaging: any;
let FirebaseMessagingTypes: any;
try {
  const firebaseMessaging = require('@react-native-firebase/messaging');
  messaging = firebaseMessaging.default || firebaseMessaging;
  FirebaseMessagingTypes = firebaseMessaging.FirebaseMessagingTypes;
} catch (error) {
  console.warn('⚠️ Firebase messaging not installed, using fallback');
  messaging = require('../../../services/firebase/messagingFallback').default;
  FirebaseMessagingTypes = { RemoteMessage: any };
}

interface NotificationData {
  id: string;
  title: string;
  body: string;
  type: 'ticket' | 'payment' | 'alert' | 'system' | 'shift' | 'emergency';
  priority: 'low' | 'normal' | 'high' | 'critical';
  data?: {[key: string]: any};
  timestamp: number;
  read: boolean;
  actionRequired?: boolean;
}

interface NotificationSettings {
  enabled: boolean;
  sounds: boolean;
  vibration: boolean;
  tickets: boolean;
  payments: boolean;
  alerts: boolean;
  system: boolean;
  shifts: boolean;
  emergencies: boolean;
  quietHours: {
    enabled: boolean;
    start: string; // HH:mm format
    end: string; // HH:mm format
  };
}

export class NotificationHandler {
  private static instance: NotificationHandler;
  private notifications: NotificationData[] = [];
  private settings: NotificationSettings;
  private listeners: Array<(notifications: NotificationData[]) => void> = [];
  private fcmToken: string | null = null;
  private appState: AppStateStatus = 'active';

  private constructor() {
    this.settings = this.getDefaultSettings();
    this.initializeNotifications();
    this.setupAppStateListener();
  }

  static getInstance(): NotificationHandler {
    if (!NotificationHandler.instance) {
      NotificationHandler.instance = new NotificationHandler();
    }
    return NotificationHandler.instance;
  }

  private getDefaultSettings(): NotificationSettings {
    return {
      enabled: true,
      sounds: true,
      vibration: true,
      tickets: true,
      payments: true,
      alerts: true,
      system: true,
      shifts: true,
      emergencies: true,
      quietHours: {
        enabled: false,
        start: '22:00',
        end: '08:00',
      },
    };
  }

  /**
   * Initialize notification system
   */
  async initializeNotifications(): Promise<void> {
    try {
      // Load settings and stored notifications
      await this.loadSettings();
      await this.loadStoredNotifications();

      // Initialize Push Notification
      this.setupPushNotification();

      // Initialize Firebase Messaging
      await this.setupFirebaseMessaging();

      // Request permissions
      await this.requestPermissions();

      console.log('Notification system initialized successfully');
    } catch (error) {
      console.error('Failed to initialize notification system:', error);
    }
  }

  /**
   * Setup local push notification configuration
   */
  private setupPushNotification(): void {
    PushNotification.configure({
      onNotification: notification => {
        console.log('Local notification received:', notification);

        if (notification.userInteraction) {
          // Handle notification tap
          this.handleNotificationTap(notification);
        }
      },

      onAction: notification => {
        console.log('Notification action:', notification);
      },

      onRegistrationError: err => {
        console.error('Push notification registration error:', err);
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
      this.createNotificationChannels();
    }
  }

  /**
   * Create notification channels for Android
   */
  private createNotificationChannels(): void {
    const channels = [
      {
        channelId: 'tickets',
        channelName: 'Ticket Notifications',
        channelDescription: 'Notifications about ticket updates',
        importance: Importance.DEFAULT,
      },
      {
        channelId: 'payments',
        channelName: 'Payment Notifications',
        channelDescription: 'Notifications about payment processing',
        importance: Importance.HIGH,
      },
      {
        channelId: 'alerts',
        channelName: 'Alert Notifications',
        channelDescription: 'Important alerts and warnings',
        importance: Importance.HIGH,
      },
      {
        channelId: 'system',
        channelName: 'System Notifications',
        channelDescription: 'System updates and maintenance',
        importance: Importance.LOW,
      },
      {
        channelId: 'shifts',
        channelName: 'Shift Notifications',
        channelDescription: 'Shift schedule and updates',
        importance: Importance.DEFAULT,
      },
      {
        channelId: 'emergencies',
        channelName: 'Emergency Notifications',
        channelDescription: 'Emergency alerts and urgent messages',
        importance: Importance.MAX,
        sound: 'emergency.mp3',
      },
    ];

    channels.forEach(channel => {
      PushNotification.createChannel(
        {
          channelId: channel.channelId,
          channelName: channel.channelName,
          channelDescription: channel.channelDescription,
          importance: channel.importance,
          vibrate: true,
          sound: channel.sound,
        },
        created =>
          console.log(`Channel ${channel.channelId} created: ${created}`),
      );
    });
  }

  /**
   * Setup Firebase Cloud Messaging
   */
  private async setupFirebaseMessaging(): Promise<void> {
    try {
      // Get FCM token
      this.fcmToken = await messaging().getToken();
      console.log('FCM Token:', this.fcmToken);

      // Save token for server registration
      await AsyncStorage.setItem('@GSeatPro:FCMToken', this.fcmToken);

      // Listen for token refresh
      messaging().onTokenRefresh(token => {
        console.log('FCM Token refreshed:', token);
        this.fcmToken = token;
        AsyncStorage.setItem('@GSeatPro:FCMToken', token);
        // TODO: Send updated token to server
      });

      // Handle foreground messages
      messaging().onMessage(async remoteMessage => {
        console.log('Foreground message received:', remoteMessage);
        await this.handleRemoteMessage(remoteMessage);
      });

      // Handle background message open
      messaging().onNotificationOpenedApp(remoteMessage => {
        console.log('Background notification opened:', remoteMessage);
        this.handleNotificationOpen(remoteMessage);
      });

      // Check if app was opened by notification
      const initialNotification = await messaging().getInitialNotification();
      if (initialNotification) {
        console.log('App opened by notification:', initialNotification);
        this.handleNotificationOpen(initialNotification);
      }
    } catch (error) {
      console.error('Firebase messaging setup error:', error);
    }
  }

  /**
   * Request notification permissions
   */
  private async requestPermissions(): Promise<boolean> {
    try {
      if (Platform.OS === 'ios') {
        const authStatus = await messaging().requestPermission();
        const enabled =
          authStatus === messaging.AuthorizationStatus.AUTHORIZED ||
          authStatus === messaging.AuthorizationStatus.PROVISIONAL;

        if (!enabled) {
          Alert.alert(
            'Notification Permission',
            'Notifications are disabled. Enable them in Settings to receive important updates.',
            [
              {text: 'Later', style: 'cancel'},
              {text: 'Settings', onPress: () => this.openSettings()},
            ],
          );
        }

        return enabled;
      } else {
        // Android permissions are granted at install time
        return true;
      }
    } catch (error) {
      console.error('Permission request error:', error);
      return false;
    }
  }

  /**
   * Setup app state listener
   */
  private setupAppStateListener(): void {
    AppState.addEventListener('change', (nextAppState: AppStateStatus) => {
      this.appState = nextAppState;

      if (nextAppState === 'active') {
        // App came to foreground, mark notifications as read if appropriate
        this.markVisibleNotificationsAsRead();
      }
    });
  }

  /**
   * Handle remote message from Firebase
   */
  private async handleRemoteMessage(
    message: FirebaseMessagingTypes.RemoteMessage,
  ): Promise<void> {
    try {
      if (!message.notification) {return;}

      const notification: NotificationData = {
        id: message.messageId || `remote_${Date.now()}`,
        title: message.notification.title || 'GSeat Pro',
        body: message.notification.body || '',
        type: (message.data?.type as any) || 'system',
        priority: (message.data?.priority as any) || 'normal',
        data: message.data || {},
        timestamp: Date.now(),
        read: false,
        actionRequired: message.data?.actionRequired === 'true',
      };

      // Store notification
      await this.addNotification(notification);

      // Show local notification if app is in foreground
      if (this.appState === 'active') {
        this.showLocalNotification(notification);
      }
    } catch (error) {
      console.error('Error handling remote message:', error);
    }
  }

  /**
   * Handle notification tap/open
   */
  private handleNotificationOpen(
    message: FirebaseMessagingTypes.RemoteMessage,
  ): void {
    try {
      const notificationId = message.messageId;
      const notificationType = message.data?.type;
      const targetScreen = message.data?.targetScreen;

      // Mark notification as read
      if (notificationId) {
        this.markAsRead(notificationId);
      }

      // Navigate to appropriate screen based on notification type
      this.navigateToScreen(notificationType, message.data);
    } catch (error) {
      console.error('Error handling notification open:', error);
    }
  }

  /**
   * Handle local notification tap
   */
  private handleNotificationTap(notification: any): void {
    try {
      if (notification.id) {
        this.markAsRead(notification.id);
      }

      // Handle navigation based on notification data
      if (notification.data) {
        this.navigateToScreen(notification.data.type, notification.data);
      }
    } catch (error) {
      console.error('Error handling notification tap:', error);
    }
  }

  /**
   * Navigate to appropriate screen
   */
  private navigateToScreen(type?: string, data?: any): void {
    // This would integrate with your navigation system
    console.log('Navigate to screen:', {type, data});

    // Example navigation logic:
    switch (type) {
      case 'ticket':
        // Navigate to ticket details
        break;
      case 'payment':
        // Navigate to payment screen
        break;
      case 'shift':
        // Navigate to schedule
        break;
      case 'emergency':
        // Show emergency alert
        break;
      default:
        // Navigate to notifications list
        break;
    }
  }

  /**
   * Show local notification
   */
  showLocalNotification(notification: NotificationData): void {
    if (!this.shouldShowNotification(notification)) {return;}

    PushNotification.localNotification({
      id: notification.id,
      channelId: notification.type,
      title: notification.title,
      message: notification.body,
      playSound: this.settings.sounds && !this.isQuietHours(),
      soundName: this.getNotificationSound(notification),
      vibrate: this.settings.vibration,
      priority: this.getPriority(notification.priority),
      importance: this.getImportance(notification.priority),
      data: {
        id: notification.id,
        type: notification.type,
        ...notification.data,
      },
      actions: this.getNotificationActions(notification),
    });
  }

  /**
   * Send notification (for local generation)
   */
  async sendNotification(
    title: string,
    body: string,
    type: NotificationData['type'] = 'system',
    priority: NotificationData['priority'] = 'normal',
    data?: any,
  ): Promise<void> {
    const notification: NotificationData = {
      id: `local_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`,
      title,
      body,
      type,
      priority,
      data: data || {},
      timestamp: Date.now(),
      read: false,
    };

    await this.addNotification(notification);
    this.showLocalNotification(notification);
  }

  /**
   * Add notification to storage
   */
  private async addNotification(notification: NotificationData): Promise<void> {
    try {
      this.notifications.unshift(notification);

      // Keep only last 100 notifications
      this.notifications = this.notifications.slice(0, 100);

      await this.saveNotifications();
      this.notifyListeners();
    } catch (error) {
      console.error('Error adding notification:', error);
    }
  }

  /**
   * Mark notification as read
   */
  async markAsRead(notificationId: string): Promise<void> {
    try {
      const notification = this.notifications.find(
        n => n.id === notificationId,
      );
      if (notification && !notification.read) {
        notification.read = true;
        await this.saveNotifications();
        this.notifyListeners();
      }
    } catch (error) {
      console.error('Error marking notification as read:', error);
    }
  }

  /**
   * Mark all notifications as read
   */
  async markAllAsRead(): Promise<void> {
    try {
      let hasChanges = false;
      this.notifications.forEach(notification => {
        if (!notification.read) {
          notification.read = true;
          hasChanges = true;
        }
      });

      if (hasChanges) {
        await this.saveNotifications();
        this.notifyListeners();
      }
    } catch (error) {
      console.error('Error marking all notifications as read:', error);
    }
  }

  /**
   * Clear all notifications
   */
  async clearAllNotifications(): Promise<void> {
    try {
      this.notifications = [];
      await this.saveNotifications();
      this.notifyListeners();

      // Clear local notifications
      PushNotification.cancelAllLocalNotifications();
    } catch (error) {
      console.error('Error clearing notifications:', error);
    }
  }

  /**
   * Get all notifications
   */
  getNotifications(filter?: {
    type?: NotificationData['type'];
    unreadOnly?: boolean;
    limit?: number;
  }): NotificationData[] {
    let filtered = [...this.notifications];

    if (filter?.type) {
      filtered = filtered.filter(n => n.type === filter.type);
    }

    if (filter?.unreadOnly) {
      filtered = filtered.filter(n => !n.read);
    }

    if (filter?.limit) {
      filtered = filtered.slice(0, filter.limit);
    }

    return filtered;
  }

  /**
   * Get unread count
   */
  getUnreadCount(): number {
    return this.notifications.filter(n => !n.read).length;
  }

  /**
   * Update notification settings
   */
  async updateSettings(
    newSettings: Partial<NotificationSettings>,
  ): Promise<void> {
    try {
      this.settings = {...this.settings, ...newSettings};
      await AsyncStorage.setItem(
        '@GSeatPro:NotificationSettings',
        JSON.stringify(this.settings),
      );

      // If notifications were disabled, cancel all local notifications
      if (!this.settings.enabled) {
        PushNotification.cancelAllLocalNotifications();
      }
    } catch (error) {
      console.error('Error updating notification settings:', error);
    }
  }

  /**
   * Get notification settings
   */
  getSettings(): NotificationSettings {
    return {...this.settings};
  }

  /**
   * Get FCM token for server registration
   */
  getFCMToken(): string | null {
    return this.fcmToken;
  }

  /**
   * Add notification listener
   */
  addListener(listener: (notifications: NotificationData[]) => void): void {
    this.listeners.push(listener);
  }

  /**
   * Remove notification listener
   */
  removeListener(listener: (notifications: NotificationData[]) => void): void {
    this.listeners = this.listeners.filter(l => l !== listener);
  }

  // Private helper methods

  private shouldShowNotification(notification: NotificationData): boolean {
    if (!this.settings.enabled) {return false;}

    const typeEnabled = this.settings[
      notification.type as keyof NotificationSettings
    ] as boolean;
    if (!typeEnabled) {return false;}

    if (this.isQuietHours() && notification.priority !== 'critical')
      {return false;}

    return true;
  }

  private isQuietHours(): boolean {
    if (!this.settings.quietHours.enabled) {return false;}

    const now = new Date();
    const currentTime = `${now.getHours().toString().padStart(2, '0')}:${now
      .getMinutes()
      .toString()
      .padStart(2, '0')}`;

    const {start, end} = this.settings.quietHours;

    if (start <= end) {
      return currentTime >= start && currentTime <= end;
    } else {
      // Crosses midnight
      return currentTime >= start || currentTime <= end;
    }
  }

  private getNotificationSound(notification: NotificationData): string {
    switch (notification.type) {
      case 'emergency':
        return 'emergency.mp3';
      case 'payment':
        return 'payment.mp3';
      case 'alert':
        return 'alert.mp3';
      default:
        return 'default';
    }
  }

  private getPriority(
    priority: NotificationData['priority'],
  ): 'min' | 'low' | 'default' | 'high' | 'max' {
    switch (priority) {
      case 'low':
        return 'low';
      case 'normal':
        return 'default';
      case 'high':
        return 'high';
      case 'critical':
        return 'max';
      default:
        return 'default';
    }
  }

  private getImportance(priority: NotificationData['priority']): Importance {
    switch (priority) {
      case 'low':
        return Importance.LOW;
      case 'normal':
        return Importance.DEFAULT;
      case 'high':
        return Importance.HIGH;
      case 'critical':
        return Importance.MAX;
      default:
        return Importance.DEFAULT;
    }
  }

  private getNotificationActions(notification: NotificationData): string[] {
    const actions: string[] = [];

    if (notification.actionRequired) {
      actions.push('View', 'Dismiss');
    }

    if (notification.type === 'emergency') {
      actions.push('Acknowledge');
    }

    return actions;
  }

  private markVisibleNotificationsAsRead(): void {
    // Mark recent notifications as read when app becomes active
    const recentThreshold = Date.now() - 5000; // 5 seconds
    let hasChanges = false;

    this.notifications.forEach(notification => {
      if (!notification.read && notification.timestamp > recentThreshold) {
        notification.read = true;
        hasChanges = true;
      }
    });

    if (hasChanges) {
      this.saveNotifications();
      this.notifyListeners();
    }
  }

  private notifyListeners(): void {
    this.listeners.forEach(listener => {
      try {
        listener([...this.notifications]);
      } catch (error) {
        console.error('Notification listener error:', error);
      }
    });
  }

  private async loadSettings(): Promise<void> {
    try {
      const stored = await AsyncStorage.getItem(
        '@GSeatPro:NotificationSettings',
      );
      if (stored) {
        this.settings = {...this.settings, ...JSON.parse(stored)};
      }
    } catch (error) {
      console.error('Error loading notification settings:', error);
    }
  }

  private async loadStoredNotifications(): Promise<void> {
    try {
      const stored = await AsyncStorage.getItem('@GSeatPro:Notifications');
      if (stored) {
        this.notifications = JSON.parse(stored);
      }
    } catch (error) {
      console.error('Error loading stored notifications:', error);
    }
  }

  private async saveNotifications(): Promise<void> {
    try {
      await AsyncStorage.setItem(
        '@GSeatPro:Notifications',
        JSON.stringify(this.notifications),
      );
    } catch (error) {
      console.error('Error saving notifications:', error);
    }
  }

  private openSettings(): void {
    // This would open device settings
    console.log('Open notification settings');
  }
}

export default NotificationHandler;
