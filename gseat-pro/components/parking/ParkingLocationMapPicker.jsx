/**
 * ParkingLocationMapPicker - Interactive map for selecting parking locations
 * Features pin drop, zone overlay, and coordinate-based parking spot selection
 */

import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Modal,
  Alert,
  ActivityIndicator,
  Dimensions,
} from 'react-native';
import MapView, { Marker, Polygon, PROVIDER_GOOGLE } from 'react-native-maps';
import { Ionicons } from '../../utils/VectorIcons';
import { COLORS } from '../../constants/colors';
import LocationTrackingService from '../../services/LocationTrackingService';
import ParkingLocationService from '../../services/ParkingLocationService';

const { width, height } = Dimensions.get('window');

const ParkingLocationMapPicker = ({ 
  visible, 
  onClose, 
  onLocationSelected, 
  locationId,
  initialLocation = null 
}) => {
  const [loading, setLoading] = useState(true);
  const [mapRegion, setMapRegion] = useState(null);
  const [selectedCoordinate, setSelectedCoordinate] = useState(initialLocation);
  const [parkingZones, setParkingZones] = useState([]);
  const [parkingSpots, setParkingSpots] = useState([]);
  const [currentLocation, setCurrentLocation] = useState(null);
  const [selectedZone, setSelectedZone] = useState(null);
  
  const mapRef = useRef(null);

  // Default parking lot layout (can be customized per location)
  const defaultParkingZones = [
    {
      id: 'zone-a',
      name: 'Zone A',
      color: 'rgba(174, 163, 109, 0.3)',
      coordinates: [
        { latitude: 40.7589, longitude: -73.9851 },
        { latitude: 40.7595, longitude: -73.9851 },
        { latitude: 40.7595, longitude: -73.9841 },
        { latitude: 40.7589, longitude: -73.9841 },
      ],
    },
    {
      id: 'zone-b',
      name: 'Zone B',
      color: 'rgba(52, 152, 219, 0.3)',
      coordinates: [
        { latitude: 40.7595, longitude: -73.9851 },
        { latitude: 40.7601, longitude: -73.9851 },
        { latitude: 40.7601, longitude: -73.9841 },
        { latitude: 40.7595, longitude: -73.9841 },
      ],
    },
    {
      id: 'vip-zone',
      name: 'VIP',
      color: 'rgba(231, 76, 60, 0.3)',
      coordinates: [
        { latitude: 40.7583, longitude: -73.9851 },
        { latitude: 40.7589, longitude: -73.9851 },
        { latitude: 40.7589, longitude: -73.9841 },
        { latitude: 40.7583, longitude: -73.9841 },
      ],
    },
  ];

  useEffect(() => {
    if (visible) {
      initializeMap();
    }
  }, [visible, locationId]);

  const initializeMap = async () => {
    try {
      setLoading(true);

      // Get current location
      const location = await LocationTrackingService.getCurrentLocation();
      setCurrentLocation(location);

      // Set initial map region (use location coordinates or default to NYC)
      const region = {
        latitude: location?.latitude || 40.7589,
        longitude: location?.longitude || -73.9851,
        latitudeDelta: 0.005,
        longitudeDelta: 0.005,
      };
      setMapRegion(region);

      // Load parking zones for this location
      await loadParkingZones();

      // Load existing parking spots
      await loadParkingSpots();

    } catch (error) {
      console.error('Error initializing parking map:', error);
      Alert.alert('Map Error', 'Failed to load parking map. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const loadParkingZones = async () => {
    try {
      if (locationId) {
        const layout = await ParkingLocationService.getParkingLayout(locationId);
        setParkingZones(layout.zones || defaultParkingZones);
      } else {
        setParkingZones(defaultParkingZones);
      }
    } catch (error) {
      console.error('Error loading parking zones:', error);
      setParkingZones(defaultParkingZones);
    }
  };

  const loadParkingSpots = async () => {
    try {
      if (locationId) {
        const spots = await ParkingLocationService.getNearbyParkedVehicles(locationId);
        setParkingSpots(spots);
      }
    } catch (error) {
      console.error('Error loading parking spots:', error);
      setParkingSpots([]);
    }
  };

  const handleMapPress = (event) => {
    const coordinate = event.nativeEvent.coordinate;
    setSelectedCoordinate(coordinate);

    // Determine which zone this coordinate is in
    const zone = findZoneForCoordinate(coordinate);
    setSelectedZone(zone);
  };

  const findZoneForCoordinate = (coordinate) => {
    // Simple point-in-polygon check
    for (const zone of parkingZones) {
      if (isPointInPolygon(coordinate, zone.coordinates)) {
        return zone;
      }
    }
    return null;
  };

  const isPointInPolygon = (point, polygon) => {
    let inside = false;
    for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
      if (
        polygon[i].longitude > point.longitude !== polygon[j].longitude > point.longitude &&
        point.latitude <
          ((polygon[j].latitude - polygon[i].latitude) * (point.longitude - polygon[i].longitude)) /
            (polygon[j].longitude - polygon[i].longitude) +
            polygon[i].latitude
      ) {
        inside = !inside;
      }
    }
    return inside;
  };

  const handleConfirmLocation = () => {
    if (!selectedCoordinate) {
      Alert.alert('No Location Selected', 'Please tap on the map to select a parking location.');
      return;
    }

    const locationData = {
      coordinates: selectedCoordinate,
      zone: selectedZone?.name || 'Unknown',
      zoneId: selectedZone?.id || null,
      formatted: `${selectedZone?.name || 'Zone'} - Pin Drop`,
      latitude: selectedCoordinate.latitude,
      longitude: selectedCoordinate.longitude,
      timestamp: new Date().toISOString(),
    };

    onLocationSelected(locationData);
    onClose();
  };

  const centerOnCurrentLocation = async () => {
    try {
      const location = await LocationTrackingService.getCurrentLocation();
      if (location && mapRef.current) {
        mapRef.current.animateToRegion({
          latitude: location.latitude,
          longitude: location.longitude,
          latitudeDelta: 0.005,
          longitudeDelta: 0.005,
        }, 1000);
      }
    } catch (error) {
      Alert.alert('Location Error', 'Unable to get your current location.');
    }
  };

  if (!visible) return null;

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent={false}
      onRequestClose={onClose}
    >
      <View style={styles.container}>
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity onPress={onClose} style={styles.closeButton}>
            <Ionicons name="close" size={24} color={COLORS.text} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Select Parking Location</Text>
          <TouchableOpacity 
            onPress={handleConfirmLocation}
            style={[
              styles.confirmButton,
              !selectedCoordinate && styles.disabledButton
            ]}
            disabled={!selectedCoordinate}
          >
            <Text style={styles.confirmButtonText}>Confirm</Text>
          </TouchableOpacity>
        </View>

        {/* Map */}
        {loading ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color={COLORS.vegasGold} />
            <Text style={styles.loadingText}>Loading parking map...</Text>
          </View>
        ) : (
          <MapView
            ref={mapRef}
            style={styles.map}
            provider={PROVIDER_GOOGLE}
            initialRegion={mapRegion}
            onPress={handleMapPress}
            showsUserLocation={true}
            showsMyLocationButton={false}
            showsCompass={true}
          >
            {/* Parking Zones */}
            {parkingZones.map((zone) => (
              <Polygon
                key={zone.id}
                coordinates={zone.coordinates}
                fillColor={zone.color}
                strokeColor={zone.color.replace('0.3', '0.8')}
                strokeWidth={2}
              />
            ))}

            {/* Zone Labels */}
            {parkingZones.map((zone) => {
              const centerLat = zone.coordinates.reduce((sum, coord) => sum + coord.latitude, 0) / zone.coordinates.length;
              const centerLng = zone.coordinates.reduce((sum, coord) => sum + coord.longitude, 0) / zone.coordinates.length;
              
              return (
                <Marker
                  key={`${zone.id}-label`}
                  coordinate={{ latitude: centerLat, longitude: centerLng }}
                  anchor={{ x: 0.5, y: 0.5 }}
                >
                  <View style={styles.zoneLabel}>
                    <Text style={styles.zoneLabelText}>{zone.name}</Text>
                  </View>
                </Marker>
              );
            })}

            {/* Selected Location Pin */}
            {selectedCoordinate && (
              <Marker
                coordinate={selectedCoordinate}
                draggable={true}
                onDragEnd={(e) => setSelectedCoordinate(e.nativeEvent.coordinate)}
              >
                <View style={styles.selectedPin}>
                  <Ionicons name="location" size={30} color={COLORS.vegasGold} />
                </View>
              </Marker>
            )}

            {/* Existing Parked Vehicles */}
            {parkingSpots.map((spot) => (
              <Marker
                key={spot.id}
                coordinate={spot.coordinates}
                title={`${spot.vehicleMake} ${spot.vehicleModel}`}
                description={`Parked by ${spot.valetName}`}
              >
                <View style={styles.occupiedSpot}>
                  <Ionicons name="car" size={20} color={COLORS.text} />
                </View>
              </Marker>
            ))}
          </MapView>
        )}

        {/* Controls */}
        <View style={styles.controls}>
          <TouchableOpacity
            style={styles.controlButton}
            onPress={centerOnCurrentLocation}
          >
            <Ionicons name="locate" size={24} color={COLORS.vegasGold} />
          </TouchableOpacity>
        </View>

        {/* Selected Zone Info */}
        {selectedZone && (
          <View style={styles.zoneInfo}>
            <Text style={styles.zoneInfoText}>
              Selected: {selectedZone.name}
            </Text>
          </View>
        )}

        {/* Instructions */}
        <View style={styles.instructions}>
          <Text style={styles.instructionsText}>
            Tap on the map to select a parking location. Drag the pin to adjust.
          </Text>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 50,
    paddingBottom: 15,
    backgroundColor: COLORS.background,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  closeButton: {
    padding: 5,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: COLORS.text,
  },
  confirmButton: {
    backgroundColor: COLORS.vegasGold,
    paddingHorizontal: 15,
    paddingVertical: 8,
    borderRadius: 6,
  },
  disabledButton: {
    opacity: 0.5,
  },
  confirmButtonText: {
    color: COLORS.darkBg,
    fontWeight: 'bold',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    marginTop: 10,
    color: COLORS.textSecondary,
  },
  map: {
    flex: 1,
  },
  controls: {
    position: 'absolute',
    right: 20,
    bottom: 100,
  },
  controlButton: {
    backgroundColor: COLORS.background,
    padding: 12,
    borderRadius: 25,
    marginBottom: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
    elevation: 5,
  },
  zoneLabel: {
    backgroundColor: 'rgba(0,0,0,0.7)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 4,
  },
  zoneLabelText: {
    color: 'white',
    fontSize: 12,
    fontWeight: 'bold',
  },
  selectedPin: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  occupiedSpot: {
    backgroundColor: COLORS.error,
    padding: 5,
    borderRadius: 15,
  },
  zoneInfo: {
    position: 'absolute',
    top: 120,
    left: 20,
    right: 20,
    backgroundColor: COLORS.vegasGold,
    padding: 10,
    borderRadius: 8,
  },
  zoneInfoText: {
    color: COLORS.darkBg,
    fontWeight: 'bold',
    textAlign: 'center',
  },
  instructions: {
    position: 'absolute',
    bottom: 20,
    left: 20,
    right: 20,
    backgroundColor: 'rgba(0,0,0,0.8)',
    padding: 15,
    borderRadius: 8,
  },
  instructionsText: {
    color: 'white',
    textAlign: 'center',
    fontSize: 14,
  },
});

export default ParkingLocationMapPicker;
