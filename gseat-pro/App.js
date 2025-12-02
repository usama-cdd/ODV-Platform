// Migrated from Firebase to pure Supabase
// 🎉 DEBUG APK INSTALLED - Hot reload should work now!
import React, {useEffect, useState} from 'react';
import {
  LogBox,
  View,
  Text,
  ActivityIndicator,
  TouchableOpacity,
  StyleSheet,
  Alert,
  Platform,
  DevSettings,
} from 'react-native';
import logger from './utils/logger/LoggerService.js';

// Import safe native modules (auto-suppresses NativeEventEmitter warnings)
import './utils/SafeNativeModules';

// Import unified authentication service
import UnifiedAuthService from './services/UnifiedAuthService';
import PureSupabaseNotificationService from './services/PureSupabaseNotificationService';

// Import BricksOS SupabaseFactory for platform-agnostic service access
import { SupabaseFactory } from '../bricksOS/shared/SupabaseFactory.js';
import { supabase } from './lib/supabase.js';

// Disable specific warnings - comprehensive list
LogBox.ignoreLogs([
  'new NativeEventEmitter()',
  'This method is deprecated',
  'addListener',
  'removeListeners',
  'EventEmitter.removeListener',
  'Require cycle:',
  'Non-serializable values were found in the navigation state',
  'VirtualizedLists should never be nested',
  'componentWillReceiveProps has been renamed',
  'componentWillMount has been renamed',
  'Legacy Architecture',
]);

// Global error handler for unhandled promise rejections
if (__DEV__) {
  const originalConsoleError = console.error;
  console.error = (...args) => {
    if (
      args[0] &&
      typeof args[0] === 'string' &&
      args[0].includes('Possible Unhandled Promise Rejection')
    ) {
      // Log the error but don't show the red box
      logger.debug('Suppressed promise rejection:', ...args);
      return;
    }
    originalConsoleError(...args);
  };
}
import {SafeAreaProvider} from 'react-native-safe-area-context';
// Pure Supabase - no Firebase dependencies
import {
  check,
  request,
  PERMISSIONS,
  RESULTS,
  openSettings,
} from 'react-native-permissions';
import {enableScreens} from 'react-native-screens';

// Import ThemeProvider and theme constants
import {AuthProvider} from './contexts/AuthContext';
import {ThemeProvider} from './contexts/ThemeContext';
import {UserProvider} from './contexts/UserContext';

// Import LocationProvider, AssignmentProvider, and ServiceProvider
import {LocationProvider} from './contexts/LocationContext';
import {AssignmentProvider} from './contexts/AssignmentContext';
import {ServiceProvider} from './contexts/ServiceContext';

// Pure Supabase auth - no Firebase

// Enable screens for better navigation performance
enableScreens();

// Import the main navigator
import AppNavigator from './navigation/AppNavigator';

// Import Permission Gate screen
import PermissionGateScreen from './screens/PermissionGateScreen';

// Import SoundService for early initialization
import SoundService from './services/SoundService';

// Pure Supabase - no Firebase initialization needed

// Helper function to safely check permissions
const safeCheckPermission = async permission => {
  if (!permission) {
    logger.debug('Permission is null or undefined, skipping check');
    return RESULTS.UNAVAILABLE;
  }

  try {
    return await check(permission);
  } catch (error) {
    logger.error(`Error checking permission ${permission}:`, error);
    return RESULTS.UNAVAILABLE;
  }
};

// Helper function to safely request permissions
const safeRequestPermission = async permission => {
  if (!permission) {
    logger.debug('Permission is null or undefined, skipping request');
    return RESULTS.UNAVAILABLE;
  }

  try {
    return await request(permission);
  } catch (error) {
    logger.error(`Error requesting permission ${permission}:`, error);
    return RESULTS.DENIED;
  }
};

