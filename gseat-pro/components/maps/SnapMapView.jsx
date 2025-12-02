/**
 * Snap Map View - Real-time team location sharing
 * Shows all active valets on a map with avatars and status indicators
 */

import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  StyleSheet,
  Alert,
  Text,
  TouchableOpacity,
  Image,
  Dimensions,
  ActivityIndicator,
} from 'react-native';
import MapView, { Marker, PROVIDER_GOOGLE } from 'react-native-maps';
import MaterialCommunityIcons from 'react-native-vector-icons/MaterialCommunityIcons';
import LocationTrackingService from '../../services/LocationTrackingService';
import { AuthService } from '../../services/UnifiedAuthService';

const { width, height } = Dimensions.get('window');

const SnapMapView = ({ navigation }) => {
  const [teamLocations, setTeamLocations] = useState([]);
  const [currentLocation, setCurrentLocation] = useState(null);
  const [isTracking, setIsTracking] = useState(false);
  const [loading, setLoading] = useState(true);
  const [mapRegion, setMapRegion] = useState({
    latitude: 40.7128, // Default to NYC
    longitude: -74.0060,
    latitudeDelta: 0.01,
    longitudeDelta: 0.01,
  });

  const mapRef = useRef(null);
  const subscription = useRef(null);
  const currentUser = AuthService.getCurrentUser();

  useEffect(() => {
    initializeMap();

    return () => {
      cleanup();
    };
  }, []);

  /**
   * Initialize the map with current location and team data
   */
  const initializeMap = async () => {
    try {
      setLoading(true);

      // Get current location first
      await getCurrentLocationAndCenter();

      // Start location tracking
      await startLocationTracking();

      // Load team locations
      await loadTeamLocations();

      // Subscribe to real-time updates
      subscribeToLocationUpdates();

    } catch (error) {
      console.error('Error initializing map:', error);
      Alert.alert('Map Error', 'Failed to initialize map. Please check location permissions.');
    } finally {
      setLoading(false);
    }
  };

  /**
   * Get current location and center map
   */
  const getCurrentLocationAndCenter = async () => {
    try {
      const location = await LocationTrackingService.getCurrentLocation();
      setCurrentLocation(location);

      const region = {
        latitude: location.latitude,
        longitude: location.longitude,
        latitudeDelta: 0.01,
        longitudeDelta: 0.01,
      };

      setMapRegion(region);

      // Animate to current location
      if (mapRef.current) {
        mapRef.current.animateToRegion(region, 1000);
      }

    } catch (error) {
      console.error('Error getting current location:', error);
    }
  };

  /**
   * Start location tracking
   */
  const startLocationTracking = async () => {
    try {
      await LocationTrackingService.startLocationTracking();
      setIsTracking(true);
    } catch (error) {
      console.error('Error starting location tracking:', error);
      Alert.alert(
        'Location Tracking',
        'Unable to start location tracking. Team members won\'t see your location.',
        [{ text: 'OK' }]
      );
    }
  };

  /**
   * Stop location tracking
   */
  const stopLocationTracking = () => {
    LocationTrackingService.stopLocationTracking();
    setIsTracking(false);
  };

  /**
   * Load team locations from Supabase
   */
  const loadTeamLocations = async () => {
    try {
      const locations = await LocationTrackingService.getTeamLocations();
      setTeamLocations(locations);
    } catch (error) {
      console.error('Error loading team locations:', error);
    }
  };

  /**
   * Subscribe to real-time location updates
   */
  const subscribeToLocationUpdates = () => {
    subscription.current = LocationTrackingService.subscribeToTeamLocations((payload) => {
      handleLocationUpdate(payload);
    });
  };

  /**
   * Handle real-time location updates
   */
  const handleLocationUpdate = (payload) => {
    const { eventType, new: newData, old: oldData } = payload;

    setTeamLocations(current => {
      switch (eventType) {
        case 'INSERT':
        case 'UPDATE':
          const updatedLocations = current.filter(loc => loc.valet_id !== newData.valet_id);
          return [...updatedLocations, newData];

        case 'DELETE':
          return current.filter(loc => loc.valet_id !== oldData.valet_id);

        default:
          return current;
      }
    });
  };

  /**
   * Toggle location tracking
   */
  const toggleLocationTracking = () => {
    if (isTracking) {
      stopLocationTracking();
    } else {
      startLocationTracking();
    }
  };

  /**
   * Center map on current location
   */
  const centerOnCurrentLocation = () => {
    if (currentLocation && mapRef.current) {
      mapRef.current.animateToRegion({
        ...currentLocation,
        latitudeDelta: 0.005,
        longitudeDelta: 0.005,
      }, 1000);
    }
  };

  /**
   * Center map on team (fit all markers)
   */
  const centerOnTeam = () => {
    if (teamLocations.length > 0 && mapRef.current) {
      const coordinates = teamLocations.map(loc => ({
        latitude: parseFloat(loc.latitude),
        longitude: parseFloat(loc.longitude),
      }));

      if (currentLocation) {
        coordinates.push(currentLocation);
      }

      mapRef.current.fitToCoordinates(coordinates, {
        edgePadding: {
          top: 100,
          right: 100,
          bottom: 100,
          left: 100,
        },
        animated: true,
      });
    }
  };

  /**
   * Get status color for valet
   */
  const getStatusColor = (status) => {
    switch (status) {
      case 'active': return '#27AE60';
      case 'on_break': return '#F39C12';
      case 'off_duty': return '#95A5A6';
      default: return '#E74C3C';
    }
  };

  /**
   * Get status icon for valet
   */
  const getStatusIcon = (status) => {
    switch (status) {
      case 'active': return 'account-check';
      case 'on_break': return 'coffee';
      case 'off_duty': return 'account-off';
      default: return 'account-question';
    }
  };

  /**
   * Cleanup subscriptions
   */
  const cleanup = () => {
    if (subscription.current) {
      subscription.current.unsubscribe();
    }
    LocationTrackingService.stopLocationTracking();
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#AEA36D" />
        <Text style={styles.loadingText}>Loading team map...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <MapView
        ref={mapRef}
        style={styles.map}
        provider={PROVIDER_GOOGLE}
        initialRegion={mapRegion}
        showsUserLocation={false} // We'll show custom marker instead
        showsMyLocationButton={false}
        showsCompass={true}
        showsScale={true}
      >
        {/* Current user location */}
        {currentLocation && (
          <Marker
            coordinate={currentLocation}
            anchor={{ x: 0.5, y: 0.5 }}
            flat={true}
          >
            <View style={styles.currentUserMarker}>
              <View style={[styles.pulseRing, styles.pulseAnimation]} />
              <View style={styles.currentUserDot} />
              <MaterialCommunityIcons
                name="account"
                size={20}
                color="white"
                style={styles.currentUserIcon}
              />
            </View>
          </Marker>
        )}

        {/* Team member locations */}
        {teamLocations.map((location) => (
          <Marker
            key={location.valet_id}
            coordinate={{
              latitude: parseFloat(location.latitude),
              longitude: parseFloat(location.longitude),
            }}
            anchor={{ x: 0.5, y: 0.5 }}
          >
            <View style={styles.teamMarker}>
              <View style={[
                styles.statusRing,
                { borderColor: getStatusColor(location.status) }
              ]} />

              {/* Avatar or default icon */}
              {location.valets?.avatar_url ? (
                <Image
                  source={{ uri: location.valets.avatar_url }}
                  style={styles.avatar}
                />
              ) : (
                <View style={styles.defaultAvatar}>
                  <MaterialCommunityIcons
                    name="account"
                    size={24}
                    color="white"
                  />
                </View>
              )}

              {/* Status indicator */}
              <View style={[
                styles.statusIndicator,
                { backgroundColor: getStatusColor(location.status) }
              ]}>
                <MaterialCommunityIcons
                  name={getStatusIcon(location.status)}
                  size={12}
                  color="white"
                />
              </View>
            </View>
          </Marker>
        ))}
      </MapView>

      {/* Control buttons */}
      <View style={styles.controls}>
        {/* Location tracking toggle */}
        <TouchableOpacity
          style={[styles.controlButton, isTracking && styles.trackingActive]}
          onPress={toggleLocationTracking}
        >
          <MaterialCommunityIcons
            name={isTracking ? "crosshairs-gps" : "crosshairs"}
            size={24}
            color={isTracking ? "white" : "#666"}
          />
        </TouchableOpacity>

        {/* Center on current location */}
        <TouchableOpacity
          style={styles.controlButton}
          onPress={centerOnCurrentLocation}
        >
          <MaterialCommunityIcons
            name="crosshairs-gps"
            size={24}
            color="#666"
          />
        </TouchableOpacity>

        {/* Center on team */}
        <TouchableOpacity
          style={styles.controlButton}
          onPress={centerOnTeam}
        >
          <MaterialCommunityIcons
            name="account-group"
            size={24}
            color="#666"
          />
        </TouchableOpacity>
      </View>

      {/* Team count indicator */}
      <View style={styles.teamCounter}>
        <MaterialCommunityIcons name="account-group" size={16} color="#666" />
        <Text style={styles.teamCountText}>
          {teamLocations.length} online
        </Text>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#000',
  },
  loadingText: {
    color: '#666',
    marginTop: 10,
    fontSize: 16,
  },
  map: {
    flex: 1,
  },

  // Current user marker
  currentUserMarker: {
    alignItems: 'center',
    justifyContent: 'center',
    width: 60,
    height: 60,
  },
  pulseRing: {
    position: 'absolute',
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: 'rgba(174, 163, 109, 0.3)',
    borderWidth: 2,
    borderColor: '#AEA36D',
  },
  currentUserDot: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: '#AEA36D',
    borderWidth: 3,
    borderColor: 'white',
    alignItems: 'center',
    justifyContent: 'center',
  },
  currentUserIcon: {
    position: 'absolute',
  },

  // Team member markers
  teamMarker: {
    alignItems: 'center',
    justifyContent: 'center',
    width: 50,
    height: 50,
  },
  statusRing: {
    position: 'absolute',
    width: 50,
    height: 50,
    borderRadius: 25,
    borderWidth: 3,
  },
  avatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 2,
    borderColor: 'white',
  },
  defaultAvatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#666',
    borderWidth: 2,
    borderColor: 'white',
    alignItems: 'center',
    justifyContent: 'center',
  },
  statusIndicator: {
    position: 'absolute',
    bottom: -2,
    right: -2,
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: 'white',
    alignItems: 'center',
    justifyContent: 'center',
  },

  // Controls
  controls: {
    position: 'absolute',
    right: 15,
    top: 60,
    flexDirection: 'column',
  },
  controlButton: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: 'white',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
    elevation: 5,
  },
  trackingActive: {
    backgroundColor: '#AEA36D',
  },

  // Team counter
  teamCounter: {
    position: 'absolute',
    top: 60,
    left: 15,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
    flexDirection: 'row',
    alignItems: 'center',
  },
  teamCountText: {
    color: 'white',
    marginLeft: 6,
    fontSize: 14,
    fontWeight: '600',
  },
});

export default SnapMapView;