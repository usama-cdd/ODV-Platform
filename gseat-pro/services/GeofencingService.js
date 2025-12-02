// Migrated from Firebase to pure Supabase
import Geolocation from '@react-native-community/geolocation';
import { supabase } from '../utils/supabase';
import supabaseService from './supabase/SupabaseService';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {Alert, Platform, AppState, PermissionsAndroid} from 'react-native';
import logger from '../utils/logger/LoggerService.js';

const GEOFENCE_STORAGE_KEY = '@gseat-pro-geofences';
const CHECKIN_STORAGE_KEY = '@gseat-pro-checkins';

/**
 * GeofencingService - Life360-style automatic check-in/checkout for valet assignments
 * Updated to use react-native-location instead of expo-location
 */
class GeofencingService {
  constructor() {
    this.geofences = new Map();
    this.activeCheckIns = new Map();
    this.locationSubscription = null;
    this.isTracking = false;
    this.locationListeners = new Set();
    this.geofenceListeners = new Set();
    this.appStateSubscription = null;

    // Configuration
    this.config = {
      CHECK_IN_RADIUS: 50, // meters - auto check-in when this close
      CHECK_OUT_RADIUS: 150, // meters - auto check-out when this far
      NOTIFICATION_RADIUS: 100, // meters - notify when entering area
      UPDATE_INTERVAL: 300000, // milliseconds - location update frequency
      MIN_ACCURACY: 50, // meters - minimum acceptable accuracy
      STATIONARY_RADIUS: 20, // meters - considered stationary
    };

    // Initialize service
    this.initialize();
  }

  async initialize() {
    // Load persisted data
    await this.loadPersistedData();

    // Configure location with React Native Community Geolocation
    Geolocation.setRNConfiguration({
      skipPermissionRequests: false,
      authorizationLevel: 'whenInUse',
      locationProvider: 'auto',
    });

    // Listen for app state changes
    this.appStateSubscription = AppState.addEventListener(
      'change',
      this.handleAppStateChange,
    );

    // Check current location permissions
    await this.checkLocationPermissions();
  }

  /**
   * Load persisted geofences and check-ins
   */
  async loadPersistedData() {
    try {
      const [geofencesData, checkInsData] = await Promise.all([
        AsyncStorage.getItem(GEOFENCE_STORAGE_KEY),
        AsyncStorage.getItem(CHECKIN_STORAGE_KEY),
      ]);

      if (geofencesData) {
        const geofences = JSON.parse(geofencesData);
        geofences.forEach(gf => this.geofences.set(gf.id, gf));
      }

      if (checkInsData) {
        const checkIns = JSON.parse(checkInsData);
        checkIns.forEach(ci => this.activeCheckIns.set(ci.assignmentId, ci));
      }
    } catch (error) {
      logger.error('Error loading persisted data:', error);
    }
  }

  /**
   * Save current state to AsyncStorage
   */
  async persistData() {
    try {
      await Promise.all([
        AsyncStorage.setItem(
          GEOFENCE_STORAGE_KEY,
          JSON.stringify(Array.from(this.geofences.values())),
        ),
        AsyncStorage.setItem(
          CHECKIN_STORAGE_KEY,
          JSON.stringify(Array.from(this.activeCheckIns.values())),
        ),
      ]);
    } catch (error) {
      logger.error('Error persisting data:', error);
    }
  }

  /**
   * Check and request location permissions
   */
  async checkLocationPermissions() {
    try {
      if (Platform.OS === 'android') {
        const granted = await PermissionsAndroid.check(
          PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
        );

        if (!granted) {
          const result = await PermissionsAndroid.request(
            PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
            {
              title: 'Location Permission',
              message:
                'G-Seat Pro needs access to your location for automatic check-in/out at service locations.',
              buttonPositive: 'OK',
              buttonNegative: 'Cancel',
            },
          );

          return result === PermissionsAndroid.RESULTS.GRANTED;
        }

        return true;
      }

      // For iOS, permissions are handled by Info.plist and system prompts
      return true;
    } catch (error) {
      logger.error('Error checking permissions:', error);
      return false;
    }
  }

