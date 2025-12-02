/**
 * STARK DEEP LINKING SERVICE
 * Comprehensive deep linking orchestration for GSeat Pro
 * Handles notification → assignment navigation, web-to-app transitions
 *
 * @author Stark (GSeat Pro Field Operations Expert)
 */

import {Linking, Platform} from 'react-native';
import dynamicLinks from './firebase/dynamicLinksAdapter';
import {DeviceEventEmitter} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import logger from '../utils/logger/LoggerService.js';

class DeepLinkingService {
  constructor() {
    this.isInitialized = false;
    this.pendingLinks = [];
    this.navigationReady = false;
    this.currentNavigation = null;

    // URL scheme configuration
    this.urlSchemes = {
      main: 'gseatpro',
      fallback: 'com.opendoorvalet.gseatpro',
    };

    // Deep link patterns
    this.linkPatterns = {
      assignment: /^gseatpro:\/\/assignment\/([a-zA-Z0-9_-]+)$/,
      ticket: /^gseatpro:\/\/ticket\/([a-zA-Z0-9_-]+)$/,
      notification: /^gseatpro:\/\/notification\/([a-zA-Z0-9_-]+)$/,
      profile: /^gseatpro:\/\/profile$/,
      earnings: /^gseatpro:\/\/earnings$/,
      calendar: /^gseatpro:\/\/calendar$/,
    };

    // Firebase Dynamic Links configuration
    this.dynamicLinksConfig = {
      domainUriPrefix: 'https://gseatpro.page.link',
      fallbackUrl: 'https://opendoorvalet.com/gseat-pro',
      androidPackageName: 'com.opendoorvalet.gseatpro',
      iosAppStoreId: '1234567890', // Replace with actual App Store ID
    };
  }

  /**
   * Initialize deep linking service
   */
  async initialize(navigation) {
    try {
      logger.debug('[STARK] Initializing Deep Linking Service');

      this.currentNavigation = navigation;

      // Check for initial link when app was opened
      await this.checkInitialLink();

      // Set up URL event listener
      this.setupUrlListener();

      // Set up Firebase Dynamic Links
      await this.setupDynamicLinks();

      // Process any pending links
      await this.processPendingLinks();

      this.isInitialized = true;
      this.navigationReady = true;

      logger.debug('[STARK] Deep Linking Service initialized');

      return true;
    } catch (error) {
      logger.error('[STARK] Failed to initialize deep linking:', error);
      return false;
    }
  }

  /**
   * Check if app was opened with a deep link
   */
  async checkInitialLink() {
    try {
      // Check standard URL scheme
      const initialUrl = await Linking.getInitialURL();
      if (initialUrl) {
        logger.debug('[STARK] Initial URL detected:', initialUrl);
        await this.handleDeepLink(initialUrl, true);
      }

      // Check Firebase Dynamic Link
      const dynamicLink = await dynamicLinks().getInitialLink();
      if (dynamicLink) {
        logger.debug('[STARK] Initial Dynamic Link detected:', dynamicLink.url);
        await this.handleDeepLink(dynamicLink.url, true);
      }
    } catch (error) {
      logger.error('[STARK] Error checking initial link:', error);
    }
  }

  /**
   * Set up URL event listeners
   */
  setupUrlListener() {
    // Standard URL scheme listener
    Linking.addEventListener('url', async ({url}) => {
      logger.debug('[STARK] Deep link received:', url);
      await this.handleDeepLink(url, false);
    });

    // Firebase Dynamic Links listener
    const unsubscribe = dynamicLinks().onLink(async link => {
      logger.debug('[STARK] Dynamic link received:', link.url);
      await this.handleDeepLink(link.url, false);
    });

    // Store unsubscribe function for cleanup
    this.dynamicLinksUnsubscribe = unsubscribe;
  }

