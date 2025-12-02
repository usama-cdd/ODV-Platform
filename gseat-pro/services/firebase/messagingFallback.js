/**
 * Firebase Messaging Fallback Stub
 * Provides compatibility layer for apps migrated from Firebase to Supabase
 * Prevents crashes when Firebase messaging is referenced but not installed
 */

import logger from '../../utils/logger/LoggerService.js';

// Fallback messaging instance
class MessagingFallback {
  constructor() {
    this.isFallback = true;
    logger.debug('⚠️ Using Firebase Messaging fallback stub. Install @react-native-firebase/messaging for push notifications.');
  }

  // Authorization status constants
  static AuthorizationStatus = {
    NOT_DETERMINED: -1,
    DENIED: 0,
    AUTHORIZED: 1,
    PROVISIONAL: 2,
  };

  // Stub methods that return safe defaults
  async requestPermission() {
    logger.warn('🔔 Notification permission requested but Firebase messaging not installed');
    return MessagingFallback.AuthorizationStatus.NOT_DETERMINED;
  }

  async getToken() {
    logger.warn('🔔 FCM token requested but Firebase messaging not installed');
    return null;
  }

  onMessage(handler) {
    logger.warn('🔔 onMessage handler registered but Firebase messaging not installed');
    return () => {}; // Return unsubscribe function
  }

  onTokenRefresh(handler) {
    logger.warn('🔔 onTokenRefresh handler registered but Firebase messaging not installed');
    return () => {}; // Return unsubscribe function
  }

  onNotificationOpenedApp(handler) {
    logger.warn('🔔 onNotificationOpenedApp handler registered but Firebase messaging not installed');
    return () => {}; // Return unsubscribe function
  }

  async getInitialNotification() {
    return null;
  }

  setBackgroundMessageHandler(handler) {
    logger.warn('🔔 Background message handler registered but Firebase messaging not installed');
    return () => {};
  }

  // Instance getter
  get AuthorizationStatus() {
    return MessagingFallback.AuthorizationStatus;
  }
}

// Try to import real Firebase messaging, fallback to stub
let messaging;
try {
  const firebaseMessaging = require('@react-native-firebase/messaging');
  messaging = firebaseMessaging.default || firebaseMessaging;
  logger.debug('✅ Firebase messaging module loaded');
} catch (error) {
  logger.debug('⚠️ Firebase messaging not found, using fallback stub');
  // Create factory function that returns fallback instance
  messaging = () => new MessagingFallback();
  messaging.isFallback = true;
  messaging.AuthorizationStatus = MessagingFallback.AuthorizationStatus;
}

export default messaging;
