// 📂 Save this file into: /valet-pro/screens/gseater/GuestArrivalMapScreen.jsx

import React, {useState, useEffect, useRef} from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Switch,
  FlatList,
  Alert,
  ActivityIndicator,
  Platform,
  Dimensions,
} from 'react-native';
import MapView, {Marker, PROVIDER_GOOGLE} from 'react-native-maps';
import {Ionicons} from '../../utils/VectorIcons';
import {COLORS} from '../../constants/colors';
import * as FirebaseService from '../../services/FirebaseService';
import * as Location from 'react-native-location';
import logger from '../../utils/logger/LoggerService.js';

const {width, height} = Dimensions.get('window');
const ASPECT_RATIO = width / height;
const LATITUDE_DELTA = 0.01;
const LONGITUDE_DELTA = LATITUDE_DELTA * ASPECT_RATIO;

// Custom dark map style
const darkMapStyle = [
  {
    elementType: 'geometry',
    stylers: [
      {
        color: '#212121',
      },
    ],
  },
  {
    elementType: 'labels.icon',
    stylers: [
      {
        visibility: 'off',
      },
    ],
  },
  {
    elementType: 'labels.text.fill',
    stylers: [
      {
        color: '#757575',
      },
    ],
  },
  {
    elementType: 'labels.text.stroke',
    stylers: [
      {
        color: '#212121',
      },
    ],
  },
  {
    featureType: 'administrative',
    elementType: 'geometry',
    stylers: [
      {
        color: '#757575',
      },
    ],
  },
  {
    featureType: 'administrative.country',
    elementType: 'labels.text.fill',
    stylers: [
      {
        color: '#9e9e9e',
      },
    ],
  },
  {
    featureType: 'administrative.locality',
    elementType: 'labels.text.fill',
    stylers: [
      {
        color: '#bdbdbd',
      },
    ],
  },
  {
    featureType: 'poi',
    elementType: 'labels.text.fill',
    stylers: [
      {
        color: '#757575',
      },
    ],
  },
  {
    featureType: 'poi.park',
    elementType: 'geometry',
    stylers: [
      {
        color: '#181818',
      },
    ],
  },
  {
    featureType: 'poi.park',
    elementType: 'labels.text.fill',
    stylers: [
      {
        color: '#616161',
      },
    ],
  },
  {
    featureType: 'poi.park',
    elementType: 'labels.text.stroke',
    stylers: [
      {
        color: '#1b1b1b',
      },
    ],
  },
  {
    featureType: 'road',
    elementType: 'geometry.fill',
    stylers: [
      {
        color: '#2c2c2c',
      },
    ],
  },
  {
    featureType: 'road',
    elementType: 'labels.text.fill',
    stylers: [
      {
        color: '#8a8a8a',
      },
    ],
  },
  {
    featureType: 'road.arterial',
    elementType: 'geometry',
    stylers: [
      {
        color: '#373737',
      },
    ],
  },
  {
    featureType: 'road.highway',
    elementType: 'geometry',
    stylers: [
      {
        color: '#3c3c3c',
      },
    ],
  },
  {
    featureType: 'road.highway.controlled_access',
    elementType: 'geometry',
    stylers: [
      {
        color: '#4e4e4e',
      },
    ],
  },
  {
    featureType: 'road.local',
    elementType: 'labels.text.fill',
    stylers: [
      {
        color: '#616161',
      },
    ],
  },
  {
    featureType: 'transit',
    elementType: 'labels.text.fill',
    stylers: [
      {
        color: '#757575',
      },
    ],
  },
  {
    featureType: 'water',
    elementType: 'geometry',
    stylers: [
      {
        color: '#000000',
      },
    ],
  },
  {
    featureType: 'water',
    elementType: 'labels.text.fill',
    stylers: [
      {
        color: '#3d3d3d',
      },
    ],
  },
];

/**
 * GuestArrivalMapScreen
 * Shows a map with pins for guests who are arriving and have shared their location
 * @param {Object} props
 * @param {Object} props.route - Route object
 * @param {Object} props.navigation - Navigation object
 */
