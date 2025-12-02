// 📂 /valet-pro/components/advanced/AdvancedUXProvider.jsx
// Advanced UX Provider - Mobile-native features that exceed web platform capabilities

import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useRef,
} from 'react';
import {
  Animated,
  Vibration,
  Alert,
  Linking,
  Share,
  Clipboard,
  BackHandler,
  StatusBar,
  Platform,
} from 'react-native';
import ReactNativeHapticFeedback from 'react-native-haptic-feedback';
import Tts from 'react-native-tts';
import PushNotification, {Importance} from 'react-native-push-notification';
import PerformanceMonitorService from '../../services/performanceMonitorService';
import FieldOperationsService from '../../services/fieldOperationsService';
import RealTimeSyncService from '../../services/realTimeSyncService';
import logger from '../../utils/logger/LoggerService.js';

const DEFAULT_NOTIFICATION_CHANNEL = 'gseat-default';
const ANDROID_NOTIFICATION_PRIORITY = {
  HIGH: 'high',
  DEFAULT: 'default',
  LOW: 'low',
};
const HAPTIC_OPTIONS = {
  enableVibrateFallback: true,
  ignoreAndroidSystemSettings: false,
};
const HAPTIC_TYPE_MAP = {
  light: 'impactLight',
  medium: 'impactMedium',
  heavy: 'impactHeavy',
  success: 'notificationSuccess',
  warning: 'notificationWarning',
  error: 'notificationError',
};

// Create context for advanced UX features
const AdvancedUXContext = createContext();

/**
 * Advanced UX Provider - Provides mobile-native enhancements
 */
