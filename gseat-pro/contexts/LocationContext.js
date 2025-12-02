// 📂 contexts/LocationContext.js

import React, {createContext, useState, useContext, useEffect} from 'react';
import * as TicketService from '../services/TicketService';
import {getUserAssignments} from '../services/getUserAssignments';
import { auth } from '../services/auth/authAdapter';
import {supabase} from '../utils/supabase';
import {Platform, Alert, ToastAndroid} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import GeofencingService from '../services/GeofencingService';
import logger from '../utils/logger/LoggerService.js';

const LOCATION_STORAGE_KEY = '@gseat_current_location';

// Create the context with default values
const LocationContext = createContext({
  currentLocation: null,
  setCurrentLocation: () => {},
  userAssignments: [],
  availableLocations: [],
  loading: true,
  detectClosestLocation: () => {},
  fetchUserAssignments: () => {},
  fetchAvailableLocations: () => {},
  lastLocationUpdate: Date.now(),
  clearLocationStorage: () => {},
  isGeofencingActive: false,
  activeCheckIns: new Map(),
  currentLocationCoords: null,
  nearbyAssignments: [],
  requestLocationPermission: () => {},
  manualCheckIn: () => {},
  manualCheckOut: () => {},
  getCheckInStatus: () => {},
  getDistanceToAssignment: () => {},
});

// Custom hook to use the location context
export const useLocationContext = () => {
  const context = useContext(LocationContext);
  return context;
};

