import React, {useState, useEffect} from 'react';
import {
  View,
  StyleSheet,
  Text,
  TouchableOpacity,
  ScrollView,
  Switch,
  Alert,
  Modal,
  TextInput,
} from 'react-native';
import {
  Bell,
  Shield,
  Wifi,
  Database,
  User,
  Settings as SettingsIcon,
  ChevronRight,
  LogOut,
  Trash2,
  RefreshCw,
  AlertCircle,
} from 'lucide-react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {BiometricSettings} from '../components/mobile/BiometricAuth';
import {NotificationHandler} from '../components/mobile/NotificationHandler';
import {SyncCoordinator} from '../components/mobile/SyncCoordinator';
import {OfflineTicketManager} from '../components/mobile/OfflineTicketManager';

interface SettingsScreenProps {
  navigation: any;
}

export const SettingsScreen: React.FC<SettingsScreenProps> = ({navigation}) => {
  const [notificationSettings, setNotificationSettings] = useState<any>({});
  const [biometricConfig, setBiometricConfig] = useState<any>({});
  const [syncStatus, setSyncStatus] = useState<any>({});
  const [showClearDataModal, setShowClearDataModal] = useState(false);
  const [showPinSetupModal, setShowPinSetupModal] = useState(false);
  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');

  // Service references
  const notificationHandler = NotificationHandler.getInstance();
  const syncCoordinator = SyncCoordinator.getInstance();
  const offlineManager = new OfflineTicketManager();

  useEffect(() => {
    loadSettings();
    setupListeners();
  }, []);

  const loadSettings = async () => {
    try {
      // Load notification settings
      const notifSettings = notificationHandler.getSettings();
      setNotificationSettings(notifSettings);

      // Load biometric settings
      const biometricSettings = await AsyncStorage.getItem(
        '@GSeatPro:BiometricSettings',
      );
      if (biometricSettings) {
        setBiometricConfig(JSON.parse(biometricSettings));
      }

      // Get sync status
      const status = syncCoordinator.getSyncStatus();
      setSyncStatus(status);
    } catch (error) {
      console.error('Failed to load settings:', error);
    }
  };

  const setupListeners = () => {
    // Listen for sync status changes
    syncCoordinator.addStatusListener(setSyncStatus);

    return () => {
      syncCoordinator.removeStatusListener(setSyncStatus);
    };
  };

  const handleNotificationSettingsUpdate = async (
    setting: string,
    value: boolean,
  ) => {
    try {
      const updatedSettings = {...notificationSettings, [setting]: value};
      await notificationHandler.updateSettings(updatedSettings);
      setNotificationSettings(updatedSettings);
    } catch (error) {
      console.error('Failed to update notification settings:', error);
      Alert.alert('Error', 'Failed to update notification settings');
    }
  };

  const handleBiometricConfigUpdate = async (config: any) => {
    try {
      setBiometricConfig(config);
      await AsyncStorage.setItem(
        '@GSeatPro:BiometricSettings',
        JSON.stringify(config),
      );
    } catch (error) {
      console.error('Failed to update biometric settings:', error);
      Alert.alert('Error', 'Failed to update biometric settings');
    }
  };

  const handleClearLocalData = async () => {
    try {
      Alert.alert(
        'Clear Local Data',
        'This will remove all locally stored tickets, payments, and cached data. This action cannot be undone.',
        [
          {text: 'Cancel', style: 'cancel'},
          {
            text: 'Clear Data',
            style: 'destructive',
            onPress: async () => {
              try {
                await offlineManager.clearAllData();
                await notificationHandler.clearAllNotifications();
                await AsyncStorage.multiRemove([
                  '@GSeatPro:RecentVehicles',
                  '@GSeatPro:Payments',
                  '@GSeatPro:UserPreferences',
                ]);
                Alert.alert('Success', 'Local data cleared successfully');
              } catch (error) {
                console.error('Failed to clear data:', error);
                Alert.alert('Error', 'Failed to clear local data');
              }
            },
          },
        ],
      );
    } catch (error) {
      console.error('Clear data error:', error);
    }
  };

  const handleForceSync = async () => {
    try {
      const result = await syncCoordinator.forceSyncAll();
      Alert.alert(
        'Sync Complete',
        `${result.success} items synced successfully${
          result.failed > 0 ? `, ${result.failed} failed` : ''
        }`,
      );
    } catch (error: any) {
      Alert.alert('Sync Error', error.message || 'Failed to sync data');
    }
  };

  const handleSetupPin = async () => {
    if (newPin.length !== 4 || confirmPin.length !== 4) {
      Alert.alert('Invalid PIN', 'PIN must be 4 digits');
      return;
    }

    if (newPin !== confirmPin) {
      Alert.alert('PIN Mismatch', 'PINs do not match');
      return;
    }

    try {
      await AsyncStorage.setItem('@GSeatPro:UserPIN', newPin);
      setShowPinSetupModal(false);
      setNewPin('');
      setConfirmPin('');
      Alert.alert('Success', 'PIN updated successfully');
    } catch (error) {
      console.error('Failed to set PIN:', error);
      Alert.alert('Error', 'Failed to update PIN');
    }
  };

  const renderSettingItem = (
    icon: React.ReactNode,
    title: string,
    subtitle?: string,
    onPress?: () => void,
    rightElement?: React.ReactNode,
  ) => (
    <TouchableOpacity style={styles.settingItem} onPress={onPress}>
      <View style={styles.settingLeft}>
        <View style={styles.settingIcon}>{icon}</View>
        <View style={styles.settingText}>
          <Text style={styles.settingTitle}>{title}</Text>
          {subtitle && <Text style={styles.settingSubtitle}>{subtitle}</Text>}
        </View>
      </View>
      <View style={styles.settingRight}>
        {rightElement || <ChevronRight size={20} color="#666" />}
      </View>
    </TouchableOpacity>
  );

  return (
    <View style={styles.container}>
      <ScrollView style={styles.content}>
        {/* Notifications Section */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Notifications</Text>

          {renderSettingItem(
            <Bell size={24} color="#007AFF" />,
            'Enable Notifications',
            'Receive push notifications for important updates',
            undefined,
            <Switch
              value={notificationSettings.enabled || false}
              onValueChange={value =>
                handleNotificationSettingsUpdate('enabled', value)
              }
            />,

          {notificationSettings.enabled && (
            <>
              {renderSettingItem(
                <Bell size={24} color="#666" />,
                'Sound',
                'Play sound for notifications',
                undefined,
                <Switch
                  value={notificationSettings.sounds || false}
                  onValueChange={value =>
                    handleNotificationSettingsUpdate('sounds', value)
                  }
                />,

              {renderSettingItem(
                <Bell size={24} color="#666" />,
                'Vibration',
                'Vibrate for notifications',
                undefined,
                <Switch
                  value={notificationSettings.vibration || false}
                  onValueChange={value =>
                    handleNotificationSettingsUpdate('vibration', value)
                  }
                />,
              )}
            </>
          )}
        </View>

        {/* Security Section */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Security</Text>

          <BiometricSettings
            config={biometricConfig}
            onConfigUpdate={handleBiometricConfigUpdate}
          />

          {renderSettingItem(
            <Shield size={24} color="#666" />,
            'Change PIN',
            'Update your security PIN',
            () => setShowPinSetupModal(true),
          )}
        </View>

        {/* Sync & Data Section */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Data & Sync</Text>

          {renderSettingItem(
            <Wifi
              size={24}
              color={syncStatus.isOnline ? '#4CAF50' : '#FF9500'}
            />,
            'Sync Status',
            `${syncStatus.isOnline ? 'Online' : 'Offline'} • ${
              syncStatus.pendingItems || 0
            } pending`,
            handleForceSync,
            <RefreshCw size={20} color="#007AFF" />,
          )}

          {renderSettingItem(
            <Database size={24} color="#666" />,
            'Storage Usage',
            `${syncStatus.totalTickets || 0} tickets stored locally`,
          )}

          {renderSettingItem(
            <Trash2 size={24} color="#FF3B30" />,
            'Clear Local Data',
            'Remove all cached data and reset app',
            handleClearLocalData,
          )}
        </View>

        {/* Account Section */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Account</Text>

          {renderSettingItem(
            <User size={24} color="#666" />,
            'Profile',
            'View and edit your profile',
          )}

          {renderSettingItem(
            <LogOut size={24} color="#FF3B30" />,
            'Sign Out',
            'Sign out of your account',
            () => {
              Alert.alert('Sign Out', 'Are you sure you want to sign out?', [
                {text: 'Cancel', style: 'cancel'},
                {
                  text: 'Sign Out',
                  style: 'destructive',
                  onPress: () => navigation.goBack(),
                },
              ]);
            },
          )}
        </View>

        {/* App Info */}
        <View style={styles.appInfo}>
          <Text style={styles.appInfoTitle}>GSeat Pro</Text>
          <Text style={styles.appInfoVersion}>Version 1.0.0</Text>
          <Text style={styles.appInfoCopyright}>© 2024 ODV Platform</Text>
        </View>
      </ScrollView>

      {/* PIN Setup Modal */}
      <Modal visible={showPinSetupModal} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalContainer}>
            <Text style={styles.modalTitle}>Set New PIN</Text>

            <View style={styles.pinInputContainer}>
              <Text style={styles.pinLabel}>New PIN (4 digits)</Text>
              <TextInput
                style={styles.pinInput}
                value={newPin}
                onChangeText={text =>
                  setNewPin(text.replace(/\D/g, '').slice(0, 4))
                }
                keyboardType="numeric"
                secureTextEntry
                maxLength={4}
                placeholder="••••"
              />
            </View>

            <View style={styles.pinInputContainer}>
              <Text style={styles.pinLabel}>Confirm PIN</Text>
              <TextInput
                style={styles.pinInput}
                value={confirmPin}
                onChangeText={text =>
                  setConfirmPin(text.replace(/\D/g, '').slice(0, 4))
                }
                keyboardType="numeric"
                secureTextEntry
                maxLength={4}
                placeholder="••••"
              />
            </View>

            <View style={styles.modalButtons}>
              <TouchableOpacity
                style={styles.modalCancelButton}
                onPress={() => {
                  setShowPinSetupModal(false);
                  setNewPin('');
                  setConfirmPin('');
                }}>
                <Text style={styles.modalCancelText}>Cancel</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.modalConfirmButton}
                onPress={handleSetupPin}>
                <Text style={styles.modalConfirmText}>Set PIN</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  content: {
    flex: 1,
  },
  section: {
    backgroundColor: '#ffffff',
    marginHorizontal: 15,
    marginTop: 20,
    borderRadius: 12,
    overflow: 'hidden',
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 10,
  },
  settingItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 15,
    paddingHorizontal: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  settingLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  settingIcon: {
    marginRight: 15,
  },
  settingText: {
    flex: 1,
  },
  settingTitle: {
    fontSize: 16,
    fontWeight: '500',
    color: '#333',
  },
  settingSubtitle: {
    fontSize: 14,
    color: '#666',
    marginTop: 2,
  },
  settingRight: {
    marginLeft: 10,
  },
  appInfo: {
    alignItems: 'center',
    paddingVertical: 30,
  },
  appInfoTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
  },
  appInfoVersion: {
    fontSize: 14,
    color: '#666',
    marginTop: 5,
  },
  appInfoCopyright: {
    fontSize: 12,
    color: '#999',
    marginTop: 5,
  },
  // Modal styles
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalContainer: {
    backgroundColor: '#ffffff',
    borderRadius: 15,
    padding: 30,
    width: '80%',
    maxWidth: 400,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: '600',
    color: '#333',
    textAlign: 'center',
    marginBottom: 25,
  },
  pinInputContainer: {
    marginBottom: 20,
  },
  pinLabel: {
    fontSize: 16,
    fontWeight: '500',
    color: '#333',
    marginBottom: 8,
  },
  pinInput: {
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 8,
    paddingHorizontal: 15,
    paddingVertical: 12,
    fontSize: 18,
    textAlign: 'center',
    letterSpacing: 10,
  },
  modalButtons: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 15,
  },
  modalCancelButton: {
    flex: 1,
    paddingVertical: 15,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#ddd',
    alignItems: 'center',
  },
  modalCancelText: {
    fontSize: 16,
    color: '#666',
  },
  modalConfirmButton: {
    flex: 1,
    paddingVertical: 15,
    borderRadius: 8,
    backgroundColor: '#007AFF',
    alignItems: 'center',
  },
  modalConfirmText: {
    fontSize: 16,
    fontWeight: '500',
    color: '#ffffff',
  },
});

export default SettingsScreen;