const GuestArrivalMapScreen = ({route, navigation}) => {
  const {assignmentId = 'default-assignment'} = route.params || {};
  const [mapVisible, setMapVisible] = useState(true);
  const [arrivingGuests, setArrivingGuests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [valetLocation, setValetLocation] = useState(null);
  const [region, setRegion] = useState(null);
  const [refreshing, setRefreshing] = useState(false);

  const mapRef = useRef(null);
  const locationSubscription = useRef(null);
  const arrivingGuestsListener = useRef(null);

  // Request location permissions and initialize
  useEffect(() => {
    const setupLocation = async () => {
      try {
        // Request location permissions
        const granted = await Location.requestPermission({
          ios: 'whenInUse',
          android: {
            detail: 'fine',
            rationale: {
              title: 'Location Permission',
              message:
                'ValetPro needs access to your location to show you on the map.',
              buttonPositive: 'OK',
              buttonNegative: 'Cancel',
            },
          },
        });

        if (!granted) {
          setError('Location permission denied');
          setLoading(false);
          return;
        }

        // Configure location updates
        Location.configure({
          distanceFilter: 10, // minimum distance in meters
          desiredAccuracy: {
            ios: 'best',
            android: 'highAccuracy',
          },
          // Android only
          androidProvider: 'auto',
          interval: 5000, // milliseconds
          fastestInterval: 2000, // milliseconds
          maxWaitTime: 5000, // milliseconds
        });

        // Start watching position
        locationSubscription.current = Location.subscribeToLocationUpdates(
          locations => {
            const location = locations[0];
            if (location) {
              const {latitude, longitude} = location;
              setValetLocation({latitude, longitude});

              // Set initial region if not set
              if (!region) {
                setRegion({
                  latitude,
                  longitude,
                  latitudeDelta: LATITUDE_DELTA,
                  longitudeDelta: LONGITUDE_DELTA,
                });
              }
            }
          },
          error => {
            logger.error('Location error:', error);
            setError('Failed to get location updates');
          },
          {
            interval: 5000, // milliseconds
          },
        );
      } catch (err) {
        logger.error('Error setting up location:', err);
        setError('Failed to set up location services');
        setLoading(false);
      }
    };

    setupLocation();

    // Clean up location subscription
    return () => {
      if (locationSubscription.current) {
        Location.unsubscribeFromLocationUpdates(locationSubscription.current);
      }
    };
  }, []);

  // Listen for arriving guests
  useEffect(() => {
    const setupArrivingGuestsListener = async () => {
      try {
        // Set up real-time listener for arriving guests
        arrivingGuestsListener.current =
          FirebaseService.listenForArrivingGuests(
            assignmentId,
            guests => {
              // Filter out guests with expired arrival times (more than 10 minutes old)
              const now = new Date();
              const validGuests = guests.filter(guest => {
                const arrivalTime = guest.arrivalTime?.toDate();
                if (!arrivalTime) {
                  return false;
                }

                const timeDiff = now - arrivalTime;
                const minutesDiff = timeDiff / (1000 * 60);

                return minutesDiff <= 10; // 10 minute timeout
              });

              setArrivingGuests(validGuests);
              setLoading(false);
              setRefreshing(false);
            },
            err => {
              logger.error('Error listening for arriving guests:', err);
              setError('Failed to get arriving guests');
              setLoading(false);
              setRefreshing(false);
            },
          );
      } catch (err) {
        logger.error('Error setting up arriving guests listener:', err);
        setError('Failed to set up arriving guests listener');
        setLoading(false);
        setRefreshing(false);
      }
    };

    setupArrivingGuestsListener();

    // Clean up arriving guests listener
    return () => {
      if (arrivingGuestsListener.current) {
        arrivingGuestsListener.current();
      }
    };
  }, [assignmentId]);

  // Handle refresh
  const handleRefresh = () => {
    setRefreshing(true);
    // The real-time listener will update the data automatically
  };

  // Handle map toggle
  const toggleMap = () => {
    setMapVisible(!mapVisible);
  };

  // Focus map on a specific guest
  const focusOnGuest = guest => {
    if (!mapRef.current || !guest.location) {
      return;
    }

    const {latitude, longitude} = guest.location;

    mapRef.current.animateToRegion(
      {
        latitude,
        longitude,
        latitudeDelta: LATITUDE_DELTA / 2,
        longitudeDelta: LONGITUDE_DELTA / 2,
      },
      500,
    );
  };

  // Handle guest arrival
  const handleGuestArrived = async guest => {
    try {
      await FirebaseService.markGuestArrived(guest.id);
      Alert.alert(
        'Success',
        `${guest.customerName || 'Guest'} marked as arrived`,
      );
    } catch (err) {
      logger.error('Error marking guest as arrived:', err);
      Alert.alert('Error', 'Failed to mark guest as arrived');
    }
  };

  // Calculate time since arrival notification
  const getTimeSinceArrival = arrivalTime => {
    if (!arrivalTime) {
      return 'Unknown';
    }

    const now = new Date();
    const arrival = arrivalTime.toDate();
    const timeDiff = now - arrival;
    const minutesDiff = Math.floor(timeDiff / (1000 * 60));

    if (minutesDiff < 1) {
      return 'Just now';
    }
    if (minutesDiff === 1) {
      return '1 minute ago';
    }
    return `${minutesDiff} minutes ago`;
  };

  // Render loading state
  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={COLORS.vegasGold} />
        <Text style={styles.loadingText}>Loading arrival map...</Text>
      </View>
    );
  }

  // Render error state
  if (error) {
    return (
      <View style={styles.errorContainer}>
        <Ionicons
          name="alert-circle-outline"
          size={48}
          color={COLORS.vegasGold}
        />
        <Text style={styles.errorText}>{error}</Text>
        <TouchableOpacity style={styles.retryButton} onPress={handleRefresh}>
          <Text style={styles.retryButtonText}>Retry</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.title}>Guest Arrivals</Text>
        <View style={styles.mapToggleContainer}>
          <Text style={styles.mapToggleLabel}>Map View</Text>
          <Switch
            value={mapVisible}
            onValueChange={toggleMap}
            trackColor={{false: '#767577', true: 'rgba(174, 163, 109, 0.4)'}}
            thumbColor={mapVisible ? COLORS.vegasGold : '#f4f3f4'}
            ios_backgroundColor="#3e3e3e"
          />
        </View>
      </View>

      {/* Map View */}
      {mapVisible && region && (
        <View style={styles.mapContainer}>
          <MapView
            ref={mapRef}
            style={styles.map}
            provider={PROVIDER_GOOGLE}
            initialRegion={region}
            customMapStyle={darkMapStyle}
            showsUserLocation={true}
            showsMyLocationButton={true}
            followsUserLocation={true}>
            {/* Valet Location Marker */}
            {valetLocation && (
              <Marker
                coordinate={valetLocation}
                title="Your Location"
                description="You are here">
                <View style={styles.valetMarker}>
                  <Ionicons name="person" size={16} color={COLORS.darkBg} />
                </View>
              </Marker>
            )}

            {/* Guest Arrival Markers */}
            {arrivingGuests.map(guest => {
              if (!guest.location) {
                return null;
              }

              return (
                <Marker
                  key={guest.id}
                  coordinate={guest.location}
                  title={guest.customerName || 'Guest'}
                  description={`Vehicle: ${guest.vehicleMake || ''} ${
                    guest.vehicleModel || ''
                  }`}
                  onCalloutPress={() => handleGuestArrived(guest)}>
                  <View style={styles.guestMarker}>
                    <Ionicons name="car" size={16} color={COLORS.darkBg} />
                  </View>
                </Marker>
              );
            })}
          </MapView>
        </View>
      )}

      {/* Guest List */}
      <View
        style={[styles.listContainer, !mapVisible && styles.fullHeightList]}>
        <Text style={styles.sectionTitle}>
          {arrivingGuests.length > 0
            ? `${arrivingGuests.length} Arriving Guest${
                arrivingGuests.length !== 1 ? 's' : ''
              }`
            : 'No Arriving Guests'}
        </Text>

        <FlatList
          data={arrivingGuests}
          keyExtractor={item => item.id}
          renderItem={({item}) => (
            <TouchableOpacity
              style={styles.guestCard}
              onPress={() => (item.location ? focusOnGuest(item) : null)}>
              <View style={styles.guestCardHeader}>
                <View style={styles.guestInfo}>
                  <Text style={styles.guestName}>
                    {item.customerName || 'Guest'}
                  </Text>
                  <Text style={styles.vehicleInfo}>
                    {item.vehicleMake || ''} {item.vehicleModel || ''}{' '}
                    {item.vehicleColor ? `(${item.vehicleColor})` : ''}
                  </Text>
                </View>
                <View style={styles.arrivalTimeContainer}>
                  <Ionicons
                    name="time-outline"
                    size={14}
                    color={COLORS.textSecondary}
                  />
                  <Text style={styles.arrivalTime}>
                    {getTimeSinceArrival(item.arrivalTime)}
                  </Text>
                </View>
              </View>

              <View style={styles.guestCardFooter}>
                {item.location ? (
                  <View style={styles.locationContainer}>
                    <Ionicons
                      name="location"
                      size={14}
                      color={COLORS.vegasGold}
                    />
                    <Text style={styles.locationText}>Location shared</Text>
                  </View>
                ) : (
                  <View style={styles.locationContainer}>
                    <Ionicons
                      name="location-outline"
                      size={14}
                      color={COLORS.textSecondary}
                    />
                    <Text style={styles.locationTextDisabled}>
                      No location data
                    </Text>
                  </View>
                )}

                <TouchableOpacity
                  style={styles.arrivedButton}
                  onPress={() => handleGuestArrived(item)}>
                  <Text style={styles.arrivedButtonText}>Mark Arrived</Text>
                </TouchableOpacity>
              </View>
            </TouchableOpacity>
          )}
          ListEmptyComponent={() => (
            <View style={styles.emptyContainer}>
              <Ionicons
                name="car-outline"
                size={48}
                color={COLORS.textSecondary}
              />
              <Text style={styles.emptyText}>
                No guests are currently arriving
              </Text>
            </View>
          )}
          refreshing={refreshing}
          onRefresh={handleRefresh}
          contentContainerStyle={styles.listContent}
        />
      </View>
    </View>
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
  },
  loadingText: {
    marginTop: 12,
    fontSize: 14,
    color: COLORS.textSecondary,
  },
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  errorText: {
    marginTop: 12,
    fontSize: 14,
    color: COLORS.textSecondary,
    textAlign: 'center',
    marginBottom: 20,
  },
  retryButton: {
    backgroundColor: COLORS.vegasGold,
    paddingVertical: 10,
    paddingHorizontal: 20,
    borderRadius: 8,
  },
  retryButtonText: {
    color: COLORS.darkBg,
    fontWeight: 'bold',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.1)',
  },
  title: {
    fontSize: 18,
    fontWeight: 'bold',
    color: COLORS.vegasGold,
  },
  mapToggleContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  mapToggleLabel: {
    color: COLORS.textSecondary,
    marginRight: 8,
    fontSize: 14,
  },
  mapContainer: {
    height: height * 0.4,
    width: '100%',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.1)',
  },
  map: {
    ...StyleSheet.absoluteFillObject,
  },
  valetMarker: {
    backgroundColor: '#3498DB',
    padding: 6,
    borderRadius: 20,
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  guestMarker: {
    backgroundColor: COLORS.vegasGold,
    padding: 6,
    borderRadius: 20,
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  listContainer: {
    flex: 1,
    paddingHorizontal: 16,
    paddingTop: 16,
  },
  fullHeightList: {
    paddingTop: 0,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: COLORS.textPrimary,
    marginBottom: 12,
  },
  listContent: {
    paddingBottom: 20,
  },
  guestCard: {
    backgroundColor: COLORS.cardBackground,
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
  },
  guestCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  guestInfo: {
    flex: 1,
  },
  guestName: {
    fontSize: 16,
    fontWeight: 'bold',
    color: COLORS.textPrimary,
    marginBottom: 4,
  },
  vehicleInfo: {
    fontSize: 14,
    color: COLORS.textSecondary,
  },
  arrivalTimeContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  arrivalTime: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginLeft: 4,
  },
  guestCardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  locationContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  locationText: {
    fontSize: 12,
    color: COLORS.vegasGold,
    marginLeft: 4,
  },
  locationTextDisabled: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginLeft: 4,
  },
  arrivedButton: {
    backgroundColor: COLORS.vegasGold,
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 6,
  },
  arrivedButtonText: {
    fontSize: 12,
    fontWeight: 'bold',
    color: COLORS.darkBg,
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: 40,
  },
  emptyText: {
    color: COLORS.textSecondary,
    marginTop: 12,
    textAlign: 'center',
  },
});

export default GuestArrivalMapScreen;