// Provider component
export const LocationProvider = ({children}) => {
  const [currentLocation, setCurrentLocation] = useState(null);
  const [userAssignments, setUserAssignments] = useState([]);
  const [availableLocations, setAvailableLocations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [locationPermission, setLocationPermission] = useState(false);
  const [lastLocationUpdate, setLastLocationUpdate] = useState(Date.now());

  // Geofencing state
  const [isGeofencingActive, setIsGeofencingActive] = useState(false);
  const [activeCheckIns, setActiveCheckIns] = useState(new Map());
  const [currentLocationCoords, setCurrentLocationCoords] = useState(null);
  const [nearbyAssignments, setNearbyAssignments] = useState([]);

  // Save location to persistent storage
  const saveLocationToStorage = async location => {
    try {
      await AsyncStorage.setItem(
        LOCATION_STORAGE_KEY,
        JSON.stringify(location),
      );
      logger.debug('📍 Location persisted to storage:', location?.name);
    } catch (error) {
      logger.error('Error saving location to storage:', error);
    }
  };

  // Load location from persistent storage
  const loadLocationFromStorage = async () => {
    try {
      const stored = await AsyncStorage.getItem(LOCATION_STORAGE_KEY);
      if (stored) {
        const location = JSON.parse(stored);
        logger.debug('📍 Location loaded from storage:', location?.name);
        return location;
      }
    } catch (error) {
      logger.error('Error loading location from storage:', error);
    }
    return null;
  };

  // Clear location from storage (on logout)
  const clearLocationStorage = async () => {
    try {
      await AsyncStorage.removeItem(LOCATION_STORAGE_KEY);
      logger.debug('📍 Location cleared from storage');
    } catch (error) {
      logger.error('Error clearing location storage:', error);
    }
  };

  // Request location permissions and initialize geofencing
  const requestLocationPermission = async () => {
    try {
      const hasPermission = await GeofencingService.checkLocationPermissions();
      setLocationPermission(hasPermission);
      return hasPermission;
    } catch (error) {
      logger.error('Error requesting location permission:', error);
      return false;
    }
  };

  // Simplified location detection without geolocation
  const detectClosestLocation = async () => {
    try {
      // Since we don't have geolocation, we'll just use a default location
      // In a real implementation, we would use the geolocation package
      logger.debug('Using default location instead of GPS detection');
      // Return first available location from user assignments
      if (userAssignments && userAssignments.length > 0) {
        return userAssignments[0];
      }
      return null;
    } catch (error) {
      logger.error('Error in detectClosestLocation:', error);
      return null;
    }
  };

  // Get user's assignments
  const fetchUserAssignments = async () => {
    try {
      const {data: {user}} = await supabase.auth.getUser();
      if (!user) {
        return [];
      }

      const assignments = await getUserAssignments('upcoming');
      setUserAssignments(assignments);
      return assignments;
    } catch (error) {
      logger.error('Error fetching user assignments:', error);
      return [];
    }
  };

  // Fetch available locations for the user
  const fetchAvailableLocations = async () => {
    try {
      const locations = await TicketService.getAvailableLocations();
      logger.debug('Available locations:', locations);
      setAvailableLocations(locations);
      return locations;
    } catch (error) {
      logger.error('Error fetching available locations:', error);
      return [];
    }
  };

  // Initialize location on app start
  useEffect(() => {
    const initializeLocation = async () => {
      try {
        setLoading(true);

        // FIRST: Try to load persisted location from storage
        const storedLocation = await loadLocationFromStorage();
        if (storedLocation) {
          logger.debug(
            '📍 Using persisted location from previous session:',
            storedLocation.name,
          );
          setCurrentLocation(storedLocation);
          setLoading(false);
          return;
        }

        // SECOND: Get all available locations for this user
        const locations = await fetchAvailableLocations();

        if (locations.length === 0) {
          logger.debug('No locations available for this user');
          setLoading(false);
          return;
        }

        // THIRD: Try to get user's assignments
        const assignments = await fetchUserAssignments();

        // If user has assignments, use the most recent one
        if (assignments && assignments.length > 0) {
          const sortedAssignments = [...assignments].sort(
            (a, b) =>
              (b.displayDate?.getTime?.() || 0) -
              (a.displayDate?.getTime?.() || 0),
          );

          const mostRecentAssignment = sortedAssignments[0];
          if (mostRecentAssignment && mostRecentAssignment.locationId) {
            // Find the location in our available locations
            const locationDetails = locations.find(
              loc => loc.id === mostRecentAssignment.locationId,
            );

            if (locationDetails) {
              logger.debug(
                'Setting location from assignment:',
                locationDetails.name,
              );
              setCurrentLocation(locationDetails);
              await saveLocationToStorage(locationDetails);
              setLoading(false);
              return;
            }
          }
        }

        // If no assignments or couldn't get location details, try GPS
        const closestLocation = await detectClosestLocation();
        if (closestLocation) {
          logger.debug('Setting closest location:', closestLocation.name);
          setCurrentLocation(closestLocation);
        } else if (locations.length > 0) {
          // If all else fails, use the first available location
          logger.debug('Setting first available location:', locations[0].name);
          setCurrentLocation(locations[0]);
        }
      } catch (error) {
        logger.error('Error initializing location:', error);
      } finally {
        setLoading(false);
      }
    };

    initializeLocation();
  }, []);

  // Listen for auth state changes to update assignments and locations
  useEffect(() => {
    const unsubscribe = auth.onAuthStateChanged(user => {
      if (user) {
        fetchUserAssignments();
        fetchAvailableLocations();
      } else {
        setUserAssignments([]);
        setAvailableLocations([]);
        setCurrentLocation(null);
      }
    });

    return () => unsubscribe();
  }, []);

  // Initialize geofencing only for accepted assignments scheduled for today
  useEffect(() => {
    const hasScheduledAssignments = () => {
      if (!userAssignments || userAssignments.length === 0) return false;

      const today = new Date();
      today.setHours(0, 0, 0, 0);

      // Filter for accepted assignments scheduled for today or later
      const scheduledAssignments = userAssignments.filter(assignment => {
        // Only include accepted or in_progress assignments
        if (!['accepted', 'in_progress'].includes(assignment.status)) {
          return false;
        }

        // Check if assignment is today or in the future
        const assignmentDate = assignment.displayDate || assignment.raw?.date || assignment.date;
        if (!assignmentDate) return false;

        const assignDate = new Date(assignmentDate);
        assignDate.setHours(0, 0, 0, 0);

        return assignDate >= today;
      });

      return scheduledAssignments.length > 0;
    };

    // ⚡ OPTIMIZATION: Only start geofencing if there are scheduled assignments
    // Prevents battery drain when valet has no work scheduled
    if (hasScheduledAssignments() && locationPermission) {
      initializeGeofencing();
    } else {
      // Stop tracking if no scheduled assignments
      GeofencingService.stopTracking();
    }

    // Cleanup on unmount
    return () => {
      GeofencingService.stopTracking();
    };
  }, [userAssignments, locationPermission]);

  // Initialize geofencing for assignments
  const initializeGeofencing = async () => {
    try {
      // Start tracking with user assignments
      await GeofencingService.startTracking(userAssignments);
      setIsGeofencingActive(true);

      // Add location listener
      const unsubscribeLocation = GeofencingService.addLocationListener(
        location => {
          setCurrentLocationCoords(location);
          setLastLocationUpdate(Date.now());
        },
      );
      // Add geofence event listener
      const unsubscribeGeofence = GeofencingService.addGeofenceListener(
        (event, geofence, location, distance) => {
          handleGeofenceEvent(event, geofence, location, distance);
        },
      );
      // Store unsubscribe functions for cleanup
      return () => {
        unsubscribeLocation();
        unsubscribeGeofence();
      };
    } catch (error) {
      logger.error('Error initializing geofencing:', error);
      Alert.alert('Geofencing Error', 'Failed to initialize location tracking');
    }
  };

  // Handle geofence events
  const handleGeofenceEvent = (event, geofence, location, distance) => {
    const message = {
      approach: `Approaching ${geofence.clientName} (${distance.toFixed(
        0,
      )}m away)`,
      checkIn: `Checked in at ${geofence.clientName}`,
      checkOut: `Checked out from ${geofence.clientName}`,
    }[event];

    if (message) {
      // Show platform-specific notification
      if (Platform.OS === 'android') {
        ToastAndroid.show(message, ToastAndroid.LONG);
      } else {
        Alert.alert('Location Update', message);
      }
    }

    // Update active check-ins
    if (event === 'checkIn' || event === 'checkOut') {
      setActiveCheckIns(new Map(GeofencingService.activeCheckIns));
    }
  };

  // Update location when it changes
  const updateCurrentLocation = async location => {
    setCurrentLocation(location);
    setLastLocationUpdate(Date.now());

    // Persist to storage for next session
    await saveLocationToStorage(location);

    // Show a toast notification on Android
    if (Platform.OS === 'android') {
      ToastAndroid.show(
        `Location switched to ${location.name}`,
        ToastAndroid.SHORT,
      );
    }

    logger.debug('📍 Location updated and persisted:', location.name);
  };

  const value = {
    currentLocation,
    setCurrentLocation: updateCurrentLocation,
    userAssignments,
    availableLocations,
    loading,
    detectClosestLocation,
    fetchUserAssignments,
    fetchAvailableLocations,
    lastLocationUpdate,
    clearLocationStorage, // For logout
    // Geofencing data
    isGeofencingActive,
    activeCheckIns,
    currentLocationCoords,
    nearbyAssignments,
    requestLocationPermission,
    // Geofencing methods
    manualCheckIn: GeofencingService.manualCheckIn,
    manualCheckOut: GeofencingService.manualCheckOut,
    getCheckInStatus: GeofencingService.getCheckInStatus,
    getDistanceToAssignment: GeofencingService.getDistanceToAssignment,
  };

  return (
    <LocationContext.Provider value={value}>
      {children}
    </LocationContext.Provider>
  );
};
