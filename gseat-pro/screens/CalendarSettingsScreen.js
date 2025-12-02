import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  TextInput,
  Switch,
  ActivityIndicator,
  Alert,
  Linking
} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import { supabase } from '../services/supabaseClient';
import PersonalCalendarService from '../../../bricksOS/calendar/logic/PersonalCalendarService';
import { getOAuthService } from '../../../bricksOS/calendar/logic/OAuthService';

/**
 * CalendarSettingsScreen
 * Allows valets to configure personal calendar integration (Google or Apple)
 * Syncs accepted assignments to their personal calendar
 */
const CalendarSettingsScreen = ({ navigation, route }) => {
  const { valetId } = route.params || {};

  // State
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [provider, setProvider] = useState('none'); // 'none', 'google', 'apple'
  const [settings, setSettings] = useState({
    sync_enabled: true,
    auto_sync_on_accept: true,
    reminder_minutes_before: 30
  });

  // Google OAuth state
  const [googleConnected, setGoogleConnected] = useState(false);

  // Apple CalDAV state
  const [caldavCredentials, setCaldavCredentials] = useState({
    caldav_url: 'https://caldav.icloud.com',
    caldav_username: '',
    caldav_password: ''
  });
  const [appleConnected, setAppleConnected] = useState(false);

  useEffect(() => {
    loadCalendarSettings();
  }, []);

  /**
   * Load existing calendar settings from Supabase
   */
  const loadCalendarSettings = async () => {
    try {
      setLoading(true);

      const { data, error } = await supabase
        .from('valet_calendar_settings')
        .select('*')
        .eq('valet_id', valetId)
        .single();

      if (error && error.code !== 'PGRST116') { // PGRST116 = no rows found
        throw error;
      }

      if (data) {
        setProvider(data.provider);
        setSettings({
          sync_enabled: data.sync_enabled,
          auto_sync_on_accept: data.auto_sync_on_accept,
          reminder_minutes_before: data.reminder_minutes_before
        });

        // Check connection status
        if (data.provider === 'google' && data.access_token) {
          setGoogleConnected(true);
        } else if (data.provider === 'apple' && data.caldav_username) {
          setAppleConnected(true);
          setCaldavCredentials({
            caldav_url: data.caldav_url || 'https://caldav.icloud.com',
            caldav_username: data.caldav_username,
            caldav_password: '***' // Don't show actual password
          });
        }
      }
    } catch (error) {
      console.error('Error loading calendar settings:', error);
      Alert.alert('Error', 'Failed to load calendar settings');
    } finally {
      setLoading(false);
    }
  };

  /**
   * Connect Google Calendar via OAuth
   */
  const handleConnectGoogle = async () => {
    try {
      const oauthService = getOAuthService();

      // Generate OAuth authorization URL
      const authUrl = oauthService.getGoogleAuthUrl(valetId, 'mobile');

      console.log('Opening OAuth URL:', authUrl);

      // Open browser for OAuth consent
      const supported = await Linking.canOpenURL(authUrl);
      if (!supported) {
        throw new Error('Cannot open OAuth URL');
      }

      await Linking.openURL(authUrl);

      Alert.alert(
        'Authorize Google Calendar',
        'Please sign in with your Google account and authorize calendar access. You will be redirected back to GSeat Pro.',
        [{ text: 'OK' }]
      );
    } catch (error) {
      console.error('Error connecting Google Calendar:', error);
      Alert.alert('Error', 'Failed to initiate Google Calendar connection');
    }
  };

  /**
   * Connect Apple Calendar with CalDAV credentials
   */
  const handleConnectApple = async () => {
    if (!caldavCredentials.caldav_username || !caldavCredentials.caldav_password) {
      Alert.alert('Missing Credentials', 'Please enter your Apple ID email and app-specific password');
      return;
    }

    try {
      setTesting(true);

      // Save credentials and test connection
      const { error } = await supabase
        .from('valet_calendar_settings')
        .upsert({
          valet_id: valetId,
          provider: 'apple',
          caldav_url: caldavCredentials.caldav_url,
          caldav_username: caldavCredentials.caldav_username,
          caldav_password: caldavCredentials.caldav_password,
          sync_enabled: settings.sync_enabled,
          auto_sync_on_accept: settings.auto_sync_on_accept,
          reminder_minutes_before: settings.reminder_minutes_before
        });

      if (error) throw error;

      // Test connection
      const calendarService = new PersonalCalendarService({
        provider: 'apple',
        ...caldavCredentials,
        ...settings
      });

      const testResult = await calendarService.testConnection();

      if (testResult.success) {
        setAppleConnected(true);
        setProvider('apple');
        Alert.alert('Success', 'Apple Calendar connected successfully! ✅');
      } else {
        throw new Error(testResult.error || 'Connection test failed');
      }
    } catch (error) {
      console.error('Error connecting Apple Calendar:', error);
      Alert.alert(
        'Connection Failed',
        'Failed to connect to Apple Calendar. Please check your credentials and try again.'
      );
      setAppleConnected(false);
    } finally {
      setTesting(false);
    }
  };

  /**
   * Disconnect calendar
   */
  const handleDisconnect = async () => {
    Alert.alert(
      'Disconnect Calendar',
      'Are you sure you want to disconnect your calendar? Future assignments will not be synced.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Disconnect',
          style: 'destructive',
          onPress: async () => {
            try {
              setSaving(true);

              const { error } = await supabase
                .from('valet_calendar_settings')
                .update({ provider: 'none', sync_enabled: false })
                .eq('valet_id', valetId);

              if (error) throw error;

              setProvider('none');
              setGoogleConnected(false);
              setAppleConnected(false);
              Alert.alert('Disconnected', 'Calendar disconnected successfully');
            } catch (error) {
              console.error('Error disconnecting calendar:', error);
              Alert.alert('Error', 'Failed to disconnect calendar');
            } finally {
              setSaving(false);
            }
          }
        }
      ]
    );
  };

  /**
   * Test calendar connection
   */
  const handleTestConnection = async () => {
    try {
      setTesting(true);

      // Fetch current settings from DB
      const { data, error } = await supabase
        .from('valet_calendar_settings')
        .select('*')
        .eq('valet_id', valetId)
        .single();

      if (error) throw error;

      const calendarService = new PersonalCalendarService(data);
      const testResult = await calendarService.testConnection();

      if (testResult.success) {
        Alert.alert('Connection Test', `✅ ${testResult.message}`);
      } else {
        Alert.alert('Connection Test Failed', `❌ ${testResult.error}`);
      }
    } catch (error) {
      console.error('Error testing connection:', error);
      Alert.alert('Error', 'Failed to test calendar connection');
    } finally {
      setTesting(false);
    }
  };

  /**
   * Save settings
   */
  const handleSaveSettings = async () => {
    try {
      setSaving(true);

      const { error } = await supabase
        .from('valet_calendar_settings')
        .upsert({
          valet_id: valetId,
          provider,
          sync_enabled: settings.sync_enabled,
          auto_sync_on_accept: settings.auto_sync_on_accept,
          reminder_minutes_before: settings.reminder_minutes_before
        });

      if (error) throw error;

      Alert.alert('Success', 'Calendar settings saved! ✅');
    } catch (error) {
      console.error('Error saving settings:', error);
      Alert.alert('Error', 'Failed to save calendar settings');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#AEA36D" />
        <Text style={styles.loadingText}>Loading calendar settings...</Text>
      </View>
    );
  }

  return (
    <ScrollView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <Icon name="calendar-sync" size={48} color="#AEA36D" />
        <Text style={styles.title}>Calendar Sync</Text>
        <Text style={styles.subtitle}>
          Automatically add accepted assignments to your personal calendar
        </Text>
      </View>

      {/* Current Status */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Current Status</Text>
        <View style={styles.statusCard}>
          {provider === 'none' ? (
            <>
              <Icon name="calendar-remove" size={32} color="#999" />
              <Text style={styles.statusText}>No calendar connected</Text>
              <Text style={styles.statusSubtext}>
                Connect your calendar to sync assignments automatically
              </Text>
            </>
          ) : (
            <>
              <Icon
                name={provider === 'google' ? 'google' : 'apple'}
                size={32}
                color="#4CAF50"
              />
              <Text style={styles.statusTextConnected}>
                {provider === 'google' ? 'Google Calendar' : 'Apple Calendar'} Connected ✅
              </Text>
              <Text style={styles.statusSubtext}>
                Assignments will sync to your personal calendar
              </Text>
            </>
          )}
        </View>
      </View>

      {/* Provider Selection */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Choose Calendar Provider</Text>

        {/* Google Calendar */}
        <TouchableOpacity
          style={[
            styles.providerCard,
            provider === 'google' && styles.providerCardActive
          ]}
          onPress={() => setProvider('google')}
        >
          <Icon name="google" size={32} color="#4285F4" />
          <View style={styles.providerInfo}>
            <Text style={styles.providerName}>Google Calendar</Text>
            <Text style={styles.providerDesc}>Connect with OAuth 2.0</Text>
          </View>
          {googleConnected && (
            <Icon name="check-circle" size={24} color="#4CAF50" />
          )}
        </TouchableOpacity>

        {/* Show Google OAuth button if selected */}
        {provider === 'google' && !googleConnected && (
          <TouchableOpacity
            style={styles.connectButton}
            onPress={handleConnectGoogle}
            disabled={saving}
          >
            <Icon name="login" size={20} color="#fff" />
            <Text style={styles.connectButtonText}>Sign in with Google</Text>
          </TouchableOpacity>
        )}

        {/* Apple Calendar */}
        <TouchableOpacity
          style={[
            styles.providerCard,
            provider === 'apple' && styles.providerCardActive
          ]}
          onPress={() => setProvider('apple')}
        >
          <Icon name="apple" size={32} color="#000" />
          <View style={styles.providerInfo}>
            <Text style={styles.providerName}>Apple Calendar</Text>
            <Text style={styles.providerDesc}>Connect with CalDAV</Text>
          </View>
          {appleConnected && (
            <Icon name="check-circle" size={24} color="#4CAF50" />
          )}
        </TouchableOpacity>

        {/* Show Apple CalDAV form if selected */}
        {provider === 'apple' && !appleConnected && (
          <View style={styles.caldavForm}>
            <Text style={styles.inputLabel}>CalDAV Server URL</Text>
            <TextInput
              style={styles.input}
              value={caldavCredentials.caldav_url}
              onChangeText={(text) =>
                setCaldavCredentials({ ...caldavCredentials, caldav_url: text })
              }
              placeholder="https://caldav.icloud.com"
              autoCapitalize="none"
            />

            <Text style={styles.inputLabel}>Apple ID Email</Text>
            <TextInput
              style={styles.input}
              value={caldavCredentials.caldav_username}
              onChangeText={(text) =>
                setCaldavCredentials({ ...caldavCredentials, caldav_username: text })
              }
              placeholder="your-email@icloud.com"
              keyboardType="email-address"
              autoCapitalize="none"
            />

            <Text style={styles.inputLabel}>App-Specific Password</Text>
            <TextInput
              style={styles.input}
              value={caldavCredentials.caldav_password}
              onChangeText={(text) =>
                setCaldavCredentials({ ...caldavCredentials, caldav_password: text })
              }
              placeholder="xxxx-xxxx-xxxx-xxxx"
              secureTextEntry
              autoCapitalize="none"
            />

            <Text style={styles.helpText}>
              💡 Generate an app-specific password at appleid.apple.com
            </Text>

            <TouchableOpacity
              style={styles.connectButton}
              onPress={handleConnectApple}
              disabled={testing}
            >
              {testing ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <>
                  <Icon name="login" size={20} color="#fff" />
                  <Text style={styles.connectButtonText}>Connect Apple Calendar</Text>
                </>
              )}
            </TouchableOpacity>
          </View>
        )}

        {/* None */}
        <TouchableOpacity
          style={[
            styles.providerCard,
            provider === 'none' && styles.providerCardActive
          ]}
          onPress={() => setProvider('none')}
        >
          <Icon name="calendar-remove" size={32} color="#999" />
          <View style={styles.providerInfo}>
            <Text style={styles.providerName}>No Calendar</Text>
            <Text style={styles.providerDesc}>Don't sync assignments</Text>
          </View>
        </TouchableOpacity>
      </View>

      {/* Sync Settings */}
      {provider !== 'none' && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Sync Settings</Text>

          <View style={styles.settingRow}>
            <View style={styles.settingInfo}>
              <Text style={styles.settingName}>Enable Sync</Text>
              <Text style={styles.settingDesc}>
                Sync assignments to your calendar
              </Text>
            </View>
            <Switch
              value={settings.sync_enabled}
              onValueChange={(value) =>
                setSettings({ ...settings, sync_enabled: value })
              }
              trackColor={{ false: '#ddd', true: '#AEA36D' }}
              thumbColor="#fff"
            />
          </View>

          <View style={styles.settingRow}>
            <View style={styles.settingInfo}>
              <Text style={styles.settingName}>Auto-sync on Accept</Text>
              <Text style={styles.settingDesc}>
                Automatically add to calendar when you accept
              </Text>
            </View>
            <Switch
              value={settings.auto_sync_on_accept}
              onValueChange={(value) =>
                setSettings({ ...settings, auto_sync_on_accept: value })
              }
              trackColor={{ false: '#ddd', true: '#AEA36D' }}
              thumbColor="#fff"
              disabled={!settings.sync_enabled}
            />
          </View>

          <View style={styles.settingRow}>
            <View style={styles.settingInfo}>
              <Text style={styles.settingName}>Reminder Before (minutes)</Text>
              <Text style={styles.settingDesc}>
                How early to remind you
              </Text>
            </View>
            <TextInput
              style={styles.numberInput}
              value={String(settings.reminder_minutes_before)}
              onChangeText={(text) =>
                setSettings({
                  ...settings,
                  reminder_minutes_before: parseInt(text) || 30
                })
              }
              keyboardType="number-pad"
              editable={settings.sync_enabled}
            />
          </View>
        </View>
      )}

      {/* Action Buttons */}
      {(googleConnected || appleConnected) && (
        <View style={styles.section}>
          <TouchableOpacity
            style={styles.testButton}
            onPress={handleTestConnection}
            disabled={testing}
          >
            {testing ? (
              <ActivityIndicator color="#AEA36D" />
            ) : (
              <>
                <Icon name="test-tube" size={20} color="#AEA36D" />
                <Text style={styles.testButtonText}>Test Connection</Text>
              </>
            )}
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.disconnectButton}
            onPress={handleDisconnect}
          >
            <Icon name="link-off" size={20} color="#f44336" />
            <Text style={styles.disconnectButtonText}>Disconnect Calendar</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Save Button */}
      <View style={styles.section}>
        <TouchableOpacity
          style={styles.saveButton}
          onPress={handleSaveSettings}
          disabled={saving}
        >
          {saving ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <>
              <Icon name="content-save" size={20} color="#fff" />
              <Text style={styles.saveButtonText}>Save Settings</Text>
            </>
          )}
        </TouchableOpacity>
      </View>

      {/* Help Section */}
      <View style={styles.section}>
        <View style={styles.helpCard}>
          <Icon name="information" size={24} color="#AEA36D" />
          <Text style={styles.helpTitle}>How it works</Text>
          <Text style={styles.helpText}>
            When you accept an assignment, it will automatically be added to your
            personal calendar with all the details - client name, location, time,
            and a reminder before the shift starts.
          </Text>
        </View>
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5'
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f5f5f5'
  },
  loadingText: {
    marginTop: 16,
    fontSize: 16,
    color: '#666'
  },
  header: {
    backgroundColor: '#fff',
    padding: 24,
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: '#eee'
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#333',
    marginTop: 12
  },
  subtitle: {
    fontSize: 14,
    color: '#666',
    textAlign: 'center',
    marginTop: 8
  },
  section: {
    marginTop: 16,
    backgroundColor: '#fff',
    padding: 16
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 16
  },
  statusCard: {
    alignItems: 'center',
    padding: 24,
    backgroundColor: '#f9f9f9',
    borderRadius: 8
  },
  statusText: {
    fontSize: 16,
    color: '#666',
    marginTop: 12,
    fontWeight: '600'
  },
  statusTextConnected: {
    fontSize: 16,
    color: '#4CAF50',
    marginTop: 12,
    fontWeight: '600'
  },
  statusSubtext: {
    fontSize: 14,
    color: '#999',
    marginTop: 4,
    textAlign: 'center'
  },
  providerCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    backgroundColor: '#f9f9f9',
    borderRadius: 8,
    marginBottom: 12,
    borderWidth: 2,
    borderColor: 'transparent'
  },
  providerCardActive: {
    borderColor: '#AEA36D',
    backgroundColor: '#fffbf0'
  },
  providerInfo: {
    flex: 1,
    marginLeft: 16
  },
  providerName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333'
  },
  providerDesc: {
    fontSize: 14,
    color: '#666',
    marginTop: 4
  },
  connectButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#AEA36D',
    padding: 16,
    borderRadius: 8,
    marginTop: 8,
    marginBottom: 16
  },
  connectButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
    marginLeft: 8
  },
  caldavForm: {
    marginTop: 16,
    marginBottom: 16
  },
  inputLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#333',
    marginBottom: 8,
    marginTop: 12
  },
  input: {
    backgroundColor: '#f9f9f9',
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
    color: '#333'
  },
  helpText: {
    fontSize: 12,
    color: '#666',
    marginTop: 8,
    fontStyle: 'italic'
  },
  settingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#eee'
  },
  settingInfo: {
    flex: 1
  },
  settingName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333'
  },
  settingDesc: {
    fontSize: 14,
    color: '#666',
    marginTop: 4
  },
  numberInput: {
    width: 80,
    backgroundColor: '#f9f9f9',
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 8,
    padding: 8,
    fontSize: 16,
    color: '#333',
    textAlign: 'center'
  },
  testButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#fff',
    borderWidth: 2,
    borderColor: '#AEA36D',
    padding: 16,
    borderRadius: 8,
    marginBottom: 12
  },
  testButtonText: {
    color: '#AEA36D',
    fontSize: 16,
    fontWeight: '600',
    marginLeft: 8
  },
  disconnectButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#fff',
    borderWidth: 2,
    borderColor: '#f44336',
    padding: 16,
    borderRadius: 8
  },
  disconnectButtonText: {
    color: '#f44336',
    fontSize: 16,
    fontWeight: '600',
    marginLeft: 8
  },
  saveButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#AEA36D',
    padding: 16,
    borderRadius: 8
  },
  saveButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
    marginLeft: 8
  },
  helpCard: {
    backgroundColor: '#fffbf0',
    padding: 16,
    borderRadius: 8,
    borderLeftWidth: 4,
    borderLeftColor: '#AEA36D'
  },
  helpTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
    marginTop: 8,
    marginBottom: 8
  }
});

export default CalendarSettingsScreen;
