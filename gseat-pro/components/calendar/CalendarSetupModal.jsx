import React, {useState, useEffect} from 'react';
import {
  View,
  Text,
  Modal,
  TouchableOpacity,
  StyleSheet,
  Alert,
  Switch,
  Platform,
} from 'react-native';
import { supabase } from '../../utils/supabase';
import {GoogleSignin} from '@react-native-google-signin/google-signin';
import CalendarBridge from '../../services/CalendarBridge';
import logger from '../../utils/logger/LoggerService.js';

/**
 * CalendarSetupModal - Let valets connect their calendar
 *
 * Allows valets to:
 * - Enable/disable calendar integration
 * - Choose calendar type (Google, Apple, Download)
 * - Connect their Google account for calendar access
 * - Test the integration
 */
const CalendarSetupModal = ({visible, onClose, valetId, currentSettings}) => {
  const [settings, setSettings] = useState({
    calendarEnabled: false,
    calendarType: 'auto', // auto, google, apple, download
    googleConnected: false,
    ...currentSettings,
  });
  const [connecting, setConnecting] = useState(false);
  const [testing, setTesting] = useState(false);

  useEffect(() => {
    if (visible) {
      checkExistingConnections();
    }
  }, [visible]);

  /**
   * Check if user already has calendar connections
   */
  const checkExistingConnections = async () => {
    try {
      // Check Google sign-in status
      const isSignedIn = await GoogleSignin.isSignedIn();

      setSettings(prev => ({
        ...prev,
        googleConnected: isSignedIn,
      }));
    } catch (error) {
      logger.error('Error checking calendar connections:', error);
    }
  };

  /**
   * Connect Google Calendar
   */
  const connectGoogleCalendar = async () => {
    setConnecting(true);
    try {
      // Configure Google Sign-In with calendar scope
      await GoogleSignin.configure({
        scopes: [
          'https://www.googleapis.com/auth/calendar.events',
          'email',
          'profile',
        ],
        webClientId: '794285235689-2a8upujnt9vqojgltkbig1ifemhji2oa.apps.googleusercontent.com',
        offlineAccess: true,
      });

      // Sign in and get tokens
      const userInfo = await GoogleSignin.signIn();
      const tokens = await GoogleSignin.getTokens();

      // Save calendar preferences to Supabase
      await supabase
        .from('valets')
        .update({
          calendarEnabled: true,
          calendarType: 'google',
          googleCalendarConnected: true,
          googleAccessToken: tokens.accessToken,
          googleRefreshToken: tokens.idToken,
          calendarConnectedAt: new Date(),
          googleUserInfo: {
            email: userInfo.user.email,
            name: userInfo.user.name,
          },
        })
        .eq('id', valetId);

      setSettings(prev => ({
        ...prev,
        calendarEnabled: true,
        calendarType: 'google',
        googleConnected: true,
      }));

      Alert.alert(
        'Google Calendar Connected! ✅',
        `Your assignments will now be added to ${userInfo.user.email}'s calendar when you accept them.`,
        [{text: 'Great!'}],
      );
    } catch (error) {
      logger.error('Google Calendar connection error:', error);

      if (error.code === 'SIGN_IN_CANCELLED') {
        // User cancelled, no alert needed
      } else {
        Alert.alert(
          'Connection Failed',
          'Unable to connect to Google Calendar. Please try again.',
          [{text: 'OK'}],
        );
      }
    } finally {
      setConnecting(false);
    }
  };

  /**
   * Setup Apple Calendar (native device calendar)
   */
  const setupAppleCalendar = async () => {
    try {
      // Check if calendar permissions are available
      const permissions = await CalendarBridge.checkCalendarPermissions();

      if (permissions.available) {
        // Save preference for Apple calendar
        await supabase
          .from('valets')
          .update({
            calendarEnabled: true,
            calendarType: 'apple',
            appleCalendarEnabled: true,
            calendarConnectedAt: new Date(),
          })
          .eq('id', valetId);

        setSettings(prev => ({
          ...prev,
          calendarEnabled: true,
          calendarType: 'apple',
        }));

        Alert.alert(
          'Device Calendar Ready! 📱',
          'Your assignments will be added to your device calendar when you accept them.',
          [{text: 'Perfect!'}],
        );
      } else {
        Alert.alert(
          'Calendar Access Required',
          'Please enable calendar access in your device settings to use this feature.',
          [{text: 'OK'}],
        );
      }
    } catch (error) {
      logger.error('Apple Calendar setup error:', error);
      Alert.alert(
        'Setup Failed',
        'Unable to setup device calendar. Please check your permissions.',
        [{text: 'OK'}],
      );
    }
  };

  /**
   * Use download method (no account connection required)
   */
  const setupDownloadMethod = async () => {
    try {
      await supabase
        .from('valets')
        .update({
          calendarEnabled: true,
          calendarType: 'download',
          downloadCalendarEnabled: true,
          calendarConnectedAt: new Date(),
        })
        .eq('id', valetId);

      setSettings(prev => ({
        ...prev,
        calendarEnabled: true,
        calendarType: 'download',
      }));

      Alert.alert(
        'Download Method Ready! 📥',
        "You'll be able to download calendar files (.ics) for your assignments.",
        [{text: 'Got it!'}],
      );
    } catch (error) {
      logger.error('Download method setup error:', error);
    }
  };

  /**
   * Test calendar integration
   */
  const testCalendarIntegration = async () => {
    setTesting(true);
    try {
      // Create a test assignment
      const testAssignment = {
        id: 'test_' + Date.now(),
        clientName: 'Test Client',
        locationName: 'Test Location',
        date: new Date().toISOString().split('T')[0],
        startTime: '14:00',
        endTime: '16:00',
        address: '123 Test Street',
        notes: 'This is a test assignment for calendar integration',
      };

      // Test the calendar integration
      const result = await CalendarBridge.handleAssignmentCalendarIntegration(
        testAssignment,
        valetId,
      );

      if (result.success) {
        Alert.alert(
          'Calendar Test Successful! ✅',
          'A test assignment was added to your calendar. Check your calendar app to confirm.',
          [{text: 'Awesome!'}],
        );
      } else {
        Alert.alert(
          'Test Failed',
          `Calendar integration test failed: ${
            result.error || 'Unknown error'
          }`,
          [{text: 'OK'}],
        );
      }
    } catch (error) {
      logger.error('Calendar test error:', error);
      Alert.alert(
        'Test Error',
        'Unable to test calendar integration. Please try again.',
        [{text: 'OK'}],
      );
    } finally {
      setTesting(false);
    }
  };

  /**
   * Toggle calendar integration on/off
   */
  const toggleCalendarIntegration = async enabled => {
    try {
      await supabase
        .from('valets')
        .update({
          calendarEnabled: enabled,
          calendarDisabledAt: enabled ? null : new Date(),
        })
        .eq('id', valetId);

      setSettings(prev => ({...prev, calendarEnabled: enabled}));
    } catch (error) {
      logger.error('Error toggling calendar integration:', error);
    }
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}>
      <View style={styles.container}>
        <View style={styles.header}>
          <Text style={styles.title}>📅 Calendar Integration</Text>
          <TouchableOpacity onPress={onClose} style={styles.closeButton}>
            <Text style={styles.closeText}>Done</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.content}>
          {/* Enable/Disable Toggle */}
          <View style={styles.settingRow}>
            <View style={styles.settingInfo}>
              <Text style={styles.settingTitle}>Calendar Integration</Text>
              <Text style={styles.settingDescription}>
                Add accepted assignments to your calendar
              </Text>
            </View>
            <Switch
              value={settings.calendarEnabled}
              onValueChange={toggleCalendarIntegration}
              trackColor={{false: '#333', true: '#AEA36D'}}
              thumbColor={settings.calendarEnabled ? '#fff' : '#f4f3f4'}
            />
          </View>

          {settings.calendarEnabled && (
            <>
              {/* Calendar Options */}
              <View style={styles.section}>
                <Text style={styles.sectionTitle}>Choose Your Calendar</Text>

                {/* Google Calendar Option */}
                <TouchableOpacity
                  style={[
                    styles.calendarOption,
                    settings.calendarType === 'google' && styles.selectedOption,
                  ]}
                  onPress={connectGoogleCalendar}
                  disabled={connecting}>
                  <View style={styles.optionContent}>
                    <Text style={styles.optionTitle}>📧 Google Calendar</Text>
                    <Text style={styles.optionDescription}>
                      Connect your Google account for automatic calendar sync
                    </Text>
                  </View>
                  <View style={styles.optionStatus}>
                    {settings.googleConnected ? (
                      <Text style={styles.connectedText}>✅ Connected</Text>
                    ) : (
                      <Text style={styles.connectText}>
                        {connecting ? 'Connecting...' : 'Connect'}
                      </Text>
                    )}
                  </View>
                </TouchableOpacity>

                {/* Apple/Device Calendar Option */}
                {Platform.OS === 'ios' && (
                  <TouchableOpacity
                    style={[
                      styles.calendarOption,
                      settings.calendarType === 'apple' &&
                        styles.selectedOption,
                    ]}
                    onPress={setupAppleCalendar}>
                    <View style={styles.optionContent}>
                      <Text style={styles.optionTitle}>📱 Device Calendar</Text>
                      <Text style={styles.optionDescription}>
                        Use your iPhone's built-in calendar app
                      </Text>
                    </View>
                    <View style={styles.optionStatus}>
                      {settings.calendarType === 'apple' ? (
                        <Text style={styles.connectedText}>✅ Active</Text>
                      ) : (
                        <Text style={styles.connectText}>Setup</Text>
                      )}
                    </View>
                  </TouchableOpacity>
                )}

                {/* Download Option */}
                <TouchableOpacity
                  style={[
                    styles.calendarOption,
                    settings.calendarType === 'download' &&
                      styles.selectedOption,
                  ]}
                  onPress={setupDownloadMethod}>
                  <View style={styles.optionContent}>
                    <Text style={styles.optionTitle}>📥 Download Files</Text>
                    <Text style={styles.optionDescription}>
                      Download calendar files to import manually
                    </Text>
                  </View>
                  <View style={styles.optionStatus}>
                    {settings.calendarType === 'download' ? (
                      <Text style={styles.connectedText}>✅ Active</Text>
                    ) : (
                      <Text style={styles.connectText}>Setup</Text>
                    )}
                  </View>
                </TouchableOpacity>
              </View>

              {/* Test Integration */}
              {settings.calendarEnabled && settings.calendarType !== 'auto' && (
                <TouchableOpacity
                  style={styles.testButton}
                  onPress={testCalendarIntegration}
                  disabled={testing}>
                  <Text style={styles.testButtonText}>
                    {testing ? 'Testing...' : '🧪 Test Calendar Integration'}
                  </Text>
                </TouchableOpacity>
              )}
            </>
          )}

          {/* Info Section */}
          <View style={styles.infoSection}>
            <Text style={styles.infoTitle}>How it works:</Text>
            <Text style={styles.infoText}>
              • When you accept an assignment, it will be added to your calendar
              {'\n'}• Calendar events include client info, location, and timing
              {'\n'}• You can disable this anytime in your profile settings
            </Text>
          </View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 20,
    paddingTop: 60,
    borderBottomWidth: 1,
    borderBottomColor: '#333',
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#fff',
  },
  closeButton: {
    padding: 8,
  },
  closeText: {
    fontSize: 18,
    color: '#AEA36D',
    fontWeight: '600',
  },
  content: {
    flex: 1,
    padding: 20,
  },
  settingRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#333',
  },
  settingInfo: {
    flex: 1,
  },
  settingTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#fff',
    marginBottom: 4,
  },
  settingDescription: {
    fontSize: 14,
    color: '#999',
  },
  section: {
    marginTop: 24,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#fff',
    marginBottom: 16,
  },
  calendarOption: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    backgroundColor: '#111',
    borderRadius: 12,
    marginBottom: 12,
    borderWidth: 2,
    borderColor: '#333',
  },
  selectedOption: {
    borderColor: '#AEA36D',
    backgroundColor: '#1a1a0f',
  },
  optionContent: {
    flex: 1,
  },
  optionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#fff',
    marginBottom: 4,
  },
  optionDescription: {
    fontSize: 14,
    color: '#999',
  },
  optionStatus: {
    alignItems: 'flex-end',
  },
  connectedText: {
    fontSize: 14,
    color: '#4CAF50',
    fontWeight: '600',
  },
  connectText: {
    fontSize: 14,
    color: '#AEA36D',
    fontWeight: '600',
  },
  testButton: {
    backgroundColor: '#AEA36D',
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
    marginTop: 24,
  },
  testButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#000',
  },
  infoSection: {
    marginTop: 32,
    padding: 16,
    backgroundColor: '#111',
    borderRadius: 12,
  },
  infoTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#AEA36D',
    marginBottom: 8,
  },
  infoText: {
    fontSize: 14,
    color: '#ccc',
    lineHeight: 20,
  },
});

export default CalendarSetupModal;