  /**
   * Set up Firebase Dynamic Links
   */
  async setupDynamicLinks() {
    try {
      // Test dynamic links availability
      const isSupported = await dynamicLinks().isSupported();
      if (!isSupported) {
        logger.warn(
          '[STARK] Firebase Dynamic Links not supported on this platform',
        );
        return;
      }

      logger.debug('[STARK] Firebase Dynamic Links configured');
    } catch (error) {
      logger.error('[STARK] Failed to setup Dynamic Links:', error);
    }
  }

  /**
   * Handle deep link routing
   */
  async handleDeepLink(url, isInitial = false) {
    try {
      logger.debug(
        `[STARK] Processing ${isInitial ? 'initial' : 'runtime'} deep link:`,
        url,

      if (!url) {return;}

      // Parse the deep link
      const linkInfo = this.parseDeepLink(url);

      if (!linkInfo) {
        logger.warn('[STARK] Unrecognized deep link format:', url);
        return;
      }

      // If navigation not ready, queue the link
      if (!this.navigationReady || !this.currentNavigation) {
        logger.debug('[STARK] Navigation not ready, queueing link');
        this.pendingLinks.push({linkInfo, isInitial});
        return;
      }

      // Route to appropriate screen
      await this.routeDeepLink(linkInfo);

      // Track deep link usage
      await this.trackDeepLink(linkInfo, isInitial);

    } catch (error) {
      logger.error('[STARK] Error handling deep link:', error);
    }
  }

  /**
   * Parse deep link URL into actionable info
   */
  parseDeepLink(url) {
    try {
      // Remove any query parameters for pattern matching
      const baseUrl = url.split('?')[0];

      // Check each pattern
      for (const [type, pattern] of Object.entries(this.linkPatterns)) {
        const match = baseUrl.match(pattern);
        if (match) {
          const result = {
            type,
            url,
            params: {},
          };

          // Extract ID parameter if present
          if (match[1]) {
            result.params.id = match[1];
          }

          // Parse query parameters
          if (url.includes('?')) {
            const queryString = url.split('?')[1];
            const params = new URLSearchParams(queryString);
            for (const [key, value] of params) {
              result.params[key] = value;
            }
          }

          return result;
        }
      }

      return null;
    } catch (error) {
      logger.error('[STARK] Error parsing deep link:', error);
      return null;
    }
  }

  /**
   * Route deep link to appropriate screen
   */
  async routeDeepLink(linkInfo) {
    try {
      logger.debug('[STARK] Routing deep link:', linkInfo);

      switch (linkInfo.type) {
        case 'assignment':
          await this.navigateToAssignment(linkInfo.params.id, linkInfo.params);
          break;

        case 'ticket':
          await this.navigateToTicket(linkInfo.params.id, linkInfo.params);
          break;

        case 'notification':
          await this.handleNotificationLink(
            linkInfo.params.id,
            linkInfo.params,
          );

        case 'profile':
          this.navigateToProfile(linkInfo.params);
          break;

        case 'earnings':
          this.navigateToEarnings(linkInfo.params);
          break;

        case 'calendar':
          this.navigateToCalendar(linkInfo.params);
          break;

        default:
          logger.warn('[STARK] Unknown deep link type:', linkInfo.type);
      }

      // Emit event for UI updates
      DeviceEventEmitter.emit('deepLinkNavigated', linkInfo);
    } catch (error) {
      logger.error('[STARK] Error routing deep link:', error);
    }
  }

  /**
   * Navigate to assignment screen
   */
  async navigateToAssignment(assignmentId, params = {}) {
    try {
      logger.debug('[STARK] Navigating to assignment:', assignmentId);

      // Prefetch assignment data
      const assignment = await this.prefetchAssignmentData(assignmentId);

      if (!assignment) {
        logger.error('[STARK] Assignment not found:', assignmentId);
        this.showErrorAlert('Assignment not found');
        return;
      }

      // Navigate to assignments screen with specific assignment
      this.currentNavigation.navigate('Assignments', {
        assignmentId,
        highlightAssignment: true,
        fromDeepLink: true,
        ...params,
      });

    } catch (error) {
      logger.error('[STARK] Error navigating to assignment:', error);
    }
  }

  /**
   * Navigate to ticket screen
   */
  async navigateToTicket(ticketId, params = {}) {
    try {
      logger.debug('[STARK] Navigating to ticket:', ticketId);

      this.currentNavigation.navigate('TicketMain', {
        ticketId,
        highlightTicket: true,
        fromDeepLink: true,
        ...params,
      });
    } catch (error) {
      logger.error('[STARK] Error navigating to ticket:', error);
    }
  }

  /**
   * Handle notification-specific deep link
   */
  async handleNotificationLink(notificationId, params = {}) {
    try {
      logger.debug('[STARK] Handling notification link:', notificationId);

      // Get notification data to determine target
      const notification = await this.getNotificationData(notificationId);

      if (notification) {
        // Route based on notification type
        switch (notification.type) {
          case 'assignment_published':
          case 'assignment_updated':
            if (notification.assignmentId) {
              await this.navigateToAssignment(notification.assignmentId, {
                fromNotification: true,
                notificationId,
              });
            }
            break;

          case 'payout_ready':
            this.navigateToEarnings({fromNotification: true, notificationId});
            break;

          default:
            // Default to home screen for unknown notification types
            this.currentNavigation.navigate('HomeScreen');
        }
      }
    } catch (error) {
      logger.error('[STARK] Error handling notification link:', error);
    }
  }

  /**
   * Navigate to profile screen
   */
  navigateToProfile(params = {}) {
    this.currentNavigation.navigate('Profile', {
      fromDeepLink: true,
      ...params,
    });
  }

  /**
   * Navigate to earnings/wallet screen
   */
  navigateToEarnings(params = {}) {
    this.currentNavigation.navigate('WalletHome', {
      fromDeepLink: true,
      ...params,
    });
  }

  /**
   * Navigate to calendar screen or show calendar settings
   */
  navigateToCalendar(params = {}) {
    this.currentNavigation.navigate('Profile', {
      showCalendarSettings: true,
      fromDeepLink: true,
      ...params,
    });
  }

  /**
   * Create Firebase Dynamic Link
   */
  async createDynamicLink(path, title, description, imageUrl) {
    try {
      const link = await dynamicLinks().buildLink({
        link: `${this.urlSchemes.main}://${path}`,
        domainUriPrefix: this.dynamicLinksConfig.domainUriPrefix,
        ios: {
          appStoreId: this.dynamicLinksConfig.iosAppStoreId,
          bundleId: 'com.opendoorvalet.gseatpro',
          fallbackUrl: this.dynamicLinksConfig.fallbackUrl,
        },
        android: {
          packageName: this.dynamicLinksConfig.androidPackageName,
          fallbackUrl: this.dynamicLinksConfig.fallbackUrl,
        },
        social: {
          title: title,
          descriptionText: description,
          imageUrl: imageUrl,
        },
        navigation: {
          forcedRedirectEnabled: true,
        }
      });

      logger.debug('[STARK] Created dynamic link:', link);
      return link;
    } catch (error) {
      logger.error('[STARK] Failed to create dynamic link:', error);
      return null;
    }
  }

  /**
   * Share assignment via deep link
   */
  async shareAssignment(assignment) {
    try {
      const title = `${assignment.clientName} Assignment`;
      const description = `${assignment.position || 'Valet'} position at ${
        assignment.clientName

      const dynamicLink = await this.createDynamicLink(
        `assignment/${assignment.id}`,
        title,
        description,
        assignment.clientLogoUrl,
      );

      if (dynamicLink) {
        // Use native share functionality
        const {Share} = require('react-native');
        await Share.share({
          title: title,
          message: `Check out this assignment: ${dynamicLink}`,
          url: dynamicLink,
        });
      }
    } catch (error) {
      logger.error('[STARK] Failed to share assignment:', error);
    }
  }

  /**
   * Prefetch assignment data for quick display
   */
  async prefetchAssignmentData(assignmentId) {
    try {
      // Check cache first
      const cached = await AsyncStorage.getItem(`@assignment_${assignmentId}`);
      if (cached) {
        const data = JSON.parse(cached);
        if (Date.now() - data.cachedAt < 300000) {
          // 5 minutes
          return data;
        }
      }

      // Fetch from Firestore
      const firestore = require('./firebase/firestoreAdapter').default;
      const doc = await firestore
        .collection('assignments')
        .doc(assignmentId)
        .get();

      if (doc.exists) {
        const assignment = {id: doc.id, ...doc.data};

        // Cache for next time
        await AsyncStorage.setItem(
          `@assignment_${assignmentId}`,
          JSON.stringify({
            ...assignment,
            cachedAt: Date.now(),
          }),

        return assignment;
      }

      return null;
    } catch (error) {
      logger.error('[STARK] Failed to prefetch assignment:', error);
      return null;
    }
  }

  /**
   * Get notification data
   */
  async getNotificationData(notificationId) {
    try {
      const cached = await AsyncStorage.getItem(
        `@notification_${notificationId}`,
      );
      if (cached) {
        return JSON.parse(cached);
      }

      // If not cached, return null - notification service should have cached it
      return null;
    } catch (error) {
      logger.error('[STARK] Failed to get notification data:', error);
      return null;
    }
  }

  /**
   * Process pending deep links
   */
  async processPendingLinks() {
    if (this.pendingLinks.length === 0) {return;}

    logger.debug(
      `[STARK] Processing ${this.pendingLinks.length} pending deep links`,

    const links = [...this.pendingLinks];
    this.pendingLinks = [];

    for (const {linkInfo} of links) {
      await this.routeDeepLink(linkInfo);
      // Small delay to prevent overwhelming navigation
      await new Promise(resolve => setTimeout(resolve, 100));
    }
  }

  /**
   * Track deep link usage for analytics
   */
  async trackDeepLink(linkInfo, isInitial) {
    try {
      const trackingData = {
        type: linkInfo.type,
        url: linkInfo.url,
        isInitial,
        timestamp: Date.now(),
        params: linkInfo.params,
      };

      // Store for analytics
      const history = await this.getDeepLinkHistory();
      history.push(trackingData);

      // Keep last 100 entries
      if (history.length > 100) {
        history.splice(0, history.length - 100);
      }

      await AsyncStorage.setItem('@deeplink_history', JSON.stringify(history));
    } catch (error) {
      logger.error('[STARK] Failed to track deep link:', error);
    }
  }

  /**
   * Get deep link history
   */
  async getDeepLinkHistory() {
    try {
      const history = await AsyncStorage.getItem('@deeplink_history');
      return history ? JSON.parse(history) : [];
    } catch (error) {
      logger.error('[STARK] Failed to get deep link history:', error);
      return [];
    }
  }

  /**
   * Show error alert
   */
  showErrorAlert(message) {
    const {Alert} = require('react-native');
    Alert.alert('Link Error', message, [{text: 'OK'}]);
  }

  /**
   * Update navigation reference
   */
  setNavigation(navigation) {
    this.currentNavigation = navigation;
    this.navigationReady = true;

    // Process any pending links
    if (this.pendingLinks.length > 0) {
      this.processPendingLinks();
    }
  }

  /**
   * Test deep link functionality
   */
  async testDeepLink(type, id = 'test') {
    const testUrl = `${this.urlSchemes.main}://${type}/${id}?test=true`;
    logger.debug('[STARK] Testing deep link:', testUrl);
    await this.handleDeepLink(testUrl, false);
  }

  /**
   * Get service metrics
   */
  getMetrics() {
    return {
      isInitialized: this.isInitialized,
      navigationReady: this.navigationReady,
      pendingLinks: this.pendingLinks.length,
      supportedPatterns: Object.keys(this.linkPatterns),
    };
  }

  /**
   * Cleanup service
   */
  cleanup() {
    if (this.dynamicLinksUnsubscribe) {
      this.dynamicLinksUnsubscribe();
    }
  }
}

// Export singleton instance
export default new DeepLinkingService();
