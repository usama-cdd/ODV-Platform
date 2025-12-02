/**
 * Sample React Native App
 * https://github.com/facebook/react-native
 *
 * @format
 */

import React, {useState, useEffect} from 'react';
import {Alert, Vibration, Platform} from 'react-native';
import messaging from '@react-native-firebase/messaging';
import Sound from 'react-native-sound';
import logger from './utils/logger/LoggerService.js';
import { supabase } from './utils/supabase';

import {ThemeProvider} from './contexts/ThemeContext';
import AppNavigator from './navigation/AppNavigator';
import LoginScreen from './screens/auth/LoginScreen';
import ValetOnboardingFlow from './screens/onboarding/ValetOnboardingFlow';

// Phase 3 Advanced Services and Components
import AdvancedCacheService from './services/advancedCacheService';
import FieldOperationsService from './services/fieldOperationsService';
import RealTimeSyncService from './services/realTimeSyncService';
import PerformanceMonitorService from './services/performanceMonitorService';
import {AdvancedUXProvider} from './components/advanced/AdvancedUXProvider';

function App(): React.JSX.Element {
  const [initializing, setInitializing] = useState(true);
  const [user, setUser] = useState<any | null>(null);
  const [needsOnboarding, setNeedsOnboarding] = useState(false); // Check badge/profile instead
  const [_phase3Initialized, setPhase3Initialized] = useState(false);
  const [_performanceStatus, setPerformanceStatus] = useState('initializing');

  // Initialize Phase 3 Advanced Services
  const initializePhase3Services = async () => {
    try {
      logger.debug('🚀 Initializing Phase 3 Advanced Services...');

      // Initialize services in parallel for optimal performance
      const initPromises = [
        AdvancedCacheService.initialize(),
        FieldOperationsService.initialize(),
        // RealTimeSyncService initializes automatically
        // PerformanceMonitorService starts automatically
      ];

      await Promise.allSettled(initPromises);

      // Setup performance monitoring
      const performanceInterval = setInterval(() => {
        const status = PerformanceMonitorService.getCurrentPerformanceStatus();
        setPerformanceStatus(status.status);
      }, 30000); // Update every 30 seconds

      setPhase3Initialized(true);
      logger.debug('✅ Phase 3 Advanced Services initialized successfully');

      // Cleanup function
      return () => {
        clearInterval(performanceInterval);
        FieldOperationsService.cleanup();
        RealTimeSyncService.cleanup();
      };
    } catch (error) {
      logger.error('❌ Phase 3 initialization failed:', error);
      Alert.alert(
        'Advanced Features Unavailable',
        'Some advanced features may not work properly. The app will continue with basic functionality.',
        [{text: 'OK'}],
      );
    }
  };

  // Handle user state changes
  const onAuthStateChanged = React.useCallback((currentUser: any | null) => {
    setUser(currentUser);
    if (initializing) {
      setInitializing(false);
    }
  }, [initializing]);

  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      console.log('session: >>>>>>>>>>>>>.', session);
      onAuthStateChanged(session?.user || null);
    });

    // Get initial user
    const getInitialUser = async () => {
      const { data: { user: currentUser } } = await supabase.auth.getUser();
      onAuthStateChanged(currentUser);
    };
    getInitialUser();

    initializePhase3Services();

    // Setup FCM push notifications
    const setupFCM = async () => {
      try {
        // Request permission for push notifications
        const authStatus = await messaging().requestPermission();
        const enabled =
          authStatus === messaging.AuthorizationStatus.AUTHORIZED ||
          authStatus === messaging.AuthorizationStatus.PROVISIONAL;

        if (enabled) {
          logger.debug('✅ Push notification permission granted');

          // Get FCM token and save to Supabase
          const token = await messaging().getToken();
          logger.debug('FCM Token:', token);

          // Save FCM token to valet profile
          const { data: { user: currentUser } } = await supabase.auth.getUser();
          if (currentUser) {
            await supabase
              .from('valets')
              .update({
                fcm_token: token,
                fcm_updated_at: new Date().toISOString()
              })
              .eq('auth_user_id', currentUser.id);
            logger.debug('✅ FCM token saved to valet profile');
          }
        } else {
          logger.warn('⚠️ Push notification permission denied');
        }

        // Handle foreground messages (when app is open)
        const unsubscribeForeground = messaging().onMessage(async remoteMessage => {
          logger.debug('🔔 Foreground notification received:', remoteMessage);

          if (remoteMessage.data?.type === 'vehicle_request') {
            // Play honk sound
            const honkSound = new Sound('honk.wav', '', (error) => {
              if (error) {
                logger.error('❌ Failed to load honk sound:', error);
                return;
              }
              honkSound.play((success) => {
                if (success) {
                  logger.debug('🔊 Honk sound played successfully');
                } else {
                  logger.error('❌ Honk sound playback failed');
                }
                honkSound.release();
              });
            });

            // Vibrate with long-short-long pattern
            Vibration.vibrate([0, 500, 200, 500]);

            // Show alert
            Alert.alert(
              remoteMessage.notification?.title || '🚗 VEHICLE REQUESTED',
              remoteMessage.notification?.body || 'A customer has requested their vehicle',
              [
                {
                  text: 'View Ticket',
                  onPress: () => {
                    // Navigate to ticket detail
                    // You can add navigation logic here
                    logger.debug('Navigate to ticket:', remoteMessage.data?.ticketId);
                  }
                },
                { text: 'OK' }
              ]
            );
          }
        });

        return () => {
          unsubscribeForeground();
        };
      } catch (error) {
        logger.error('❌ FCM setup failed:', error);
      }
    };

    setupFCM();

    return () => {
      subscription?.unsubscribe();
    };
  }, [onAuthStateChanged]);

  if (!user) {
    return <LoginScreen />;
  }

  if (needsOnboarding) {
    return (
      <ValetOnboardingFlow
        onOnboardingComplete={() => setNeedsOnboarding(false)}
      />
    );
  }

  // Enhanced app with Phase 3 Advanced UX Provider
  return (
    <ThemeProvider>
      <AdvancedUXProvider>
        <AppNavigator isAuthenticated={!!user} />
      </AdvancedUXProvider>
    </ThemeProvider>
  );
}

export default App;