// Function to request camera permission
async function requestCameraPermission() {
  const permission =
    Platform.OS === 'ios' ? PERMISSIONS.IOS.CAMERA : PERMISSIONS.ANDROID.CAMERA;

  const result = await safeCheckPermission(permission);
  logger.debug('Camera permission check result:', result);

  if (result === RESULTS.DENIED) {
    Alert.alert(
      'Camera Permission',
      'Valet Pro needs camera access to scan vehicle details and document condition.',
      [
        {text: 'Cancel', style: 'cancel'},
        {
          text: 'Allow Camera',
          onPress: async () => {
            const requestResult = await safeRequestPermission(permission);
            logger.debug('Camera permission request result:', requestResult);
            return requestResult === RESULTS.GRANTED;
          },
        },
      ],
    );
    return false;
  } else if (result === RESULTS.GRANTED) {
    logger.debug('Camera permission already granted.');
    return true;
  } else if (result === RESULTS.BLOCKED) {
    Alert.alert(
      'Camera Permission Blocked',
      'Camera access is required for vehicle scanning. Please enable it in your device settings.',
      [
        {text: 'Cancel', style: 'cancel'},
        {text: 'Open Settings', onPress: () => openSettings()},
      ],
    );
    return false;
  }

  return false;
}

// Function to request location permissions
async function requestLocationPermission() {
  const permissions =
    Platform.OS === 'ios'
      ? [PERMISSIONS.IOS.LOCATION_WHEN_IN_USE]
      : [
          PERMISSIONS.ANDROID.ACCESS_FINE_LOCATION,
          PERMISSIONS.ANDROID.ACCESS_COARSE_LOCATION,
        ];

  // Check for background location separately as it requires special handling
  const backgroundPermission =
    Platform.OS === 'ios'
      ? PERMISSIONS.IOS.LOCATION_ALWAYS
      : PERMISSIONS.ANDROID.ACCESS_BACKGROUND_LOCATION;

  // First check and request foreground location permissions
  let allGranted = true;

  for (const permission of permissions) {
    const result = await safeCheckPermission(permission);
    logger.debug(`Location permission ${permission} check result:`, result);

    if (result === RESULTS.DENIED) {
      Alert.alert(
        'Location Permission',
        'Valet Pro needs location access to track vehicle positions and enable auto check-in/out.',
        [
          {
            text: 'Cancel',
            style: 'cancel',
            onPress: () => (allGranted = false),
          },
          {
            text: 'Allow Location',
            onPress: async () => {
              const requestResult = await safeRequestPermission(permission);
              logger.debug(
                `Location permission ${permission} request result:`,
                requestResult,
              );
              if (requestResult !== RESULTS.GRANTED) {
                allGranted = false;
              }
            },
          },
        ],
      );

      if (!allGranted) {
        return false;
      }
    } else if (result === RESULTS.BLOCKED) {
      Alert.alert(
        'Location Permission Blocked',
        'Location access is required for proper app functionality. Please enable it in your device settings.',
        [
          {
            text: 'Cancel',
            style: 'cancel',
            onPress: () => (allGranted = false),
          },
          {text: 'Open Settings', onPress: () => openSettings()},
        ],
      );

      if (!allGranted) {
        return false;
      }
    }
  }

  // Only request background location if foreground location is granted
  // and we're on Android 11+ (API 30+) where it's a separate permission
  if (
    allGranted &&
    Platform.OS === 'android' &&
    parseInt(Platform.Version, 10) >= 30
  ) {
    const bgResult = await safeCheckPermission(backgroundPermission);

    if (bgResult === RESULTS.DENIED) {
      Alert.alert(
        'Background Location',
        'For automatic check-in/out features, Valet Pro needs to access your location even when the app is in the background.',
        [
          {text: 'Not Now', style: 'cancel'},
          {
            text: 'Allow Background Location',
            onPress: async () => {
              await safeRequestPermission(backgroundPermission);
            },
          },
        ],
      );
    }
  }

  return allGranted;
}

