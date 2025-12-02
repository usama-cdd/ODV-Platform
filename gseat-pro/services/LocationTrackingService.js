/**
 * Location Tracking Service for Snap Map Feature
 * Handles GPS tracking, location permissions, and real-time updates via Supabase
 */

import { Platform, Alert, Linking } from 'react-native';
import Geolocation from '@react-native-community/geolocation';
import { check, request, PERMISSIONS, RESULTS } from 'react-native-permissions';
import { supabase } from '../utils/supabase.js';
import { AuthService } from './UnifiedAuthService.js';

class LocationTrackingService {
  constructor() {
    this.watchId = null;
    this.currentLocation = null;
    this.isTracking = false;
    this.updateInterval = 30000; // Update every 30 seconds
    this.minDistance = 10; // Minimum distance in meters to trigger update
  }

  /**
   * Request location permissions
   */
  async requestLocationPermission() {
    try {
      const permission = Platform.select({
        android: PERMISSIONS.ANDROID.ACCESS_FINE_LOCATION,
        ios: PERMISSIONS.IOS.LOCATION_WHEN_IN_USE,
      });

      const result = await check(permission);

      if (result === RESULTS.GRANTED) {
        return true;
      }

      if (result === RESULTS.DENIED) {
        const requestResult = await request(permission);
        return requestResult === RESULTS.GRANTED;
      }

      if (result === RESULTS.BLOCKED) {
        Alert.alert(
          'Location Permission Required',
          'Location access is blocked. Please enable it in Settings to use the team map.',
          [
            { text: 'Cancel', style: 'cancel' },
            { text: 'Open Settings', onPress: () => Linking.openSettings() }
          ]
        );
        return false;
      }

      return false;
    } catch (error) {
      console.error('Error requesting location permission:', error);
      return false;
    }
  }

  /**
   * Start tracking user location and updating to Supabase
   */
  async startLocationTracking() {
    try {
      // Check if already tracking
      if (this.isTracking) {
        console.log('Location tracking already active');
        return;
      }

      // Request permission
      const hasPermission = await this.requestLocationPermission();
      if (!hasPermission) {
        throw new Error('Location permission not granted');
      }

      // Get current user
      const currentUser = AuthService.getCurrentUser();
      if (!currentUser?.valetProfile?.id) {
        throw new Error('No valet profile found');
      }

      this.isTracking = true;
      console.log('🗺️ Starting location tracking for valet:', currentUser.valetProfile.id);

      // Start watching position
      this.watchId = Geolocation.watchPosition(
        (position) => this.handleLocationUpdate(position, currentUser.valetProfile.id),
        (error) => this.handleLocationError(error),
        {
          enableHighAccuracy: true,
          distanceFilter: this.minDistance,
          interval: this.updateInterval,
          fastestInterval: 15000, // Fastest update: 15 seconds
          showLocationDialog: true,
        }
      );

      return true;
    } catch (error) {
      console.error('Error starting location tracking:', error);
      this.isTracking = false;
      throw error;
    }
  }

  /**
   * Stop location tracking
   */
  stopLocationTracking() {
    if (this.watchId !== null) {
      Geolocation.clearWatch(this.watchId);
      this.watchId = null;
    }
    this.isTracking = false;
    console.log('📍 Location tracking stopped');

    // Mark user as inactive in database
    this.updateValetStatus('inactive');
  }

  /**
   * Handle location updates
   */
  async handleLocationUpdate(position, valetId) {
    try {
      const { coords } = position;

      this.currentLocation = {
        latitude: coords.latitude,
        longitude: coords.longitude,
        accuracy: coords.accuracy,
        heading: coords.heading || null,
        speed: coords.speed || null,
        timestamp: new Date(position.timestamp).toISOString(),
      };

      // Update location in Supabase
      await this.updateValetLocation(valetId, this.currentLocation);

      console.log('📍 Location updated:', {
        lat: coords.latitude.toFixed(6),
        lng: coords.longitude.toFixed(6),
        accuracy: `${coords.accuracy.toFixed(1)}m`
      });

    } catch (error) {
      console.error('Error handling location update:', error);
    }
  }

