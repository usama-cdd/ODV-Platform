import React, {useState, useEffect, useRef} from 'react';
import {
  View,
  StyleSheet,
  StatusBar,
  Platform,
  Alert,
  AppState,
  AppStateStatus,
} from 'react-native';
import {NavigationContainer} from '@react-navigation/native';
import {createNativeStackNavigator} from '@react-navigation/native-stack';
import AsyncStorage from '@react-native-async-storage/async-storage';

// Firebase imports (Firestore only - auth migrated to Supabase)
import firestore from '@services/firebase/firestoreAdapter';
import { supabase } from '../utils/supabase';

// Components
import {FieldOperationsUI} from './components/mobile/FieldOperationsUI';
import {BiometricAuth} from './components/mobile/BiometricAuth';
import {NotificationHandler} from './components/mobile/NotificationHandler';
import {SyncCoordinator} from './components/mobile/SyncCoordinator';
import {OfflineTicketManager} from './components/mobile/OfflineTicketManager';

// Auth Components
import LoginScreen from './screens/LoginScreen';
import SplashScreen from './screens/SplashScreen';
import SettingsScreen from './screens/SettingsScreen';

const Stack = createNativeStackNavigator();

interface User {
  uid: string;
  email: string;
  displayName: string;
  role: 'valet' | 'supervisor' | 'admin';
  lotId: string;
  isActive: boolean;
}

interface AppState {
  user: User | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  requiresBiometric: boolean;
  appLocked: boolean;
  lastActiveTime: number;
}