// Function to request microphone permission for voice radio
async function requestMicrophonePermission() {
  const permission =
    Platform.OS === 'ios'
      ? PERMISSIONS.IOS.MICROPHONE
      : PERMISSIONS.ANDROID.RECORD_AUDIO;

  const result = await safeCheckPermission(permission);
  logger.debug('Microphone permission check result:', result);

  if (result === RESULTS.DENIED) {
    Alert.alert(
      'Microphone Permission',
      'RealRap Radio needs microphone access for voice communication with your team.',
      [
        {text: 'Cancel', style: 'cancel'},
        {
          text: 'Allow Microphone',
          onPress: async () => {
            const requestResult = await safeRequestPermission(permission);
            logger.debug(
              'Microphone permission request result:',
              requestResult,
            );
            return requestResult === RESULTS.GRANTED;
          },
        },
      ],
    );
    return false;
  } else if (result === RESULTS.GRANTED) {
    logger.debug('Microphone permission already granted.');
    return true;
  } else if (result === RESULTS.BLOCKED) {
    Alert.alert(
      'Microphone Permission Blocked',
      'Microphone access is required for voice radio communication. Please enable it in your device settings.',
      [
        {text: 'Cancel', style: 'cancel'},
        {text: 'Open Settings', onPress: () => openSettings()},
      ],
    );
    return false;
  }

  return false;
}

// Function to request notification permissions
async function requestNotificationPermission() {
  // POST_NOTIFICATIONS permission is only needed for Android 13+ (API level 33+)
  if (Platform.OS === 'android' && parseInt(Platform.Version, 10) < 33) {
    logger.debug('Android version < 33, notification permission not required');
    return true;
  }

  // Define the appropriate permission based on platform
  const permission =
    Platform.OS === 'ios'
      ? PERMISSIONS.IOS.NOTIFICATIONS
      : PERMISSIONS.ANDROID.POST_NOTIFICATIONS;

  // Check permission status
  const result = await safeCheckPermission(permission);
  logger.debug('Notification permission check result:', result);

  if (result === RESULTS.DENIED) {
    const requestResult = await safeRequestPermission(permission);
    logger.debug('Notification permission request result:', requestResult);

    if (requestResult === RESULTS.GRANTED) {
      logger.debug('Notification permission granted after request.');
      return true;
    } else {
      logger.debug('Notification permission denied after request.');
      Alert.alert(
        'Permission Denied',
        'Push notifications are disabled. You might miss vehicle requests.',
      );
      return false;
    }
  } else if (result === RESULTS.GRANTED) {
    logger.debug('Notification permission already granted.');
    return true;
  } else if (result === RESULTS.BLOCKED) {
    logger.debug('Notification permission blocked.');
    Alert.alert(
      'Permission Blocked',
      'Push notifications are blocked. Please enable them in your device settings to receive vehicle requests.',
      [
        {text: 'Cancel', style: 'cancel'},
        {text: 'Open Settings', onPress: () => openSettings()},
      ],
    );
    return false;
  }

  return false; // Default case
}