  /**
   * Handle location errors
   */
  handleLocationError(error) {
    console.error('Location error:', error);

    switch (error.code) {
      case 1: // PERMISSION_DENIED
        Alert.alert(
          'Location Access Denied',
          'Please enable location permissions to use the team map feature.',
          [{ text: 'OK', onPress: () => this.stopLocationTracking() }]
        );
        break;
      case 2: // POSITION_UNAVAILABLE
        console.warn('Location unavailable, will retry...');
        break;
      case 3: // TIMEOUT
        console.warn('Location timeout, will retry...');
        break;
      default:
        console.warn('Unknown location error:', error);
    }
  }

  /**
   * Update valet location in Supabase
   */
  async updateValetLocation(valetId, location) {
    try {
      const { error } = await supabase
        .from('valet_locations')
        .upsert({
          valet_id: valetId,
          latitude: location.latitude,
          longitude: location.longitude,
          accuracy: location.accuracy,
          heading: location.heading,
          speed: location.speed,
          status: 'active',
          updated_at: new Date().toISOString(),
        });

      if (error) {
        throw error;
      }

    } catch (error) {
      console.error('Error updating valet location:', error);
      throw error;
    }
  }

  /**
   * Update valet status (active, inactive, on_break, off_duty)
   */
  async updateValetStatus(status) {
    try {
      const currentUser = AuthService.getCurrentUser();
      if (!currentUser?.valetProfile?.id) {
        return;
      }

      const { error } = await supabase
        .from('valet_locations')
        .update({
          status,
          updated_at: new Date().toISOString()
        })
        .eq('valet_id', currentUser.valetProfile.id);

      if (error) {
        throw error;
      }

      console.log('📍 Valet status updated to:', status);

    } catch (error) {
      console.error('Error updating valet status:', error);
    }
  }

  /**
   * Get current location (one-time)
   */
  async getCurrentLocation() {
    return new Promise((resolve, reject) => {
      Geolocation.getCurrentPosition(
        (position) => {
          const location = {
            latitude: position.coords.latitude,
            longitude: position.coords.longitude,
            accuracy: position.coords.accuracy,
            heading: position.coords.heading,
            speed: position.coords.speed,
          };
          resolve(location);
        },
        (error) => {
          console.error('Error getting current location:', error);
          reject(error);
        },
        {
          enableHighAccuracy: true,
          timeout: 15000,
          maximumAge: 10000,
        }
      );
    });
  }

  /**
   * Subscribe to team locations from Supabase
   */
  subscribeToTeamLocations(callback) {
    try {
      const subscription = supabase
        .channel('team-locations')
        .on(
          'postgres_changes',
          {
            event: '*',
            schema: 'public',
            table: 'valet_locations'
          },
          (payload) => {
            console.log('🗺️ Team location update:', payload);
            callback(payload);
          }
        )
        .subscribe((status) => {
          if (status === 'SUBSCRIBED') {
            console.log('🗺️ Subscribed to team locations');
          }
        });

      return subscription;
    } catch (error) {
      console.error('Error subscribing to team locations:', error);
      return null;
    }
  }

  /**
   * Get all team locations
   */
  async getTeamLocations() {
    try {
      const { data, error } = await supabase
        .from('valet_locations')
        .select(`
          *,
          valets!inner (
            id,
            first_name,
            last_name,
            avatar_url,
            role
          )
        `)
        .eq('status', 'active')
        .gte('updated_at', new Date(Date.now() - 30 * 60 * 1000).toISOString()); // Last 30 minutes

      if (error) {
        throw error;
      }

      return data || [];
    } catch (error) {
      console.error('Error getting team locations:', error);
      return [];
    }
  }

  /**
   * Get tracking status
   */
  getTrackingStatus() {
    return {
      isTracking: this.isTracking,
      currentLocation: this.currentLocation,
      watchId: this.watchId,
    };
  }
}

// Export singleton instance
const locationService = new LocationTrackingService();
export default locationService;