  /**
   * Start location tracking
   */
  async startTracking() {
    if (this.isTracking) {
      return;
    }

    const hasPermission = await this.checkLocationPermissions();
    if (!hasPermission) {
      Alert.alert(
        'Location Permission Required',
        'Please enable location permissions to use automatic check-in/out features.',
        [{text: 'OK'}],
      );
      return;
    }

    try {
      // Get initial location
      Geolocation.getCurrentPosition(
        position => {
          this.handleLocationUpdate({
            latitude: position.coords.latitude,
            longitude: position.coords.longitude,
            accuracy: position.coords.accuracy,
            timestamp: position.timestamp,
          });
        },
        error => logger.warn('Error getting initial location:', error),
        {enableHighAccuracy: true, timeout: 20000, maximumAge: 1000},
      );

      // Watch for location updates
      this.locationSubscription = Geolocation.watchPosition(
        position => {
          this.handleLocationUpdate({
            latitude: position.coords.latitude,
            longitude: position.coords.longitude,
            accuracy: position.coords.accuracy,
            timestamp: position.timestamp,
          });
        },
        error => logger.warn('Location update error:', error),
        {
          enableHighAccuracy: true,
          distanceFilter: 10,
          interval: this.config.UPDATE_INTERVAL,
          fastestInterval: 5000,
        },
      );

      this.isTracking = true;
      logger.debug('📍 Location tracking started');
    } catch (error) {
      logger.error('Error starting location tracking:', error);
      Alert.alert('Error', 'Failed to start location tracking');
    }
  }

  /**
   * Stop location tracking
   */
  async stopTracking() {
    if (!this.isTracking) {
      return;
    }

    if (this.locationSubscription) {
      Geolocation.clearWatch(this.locationSubscription);
      this.locationSubscription = null;
    }

    this.isTracking = false;
    logger.debug('📍 Location tracking stopped');
  }

  /**
   * Handle location updates
   */
  handleLocationUpdate(location) {
    if (!location) {
      return;
    }

    const {latitude, longitude, accuracy} = location;

    // Skip if accuracy is too poor
    if (accuracy > this.config.MIN_ACCURACY) {
      logger.debug('📍 Skipping location update - poor accuracy:', accuracy);
      return;
    }

    // Notify location listeners
    this.locationListeners.forEach(listener => {
      listener({latitude, longitude, accuracy});
    });

    // Check geofences
    this.checkGeofences({latitude, longitude});
  }

  /**
   * Add a location listener
   */
  addLocationListener(listener) {
    this.locationListeners.add(listener);
    return () => this.locationListeners.delete(listener);
  }

  /**
   * Add a geofence event listener
   */
  addGeofenceListener(listener) {
    this.geofenceListeners.add(listener);
    return () => this.geofenceListeners.delete(listener);
  }

