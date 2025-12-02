/**
 * PermissionGateScreen - Blocks app access until critical permissions granted
 * Required permissions: Camera, Location, Microphone
 */

import React, {useState, useEffect} from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Alert,
  Linking,
  Platform,
  ActivityIndicator,
} from 'react-native';
import {
  request,
  check,
  checkNotifications,
  requestNotifications,
  PERMISSIONS,
  RESULTS,
  openSettings,
} from 'react-native-permissions';
import {Ionicons} from '../utils/VectorIcons';
import {COLORS} from '../constants/colors';
import logger from '../utils/logger/LoggerService';

/**
 * PermissionGateScreen - Requests device permissions in two phases
 *
 * Mode 'essential': Basic permissions before authentication (notifications)
 * Mode 'role-specific': Advanced permissions after authentication (camera, location, microphone)
 */
const PermissionGateScreen = ({onPermissionsGranted, mode = 'essential', currentUser = null}) => {
  // Different permissions based on mode
  const getInitialPermissions = () => {
    if (mode === 'essential') {
      return {
        notifications: 'checking',
      };
    } else {
      return {
        camera: 'checking',
        location: 'checking',
        microphone: 'checking',
      };
    }
  };

  const [permissionStatus, setPermissionStatus] = useState(getInitialPermissions());
  const [checking, setChecking] = useState(true);
  const [requesting, setRequesting] = useState(false);

  useEffect(() => {
    checkAllPermissions();
  }, []);

  const checkAllPermissions = async () => {
    setChecking(true);
    try {
      logger.info(`🔐 Checking ${mode} permissions...`);

      const statuses = {};

      if (mode === 'essential') {
        // Essential permissions (before auth) - only notifications
        // Use checkNotifications() method instead of check() for notifications
        try {
          const notificationResponse = await checkNotifications();
          statuses.notifications = notificationResponse.status;
          logger.info(`📱 Notification permission status: ${notificationResponse.status}`);
        } catch (error) {
          logger.error('Error checking notifications:', error);
          // If checking fails, assume unavailable but allow proceeding
          statuses.notifications = RESULTS.UNAVAILABLE;
        }

        setPermissionStatus(statuses);

        // For essential mode, we can proceed even if notifications are denied
        // (user can enable later)
        const canProceed =
          statuses.notifications === RESULTS.GRANTED ||
          statuses.notifications === RESULTS.DENIED ||
          statuses.notifications === RESULTS.UNAVAILABLE;

        if (canProceed) {
          logger.info('✅ Essential permissions checked, proceeding to authentication');
          setTimeout(() => onPermissionsGranted(), 500);
        }

      } else {
        // Role-specific permissions (after auth) - camera, location, microphone

        // Check camera permission
        try {
          const cameraPermission = Platform.select({
            android: PERMISSIONS.ANDROID.CAMERA,
            ios: PERMISSIONS.IOS.CAMERA,
          });

          const cameraStatus = await check(cameraPermission);
          statuses.camera = cameraStatus;
          logger.info(`📷 Camera permission status: ${cameraStatus}`);
        } catch (error) {
          logger.error('Error checking camera permission:', error);
          statuses.camera = RESULTS.UNAVAILABLE;
        }

        // Check location permission
        try {
          const locationPermission = Platform.select({
            android: PERMISSIONS.ANDROID.ACCESS_FINE_LOCATION,
            ios: PERMISSIONS.IOS.LOCATION_WHEN_IN_USE,
          });

          const locationStatus = await check(locationPermission);
          statuses.location = locationStatus;
          logger.info(`📍 Location permission status: ${locationStatus}`);
        } catch (error) {
          logger.error('Error checking location permission:', error);
          statuses.location = RESULTS.UNAVAILABLE;
        }

        // Check microphone permission
        try {
          const micPermission = Platform.select({
            android: PERMISSIONS.ANDROID.RECORD_AUDIO,
            ios: PERMISSIONS.IOS.MICROPHONE,
          });

          const micStatus = await check(micPermission);
          statuses.microphone = micStatus;
          logger.info(`🎤 Microphone permission status: ${micStatus}`);
        } catch (error) {
          logger.error('Error checking microphone permission:', error);
          statuses.microphone = RESULTS.UNAVAILABLE;
        }

        setPermissionStatus(statuses);

        // If all role-specific permissions granted, proceed to app
        if (statuses.camera === RESULTS.GRANTED &&
            statuses.location === RESULTS.GRANTED &&
            statuses.microphone === RESULTS.GRANTED) {
          logger.info('✅ All role-specific permissions granted, proceeding to app');
          setTimeout(() => onPermissionsGranted(), 500);
        }
      }
    } catch (error) {
      logger.error('Error checking permissions:', error);
    } finally {
      setChecking(false);
    }
  };

  const requestAllPermissions = async () => {
    setRequesting(true);
    try {
      logger.info('🔐 Requesting all required permissions...');

      if (mode === 'essential') {
        // Request notification permission for essential mode
        try {
          const options = ['alert', 'badge', 'sound'];
          const notificationResponse = await requestNotifications(options);
          setPermissionStatus(prev => ({
            ...prev,
            notifications: notificationResponse.status,
          }));
          logger.info(`📱 Notification permission requested: ${notificationResponse.status}`);
        } catch (error) {
          logger.error('Error requesting notification permission:', error);
        }
      } else {
        // Request role-specific permissions (camera, location, microphone)

        // Request camera permission
        if (permissionStatus.camera !== RESULTS.GRANTED) {
          try {
            const cameraPermission = Platform.select({
              android: PERMISSIONS.ANDROID.CAMERA,
              ios: PERMISSIONS.IOS.CAMERA,
            });

            const cameraStatus = await request(cameraPermission);
            setPermissionStatus(prev => ({
              ...prev,
              camera: cameraStatus,
            }));
            logger.info(`📷 Camera permission requested: ${cameraStatus}`);
          } catch (error) {
            logger.error('Error requesting camera permission:', error);
          }
        }

        // Request location permission
        if (permissionStatus.location !== RESULTS.GRANTED) {
          try {
            const locationPermission = Platform.select({
              android: PERMISSIONS.ANDROID.ACCESS_FINE_LOCATION,
              ios: PERMISSIONS.IOS.LOCATION_WHEN_IN_USE,
            });

            const locationStatus = await request(locationPermission);
            setPermissionStatus(prev => ({
              ...prev,
              location: locationStatus,
            }));
            logger.info(`📍 Location permission requested: ${locationStatus}`);
          } catch (error) {
            logger.error('Error requesting location permission:', error);
          }
        }

        // Request microphone permission
        if (permissionStatus.microphone !== RESULTS.GRANTED) {
          try {
            const micPermission = Platform.select({
              android: PERMISSIONS.ANDROID.RECORD_AUDIO,
              ios: PERMISSIONS.IOS.MICROPHONE,
            });

            const micStatus = await request(micPermission);
            setPermissionStatus(prev => ({
              ...prev,
              microphone: micStatus,
            }));
            logger.info(`🎤 Microphone permission requested: ${micStatus}`);
          } catch (error) {
            logger.error('Error requesting microphone permission:', error);
          }
        }
      }

      // Re-check all permissions
      await checkAllPermissions();
    } catch (error) {
      logger.error('Error requesting permissions:', error);
      Alert.alert('Error', 'Failed to request permissions. Please try again.');
    } finally {
      setRequesting(false);
    }
  };

  const handleOpenSettings = () => {
    Alert.alert(
      'Open Settings',
      'You will be taken to app settings. Please enable:\n\n• Camera\n• Location\n• Microphone\n\nThen return to the app.',
      [
        {text: 'Cancel', style: 'cancel'},
        {
          text: 'Open Settings',
          onPress: () => {
            openSettings().catch(() => {
              Alert.alert('Error', 'Could not open settings');
            });
          },
        },
      ]
    );
  };

  const allPermissionsGranted = mode === 'essential'
    ? (permissionStatus.notifications === RESULTS.GRANTED ||
       permissionStatus.notifications === RESULTS.UNAVAILABLE)
    : (permissionStatus.camera === RESULTS.GRANTED &&
       permissionStatus.location === RESULTS.GRANTED &&
       permissionStatus.microphone === RESULTS.GRANTED);

  // Only show "Open Settings" if permissions are BLOCKED (permanently denied)
  const somePermissionsBlocked = mode === 'essential'
    ? permissionStatus.notifications === RESULTS.BLOCKED
    : (permissionStatus.camera === RESULTS.BLOCKED ||
       permissionStatus.location === RESULTS.BLOCKED ||
       permissionStatus.microphone === RESULTS.BLOCKED);

  if (checking) {
    return (
      <View style={styles.container}>
        <ActivityIndicator size="large" color={COLORS.vegasGold} />
        <Text style={styles.loadingText}>Checking permissions...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Logo/Header */}
      <View style={styles.header}>
        <Ionicons name="shield-checkmark" size={80} color={COLORS.vegasGold} />
        <Text style={styles.title}>
          {mode === 'essential' ? 'Welcome to GSeat Pro' : 'Additional Permissions'}
        </Text>
        <Text style={styles.subtitle}>
          {mode === 'essential'
            ? 'Let\'s set up essential permissions for the best experience'
            : 'GSeat Pro needs these permissions for full functionality'
          }
        </Text>
      </View>

      {/* Permission List */}
      <View style={styles.permissionsList}>
        {mode === 'essential' ? (
          // Essential permissions (before auth) - only notifications
          <View style={styles.permissionItem}>
            <Ionicons
              name={permissionStatus.notifications === RESULTS.GRANTED ? 'checkmark-circle' : 'notifications'}
              size={32}
              color={permissionStatus.notifications === RESULTS.GRANTED ? '#4CAF50' : COLORS.vegasGold}
            />
            <View style={styles.permissionInfo}>
              <Text style={styles.permissionName}>Notifications</Text>
              <Text style={styles.permissionReason}>Get notified about new assignments and updates</Text>
            </View>
            {permissionStatus.notifications === RESULTS.GRANTED && (
              <Ionicons name="checkmark-circle" size={24} color="#4CAF50" />
            )}
          </View>
        ) : (
          // Role-specific permissions (after auth) - camera, location, microphone
          <>
            {/* Camera Permission */}
            <View style={styles.permissionItem}>
              <Ionicons
                name={permissionStatus.camera === RESULTS.GRANTED ? 'checkmark-circle' : 'camera'}
                size={32}
                color={permissionStatus.camera === RESULTS.GRANTED ? '#4CAF50' : COLORS.vegasGold}
              />
              <View style={styles.permissionInfo}>
                <Text style={styles.permissionName}>Camera</Text>
                <Text style={styles.permissionReason}>Scan vehicle details and license plates</Text>
              </View>
              {permissionStatus.camera === RESULTS.GRANTED && (
                <Ionicons name="checkmark-circle" size={24} color="#4CAF50" />
              )}
            </View>

            {/* Location Permission */}
            <View style={styles.permissionItem}>
              <Ionicons
                name={permissionStatus.location === RESULTS.GRANTED ? 'checkmark-circle' : 'location'}
                size={32}
                color={permissionStatus.location === RESULTS.GRANTED ? '#4CAF50' : COLORS.vegasGold}
              />
              <View style={styles.permissionInfo}>
                <Text style={styles.permissionName}>Location</Text>
                <Text style={styles.permissionReason}>Verify you're at assignment location</Text>
              </View>
              {permissionStatus.location === RESULTS.GRANTED && (
                <Ionicons name="checkmark-circle" size={24} color="#4CAF50" />
              )}
            </View>

            {/* Microphone Permission */}
            <View style={styles.permissionItem}>
              <Ionicons
                name={permissionStatus.microphone === RESULTS.GRANTED ? 'checkmark-circle' : 'mic'}
                size={32}
                color={permissionStatus.microphone === RESULTS.GRANTED ? '#4CAF50' : COLORS.vegasGold}
              />
              <View style={styles.permissionInfo}>
                <Text style={styles.permissionName}>Microphone</Text>
                <Text style={styles.permissionReason}>Voice commands and RAP radio communication</Text>
              </View>
              {permissionStatus.microphone === RESULTS.GRANTED && (
                <Ionicons name="checkmark-circle" size={24} color="#4CAF50" />
              )}
            </View>
          </>
        )}
      </View>

      {/* Info Box */}
      <View style={styles.infoBox}>
        <Ionicons name="information-circle" size={20} color={COLORS.vegasGold} />
        <Text style={styles.infoText}>
          These permissions are required for core app functionality. Without them, you won't be able to create tickets, track locations, or use voice features.
        </Text>
      </View>

      {/* Action Buttons */}
      <View style={styles.actions}>
        {!allPermissionsGranted && (
          <>
            {somePermissionsBlocked ? (
              <TouchableOpacity
                style={styles.settingsButton}
                onPress={handleOpenSettings}
                disabled={requesting}>
                <Ionicons name="settings" size={20} color="#fff" />
                <Text style={styles.settingsButtonText}>Open Settings</Text>
              </TouchableOpacity>
            ) : (
              <TouchableOpacity
                style={styles.grantButton}
                onPress={requestAllPermissions}
                disabled={requesting}>
                {requesting ? (
                  <ActivityIndicator color="#000" />
                ) : (
                  <>
                    <Ionicons name="checkmark-circle" size={20} color="#000" />
                    <Text style={styles.grantButtonText}>Grant Permissions</Text>
                  </>
                )}
              </TouchableOpacity>
            )}

            <TouchableOpacity
              style={styles.recheckButton}
              onPress={checkAllPermissions}
              disabled={requesting}>
              <Text style={styles.recheckButtonText}>Re-check Permissions</Text>
            </TouchableOpacity>
          </>
        )}
      </View>

      {/* Footer Note */}
      <Text style={styles.footerNote}>
        You can change these permissions later in {Platform.OS === 'ios' ? 'iOS' : 'Android'} Settings
      </Text>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.darkBg,
    padding: 20,
    justifyContent: 'center',
  },
  header: {
    alignItems: 'center',
    marginBottom: 40,
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    color: COLORS.vegasGold,
    marginTop: 20,
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 16,
    color: COLORS.textSecondary,
    textAlign: 'center',
  },
  permissionsList: {
    marginBottom: 30,
  },
  permissionItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.cardBackground,
    padding: 16,
    borderRadius: 12,
    marginBottom: 12,
  },
  permissionInfo: {
    flex: 1,
    marginLeft: 16,
  },
  permissionName: {
    fontSize: 18,
    fontWeight: '600',
    color: '#fff',
    marginBottom: 4,
  },
  permissionReason: {
    fontSize: 14,
    color: COLORS.textSecondary,
  },
  infoBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: 'rgba(174, 163, 109, 0.1)',
    padding: 16,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: COLORS.vegasGold,
    marginBottom: 30,
  },
  infoText: {
    flex: 1,
    fontSize: 14,
    color: '#D1D5DB',
    marginLeft: 12,
    lineHeight: 20,
  },
  actions: {
    gap: 12,
  },
  grantButton: {
    backgroundColor: COLORS.vegasGold,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
    borderRadius: 8,
    gap: 8,
  },
  grantButtonText: {
    color: '#000',
    fontSize: 18,
    fontWeight: 'bold',
  },
  settingsButton: {
    backgroundColor: '#2563EB',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
    borderRadius: 8,
    gap: 8,
  },
  settingsButtonText: {
    color: '#fff',
    fontSize: 18,
    fontWeight: 'bold',
  },
  recheckButton: {
    backgroundColor: 'transparent',
    borderWidth: 1,
    borderColor: COLORS.vegasGold,
    paddingVertical: 16,
    borderRadius: 8,
    alignItems: 'center',
  },
  recheckButtonText: {
    color: COLORS.vegasGold,
    fontSize: 16,
    fontWeight: '600',
  },
  loadingText: {
    color: COLORS.textSecondary,
    marginTop: 16,
    fontSize: 16,
  },
  footerNote: {
    textAlign: 'center',
    color: COLORS.textSecondary,
    fontSize: 12,
    marginTop: 20,
  },
});

export default PermissionGateScreen;