const GSeatProApp: React.FC = () => {
  const [appState, setAppState] = useState<AppState>({
    user: null,
    isAuthenticated: false,
    isLoading: true,
    requiresBiometric: false,
    appLocked: false,
    lastActiveTime: Date.now(),
  });

  const [showBiometric, setShowBiometric] = useState(false);
  const [biometricReason, setBiometricReason] = useState('');

  // Service references
  const notificationHandler = useRef(NotificationHandler.getInstance()).current;
  const syncCoordinator = useRef(SyncCoordinator.getInstance()).current;
  const offlineManager = useRef(new OfflineTicketManager()).current;

  // App state monitoring
  const appStateRef = useRef<AppStateStatus>('active');
  const lockTimer = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    initializeApp();
    setupAuthStateListener();
    setupAppStateListener();

    return () => {
      cleanup();
    };
  }, []);

  /**
   * Initialize the application
   */
  const initializeApp = async () => {
    try {
      console.log('Initializing GSeat Pro...');

      // Initialize notification system
      await notificationHandler.initializeNotifications();

      // Load user session
      await loadUserSession();

      // Check biometric settings
      await checkBiometricRequirement();

      console.log('GSeat Pro initialized successfully');
    } catch (error) {
      console.error('App initialization error:', error);
      Alert.alert(
        'Initialization Error',
        'Failed to initialize the application',
      );
    } finally {
      setAppState(prev => ({...prev, isLoading: false}));
    }
  };

  /**
   * Setup Supabase auth state listener
   */
  const setupAuthStateListener = () => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      async (event, session) => {
        try {
          const supabaseUser = session?.user;

          if (supabaseUser) {
            // Load user profile from Firestore
            const userDoc = await firestore
              .collection('users')
              .doc(supabaseUser.id)
              .get();

            if (userDoc.exists) {
              const userData = userDoc.data;
              const user: User = {
                uid: supabaseUser.id,
                email: supabaseUser.email || '',
                displayName:
                  supabaseUser.user_metadata?.displayName || userData?.name || 'User',
                role: userData?.role || 'valet',
                lotId: userData?.lotId || '',
                isActive: userData?.isActive || true,
              };

              if (!user.isActive) {
                await handleLogout();
                Alert.alert(
                  'Account Disabled',
                  'Your account has been deactivated',
                );
                return;
              }

              setAppState(prev => ({
                ...prev,
                user,
                isAuthenticated: true,
              }));

              // Save user session
              await AsyncStorage.setItem(
                '@GSeatPro:UserSession',
                JSON.stringify(user),
              );

              // Send welcome notification
              await notificationHandler.sendNotification(
                'Welcome Back',
                `Hello ${user.displayName}, you're now logged in`,
                'system',
                'low',
              );
            } else {
              console.warn('User document not found in Firestore');
              await handleLogout();
            }
          } else {
            setAppState(prev => ({
              ...prev,
              user: null,
              isAuthenticated: false,
            }));
          }
        } catch (error) {
          console.error('Auth state change error:', error);
        }
      },
    );

    return () => {
      subscription?.unsubscribe();
    };
  };

  /**
   * Setup app state monitoring for auto-lock
   */
  const setupAppStateListener = () => {
    const handleAppStateChange = (nextAppState: AppStateStatus) => {
      const previousAppState = appStateRef.current;
      appStateRef.current = nextAppState;

      if (nextAppState === 'active') {
        // App came to foreground
        const inactiveTime = Date.now() - appState.lastActiveTime;
        const lockTimeout = 5 * 60 * 1000; // 5 minutes

        if (inactiveTime > lockTimeout && appState.isAuthenticated) {
          // Auto-lock the app
          setAppState(prev => ({...prev, appLocked: true}));
          setBiometricReason('App was locked due to inactivity');
          setShowBiometric(true);
        }

        // Clear any existing lock timer
        if (lockTimer.current) {
          clearTimeout(lockTimer.current);
        }
      } else if (nextAppState === 'background' || nextAppState === 'inactive') {
        // App went to background
        setAppState(prev => ({...prev, lastActiveTime: Date.now()}));

        // Set timer for auto-lock
        lockTimer.current = setTimeout(() => {
          if (appState.isAuthenticated) {
            setAppState(prev => ({...prev, appLocked: true}));
          }
        }, 5 * 60 * 1000); // 5 minutes
      }
    };

    AppState.addEventListener('change', handleAppStateChange);
    return () => AppState.removeEventListener('change', handleAppStateChange);
  };

  /**
   * Load user session from storage
   */
  const loadUserSession = async () => {
    try {
      const storedSession = await AsyncStorage.getItem('@GSeatPro:UserSession');
      if (storedSession) {
        const user: User = JSON.parse(storedSession);

        // Verify session is still valid
        const { data: { user: currentUser } } = await supabase.auth.getUser();
        if (currentUser && currentUser.id === user.uid) {
          setAppState(prev => ({
            ...prev,
            user,
            isAuthenticated: true,
          }));
        }
      }
    } catch (error) {
      console.error('Failed to load user session:', error);
    }
  };

  /**
   * Check if biometric authentication is required
   */
  const checkBiometricRequirement = async () => {
    try {
      const settings = await AsyncStorage.getItem(
        '@GSeatPro:BiometricSettings',
      );
      if (settings) {
        const biometricConfig = JSON.parse(settings);
        if (
          biometricConfig.enabled &&
          biometricConfig.requireBiometricOnStart
        ) {
          setAppState(prev => ({...prev, requiresBiometric: true}));
        }
      }
    } catch (error) {
      console.error('Failed to check biometric requirement:', error);
    }
  };

  /**
   * Handle successful login
   */
  const handleLoginSuccess = async (user: User) => {
    try {
      setAppState(prev => ({
        ...prev,
        user,
        isAuthenticated: true,
        appLocked: false,
      }));

      // Send login notification
      await notificationHandler.sendNotification(
        'Login Successful',
        `Welcome ${user.displayName}`,
        'system',
        'low',
      );

      // Initialize sync for user
      await syncCoordinator.queueSync(
        `user_${user.uid}`,
        'user_profile',
        user,
        'normal',
      );
    } catch (error) {
      console.error('Login success handling error:', error);
    }
  };

  /**
   * Handle logout
   */
  const handleLogout = async () => {
    try {
      // Sign out from Supabase
      await supabase.auth.signOut();

      // Clear local storage
      await AsyncStorage.multiRemove([
        '@GSeatPro:UserSession',
        '@GSeatPro:FCMToken',
      ]);

      // Clear notifications
      await notificationHandler.clearAllNotifications();

      // Stop sync coordinator
      syncCoordinator.updateConfig({enabled: false});

      setAppState({
        user: null,
        isAuthenticated: false,
        isLoading: false,
        requiresBiometric: false,
        appLocked: false,
        lastActiveTime: Date.now(),
      });

      console.log('User logged out successfully');
    } catch (error) {
      console.error('Logout error:', error);
      Alert.alert('Logout Error', 'Failed to logout properly');
    }
  };

  /**
   * Handle biometric authentication success
   */
  const handleBiometricSuccess = async (method: string) => {
    setShowBiometric(false);

    if (appState.appLocked) {
      setAppState(prev => ({...prev, appLocked: false}));
    }

    if (appState.requiresBiometric) {
      setAppState(prev => ({...prev, requiresBiometric: false}));
    }

    console.log(`Biometric authentication successful with ${method}`);
  };

  /**
   * Handle biometric authentication error
   */
  const handleBiometricError = (error: string) => {
    console.error('Biometric authentication error:', error);

    if (error.includes('cancelled')) {
      // User cancelled, allow them to try again
      return;
    }

    // For other errors, provide fallback or logout
    Alert.alert(
      'Authentication Failed',
      'Authentication failed. Please try again or contact support.',
      [
        {text: 'Retry', onPress: () => setShowBiometric(true)},
        {text: 'Logout', onPress: handleLogout, style: 'destructive'},
      ],
    );
  };

  /**
   * Handle biometric authentication cancel
   */
  const handleBiometricCancel = () => {
    if (appState.appLocked || appState.requiresBiometric) {
      // Force logout if biometric is required
      Alert.alert(
        'Authentication Required',
        'Biometric authentication is required to continue.',
        [
          {text: 'Try Again', onPress: () => setShowBiometric(true)},
          {text: 'Logout', onPress: handleLogout, style: 'destructive'},
        ],
      );
    } else {
      setShowBiometric(false);
    }
  };

  /**
   * Cleanup resources
   */
  const cleanup = () => {
    if (lockTimer.current) {
      clearTimeout(lockTimer.current);
    }

    // Cleanup services
    notificationHandler.destroy?.();
    syncCoordinator.destroy?.();
    offlineManager.destroy?.();
  };

  // Show splash screen while loading
  if (appState.isLoading) {
    return <SplashScreen />;
  }

  // Show biometric authentication if required
  const shouldShowBiometric =
    showBiometric || appState.requiresBiometric || appState.appLocked;

  return (
    <NavigationContainer>
      <StatusBar barStyle="dark-content" backgroundColor="#ffffff" />

      <Stack.Navigator
        screenOptions={{
          headerShown: false,
          gestureEnabled: false, // Prevent back gestures when locked
        }}>
        {!appState.isAuthenticated ? (
          <Stack.Screen name="Login">
            {props => (
              <LoginScreen
                {...props}
                onLoginSuccess={handleLoginSuccess}
              />
            )}
          </Stack.Screen>
        ) : (
          <>
            <Stack.Screen name="FieldOperations">
              {props => (
                <FieldOperationsUI
                  {...props}
                  valetId={appState.user?.uid || ''}
                  onLogout={handleLogout}
                />
              )}
            </Stack.Screen>

            <Stack.Screen
              name="Settings"
              component={SettingsScreen}
              options={{headerShown: true, title: 'Settings'}}
            />
          </>
        )}
      </Stack.Navigator>

      {/* Biometric Authentication Overlay */}
      {shouldShowBiometric && (
        <BiometricAuth
          visible={true}
          reason={biometricReason || 'Authenticate to continue'}
          onSuccess={handleBiometricSuccess}
          onError={handleBiometricError}
          onCancel={handleBiometricCancel}
          requireBiometric={appState.requiresBiometric || appState.appLocked}
        />
      )}
    </NavigationContainer>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
});

export default GSeatProApp;