  /**
   * Calculate distance between two coordinates in meters
   */
  calculateDistance(lat1, lon1, lat2, lon2) {
    const R = 6371e3; // Earth's radius in meters
    const φ1 = (lat1 * Math.PI) / 180;
    const φ2 = (lat2 * Math.PI) / 180;
    const Δφ = ((lat2 - lat1) * Math.PI) / 180;
    const Δλ = ((lon2 - lon1) * Math.PI) / 180;

    const a =
      Math.sin(Δφ / 2) * Math.sin(Δφ / 2) +
      Math.cos(φ1) * Math.cos(φ2) * Math.sin(Δλ / 2) * Math.sin(Δλ / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

    return R * c;
  }

  /**
   * Check all geofences against current location
   */
  checkGeofences(location) {
    this.geofences.forEach((geofence, id) => {
      const distance = this.calculateDistance(
        location.latitude,
        location.longitude,
        geofence.latitude,
        geofence.longitude,
      );

      const wasInside = geofence.isInside || false;
      const isInside = distance <= geofence.radius;

      // State changed
      if (wasInside !== isInside) {
        geofence.isInside = isInside;

        // Notify listeners
        this.geofenceListeners.forEach(listener => {
          listener({
            geofence,
            event: isInside ? 'enter' : 'exit',
            distance,
            location,
          });
        });

        // Handle automatic check-in/out for assignments
        if (geofence.type === 'assignment') {
          if (isInside && distance <= this.config.CHECK_IN_RADIUS) {
            this.handleAutoCheckIn(geofence, location);
          } else if (!isInside && distance >= this.config.CHECK_OUT_RADIUS) {
            this.handleAutoCheckOut(geofence, location);
          }
        }
      }

      // Update geofence data
      geofence.lastDistance = distance;
      geofence.lastCheck = new Date().toISOString();
    });

    // Persist any changes
    this.persistData();
  }

  /**
   * Add a geofence for an assignment
   */
  async addAssignmentGeofence(assignment) {
    if (!assignment.location || !assignment.location.latitude) {
      logger.warn('Assignment missing location data:', assignment.id);
      return;
    }

    const geofence = {
      id: `assignment-${assignment.id}`,
      type: 'assignment',
      assignmentId: assignment.id,
      assignmentName: assignment.name || 'Unknown Assignment',
      latitude: assignment.location.latitude,
      longitude: assignment.location.longitude,
      radius: this.config.NOTIFICATION_RADIUS,
      address: assignment.address || '',
      createdAt: new Date().toISOString(),
      isInside: false,
    };

    this.geofences.set(geofence.id, geofence);
    await this.persistData();

    logger.debug('📍 Added assignment geofence:', geofence.assignmentName);

    // Start tracking if not already
    if (!this.isTracking) {
      await this.startTracking();
    }

    return geofence;
  }

  /**
   * Remove a geofence
   */
  async removeGeofence(geofenceId) {
    this.geofences.delete(geofenceId);
    await this.persistData();

    // Stop tracking if no more geofences
    if (this.geofences.size === 0 && this.isTracking) {
      await this.stopTracking();
    }
  }

  /**
   * Handle automatic check-in
   */
  async handleAutoCheckIn(geofence, location) {
    const {assignmentId, assignmentName} = geofence;

    // Check if already checked in
    if (this.activeCheckIns.has(assignmentId)) {
      return;
    }

    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        return;
      }

      // Create check-in record
      const checkIn = {
        assignmentId,
        assignmentName,
        valetId: user.id,
        checkInTime: new Date().toISOString(),
        checkInLocation: {
          latitude: location.latitude,
          longitude: location.longitude,
        },
        automatic: true,
        createdAt: new Date().toISOString(),
      };

      // Save to Supabase
      const savedCheckIn = await supabaseService.create('assignment_check_ins', {
        ...checkIn,
        assignmentId
      });

      // Track locally
      this.activeCheckIns.set(assignmentId, {
        ...checkIn,
        id: savedCheckIn.id,
        checkInTime: new Date().toISOString(),
      });

      await this.persistData();

      // Notify user
      Alert.alert(
        '✅ Auto Check-In',
        `You've been automatically checked in at ${assignmentName}`,
        [{text: 'OK'}],
      );

      logger.debug('✅ Auto check-in completed:', assignmentName);
    } catch (error) {
      logger.error('Error during auto check-in:', error);
    }
  }

  /**
   * Handle automatic check-out
   */
  async handleAutoCheckOut(geofence, location) {
    const {assignmentId, assignmentName} = geofence;

    const activeCheckIn = this.activeCheckIns.get(assignmentId);
    if (!activeCheckIn) {
      return;
    }

    try {
      // Update check-in record with check-out
      await supabaseService.update('assignment_check_ins', activeCheckIn.id, {
        checkOutTime: new Date().toISOString(),
        checkOutLocation: {
          latitude: location.latitude,
          longitude: location.longitude,
        },
        automatic: true,
      });

      // Remove from active check-ins
      this.activeCheckIns.delete(assignmentId);
      await this.persistData();

      // Notify user
      Alert.alert(
        '👋 Auto Check-Out',
        `You've been automatically checked out from ${assignmentName}`,
        [{text: 'OK'}],
      );

      logger.debug('👋 Auto check-out completed:', assignmentName);
    } catch (error) {
      logger.error('Error during auto check-out:', error);
    }
  }

  /**
   * Get current location
   */
  async getCurrentLocation() {
    try {
      const hasPermission = await this.checkLocationPermissions();
      if (!hasPermission) {
        throw new Error('Location permission denied');
      }

      return new Promise((resolve, reject) => {
        Geolocation.getCurrentPosition(
          position => {
            resolve({
              latitude: position.coords.latitude,
              longitude: position.coords.longitude,
              accuracy: position.coords.accuracy,
              timestamp: position.timestamp,
            });
          },
          error => {
            reject(
              new Error('Unable to get current location: ' + error.message),
            );
          },
          {enableHighAccuracy: true, timeout: 60000, maximumAge: 1000},
        );
      });
    } catch (error) {
      logger.error('Error getting current location:', error);
      throw error;
    }
  }

  /**
   * Manual check-in
   */
  async manualCheckIn(assignmentId) {
    try {
      const location = await this.getCurrentLocation();
      const assignment = this.geofences.get(`assignment-${assignmentId}`);

      if (assignment) {
        await this.handleAutoCheckIn(assignment, location);
      }
    } catch (error) {
      Alert.alert('Error', 'Unable to check in. Please try again.');
    }
  }

  /**
   * Manual check-out
   */
  async manualCheckOut(assignmentId) {
    try {
      const location = await this.getCurrentLocation();
      const assignment = this.geofences.get(`assignment-${assignmentId}`);

      if (assignment) {
        await this.handleAutoCheckOut(assignment, location);
      }
    } catch (error) {
      Alert.alert('Error', 'Unable to check out. Please try again.');
    }
  }

  /**
   * Handle app state changes
   */
  handleAppStateChange = nextAppState => {
    if (
      nextAppState === 'active' &&
      this.geofences.size > 0 &&
      !this.isTracking
    ) {
      // Resume tracking when app comes to foreground
      this.startTracking();
    }
  };

  /**
   * Open GPS navigation to specific location
   */
  async navigateToLocation(latitude, longitude, label = 'Destination') {
    try {
      const {Linking} = require('react-native');

      // Construct navigation URL based on platform
      let url = '';

      if (Platform.OS === 'ios') {
        // Apple Maps
        url = `http://maps.apple.com/?daddr=${latitude},${longitude}&dirflg=d`;

        // Try Google Maps app first if available
        const googleMapsUrl = `comgooglemaps://?daddr=${latitude},${longitude}&directionsmode=driving`;
        const canOpenGoogleMaps = await Linking.canOpenURL(googleMapsUrl);

        if (canOpenGoogleMaps) {
          url = googleMapsUrl;
        }
      } else {
        // Android - Google Maps
        url = `google.navigation:q=${latitude},${longitude}`;
      }

      const supported = await Linking.canOpenURL(url);
      if (supported) {
        await Linking.openURL(url);
        logger.debug('🗺️ Navigation opened to:', {latitude, longitude, label});
        return true;
      } else {
        // Fallback to browser-based maps
        const browserUrl = `https://www.google.com/maps/dir/?api=1&destination=${latitude},${longitude}`;
        await Linking.openURL(browserUrl);
        return true;
      }
    } catch (error) {
      logger.error('Error opening navigation:', error);
      Alert.alert(
        'Navigation Error',
        'Unable to open navigation app. Please check your location manually.',
        [{text: 'OK'}],
      );
      return false;
    }
  }

  /**
   * Navigate to assignment location
   */
  async navigateToAssignment(assignmentId) {
    try {
      const geofence = this.geofences.get(`assignment-${assignmentId}`);
      if (geofence) {
        return await this.navigateToLocation(
          geofence.latitude,
          geofence.longitude,
          geofence.assignmentName,
        );
      } else {
        throw new Error('Assignment geofence not found');
      }
    } catch (error) {
      logger.error('Error navigating to assignment:', error);
      Alert.alert('Error', 'Unable to navigate to assignment location');
      return false;
    }
  }

  /**
   * Share emergency location
   */
  async shareEmergencyLocation() {
    try {
      const location = await this.getCurrentLocation();
      const { data: { user } } = await supabase.auth.getUser();

      if (!location || !user) {
        throw new Error('Unable to get current location or user');
      }

      // Create emergency location record
      const emergencyData = {
        userId: user.id,
        userName: user.user_metadata?.displayName || 'Unknown User',
        userEmail: user.email,
        latitude: location.latitude,
        longitude: location.longitude,
        accuracy: location.accuracy,
        timestamp: new Date().toISOString(),
        type: 'emergency',
        active: true,
        expiresAt: new Date(Date.now() + 60 * 60 * 1000), // 1 hour from now
      };

      // Save to Supabase
      const savedEmergency = await supabaseService.create('emergency_locations', emergencyData);

      // Create shareable link
      const shareText = `🚨 EMERGENCY LOCATION SHARE 🚨\n\nUser: ${
        user.user_metadata?.displayName || 'G-Seat Pro User'
      }\nLocation: https://maps.google.com/maps?q=${location.latitude},${
        location.longitude
      }\nAccuracy: ${Math.round(
        location.accuracy,
      )}m\nTime: ${new Date().toLocaleString()}\n\nThis is an automated emergency location share from G-Seat Pro.`;

      // Share via native sharing
      const {Share} = require('react-native');
      await Share.share({
        message: shareText,
        title: 'Emergency Location Share',
      });

      logger.debug('🚨 Emergency location shared:', savedEmergency.id);

      Alert.alert(
        '🚨 Emergency Location Shared',
        'Your location has been shared and saved for emergency services. The location will remain active for 1 hour.',
        [{text: 'OK'}],
      );

      return {
        emergencyId: savedEmergency.id,
        location,
        shareText,
        success: true,
      };
    } catch (error) {
      logger.error('Error sharing emergency location:', error);
      Alert.alert(
        'Emergency Share Error',
        'Unable to share emergency location. Please manually share your coordinates if needed.',
        [{text: 'OK'}],
      );
      return {success: false, error: error.message};
    }
  }

  /**
   * Find nearby parking spots based on current location
   */
  async findNearbyParkingSpots(radiusMeters = 200) {
    try {
      const currentLocation = await this.getCurrentLocation();
      if (!currentLocation) {
        throw new Error('Unable to get current location');
      }

      // Query Supabase for nearby parking spots
      const allSpots = await supabaseService.query('parking_spots', {
        filters: [{ field: 'active', operator: 'eq', value: true }]
      });

      const nearbySpots = [];

      allSpots.forEach(spotData => {
        if (spotData.location) {
          const distance = this.calculateDistance(
            currentLocation.latitude,
            currentLocation.longitude,
            spotData.location.latitude,
            spotData.location.longitude,
          );

          if (distance <= radiusMeters) {
            nearbySpots.push({
              ...spotData,
              distance: Math.round(distance),
            });
          }
        }
      });

      // Sort by distance
      nearbySpots.sort((a, b) => a.distance - b.distance);

      logger.debug(`🅿️ Found ${nearbySpots.length} nearby parking spots`);
      return nearbySpots;
    } catch (error) {
      logger.error('Error finding nearby parking spots:', error);
      return [];
    }
  }

  /**
   * Navigate to nearest parking spot
   */
  async navigateToNearestParking() {
    try {
      const nearbySpots = await this.findNearbyParkingSpots(500); // 500m radius

      if (nearbySpots.length === 0) {
        Alert.alert(
          'No Parking Spots Found',
          'No available parking spots found within 500 meters of your location.',
          [{text: 'OK'}],
        );
        return false;
      }

      const nearestSpot = nearbySpots[0];
      const success = await this.navigateToLocation(
        nearestSpot.location.latitude,
        nearestSpot.location.longitude,
        `Parking Spot ${nearestSpot.spotNumber || nearestSpot.id}`,
      );

      if (success) {
        Alert.alert(
          '🅿️ Navigating to Parking',
          `Navigating to ${nearestSpot.spotNumber || 'parking spot'} - ${
            nearestSpot.distance
          }m away`,
          [{text: 'OK'}],
        );
      }

      return success;
    } catch (error) {
      logger.error('Error navigating to nearest parking:', error);
      Alert.alert('Error', 'Unable to find nearby parking spots');
      return false;
    }
  }

  /**
   * Set up panic button functionality
   */
  async setupPanicButton() {
    try {
      // This would integrate with device hardware buttons or shake detection
      // For now, provide methods that can be called from UI components

      logger.debug('🚨 Panic button functionality ready');
      return {
        shareEmergencyLocation: () => this.shareEmergencyLocation(),
        callEmergency: () => this.callEmergencyServices(),
        alertSupervisors: () => this.alertSupervisors(),
      };
    } catch (error) {
      logger.error('Error setting up panic button:', error);
      return null;
    }
  }

  /**
   * Call emergency services
   */
  async callEmergencyServices() {
    try {
      const {Linking} = require('react-native');

      Alert.alert(
        '🚨 Emergency Services',
        'This will call 911. Are you sure you want to proceed?',
        [
          {
            text: 'Cancel',
            style: 'cancel',
          },
          {
            text: 'Call 911',
            style: 'destructive',
            onPress: () => {
              Linking.openURL('tel:911');
              // Also share location
              this.shareEmergencyLocation();
            },
          },
        ],
      );
    } catch (error) {
      logger.error('Error calling emergency services:', error);
    }
  }

  /**
   * Alert supervisors of emergency
   */
  async alertSupervisors() {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      const location = await this.getCurrentLocation();

      if (!user || !location) {
        throw new Error('Unable to get user info or location');
      }

      // Create supervisor alert
      const alertData = {
        type: 'emergency_alert',
        fromUserId: user.id,
        fromUserName: user.user_metadata?.displayName || 'Unknown User',
        location: { latitude: location.latitude, longitude: location.longitude },
        message: `🚨 EMERGENCY ALERT: ${
          user.user_metadata?.displayName || 'Valet'
        } has triggered an emergency alert`,
        timestamp: new Date().toISOString(),
        priority: 'critical',
        active: true,
      };

      // Save alert to Supabase (supervisors would be listening to this collection)
      await supabaseService.create('supervisor_alerts', alertData);

      logger.debug('🚨 Supervisor alert sent');
      Alert.alert(
        '🚨 Supervisors Alerted',
        'Your emergency alert has been sent to all supervisors with your current location.',
        [{text: 'OK'}],
      );

      return true;
    } catch (error) {
      logger.error('Error alerting supervisors:', error);
      Alert.alert('Error', 'Unable to send alert to supervisors');
      return false;
    }
  }

  /**
   * Get enhanced status with navigation capabilities
   */
  getEnhancedStatus() {
    return {
      ...this.getStatus(),
      navigationReady: true,
      emergencyFeaturesReady: true,
      nearbyParkingSpots: 0, // Would be populated by background service
    };
  }

  /**
   * Clean up service
   */
  async cleanup() {
    await this.stopTracking();
    if (this.appStateSubscription) {
      this.appStateSubscription.remove();
    }
    this.locationListeners.clear();
    this.geofenceListeners.clear();
  }
}

// Export singleton instance
const geofencingService = new GeofencingService();
export default geofencingService;
