/**
 * NavigationPreferences - Component for setting user's preferred navigation app
 * Allows users to choose between Google Maps, Apple Maps, and Waze
 */

import React, {useState, useEffect} from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
  ScrollView,
} from 'react-native';
import {Ionicons} from '../../utils/VectorIcons';
import {COLORS} from '../../constants/colors';
import NavigationService, {NAV_APPS} from '../../services/NavigationService';
import logger from '../../utils/logger/LoggerService.js';

const NavigationPreferences = ({onClose}) => {
  const [currentPreference, setCurrentPreference] = useState(null);
  const [availableApps, setAvailableApps] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    loadPreferences();
  }, []);

  const loadPreferences = async () => {
    try {
      setLoading(true);
      
      // Load current preference and available apps
      const [preference, apps] = await Promise.all([
        NavigationService.getPreferredNavigationApp(),
        NavigationService.getAvailableNavigationApps(),
      ]);

      setCurrentPreference(preference);
      setAvailableApps(apps);
      
      logger.debug('Navigation preferences loaded:', {preference, apps: apps.length});
    } catch (error) {
      logger.error('Error loading navigation preferences:', error);
      Alert.alert('Error', 'Failed to load navigation preferences.');
    } finally {
      setLoading(false);
    }
  };

  const handleSelectApp = async (appType) => {
    try {
      setSaving(true);
      
      const success = await NavigationService.setPreferredNavigationApp(appType);
      
      if (success) {
        setCurrentPreference(appType);
        logger.info('Navigation preference updated:', appType);
        
        // Show success feedback
        Alert.alert(
          'Preference Saved',
          `${getAppDisplayName(appType)} is now your default navigation app.`,
          [{text: 'OK'}],
        );
      } else {
        Alert.alert('Error', 'Failed to save navigation preference.');
      }
    } catch (error) {
      logger.error('Error saving navigation preference:', error);
      Alert.alert('Error', 'Failed to save navigation preference.');
    } finally {
      setSaving(false);
    }
  };

  const getAppDisplayName = (appType) => {
    const app = availableApps.find(a => a.type === appType);
    return app ? app.name : appType;
  };

  const getAppIcon = (appType) => {
    switch (appType) {
      case NAV_APPS.GOOGLE_MAPS:
        return 'map';
      case NAV_APPS.APPLE_MAPS:
        return 'map-outline';
      case NAV_APPS.WAZE:
        return 'navigation';
      default:
        return 'location';
    }
  };

  const testNavigation = async () => {
    try {
      // Test navigation to a sample location (Times Square, NYC)
      const success = await NavigationService.navigateToLocation(
        40.7589, 
        -73.9851, 
        {
          label: 'Test Location (Times Square)',
          showAppSelector: false,
        }
      );

      if (success) {
        Alert.alert(
          'Test Successful',
          'Navigation app opened successfully!',
          [{text: 'OK'}],
        );
      } else {
        Alert.alert(
          'Test Failed',
          'Unable to open navigation app. Please check your settings.',
          [{text: 'OK'}],
        );
      }
    } catch (error) {
      logger.error('Error testing navigation:', error);
      Alert.alert('Test Failed', 'Error testing navigation.');
    }
  };

  if (loading) {
    return (
      <View style={styles.container}>
        <View style={styles.header}>
          <Text style={styles.title}>Navigation Preferences</Text>
          <TouchableOpacity onPress={onClose} style={styles.closeButton}>
            <Ionicons name="close" size={24} color={COLORS.vegasGold} />
          </TouchableOpacity>
        </View>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={COLORS.vegasGold} />
          <Text style={styles.loadingText}>Loading preferences...</Text>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Navigation Preferences</Text>
        <TouchableOpacity onPress={onClose} style={styles.closeButton}>
          <Ionicons name="close" size={24} color={COLORS.vegasGold} />
        </TouchableOpacity>
      </View>

      <ScrollView style={styles.content}>
        <Text style={styles.description}>
          Choose your preferred navigation app for getting directions to assignment locations.
        </Text>

        {availableApps.length === 0 ? (
          <View style={styles.noAppsContainer}>
            <Ionicons name="warning" size={48} color={COLORS.warning} />
            <Text style={styles.noAppsText}>
              No supported navigation apps found on your device.
            </Text>
            <Text style={styles.noAppsSubtext}>
              Please install Google Maps, Apple Maps, or Waze to use navigation features.
            </Text>
          </View>
        ) : (
          <View style={styles.appsContainer}>
            {availableApps.map((app) => (
              <TouchableOpacity
                key={app.type}
                style={[
                  styles.appOption,
                  currentPreference === app.type && styles.selectedApp,
                ]}
                onPress={() => handleSelectApp(app.type)}
                disabled={saving}
              >
                <View style={styles.appInfo}>
                  <Ionicons
                    name={getAppIcon(app.type)}
                    size={24}
                    color={
                      currentPreference === app.type
                        ? COLORS.vegasGold
                        : COLORS.lightText
                    }
                  />
                  <Text
                    style={[
                      styles.appName,
                      currentPreference === app.type && styles.selectedAppText,
                    ]}
                  >
                    {app.name}
                  </Text>
                </View>
                {currentPreference === app.type && (
                  <Ionicons name="checkmark-circle" size={20} color={COLORS.vegasGold} />
                )}
              </TouchableOpacity>
            ))}
          </View>
        )}

        {availableApps.length > 0 && (
          <TouchableOpacity
            style={styles.testButton}
            onPress={testNavigation}
            disabled={saving}
          >
            <Ionicons name="location" size={20} color={COLORS.darkBg} />
            <Text style={styles.testButtonText}>Test Navigation</Text>
          </TouchableOpacity>
        )}

        <View style={styles.infoContainer}>
          <Text style={styles.infoTitle}>How it works:</Text>
          <Text style={styles.infoText}>
            • When you accept an assignment, you'll get an option to navigate to the location
          </Text>
          <Text style={styles.infoText}>
            • Your preferred app will open automatically with directions
          </Text>
          <Text style={styles.infoText}>
            • You can always choose a different app when navigating
          </Text>
        </View>
      </ScrollView>

      {saving && (
        <View style={styles.savingOverlay}>
          <ActivityIndicator size="large" color={COLORS.vegasGold} />
          <Text style={styles.savingText}>Saving preference...</Text>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.darkBg,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  title: {
    fontSize: 20,
    fontWeight: 'bold',
    color: COLORS.lightText,
  },
  closeButton: {
    padding: 5,
  },
  content: {
    flex: 1,
    padding: 20,
  },
  description: {
    fontSize: 16,
    color: COLORS.lightText,
    marginBottom: 24,
    lineHeight: 22,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    marginTop: 12,
    fontSize: 16,
    color: COLORS.lightText,
  },
  noAppsContainer: {
    alignItems: 'center',
    padding: 40,
  },
  noAppsText: {
    fontSize: 18,
    fontWeight: 'bold',
    color: COLORS.lightText,
    textAlign: 'center',
    marginTop: 16,
  },
  noAppsSubtext: {
    fontSize: 14,
    color: COLORS.mutedText,
    textAlign: 'center',
    marginTop: 8,
    lineHeight: 20,
  },
  appsContainer: {
    marginBottom: 24,
  },
  appOption: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    backgroundColor: COLORS.cardBg,
    borderRadius: 12,
    marginBottom: 12,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  selectedApp: {
    borderColor: COLORS.vegasGold,
    backgroundColor: COLORS.vegasGold + '10',
  },
  appInfo: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  appName: {
    fontSize: 16,
    color: COLORS.lightText,
    marginLeft: 12,
    fontWeight: '500',
  },
  selectedAppText: {
    color: COLORS.vegasGold,
    fontWeight: 'bold',
  },
  testButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.vegasGold,
    padding: 16,
    borderRadius: 12,
    marginBottom: 24,
  },
  testButtonText: {
    fontSize: 16,
    fontWeight: 'bold',
    color: COLORS.darkBg,
    marginLeft: 8,
  },
  infoContainer: {
    backgroundColor: COLORS.cardBg,
    padding: 16,
    borderRadius: 12,
  },
  infoTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: COLORS.lightText,
    marginBottom: 12,
  },
  infoText: {
    fontSize: 14,
    color: COLORS.mutedText,
    marginBottom: 6,
    lineHeight: 20,
  },
  savingOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: COLORS.darkBg + 'CC',
    justifyContent: 'center',
    alignItems: 'center',
  },
  savingText: {
    marginTop: 12,
    fontSize: 16,
    color: COLORS.lightText,
  },
});

export default NavigationPreferences;
