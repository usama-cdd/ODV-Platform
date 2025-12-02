import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
  StyleSheet,
} from 'react-native';
import { Ionicons } from '../../utils/VectorIcons';
import { COLORS } from '../../constants/colors';
import AssignmentAutoNavigationService from '../../services/AssignmentAutoNavigationService';
import { supabase } from '../../utils/supabase';
import logger from '../../utils/logger/LoggerService';

/**
 * GSeatEntryHandler - Smart entry point for GSeat mode
 * 
 * Handles:
 * - Auto-navigation to active assignment location
 * - Assignment creation when none exists
 * - Location switching for multi-location coverage
 * - Test mode bypass for development
 */
const GSeatEntryHandler = ({ navigation, onClose }) => {
  const [loading, setLoading] = useState(true);
  const [currentUser, setCurrentUser] = useState(null);
  const [activeAssignment, setActiveAssignment] = useState(null);
  const [availableLocations, setAvailableLocations] = useState([]);
  const [showLocationSelector, setShowLocationSelector] = useState(false);

  // Test mode bypass (set to true for testing without assignments)
  const TEST_MODE_BYPASS = true; // TODO: Set to false in production

  useEffect(() => {
    initializeGSeatEntry();
  }, []);

  const initializeGSeatEntry = async () => {
    try {
      setLoading(true);

      // Get current user
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        Alert.alert('Authentication Required', 'Please log in to access GSeat mode.');
        onClose?.();
        return;
      }

      setCurrentUser(user);

      // Handle GSeat entry logic
      const result = await AssignmentAutoNavigationService.handleGSeatEntry(
        navigation, 
        user.id, 
        TEST_MODE_BYPASS
      );

      if (result.success) {
        // Successfully navigated
        logger.info('✅ GSeat entry successful:', result.message);
        onClose?.();
      } else {
        // Handle different failure scenarios
        await handleGSeatEntryFailure(result, user.id);
      }

    } catch (error) {
      logger.error('Error initializing GSeat entry:', error);
      Alert.alert('Error', 'Failed to initialize GSeat mode. Please try again.');
      onClose?.();
    } finally {
      setLoading(false);
    }
  };

  const handleGSeatEntryFailure = async (result, userId) => {
    switch (result.type) {
      case 'no_assignment':
        // Show options to create assignment or select location
        await loadAvailableLocations(userId);
        setShowLocationSelector(true);
        break;
      
      case 'error':
        Alert.alert('Error', result.message);
        onClose?.();
        break;
      
      default:
        Alert.alert('Unknown Error', 'Something went wrong. Please try again.');
        onClose?.();
        break;
    }
  };

  const loadAvailableLocations = async (userId) => {
    try {
      const locations = await AssignmentAutoNavigationService.getAvailableLocations(userId);
      setAvailableLocations(locations);
    } catch (error) {
      logger.error('Error loading available locations:', error);
      setAvailableLocations([]);
    }
  };

  const handleLocationSelect = async (locationId) => {
    try {
      setLoading(true);

      // Switch to selected location
      const result = await AssignmentAutoNavigationService.switchToLocation(
        navigation,
        locationId,
        currentUser.id
      );

      if (result.success) {
        logger.info('✅ Location switch successful:', result.message);
        onClose?.();
      } else {
        Alert.alert('Error', result.message);
      }

    } catch (error) {
      logger.error('Error switching location:', error);
      Alert.alert('Error', 'Failed to switch location. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleCreateAssignment = () => {
    // Navigate to create assignment screen
    navigation.navigate('QuickCreateAssignment');
    onClose?.();
  };

  const handleTestModeEntry = async () => {
    try {
      setLoading(true);

      // Enter test mode
      navigation.navigate('TicketMain', {
        locationId: 'test-location',
        assignmentId: 'test-assignment',
        testMode: true
      });

      onClose?.();
    } catch (error) {
      logger.error('Error entering test mode:', error);
      Alert.alert('Error', 'Failed to enter test mode.');
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <View style={styles.container}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={COLORS.vegasGold} />
          <Text style={styles.loadingText}>Initializing GSeat...</Text>
        </View>
      </View>
    );
  }

  if (showLocationSelector) {
    return (
      <View style={styles.container}>
        <View style={styles.header}>
          <TouchableOpacity onPress={onClose} style={styles.closeButton}>
            <Ionicons name="close" size={24} color={COLORS.text} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Select Location</Text>
        </View>

        <View style={styles.content}>
          <Text style={styles.subtitle}>
            No active assignment found. Select a location to start GSeat mode:
          </Text>

          {availableLocations.map((location) => (
            <TouchableOpacity
              key={location.id}
              style={styles.locationItem}
              onPress={() => handleLocationSelect(location.id)}
            >
              <View style={styles.locationInfo}>
                <Text style={styles.locationName}>
                  {location.display_name || location.location_name}
                </Text>
                <Text style={styles.locationAddress}>
                  {location.address}, {location.city}, {location.state}
                </Text>
                <Text style={styles.clientName}>
                  {location.clients?.client_name}
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={20} color={COLORS.textSecondary} />
            </TouchableOpacity>
          ))}

          <View style={styles.actionButtons}>
            <TouchableOpacity
              style={styles.createButton}
              onPress={handleCreateAssignment}
            >
              <Ionicons name="add" size={20} color={COLORS.darkBg} />
              <Text style={styles.createButtonText}>Create Assignment</Text>
            </TouchableOpacity>

            {TEST_MODE_BYPASS && (
              <TouchableOpacity
                style={styles.testButton}
                onPress={handleTestModeEntry}
              >
                <Ionicons name="flask" size={20} color={COLORS.vegasGold} />
                <Text style={styles.testButtonText}>Test Mode</Text>
              </TouchableOpacity>
            )}
          </View>
        </View>
      </View>
    );
  }

  return null;
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.darkBg,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    color: COLORS.text,
    fontSize: 16,
    marginTop: 16,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  closeButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(174, 163, 109, 0.1)',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 16,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: COLORS.text,
  },
  content: {
    flex: 1,
    padding: 16,
  },
  subtitle: {
    fontSize: 16,
    color: COLORS.textSecondary,
    marginBottom: 24,
    textAlign: 'center',
  },
  locationItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.cardBackground,
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: 'rgba(174, 163, 109, 0.2)',
  },
  locationInfo: {
    flex: 1,
  },
  locationName: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.text,
    marginBottom: 4,
  },
  locationAddress: {
    fontSize: 14,
    color: COLORS.textSecondary,
    marginBottom: 2,
  },
  clientName: {
    fontSize: 12,
    color: COLORS.vegasGold,
  },
  actionButtons: {
    marginTop: 32,
  },
  createButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.vegasGold,
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
  },
  createButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.darkBg,
    marginLeft: 8,
  },
  testButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(174, 163, 109, 0.1)',
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: 'rgba(174, 163, 109, 0.3)',
  },
  testButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.vegasGold,
    marginLeft: 8,
  },
});

export default GSeatEntryHandler;
