// screens/gseater/EnhancedGseaterScreen.jsx
// GSEATer with clear location context

import React, {useState, useEffect} from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
  Modal,
} from 'react-native';
import {createNativeStackNavigator} from '@react-navigation/native-stack';
import {COLORS} from '../../constants/colors';
import {Ionicons} from '../../utils/VectorIcons';
import {useLocationContext} from '../../contexts/LocationContext';
import LocationSwitcher from '../../components/location/LocationSwitcher';
import GSeatEntryHandler from '../../components/gseater/GSeatEntryHandler';
import AssignmentAutoNavigationService from '../../services/AssignmentAutoNavigationService';
import { supabase } from '../../utils/supabase';
import logger from '../../utils/logger/LoggerService';
import Gseater from './Gseater';
import TicketCreationScreen from './TicketCreationScreen';
import GuestReturnScreen from './GuestReturnScreen';
import GuestArrivalMapScreen from './GuestArrivalMapScreen';

const Stack = createNativeStackNavigator();

const GseaterMainScreen = ({navigation}) => {
  const [showLocationSwitcher, setShowLocationSwitcher] = React.useState(false);
  const [showGSeatEntry, setShowGSeatEntry] = React.useState(true);
  const [autoNavigating, setAutoNavigating] = React.useState(false);
  const {currentLocation, loading} = useLocationContext();

  // Handle auto-navigation on component mount
  React.useEffect(() => {
    handleAutoNavigation();
  }, []);

  const handleAutoNavigation = async () => {
    try {
      setAutoNavigating(true);

      // Get current user
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        setShowGSeatEntry(true);
        return;
      }

      // Check for active assignment and auto-navigate
      const result = await AssignmentAutoNavigationService.handleGSeatEntry(
        navigation,
        user.id,
        true // Enable test mode bypass for now
      );

      if (result.success) {
        // Successfully auto-navigated, hide entry handler
        setShowGSeatEntry(false);
        logger.info('✅ Auto-navigation successful:', result.message);
      } else {
        // Show entry handler for manual selection
        setShowGSeatEntry(true);
      }

    } catch (error) {
      logger.error('Error in auto-navigation:', error);
      setShowGSeatEntry(true);
    } finally {
      setAutoNavigating(false);
    }
  };

  // Show auto-navigation loading
  if (autoNavigating) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={COLORS.vegasGold} />
        <Text style={styles.loadingText}>Checking for active assignments...</Text>
      </View>
    );
  }

  // Show GSeat entry handler for assignment/location selection
  if (showGSeatEntry) {
    return (
      <GSeatEntryHandler
        navigation={navigation}
        onClose={() => setShowGSeatEntry(false)}
      />
    );
  }

  // If no location context, show selection prompt
  if (!loading && !currentLocation) {
    return (
      <View style={styles.noContextContainer}>
        <Ionicons
          name="location-outline"
          size={64}
          color={COLORS.textSecondary}
        />
        <Text style={styles.noContextTitle}>No Location Selected</Text>
        <Text style={styles.noContextText}>
          Please select a location to start managing tickets
        </Text>
        <TouchableOpacity
          style={styles.selectButton}
          onPress={() => setShowLocationSwitcher(true)}>
          <Text style={styles.selectButtonText}>Select Location</Text>
        </TouchableOpacity>
      </View>
    );
  }

  // Show loading state
  if (loading) {
    return (
      <View style={styles.noContextContainer}>
        <ActivityIndicator size="large" color={COLORS.vegasGold} />
        <Text style={styles.noContextText}>Loading...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Simplified Location Display - No dropdown since we have footer tray */}
      {currentLocation && (
        <View style={styles.locationDisplay}>
          <Ionicons name="location" size={16} color={COLORS.vegasGold} />
          <Text style={styles.locationDisplayText}>
            {currentLocation.clientName || 'Client'} • {currentLocation.name}
          </Text>
        </View>
      )}

      <Stack.Navigator
        screenOptions={{
          headerShown: false,
          contentStyle: {backgroundColor: COLORS.darkBg},
        }}>
        <Stack.Screen
          name="TicketList"
          component={Gseater}
        />
        <Stack.Screen
          name="CreateTicket"
          component={TicketCreationScreen}
          options={{
            headerShown: true,
            headerTitle: 'Create Ticket',
            headerStyle: {backgroundColor: COLORS.darkBg},
            headerTintColor: COLORS.vegasGold,
          }}
        />
        <Stack.Screen
          name="GuestReturn"
          component={GuestReturnScreen}
          options={{
            headerShown: true,
            headerTitle: 'Guest Return',
            headerStyle: {backgroundColor: COLORS.darkBg},
            headerTintColor: COLORS.vegasGold,
          }}
        />
        <Stack.Screen
          name="GuestArrivalMap"
          component={GuestArrivalMapScreen}
          options={{
            headerShown: true,
            headerTitle: 'Arrivals Map',
            headerStyle: {backgroundColor: COLORS.darkBg},
            headerTintColor: COLORS.vegasGold,
          }}
        />
      </Stack.Navigator>

      {/* Location Switcher Modal */}
      {showLocationSwitcher && (
        <Modal
          visible={showLocationSwitcher}
          animationType="slide"
          transparent={false}
          onRequestClose={() => setShowLocationSwitcher(false)}>
          <LocationSwitcher
            navigation={navigation}
            onClose={(locationSelected) => {
              setShowLocationSwitcher(false);
            }}
          />
        </Modal>
      )}
    </View>
  );
};

const EnhancedGseaterScreen = ({navigation}) => {
  return (
    <Stack.Navigator
      screenOptions={{
        headerShown: false, // Disable all headers - we have footer tray for navigation
        contentStyle: {backgroundColor: COLORS.darkBg},
      }}>
      <Stack.Screen
        name="GseaterMain"
        component={GseaterMainScreen}
        options={{
          headerShown: false, // Explicitly disable header for this screen
        }}
      />
    </Stack.Navigator>
  );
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
    backgroundColor: COLORS.darkBg,
  },
  loadingText: {
    color: COLORS.text,
    fontSize: 16,
    marginTop: 16,
    textAlign: 'center',
  },
  noContextContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 32,
    backgroundColor: COLORS.darkBg,
  },
  noContextTitle: {
    fontSize: 20,
    fontWeight: '600',
    color: COLORS.textPrimary,
    marginTop: 16,
    marginBottom: 8,
  },
  noContextText: {
    fontSize: 16,
    color: COLORS.textSecondary,
    textAlign: 'center',
    marginBottom: 32,
  },
  selectButton: {
    backgroundColor: COLORS.vegasGold,
    paddingHorizontal: 32,
    paddingVertical: 12,
    borderRadius: 8,
  },
  selectButtonText: {
    color: COLORS.darkBg,
    fontSize: 16,
    fontWeight: '600',
  },
  locationDisplay: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    paddingHorizontal: 16,
    backgroundColor: 'rgba(174, 163, 109, 0.1)',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(174, 163, 109, 0.2)',
  },
  locationDisplayText: {
    fontSize: 14,
    color: COLORS.textSecondary,
    marginLeft: 8,
    fontWeight: '500',
  },
  headerButtons: {
    flexDirection: 'row',
  },
  headerButton: {
    marginLeft: 16,
  },
});

export default EnhancedGseaterScreen;