const App = () => {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [initializing, setInitializing] = useState(true);
  const [currentUser, setCurrentUser] = useState(null);
  const [essentialPermissionsGranted, setEssentialPermissionsGranted] = useState(false);
  const [roleSpecificPermissionsGranted, setRoleSpecificPermissionsGranted] = useState(false);

  // Initialize BricksOS SupabaseFactory for platform-agnostic service access
  useEffect(() => {
    logger.debug('🔧 Initializing BricksOS SupabaseFactory...');
    SupabaseFactory.setClient(supabase);
    logger.debug('✅ BricksOS SupabaseFactory initialized - assignments can now access Supabase');
  }, []);

  // Initialize SoundService early for instant audio playback
  useEffect(() => {
    logger.debug('🔊 Preloading sound effects...');
    SoundService.initialize();
    logger.debug('✅ Sound effects preloaded and ready');
  }, []);

  // Initialize pure Supabase notifications
  useEffect(() => {
    const initializeNotifications = async () => {
      try {
        logger.debug('📱 Initializing pure Supabase notifications...');
        const success = await PureSupabaseNotificationService.initialize();
        if (success) {
          logger.debug('✅ Pure Supabase notifications initialized successfully');
        } else {
          logger.debug(
            '⚠️ Pure Supabase notifications initialization failed or permission denied',
          );
        }
      } catch (error) {
        logger.error('❌ Error initializing pure Supabase notifications:', error);
      }
    };

    initializeNotifications();
  }, []);

  // Handle user state changes with unified auth service
  useEffect(() => {
    logger.debug('🚀 Initializing GSeat-Pro with unified authentication...');
    logger.debug('📊 Initial state:', {
      initializing,
      isAuthenticated,
      currentUser: !!currentUser,
    });

    // Set a timeout to prevent infinite loading
    const initTimeout = setTimeout(() => {
      logger.debug(
        '⏰ Authentication initialization timeout - proceeding with fallback',
      );
      if (initializing) {
        setInitializing(false);
        setIsAuthenticated(false);
      }
    }, 10000); // 10 second timeout

    const unsubscribe = UnifiedAuthService.subscribeToAuthState(
      (firebaseUser, userProfile) => {
        logger.debug('🔄 Unified auth state changed:', {
          authenticated: !!firebaseUser,
          userId: firebaseUser?.uid,
          role: userProfile?.role,
          badges: userProfile?.badges?.length || 0,
          profileExists: !!userProfile,
        });

        // Clear the timeout since we got a response
        clearTimeout(initTimeout);

        // Set auth state based on Firebase user (profile is optional for auth)
        const isAuth = !!firebaseUser;
        logger.debug('🎯 Setting authentication state:', isAuth);
        logger.debug('🔍 Auth details:', {
          firebaseUserExists: !!firebaseUser,
          firebaseUserId: firebaseUser?.uid,
          userProfileExists: !!userProfile,
          userProfileRole: userProfile?.role,
          isAuthValue: isAuth,
        });

        setIsAuthenticated(isAuth);

        // Create current user data from callback parameters
        const currentUserData = {
          firebaseUser: firebaseUser,
          profile: userProfile,
          role: userProfile?.role,
          badges: userProfile?.badges || [],
          accessibleGarages: userProfile?.accessibleGarages || [],
        };

        logger.debug('👤 Current user data:', {
          hasFirebaseUser: !!currentUserData?.firebaseUser,
          hasProfile: !!currentUserData?.profile,
          role: currentUserData?.role,
        });

        setCurrentUser(currentUserData);

        // Always stop initializing once we get any auth state
        if (initializing) {
          logger.debug('🔄 Stopping initialization - auth state resolved');
          setInitializing(false);
        }

        // Update user activity when authenticated (even with minimal profile)
        if (firebaseUser) {
          try {
            UnifiedAuthService.updateUserActivity('app_open');

            // Initialize push notifications for authenticated users
            PureSupabaseNotificationService.initialize()
              .then(success => {
                if (success) {
                  logger.debug('✅ Pure Supabase notifications initialized');
                  // Record app open activity
                  PureSupabaseNotificationService.recordActivity('app_open');
                }
              })
              .catch(notifError => {
                logger.warn(
                  '⚠️ Supabase notification initialization failed:',
                  notifError,
                );
              });
          } catch (activityError) {
            logger.warn('⚠️ Could not update user activity:', activityError);
          }
        }
      },
    );

    // Ensure authentication on app start with timeout
    const authPromise = Promise.race([
      UnifiedAuthService.ensureAuthenticated(),
      new Promise((_, reject) =>
        setTimeout(() => reject(new Error('Authentication timeout')), 8000),
      ),
    ]);

    authPromise.catch(error => {
      logger.error('❌ Failed to ensure authentication:', error);
      clearTimeout(initTimeout);
      if (initializing) {
        setInitializing(false);
        setIsAuthenticated(false);
      }
    });

    return () => {
      clearTimeout(initTimeout);
      unsubscribe();
    };
  }, [initializing]);

  // Show loading screen with skip option if initializing takes too long
  if (initializing) {
    return (
      <SafeAreaProvider>
        <View style={styles.loadingContainer}>
          <Text style={styles.loadingTitle}>Initializing GSeat-Pro</Text>
          <ActivityIndicator
            size="large"
            color="#AEA36D"
            style={styles.loadingSpinner}
          />
          <Text style={styles.loadingText}>
            Setting up authentication and services...
          </Text>

          <TouchableOpacity
            style={styles.skipButton}
            onPress={() => {
              logger.debug('🔄 User manually skipped initialization');
              setInitializing(false);
              setIsAuthenticated(false);
            }}>
            <Text style={styles.skipButtonText}>Skip & Continue</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaProvider>
    );
  }

  // STEP 1: Essential permissions BEFORE authentication (best practice)
  if (!essentialPermissionsGranted) {
    return (
      <SafeAreaProvider>
        <ThemeProvider>
          <PermissionGateScreen
            mode="essential"
            onPermissionsGranted={() => {
              logger.info('✅ Essential permissions granted, proceeding to authentication');
              setEssentialPermissionsGranted(true);
            }}
          />
        </ThemeProvider>
      </SafeAreaProvider>
    );
  }

  // STEP 2: Authentication after essential permissions
  if (!isAuthenticated) {
    return (
      <SafeAreaProvider>
        <AuthProvider>
          <ThemeProvider>
            <AppNavigator
              isAuthenticated={false}
              currentUser={null}
              initializing={false}
            />
          </ThemeProvider>
        </AuthProvider>
      </SafeAreaProvider>
    );
  }

  // STEP 3: Role-specific permissions after authentication
  if (!roleSpecificPermissionsGranted) {
    return (
      <SafeAreaProvider>
        <AuthProvider>
          <ThemeProvider>
            <PermissionGateScreen
              mode="role-specific"
              currentUser={currentUser}
              onPermissionsGranted={() => {
                logger.info('✅ Role-specific permissions granted, proceeding to main app');
                setRoleSpecificPermissionsGranted(true);
              }}
            />
          </ThemeProvider>
        </AuthProvider>
      </SafeAreaProvider>
    );
  }

  // If authenticated AND permissions granted, load full app with all providers
  return (
    <SafeAreaProvider>
      {__DEV__ && (
        <TouchableOpacity
          style={{
            position: 'absolute',
            top: 50,
            right: 20,
            backgroundColor: 'red',
            padding: 10,
            borderRadius: 5,
            zIndex: 9999,
          }}
          onPress={() => {
            if (DevSettings && DevSettings.openMenu) {
              DevSettings.openMenu();
            } else {
              Alert.alert('Dev Menu', 'DevSettings not available');
            }
          }}
        >
          <Text style={{ color: 'white', fontSize: 12 }}>DEV MENU</Text>
        </TouchableOpacity>
      )}
      <AuthProvider>
        <UserProvider>
          <ThemeProvider>
            <LocationProvider>
              <ServiceProvider>
                <AssignmentProvider>
                  <AppNavigator
                    isAuthenticated={isAuthenticated}
                    currentUser={currentUser}
                    initializing={false}
                  />
                </AssignmentProvider>
              </ServiceProvider>
            </LocationProvider>
          </ThemeProvider>
        </UserProvider>
      </AuthProvider>
    </SafeAreaProvider>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#1A1A1A',
    padding: 20,
  },
  loadingTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#AEA36D',
    marginBottom: 20,
    textAlign: 'center',
  },
  loadingSpinner: {
    marginBottom: 20,
  },
  loadingText: {
    fontSize: 16,
    color: '#CCCCCC',
    textAlign: 'center',
    marginBottom: 40,
  },
  skipButton: {
    backgroundColor: 'rgba(174, 163, 109, 0.2)',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#AEA36D',
  },
  skipButtonText: {
    color: '#AEA36D',
    fontSize: 16,
    fontWeight: '600',
  },
});

export default App;
