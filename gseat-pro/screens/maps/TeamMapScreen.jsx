/**
 * Team Map Screen - Snap Map Style Location Sharing
 * Shows real-time locations of all active team members
 */

import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Alert,
  Dimensions,
  StatusBar,
} from 'react-native';
import MapView, { Marker, Circle } from 'react-native-maps';
import MaterialCommunityIcons from 'react-native-vector-icons/MaterialCommunityIcons';
import LocationTrackingService from '../../services/LocationTrackingService';
import { AuthService } from '../../services/UnifiedAuthService';

const { width, height } = Dimensions.get('window');

const TeamMapScreen = ({ navigation }) => {
  const mapRef = useRef(null);
  const [teamLocations, setTeamLocations] = useState([]);
  const [currentUser, setCurrentUser] = useState(null);
  const [trackingStatus, setTrackingStatus] = useState({
    isTracking: false,
    currentLocation: null
  });
  const [mapRegion, setMapRegion] = useState({
    latitude: 39.9526, // Philadelphia default
    longitude: -75.1652,
    latitudeDelta: 0.0922,
    longitudeDelta: 0.0421,
  });
  const [subscription, setSubscription] = useState(null);

  useEffect(() => {
    initializeMap();
    return cleanup;
  }, []);

  const initializeMap = async () => {
    try {
      // Get current user
      const user = AuthService.getCurrentUser();
      setCurrentUser(user);

      // Load initial team locations
      await loadTeamLocations();

      // Subscribe to real-time updates
      const sub = LocationTrackingService.subscribeToTeamLocations(handleLocationUpdate);
      setSubscription(sub);

      // Get user's current location and start tracking
      await startLocationTracking();

    } catch (error) {
      console.error('Error initializing map:', error);
      Alert.alert('Map Error', 'Failed to initialize team map. Please try again.');
    }
  };

  const cleanup = () => {
    if (subscription) {
      subscription.unsubscribe();
    }
    LocationTrackingService.stopLocationTracking();
  };

  const loadTeamLocations = async () => {
    try {
      const locations = await LocationTrackingService.getTeamLocations();
      setTeamLocations(locations);

      // Auto-fit map to show all team members
      if (locations.length > 0) {
        fitMapToTeam(locations);
      }
    } catch (error) {
      console.error('Error loading team locations:', error);
    }
  };

  const handleLocationUpdate = (payload) => {
    const { eventType, new: newData, old: oldData } = payload;

    switch (eventType) {
      case 'INSERT':
      case 'UPDATE':
        setTeamLocations(prev => {
          const filtered = prev.filter(loc => loc.valet_id !== newData.valet_id);
          return [...filtered, newData];
        });
        break;
      case 'DELETE':
        setTeamLocations(prev => prev.filter(loc => loc.valet_id !== oldData.valet_id));
        break;
    }
  };

  const startLocationTracking = async () => {
    try {
      const success = await LocationTrackingService.startLocationTracking();
      if (success) {
        setTrackingStatus(LocationTrackingService.getTrackingStatus());

        // Center map on user's location
        const currentLocation = await LocationTrackingService.getCurrentLocation();
        if (currentLocation) {
          setMapRegion({
            latitude: currentLocation.latitude,
            longitude: currentLocation.longitude,
            latitudeDelta: 0.01,
            longitudeDelta: 0.01,
          });
        }
      }
    } catch (error) {
      Alert.alert(
        'Location Tracking Error',
        'Unable to start location sharing. Please check your location permissions.',
        [{ text: 'OK' }]
      );
    }
  };

  const toggleLocationSharing = async () => {
    if (trackingStatus.isTracking) {
      LocationTrackingService.stopLocationTracking();
      setTrackingStatus({ isTracking: false, currentLocation: null });
    } else {
      await startLocationTracking();
    }
  };

  const fitMapToTeam = (locations) => {
    if (locations.length === 0) return;

    const coordinates = locations.map(loc => ({
      latitude: parseFloat(loc.latitude),
      longitude: parseFloat(loc.longitude),
    }));

    mapRef.current?.fitToCoordinates(coordinates, {
      edgePadding: { top: 50, right: 50, bottom: 50, left: 50 },
      animated: true,
    });
  };

  const centerOnUser = async () => {
    try {
      const location = await LocationTrackingService.getCurrentLocation();
      mapRef.current?.animateToRegion({
        latitude: location.latitude,
        longitude: location.longitude,
        latitudeDelta: 0.005,
        longitudeDelta: 0.005,
      }, 1000);
    } catch (error) {
      Alert.alert('Location Error', 'Unable to get your current location.');
    }
  };

  const getMarkerColor = (valet) => {
    // Color code by role or status
    switch (valet.role) {
      case 'kot': return '#FF6B6B'; // Red for KOT
      case 'council': return '#4ECDC4'; // Teal for Council
      case 'architect': return '#45B7D1'; // Blue for Architect
      default: return '#AEA36D'; // Vegas Gold for regular valets
    }
  };

  const getStatusIcon = (status) => {
    switch (status) {
      case 'active': return 'account-circle';
      case 'on_break': return 'coffee';
      case 'off_duty': return 'account-off';
      default: return 'account-circle-outline';
    }
  };

  const formatLastSeen = (timestamp) => {
    const now = new Date();
    const lastSeen = new Date(timestamp);
    const diffMinutes = Math.floor((now - lastSeen) / (1000 * 60));

    if (diffMinutes < 1) return 'Now';
    if (diffMinutes < 60) return `${diffMinutes}m ago`;
    const diffHours = Math.floor(diffMinutes / 60);
    return `${diffHours}h ago`;
  };

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#000" />

      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
          <MaterialCommunityIcons name="arrow-left" size={24} color="#fff" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Team Map</Text>
        <TouchableOpacity onPress={toggleLocationSharing} style={styles.trackingButton}>
          <MaterialCommunityIcons
            name={trackingStatus.isTracking ? "map-marker" : "map-marker-off"}
            size={24}
            color={trackingStatus.isTracking ? "#AEA36D" : "#666"}
          />
        </TouchableOpacity>
      </View>

      {/* Map */}
      <MapView
        ref={mapRef}
        style={styles.map}
        initialRegion={mapRegion}
        showsUserLocation={true}
        showsMyLocationButton={false}
        showsCompass={true}
        showsScale={true}
        mapType="standard"
      >
        {teamLocations.map((location) => (
          <Marker
            key={location.valet_id}
            coordinate={{
              latitude: parseFloat(location.latitude),
              longitude: parseFloat(location.longitude),
            }}
            title={`${location.valets?.first_name} ${location.valets?.last_name}`}
            description={`${location.status} • ${formatLastSeen(location.updated_at)}`}
          >
            <View style={[
              styles.markerContainer,
              { borderColor: getMarkerColor(location.valets) }
            ]}>
              <MaterialCommunityIcons
                name={getStatusIcon(location.status)}
                size={24}
                color={getMarkerColor(location.valets)}
              />
            </View>
          </Marker>
        ))}

        {/* Accuracy circle for current user */}
        {trackingStatus.currentLocation && (
          <Circle
            center={{
              latitude: trackingStatus.currentLocation.latitude,
              longitude: trackingStatus.currentLocation.longitude,
            }}
            radius={trackingStatus.currentLocation.accuracy || 50}
            strokeColor="rgba(174, 163, 109, 0.5)"
            fillColor="rgba(174, 163, 109, 0.1)"
          />
        )}
      </MapView>

      {/* Team List */}
      <View style={styles.teamList}>
        <Text style={styles.teamListTitle}>Team ({teamLocations.length})</Text>
        {teamLocations.map((location) => (
          <View key={location.valet_id} style={styles.teamMember}>
            <MaterialCommunityIcons
              name={getStatusIcon(location.status)}
              size={20}
              color={getMarkerColor(location.valets)}
            />
            <Text style={styles.memberName}>
              {location.valets?.first_name} {location.valets?.last_name}
            </Text>
            <Text style={styles.memberStatus}>{formatLastSeen(location.updated_at)}</Text>
          </View>
        ))}
      </View>

      {/* Control Buttons */}
      <View style={styles.controls}>
        <TouchableOpacity onPress={centerOnUser} style={styles.controlButton}>
          <MaterialCommunityIcons name="crosshairs-gps" size={24} color="#AEA36D" />
        </TouchableOpacity>
        <TouchableOpacity onPress={() => fitMapToTeam(teamLocations)} style={styles.controlButton}>
          <MaterialCommunityIcons name="fit-to-screen-outline" size={24} color="#AEA36D" />
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: StatusBar.currentHeight + 10,
    paddingBottom: 10,
    backgroundColor: '#000',
  },
  backButton: {
    padding: 8,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#fff',
  },
  trackingButton: {
    padding: 8,
  },
  map: {
    flex: 1,
  },
  markerContainer: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#000',
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  teamList: {
    position: 'absolute',
    bottom: 80,
    left: 16,
    right: 16,
    backgroundColor: 'rgba(0, 0, 0, 0.9)',
    borderRadius: 12,
    padding: 16,
    maxHeight: 200,
  },
  teamListTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#AEA36D',
    marginBottom: 12,
  },
  teamMember: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
  },
  memberName: {
    flex: 1,
    fontSize: 14,
    color: '#fff',
    marginLeft: 12,
  },
  memberStatus: {
    fontSize: 12,
    color: '#888',
  },
  controls: {
    position: 'absolute',
    bottom: 16,
    right: 16,
    flexDirection: 'column',
  },
  controlButton: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: 'rgba(0, 0, 0, 0.8)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
});

export default TeamMapScreen;