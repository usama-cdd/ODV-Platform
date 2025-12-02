/**
 * NavigationTest - Component for testing navigation functionality
 * This component can be used to test the navigation service with different scenarios
 */

import React, {useState, useEffect} from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Alert,
  ScrollView,
  ActivityIndicator,
} from 'react-native';
import {Ionicons} from '../../utils/VectorIcons';
import {COLORS} from '../../constants/colors';
import NavigationService, {NAV_APPS} from '../../services/NavigationService';
import logger from '../../utils/logger/LoggerService.js';

const NavigationTest = ({onClose}) => {
  const [availableApps, setAvailableApps] = useState([]);
  const [preferredApp, setPreferredApp] = useState(null);
  const [loading, setLoading] = useState(true);
  const [testing, setTesting] = useState(false);

  // Test locations
  const testLocations = [
    {
      name: 'Times Square, NYC',
      latitude: 40.7589,
      longitude: -73.9851,
      address: '1 Times Square, New York, NY 10036',
    },
    {
      name: 'Golden Gate Bridge, SF',
      latitude: 37.8199,
      longitude: -122.4783,
      address: 'Golden Gate Bridge, San Francisco, CA',
    },
    {
      name: 'Space Needle, Seattle',
      latitude: 47.6205,
      longitude: -122.3493,
      address: '400 Broad St, Seattle, WA 98109',
    },
  ];

  useEffect(() => {
    loadNavigationInfo();
  }, []);

  const loadNavigationInfo = async () => {
    try {
      setLoading(true);
      
      const [apps, preferred] = await Promise.all([
        NavigationService.getAvailableNavigationApps(),
        NavigationService.getPreferredNavigationApp(),
      ]);

      setAvailableApps(apps);
      setPreferredApp(preferred);
      
      logger.debug('Navigation test loaded:', {apps: apps.length, preferred});
    } catch (error) {
      logger.error('Error loading navigation info:', error);
    } finally {
      setLoading(false);
    }
  };

  const testNavigation = async (location, appType = null) => {
    try {
      setTesting(true);
      
      const success = await NavigationService.navigateToLocation(
        location.latitude,
        location.longitude,
        {
          appType,
          label: location.name,
          address: location.address,
          showAppSelector: !appType, // Show selector if no specific app
        }
      );

      Alert.alert(
        success ? 'Navigation Test Successful' : 'Navigation Test Failed',
        success 
          ? `Successfully opened navigation to ${location.name}`
          : `Failed to open navigation to ${location.name}`,
        [{text: 'OK'}]
      );
    } catch (error) {
      logger.error('Error testing navigation:', error);
      Alert.alert('Test Error', 'Error testing navigation functionality.');
    } finally {
      setTesting(false);
    }
  };

  const testAssignmentNavigation = async () => {
    try {
      setTesting(true);
      
      // Create a mock assignment for testing
      const mockAssignment = {
        id: 'test-assignment',
        client_name: 'Test Client',
        location_id: null,
        client_id: null,
        // Mock location data directly in assignment
        location: {
          coordinates: {
            latitude: 40.7589,
            longitude: -73.9851,
          },
          address: '1 Times Square, New York, NY 10036',
          name: 'Test Assignment Location',
        },
      };

      const success = await NavigationService.navigateToAssignmentLocation(mockAssignment, {
        showAppSelector: true,
      });

      Alert.alert(
        success ? 'Assignment Navigation Test Successful' : 'Assignment Navigation Test Failed',
        success 
          ? 'Successfully opened navigation to assignment location'
          : 'Failed to open navigation to assignment location',
        [{text: 'OK'}]
      );
    } catch (error) {
      logger.error('Error testing assignment navigation:', error);
      Alert.alert('Test Error', 'Error testing assignment navigation functionality.');
    } finally {
      setTesting(false);
    }
  };

  const changePreferredApp = async (appType) => {
    try {
      const success = await NavigationService.setPreferredNavigationApp(appType);
      if (success) {
        setPreferredApp(appType);
        Alert.alert('Success', `Preferred navigation app changed to ${getAppName(appType)}`);
      }
    } catch (error) {
      logger.error('Error changing preferred app:', error);
      Alert.alert('Error', 'Failed to change preferred navigation app.');
    }
  };

  const getAppName = (appType) => {
    const app = availableApps.find(a => a.type === appType);
    return app ? app.name : appType;
  };

  if (loading) {
    return (
      <View style={styles.container}>
        <View style={styles.header}>
          <Text style={styles.title}>Navigation Test</Text>
          <TouchableOpacity onPress={onClose} style={styles.closeButton}>
            <Ionicons name="close" size={24} color={COLORS.vegasGold} />
          </TouchableOpacity>
        </View>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={COLORS.vegasGold} />
          <Text style={styles.loadingText}>Loading navigation info...</Text>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Navigation Test</Text>
        <TouchableOpacity onPress={onClose} style={styles.closeButton}>
          <Ionicons name="close" size={24} color={COLORS.vegasGold} />
        </TouchableOpacity>
      </View>

      <ScrollView style={styles.content}>
        {/* Available Apps */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Available Navigation Apps</Text>
          {availableApps.length === 0 ? (
            <Text style={styles.noAppsText}>No navigation apps found</Text>
          ) : (
            availableApps.map((app) => (
              <View key={app.type} style={styles.appItem}>
                <View style={styles.appInfo}>
                  <Ionicons name={app.icon} size={20} color={COLORS.vegasGold} />
                  <Text style={styles.appName}>{app.name}</Text>
                  {preferredApp === app.type && (
                    <Text style={styles.preferredBadge}>Preferred</Text>
                  )}
                </View>
                <TouchableOpacity
                  style={styles.setPreferredButton}
                  onPress={() => changePreferredApp(app.type)}
                >
                  <Text style={styles.setPreferredText}>Set as Preferred</Text>
                </TouchableOpacity>
              </View>
            ))
          )}
        </View>

        {/* Test Locations */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Test Navigation to Locations</Text>
          {testLocations.map((location, index) => (
            <View key={index} style={styles.locationItem}>
              <View style={styles.locationInfo}>
                <Text style={styles.locationName}>{location.name}</Text>
                <Text style={styles.locationAddress}>{location.address}</Text>
              </View>
              <TouchableOpacity
                style={styles.testButton}
                onPress={() => testNavigation(location)}
                disabled={testing}
              >
                <Ionicons name="navigate" size={16} color={COLORS.darkBg} />
                <Text style={styles.testButtonText}>Test</Text>
              </TouchableOpacity>
            </View>
          ))}
        </View>

        {/* Assignment Navigation Test */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Assignment Navigation Test</Text>
          <TouchableOpacity
            style={styles.assignmentTestButton}
            onPress={testAssignmentNavigation}
            disabled={testing}
          >
            <Ionicons name="briefcase" size={20} color={COLORS.darkBg} />
            <Text style={styles.assignmentTestText}>Test Assignment Navigation</Text>
          </TouchableOpacity>
        </View>

        {/* App-Specific Tests */}
        {availableApps.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Test Specific Apps</Text>
            {availableApps.map((app) => (
              <TouchableOpacity
                key={app.type}
                style={styles.appTestButton}
                onPress={() => testNavigation(testLocations[0], app.type)}
                disabled={testing}
              >
                <Ionicons name={app.icon} size={16} color={COLORS.darkBg} />
                <Text style={styles.appTestText}>Test {app.name}</Text>
              </TouchableOpacity>
            ))}
          </View>
        )}
      </ScrollView>

      {testing && (
        <View style={styles.testingOverlay}>
          <ActivityIndicator size="large" color={COLORS.vegasGold} />
          <Text style={styles.testingText}>Testing navigation...</Text>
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
  section: {
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: COLORS.vegasGold,
    marginBottom: 12,
  },
  noAppsText: {
    fontSize: 14,
    color: COLORS.mutedText,
    fontStyle: 'italic',
  },
  appItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 12,
    backgroundColor: COLORS.cardBg,
    borderRadius: 8,
    marginBottom: 8,
  },
  appInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  appName: {
    fontSize: 16,
    color: COLORS.lightText,
    marginLeft: 8,
  },
  preferredBadge: {
    fontSize: 12,
    color: COLORS.vegasGold,
    backgroundColor: COLORS.vegasGold + '20',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 4,
    marginLeft: 8,
  },
  setPreferredButton: {
    backgroundColor: COLORS.vegasGold,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
  },
  setPreferredText: {
    fontSize: 12,
    color: COLORS.darkBg,
    fontWeight: 'bold',
  },
  locationItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 12,
    backgroundColor: COLORS.cardBg,
    borderRadius: 8,
    marginBottom: 8,
  },
  locationInfo: {
    flex: 1,
  },
  locationName: {
    fontSize: 16,
    color: COLORS.lightText,
    fontWeight: 'bold',
  },
  locationAddress: {
    fontSize: 12,
    color: COLORS.mutedText,
    marginTop: 2,
  },
  testButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.vegasGold,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 6,
    gap: 4,
  },
  testButtonText: {
    fontSize: 12,
    color: COLORS.darkBg,
    fontWeight: 'bold',
  },
  assignmentTestButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.vegasGold,
    padding: 16,
    borderRadius: 8,
    gap: 8,
  },
  assignmentTestText: {
    fontSize: 16,
    color: COLORS.darkBg,
    fontWeight: 'bold',
  },
  appTestButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.cardBg,
    padding: 12,
    borderRadius: 8,
    marginBottom: 8,
    gap: 8,
  },
  appTestText: {
    fontSize: 14,
    color: COLORS.lightText,
    fontWeight: '500',
  },
  testingOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: COLORS.darkBg + 'CC',
    justifyContent: 'center',
    alignItems: 'center',
  },
  testingText: {
    marginTop: 12,
    fontSize: 16,
    color: COLORS.lightText,
  },
});

export default NavigationTest;
