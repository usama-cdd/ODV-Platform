import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Alert,
  Platform,
} from 'react-native';
import { check, request, PERMISSIONS, RESULTS } from 'react-native-permissions';
import { Ionicons } from '../utils/VectorIcons';
import { COLORS } from '../constants/colors';
import logger from '../utils/logger/LoggerService';

/**
 * PreAuthPermissionScreen - Essential permissions before authentication
 * 
 * Requests only critical permissions needed for basic app functionality:
 * - Notifications (for assignment alerts)
 * - Basic storage (for app data)
 * 
 * Role-specific permissions (camera, location, microphone) are requested
 * after authentication based on user role and features used.
 */
const PreAuthPermissionScreen = ({ onPermissionsComplete }) => {
  const [permissionStatus, setPermissionStatus] = useState({
    notifications: RESULTS.UNAVAILABLE,
  });
  const [checking, setChecking] = useState(true);
  const [requesting, setRequesting] = useState(false);

  useEffect(() => {
    checkEssentialPermissions();
  }, []);

  const checkEssentialPermissions = async () => {
    try {
      setChecking(true);
      logger.info('🔐 Checking essential pre-auth permissions...');

      const statuses = {};

      // Check notification permission
      const notificationPermission = Platform.select({
        android: PERMISSIONS.ANDROID.POST_NOTIFICATIONS, // Android 13+
        ios: PERMISSIONS.IOS.NOTIFICATION,
      });

      if (notificationPermission) {
        const notificationStatus = await check(notificationPermission);
        statuses.notifications = notificationStatus;
      } else {
        // For older Android versions, assume granted
        statuses.notifications = RESULTS.GRANTED;
      }

      setPermissionStatus(statuses);

      // Check if we can proceed
      const canProceed = 
        statuses.notifications === RESULTS.GRANTED ||
        statuses.notifications === RESULTS.UNAVAILABLE; // Unavailable means not needed

      if (canProceed) {
        logger.info('✅ Essential permissions ready, proceeding to authentication');
        setTimeout(() => onPermissionsComplete(), 500);
      }

    } catch (error) {
      logger.error('Error checking essential permissions:', error);
    } finally {
      setChecking(false);
    }
  };

  const requestEssentialPermissions = async () => {
    setRequesting(true);
    try {
      logger.info('🔐 Requesting essential permissions...');

      // Request notification permission if needed
      if (permissionStatus.notifications === RESULTS.DENIED) {
        const notificationPermission = Platform.select({
          android: PERMISSIONS.ANDROID.POST_NOTIFICATIONS,
          ios: PERMISSIONS.IOS.NOTIFICATION,
        });

        if (notificationPermission) {
          const notificationStatus = await request(notificationPermission);
          setPermissionStatus(prev => ({
            ...prev,
            notifications: notificationStatus,
          }));
        }
      }

      // Re-check permissions
      await checkEssentialPermissions();

    } catch (error) {
      logger.error('Error requesting essential permissions:', error);
      Alert.alert('Error', 'Failed to request permissions. Please try again.');
    } finally {
      setRequesting(false);
    }
  };

  const handleSkip = () => {
    logger.info('⏭️ User skipped essential permissions');
    Alert.alert(
      'Skip Permissions?',
      'You can enable notifications later in Settings to receive assignment alerts.',
      [
        { text: 'Go Back', style: 'cancel' },
        { 
          text: 'Continue', 
          onPress: () => onPermissionsComplete(),
          style: 'default'
        }
      ]
    );
  };

  if (checking) {
    return (
      <View style={styles.container}>
        <ActivityIndicator size="large" color={COLORS.vegasGold} />
        <Text style={styles.loadingText}>Checking permissions...</Text>
      </View>
    );
  }

  const needsNotifications = permissionStatus.notifications === RESULTS.DENIED;
  const notificationsBlocked = permissionStatus.notifications === RESULTS.BLOCKED;

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <Ionicons name="shield-checkmark" size={64} color={COLORS.vegasGold} />
        <Text style={styles.title}>Welcome to GSeat Pro</Text>
        <Text style={styles.subtitle}>
          Let's set up essential permissions for the best experience
        </Text>
      </View>

      {/* Permission Cards */}
      <View style={styles.permissionsContainer}>
        {/* Notifications */}
        <View style={styles.permissionCard}>
          <View style={styles.permissionHeader}>
            <Ionicons 
              name="notifications" 
              size={24} 
              color={permissionStatus.notifications === RESULTS.GRANTED ? COLORS.success : COLORS.vegasGold} 
            />
            <Text style={styles.permissionTitle}>Notifications</Text>
            <View style={styles.statusBadge}>
              <Text style={[
                styles.statusText,
                { color: permissionStatus.notifications === RESULTS.GRANTED ? COLORS.success : COLORS.textSecondary }
              ]}>
                {permissionStatus.notifications === RESULTS.GRANTED ? 'Granted' : 
                 permissionStatus.notifications === RESULTS.BLOCKED ? 'Blocked' :
                 permissionStatus.notifications === RESULTS.UNAVAILABLE ? 'Not Required' : 'Required'}
              </Text>
            </View>
          </View>
          <Text style={styles.permissionDescription}>
            Get notified about new assignments, schedule changes, and important updates
          </Text>
        </View>
      </View>

      {/* Action Buttons */}
      <View style={styles.actionContainer}>
        {needsNotifications && !notificationsBlocked && (
          <TouchableOpacity
            style={styles.primaryButton}
            onPress={requestEssentialPermissions}
            disabled={requesting}
          >
            {requesting ? (
              <ActivityIndicator color={COLORS.darkBg} />
            ) : (
              <>
                <Ionicons name="checkmark-circle" size={20} color={COLORS.darkBg} />
                <Text style={styles.primaryButtonText}>Enable Notifications</Text>
              </>
            )}
          </TouchableOpacity>
        )}

        {notificationsBlocked && (
          <View style={styles.blockedContainer}>
            <Text style={styles.blockedText}>
              Notifications are blocked. You can enable them in Settings.
            </Text>
            <TouchableOpacity
              style={styles.secondaryButton}
              onPress={() => {
                // Could open settings here
                onPermissionsComplete();
              }}
            >
              <Text style={styles.secondaryButtonText}>Continue Anyway</Text>
            </TouchableOpacity>
          </View>
        )}

        {!needsNotifications && !notificationsBlocked && (
          <TouchableOpacity
            style={styles.primaryButton}
            onPress={() => onPermissionsComplete()}
          >
            <Ionicons name="arrow-forward" size={20} color={COLORS.darkBg} />
            <Text style={styles.primaryButtonText}>Continue to Login</Text>
          </TouchableOpacity>
        )}

        {/* Skip Option */}
        <TouchableOpacity
          style={styles.skipButton}
          onPress={handleSkip}
        >
          <Text style={styles.skipButtonText}>Skip for Now</Text>
        </TouchableOpacity>
      </View>

      {/* Info Footer */}
      <View style={styles.footer}>
        <Text style={styles.footerText}>
          Additional permissions (camera, location) will be requested when needed based on your role and features used.
        </Text>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.darkBg,
    padding: 20,
  },
  loadingText: {
    color: COLORS.text,
    fontSize: 16,
    marginTop: 16,
    textAlign: 'center',
  },
  header: {
    alignItems: 'center',
    marginTop: 60,
    marginBottom: 40,
  },
  title: {
    fontSize: 28,
    fontWeight: '700',
    color: COLORS.text,
    marginTop: 20,
    marginBottom: 8,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 16,
    color: COLORS.textSecondary,
    textAlign: 'center',
    lineHeight: 24,
  },
  permissionsContainer: {
    flex: 1,
    marginBottom: 20,
  },
  permissionCard: {
    backgroundColor: 'rgba(174, 163, 109, 0.1)',
    borderRadius: 12,
    padding: 20,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: 'rgba(174, 163, 109, 0.3)',
  },
  permissionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  permissionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: COLORS.text,
    marginLeft: 12,
    flex: 1,
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    backgroundColor: 'rgba(174, 163, 109, 0.2)',
  },
  statusText: {
    fontSize: 12,
    fontWeight: '600',
  },
  permissionDescription: {
    fontSize: 14,
    color: COLORS.textSecondary,
    lineHeight: 20,
  },
  actionContainer: {
    marginBottom: 20,
  },
  primaryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.vegasGold,
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
  },
  primaryButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.darkBg,
    marginLeft: 8,
  },
  secondaryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(174, 163, 109, 0.1)',
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: 'rgba(174, 163, 109, 0.3)',
  },
  secondaryButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.text,
  },
  skipButton: {
    alignItems: 'center',
    padding: 12,
  },
  skipButtonText: {
    fontSize: 14,
    color: COLORS.textSecondary,
    textDecorationLine: 'underline',
  },
  blockedContainer: {
    alignItems: 'center',
  },
  blockedText: {
    fontSize: 14,
    color: COLORS.textSecondary,
    textAlign: 'center',
    marginBottom: 16,
    lineHeight: 20,
  },
  footer: {
    alignItems: 'center',
    paddingTop: 20,
    borderTopWidth: 1,
    borderTopColor: 'rgba(174, 163, 109, 0.2)',
  },
  footerText: {
    fontSize: 12,
    color: COLORS.textSecondary,
    textAlign: 'center',
    lineHeight: 18,
  },
});

export default PreAuthPermissionScreen;