export const AdvancedUXProvider = ({children}) => {
  const [isHapticsEnabled, setIsHapticsEnabled] = useState(true);
  const [isSpeechEnabled, setIsSpeechEnabled] = useState(false);
  const [isVoiceAlertsEnabled, setIsVoiceAlertsEnabled] = useState(true);
  const [isDarkMode, setIsDarkMode] = useState(true);
  const [currentTheme, setCurrentTheme] = useState('vegasGold');
  const [gestureSettings, setGestureSettings] = useState({
    swipeNavigation: true,
    pullToRefresh: true,
    longPressActions: true,
    shakeToReport: true,
  });

  // Animation values
  const fadeAnim = useRef(new Animated.Value(1)).current;
  const scaleAnim = useRef(new Animated.Value(1)).current;
  const slideAnim = useRef(new Animated.Value(0)).current;

  // UX state
  const [notifications, setNotifications] = useState([]);
  const [activeQuickActions, setActiveQuickActions] = useState([]);
  const [isOfflineMode, setIsOfflineMode] = useState(false);
  const notificationConfiguredRef = useRef(false);

  useEffect(() => {
    initializeAdvancedUX();
    setupNotifications();
    setupBackHandler();

    return () => {
      cleanup();
    };
  }, []);

  /**
   * Initialize advanced UX features
   */
  const initializeAdvancedUX = async () => {
    try {
      logger.debug('🎨 Initializing Advanced UX features...');

      // Initialize haptic feedback
      await initializeHaptics();

      // Initialize speech synthesis
      await initializeSpeech();

      // Setup gesture recognizers
      await setupGestureRecognizers();

      // Initialize quick actions
      setupQuickActions();

      logger.debug('✅ Advanced UX features initialized');
    } catch (error) {
      logger.error('❌ Failed to initialize Advanced UX:', error);
    }
  };

  /**
   * Initialize haptic feedback
   */
  const initializeHaptics = async () => {
    try {
      ReactNativeHapticFeedback.trigger('impactLight', HAPTIC_OPTIONS);
      logger.debug('📳 Haptic feedback initialized');
    } catch (error) {
      logger.debug('⚠️ Haptic feedback not available');
      setIsHapticsEnabled(false);
    }
  };

  /**
   * Initialize speech synthesis
   */
  const initializeSpeech = async () => {
    try {
      await Tts.getInitStatus();
      const voices = await Tts.voices();
      const availableVoices = voices.filter(
        voice => !voice.notInstalled && voice.language,
      );
      const defaultVoice =
        availableVoices.find(voice => voice.language === 'en-US') ||
        availableVoices[0];

      if (defaultVoice?.language) {
        await Tts.setDefaultLanguage(defaultVoice.language);
        if (defaultVoice.id) {
          await Tts.setDefaultVoice(defaultVoice.id);
        }
      }

      await Tts.setDefaultRate(0.5, true);
      await Tts.setDefaultPitch(1.0);
      setIsSpeechEnabled(true);

      logger.debug(
        `🔊 Speech synthesis initialized with ${availableVoices.length} voices`,
      );
    } catch (error) {
      logger.debug('⚠️ Speech synthesis not available', error);
      setIsSpeechEnabled(false);
    }
  };

  /**
   * Setup notification system
   */
  const setupNotifications = async () => {
    try {
      if (notificationConfiguredRef.current) {
        return () => {};
      }

      PushNotification.configure({
        onNotification: notification => {
          handleNotificationReceived(notification);

          if (typeof notification.finish === 'function') {
            try {
              notification.finish();
            } catch (finishError) {
              logger.debug('Notification finish callback failed', finishError);
            }
          }
        },
        popInitialNotification: true,
        requestPermissions: Platform.OS === 'ios',
      });

      PushNotification.createChannel(
        {
          channelId: DEFAULT_NOTIFICATION_CHANNEL,
          channelName: 'GSEAT Alerts',
          channelDescription: 'Operational notifications for GSEAT Pro',
          importance: Importance.HIGH,
          soundName: 'default',
          vibrate: false,
        },
        created => {
          logger.debug(`🔔 Notification channel ready: ${created}`);
        },
      );

      notificationConfiguredRef.current = true;
      logger.debug('🔔 Notification permissions configured');

      return () => {};
    } catch (error) {
      logger.error('❌ Notification setup failed:', error);
    }
  };

  /**
   * Setup gesture recognizers
   */
  const setupGestureRecognizers = async () => {
    // This would integrate with react-native-gesture-handler
    // For now, we'll set up basic gesture detection
    logger.debug('👆 Gesture recognizers configured');
  };

  /**
   * Setup back handler for Android
   */
  const setupBackHandler = () => {
    const backAction = () => {
      triggerHapticFeedback('light');
      // Handle back button logic
      return false; // Let default handler take over
    };

    const backHandler = BackHandler.addEventListener(
      'hardwareBackPress',
      backAction,
    );
    return () => backHandler.remove();
  };

  /**
   * Setup quick actions
   */
  const setupQuickActions = () => {
    const quickActions = [
      {
        id: 'checkIn',
        title: 'Check In',
        icon: 'location',
        action: () => performQuickCheckIn(),
      },
      {
        id: 'reportIssue',
        title: 'Report Issue',
        icon: 'alert',
        action: () => performQuickIssueReport(),
      },
      {
        id: 'requestBackup',
        title: 'Request Backup',
        icon: 'help',
        action: () => performQuickBackupRequest(),
      },
      {
        id: 'viewNearby',
        title: 'Nearby Tickets',
        icon: 'map',
        action: () => viewNearbyTickets(),
      }
    ];

    setActiveQuickActions(quickActions);
    logger.debug(`⚡ ${quickActions.length} quick actions configured`);
  };

  /**
   * Trigger haptic feedback
   */
  const triggerHapticFeedback = async (type = 'light', pattern = null) => {
    if (!isHapticsEnabled) {return;}

    try {
      if (type === 'pattern' && pattern) {
        Vibration.vibrate(pattern);
        return;
      }

      const mappedType = HAPTIC_TYPE_MAP[type] || HAPTIC_TYPE_MAP.light;
      ReactNativeHapticFeedback.trigger(mappedType, HAPTIC_OPTIONS);
    } catch (error) {
      logger.error('❌ Haptic feedback failed:', error);
    }
  };

  /**
   * Speak text using text-to-speech
   */
  const speakText = async (text, options = {}) => {
    if (!isSpeechEnabled || !isVoiceAlertsEnabled) {return;}

    try {
      const {
        language = 'en-US',
        pitch = 1.0,
        rate = 0.9,
      } = options;

      if (language) {
        await Tts.setDefaultLanguage(language);
      }

      await Tts.setDefaultPitch(pitch);
      await Tts.setDefaultRate(Math.min(Math.max(rate, 0.1), 1.5), true);
      await Tts.stop();
      await Tts.speak(text, {
        androidParams: {
          KEY_PARAM_STREAM: 'STREAM_MUSIC',
        },
      });

      logger.debug('🔊 Speaking:', text);

    } catch (error) {
      logger.error('❌ Speech failed:', error);
    }
  };

  /**
   * Show advanced notification
   */
  const showAdvancedNotification = async (title, body, options = {}) => {
    try {
      const notificationId = options.id || `${Date.now()}`;
      const priority = options.priority || ANDROID_NOTIFICATION_PRIORITY.HIGH;
      const importanceConfig = (() => {
        switch (priority) {
          case ANDROID_NOTIFICATION_PRIORITY.LOW:
            return {importance: Importance.LOW, priority: 'low'};
          case ANDROID_NOTIFICATION_PRIORITY.DEFAULT:
            return {importance: Importance.DEFAULT, priority: 'default'};
          default:
            return {importance: Importance.HIGH, priority: 'high'};
        }
      })();

      const payload = {
        channelId: options.channelId || DEFAULT_NOTIFICATION_CHANNEL,
        id: notificationId,
        title,
        message: body,
        userInfo: options.data || options.content?.data,
        playSound: options.sound !== false,
        soundName:
          options.sound && options.sound !== 'default'
            ? options.sound
            : 'default',
        color: options.color || '#AEA36D',
        importance: importanceConfig.importance,
        priority: importanceConfig.priority,
        allowWhileIdle: true,
        ...(options.content || {}),
      };

      if (options.trigger?.seconds) {
        PushNotification.localNotificationSchedule({
          ...payload,
          date: new Date(Date.now() + options.trigger.seconds * 1000),
        });
      } else {
        PushNotification.localNotification(payload);
      }

      // Add to local notifications state
      const notification = {
        id: notificationId,
        title,
        body,
        timestamp: Date.now(),
        read: false,
        ...options,
      };

      setNotifications(prev => [notification, ...prev.slice(0, 49)]); // Keep last 50

      // Trigger haptic feedback
      await triggerHapticFeedback(options.hapticType || 'medium');

      // Speak notification if voice alerts enabled
      if (options.speak && isVoiceAlertsEnabled) {
        await speakText(`${title}. ${body}`);
      }

      logger.debug(`🔔 Advanced notification shown: ${title}`);
      return notificationId;

    } catch (error) {
      logger.error('❌ Advanced notification failed:', error);
      return null;
    }
  };

  /**
   * Handle received notifications
   */
  const handleNotificationReceived = notification => {
    if (!notification) {
      return;
    }

    const id =
      notification.id ||
      notification.messageId ||
      notification.data?.id ||
      `${Date.now()}`;
    const title =
      notification.title || notification.data?.title || 'Notification';
    const body =
      notification.message || notification.data?.body || notification.body || '';

    logger.debug('🔔 Notification received:', title);

    const notificationData = {
      id,
      title,
      body,
      timestamp: Date.now(),
      read: Boolean(notification.userInteraction),
      data: notification.data,
    };

    setNotifications(prev => [notificationData, ...prev.slice(0, 49)]);
  };

  /**
   * Create smooth animations
   */
  const createSmoothAnimation = (animationType, toValue, duration = 300) => {
    let animationValue;

    switch (animationType) {
      case 'fade':
        animationValue = fadeAnim;
        break;
      case 'scale':
        animationValue = scaleAnim;
        break;
      case 'slide':
        animationValue = slideAnim;
        break;
      default:
        animationValue = fadeAnim;
    }

    return Animated.timing(animationValue, {
      toValue,
      duration,
      useNativeDriver: true,
    });
  };

  /**
   * Perform entrance animation
   */
  const performEntranceAnimation = (type = 'fade') => {
    const animation = createSmoothAnimation(type, 1, 400);
    animation.start();
    return animation;
  };

  /**
   * Perform exit animation
   */
  const performExitAnimation = (type = 'fade', callback = null) => {
    const animation = createSmoothAnimation(type, 0, 300);
    animation.start(callback);
    return animation;
  };

  /**
   * Share content using native sharing
   */
  const shareContent = async (content, options = {}) => {
    try {
      const shareOptions = {
        message: content.message || '',
        url: content.url || '',
        title: content.title || 'ODV Platform',
        ...options,
      };

      const result = await Share.share(shareOptions);

      if (result.action === Share.sharedAction) {
        await triggerHapticFeedback('success');
        logger.debug('📤 Content shared successfully');
        return true;
      }

      return false;
    } catch (error) {
      logger.error('❌ Sharing failed:', error);
      await triggerHapticFeedback('error');
      return false;
    }
  };

  /**
   * Copy to clipboard with feedback
   */
  const copyToClipboard = async (text, showFeedback = true) => {
    try {
      await Clipboard.setString(text);

      if (showFeedback) {
        await triggerHapticFeedback('success');
        await showAdvancedNotification(
          'Copied',
          'Content copied to clipboard',
          {
            priority: ANDROID_NOTIFICATION_PRIORITY.LOW,
            hapticType: 'light',
          }
        );
      }

      logger.debug('📋 Copied to clipboard:', text.substring(0, 50) + '...');
      return true;

    } catch (error) {
      logger.error('❌ Copy to clipboard failed:', error);
      await triggerHapticFeedback('error');
      return false;
    }
  };

  /**
   * Open external link with confirmation
   */
  const openExternalLink = async (url, confirmFirst = true) => {
    try {
      if (confirmFirst) {
        Alert.alert(
      'Open External Link',
      `This will open ${url} in your browser. Continue?`,
      [
            {text: 'Cancel', style: 'cancel'},
            {
              text: 'Open',
              onPress: async () => {
                await triggerHapticFeedback('light');
                await Linking.openURL(url);
              },
            }
          ],
        );
      } else {
        await Linking.openURL(url);
      }

      return true;

    } catch (error) {
      logger.error('❌ Failed to open external link:', error);
      await triggerHapticFeedback('error');
      return false;
    }
  };

  /**
   * Quick action implementations
   */
  const performQuickCheckIn = async () => {
    try {
      await triggerHapticFeedback('medium');
      const result = await FieldOperationsService.performQuickAction(
        'checkInLocation',
      );

      await showAdvancedNotification(
        'Check-in Complete',
        'Location check-in recorded successfully',
        {hapticType: 'success', speak: true},
      );

      logger.debug('✅ Quick check-in completed');
      return result;

    } catch (error) {
      logger.error('❌ Quick check-in failed:', error);
      await triggerHapticFeedback('error');
    }
  };

  const performQuickIssueReport = async () => {
    try {
      await triggerHapticFeedback('warning');
      const result = await FieldOperationsService.performQuickAction(
        'reportIssue',
      );

      await showAdvancedNotification(
        'Issue Reported',
        'Issue report submitted for review',
        {hapticType: 'success', speak: true},
      );

      logger.debug('🚨 Quick issue report completed');
      return result;
    } catch (error) {
      logger.error('❌ Quick issue report failed:', error);
      await triggerHapticFeedback('error');
    }
  };

  const performQuickBackupRequest = async () => {
    try {
      await triggerHapticFeedback('heavy');
      const result = await FieldOperationsService.performQuickAction(
        'requestBackup',
      );

      await showAdvancedNotification(
        'Backup Requested',
        'Backup request sent to available valets',
        {
          hapticType: 'success',
          speak: true,
          priority: ANDROID_NOTIFICATION_PRIORITY.HIGH,
        },
      );

      logger.debug('🆘 Quick backup request completed');
      return result;
    } catch (error) {
      logger.error('❌ Quick backup request failed:', error);
      await triggerHapticFeedback('error');
    }
  };

  const viewNearbyTickets = async () => {
    try {
      await triggerHapticFeedback('light');
      const nearbyTickets = await FieldOperationsService.getNearbyTickets();

      logger.debug(`🎯 Found ${nearbyTickets.length} nearby tickets`);
      return nearbyTickets;

    } catch (error) {
      logger.error('❌ View nearby tickets failed:', error);
      await triggerHapticFeedback('error');
    }
  };

  /**
   * Get performance insights
   */
  const getPerformanceInsights = () => {
    return PerformanceMonitorService.getCurrentPerformanceStatus();
  };

  /**
   * Cleanup function
   */
  const cleanup = () => {
    logger.debug('🧹 Cleaning up Advanced UX Provider...');
  };

  // Context value
  const contextValue = {
    // Settings
    isHapticsEnabled,
    setIsHapticsEnabled,
    isSpeechEnabled,
    setIsSpeechEnabled,
    isVoiceAlertsEnabled,
    setIsVoiceAlertsEnabled,
    isDarkMode,
    setIsDarkMode,
    currentTheme,
    setCurrentTheme,
    gestureSettings,
    setGestureSettings,

    // State
    notifications,
    setNotifications,
    activeQuickActions,
    isOfflineMode,
    setIsOfflineMode,

    // Animation values
    fadeAnim,
    scaleAnim,
    slideAnim,

    // Functions
    triggerHapticFeedback,
    speakText,
    showAdvancedNotification,
    createSmoothAnimation,
    performEntranceAnimation,
    performExitAnimation,
    shareContent,
    copyToClipboard,
    openExternalLink,

    // Quick actions
    performQuickCheckIn,
    performQuickIssueReport,
    performQuickBackupRequest,
    viewNearbyTickets,

    // Performance
    getPerformanceInsights,
  };

  return (
    <AdvancedUXContext.Provider value={contextValue}>
      {children}
    </AdvancedUXContext.Provider>
  );
};

/**
 * Hook to use Advanced UX features
 */
export const useAdvancedUX = () => {
  const context = useContext(AdvancedUXContext);

  if (!context) {
    throw new Error('useAdvancedUX must be used within an AdvancedUXProvider');
  }

  return context;
};

export default AdvancedUXProvider;
