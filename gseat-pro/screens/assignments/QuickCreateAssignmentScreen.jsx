import React, { useState, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  Alert,
  TextInput,
  Image,
  FlatList,
  Dimensions,
  Platform,
  PermissionsAndroid,
} from 'react-native';
import Geolocation from '@react-native-community/geolocation';
import MapView, { Marker, PROVIDER_GOOGLE } from 'react-native-maps';
import { Ionicons } from '../../utils/VectorIcons';
import { COLORS } from '../../constants/colors';
import { supabase } from '../../utils/supabase';
import logger from '../../utils/logger/LoggerService.js';
import LocationAccessService from '../../services/LocationAccessService';
import UnifiedAuthService from '../../services/UnifiedAuthService';
import { useAuth } from '../../contexts/AuthContext';

const { width } = Dimensions.get('window');

/**
 * FieldAssignmentCreateScreen - Self-assign field assignments
 *
 * For emergency/last-minute coverage when valets aren't pre-scheduled
 * Focuses on vicinity-based location selection with enhanced map interaction
 */
const QuickCreateAssignmentScreen = ({ navigation }) => {
  const { testBypass, user: authUser } = useAuth(); // Get auth functions
  const [locations, setLocations] = useState([]);
  const [allLocations, setAllLocations] = useState([]);
  const [selectedLocation, setSelectedLocation] = useState('');
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [currentUser, setCurrentUser] = useState(null);
  const [hasOverrideAccess, setHasOverrideAccess] = useState(false);
  const [canOverride, setCanOverride] = useState(false);
  const [showOverrideWarning, setShowOverrideWarning] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [showDropdown, setShowDropdown] = useState(false);
  const [locationStats, setLocationStats] = useState(null);
  const [loadingStats, setLoadingStats] = useState(false);
  const [currentTime, setCurrentTime] = useState(new Date());
  const [userLocation, setUserLocation] = useState(null);
  const [selectedPosition, setSelectedPosition] = useState(null);
  const [availablePositions, setAvailablePositions] = useState([]);
  const [showLocationPicker, setShowLocationPicker] = useState(false);
  const [searchRadius, setSearchRadius] = useState(100); // Start with 100km, expand if needed
  const [nearbyLocations, setNearbyLocations] = useState([]);
  const [showMap, setShowMap] = useState(false); // Map collapsed by default
  const [mapRegion, setMapRegion] = useState({
    latitude: 40.6026,
    longitude: -75.4721,
    latitudeDelta: 0.1,
    longitudeDelta: 0.1,
  }); // Default to Allentown area

  useEffect(() => {
    loadData();
    getUserLocation();
  }, []);

  // Update current time every second
  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(new Date());
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  // Load stats when location is selected
  useEffect(() => {
    if (selectedLocation) {
      loadLocationStats(selectedLocation);
      loadAvailablePositions(selectedLocation);
    }
  }, [selectedLocation]);

  // Auto-select closest location when user location and locations are loaded
  useEffect(() => {
    if (userLocation && locations.length > 0 && !selectedLocation) {
      // Try progressively larger radii to find nearby locations
      let foundLocations = [];
      let currentRadius = searchRadius;

      // Try current radius first
      foundLocations = getNearbyLocations(userLocation, locations, currentRadius);

      // If no locations found, expand search radius progressively
      if (foundLocations.length === 0) {
        const radii = [150, 200, 300, 500]; // Progressive expansion
        for (const radius of radii) {
          foundLocations = getNearbyLocations(userLocation, locations, radius);
          if (foundLocations.length > 0) {
            setSearchRadius(radius);
            logger.info(`📍 Expanded search radius to ${radius}km to find locations`);
            break;
          }
        }
      }

      setNearbyLocations(foundLocations);

      if (foundLocations.length > 0) {
        const closest = findClosestLocation(userLocation, foundLocations);
        if (closest) {
          setSelectedLocation(closest.id);
          handleLocationChange(closest.id);
          logger.info(`🎯 Auto-selected closest location within ${searchRadius}km`);
        }
      } else {
        logger.warn('⚠️ No locations found even with expanded search radius');
        // Show all locations if none found nearby
        setNearbyLocations(locations);
      }
    } else if (!userLocation && locations.length > 0 && !selectedLocation) {
      // No user location, show all locations
      setNearbyLocations(locations);
      setSelectedLocation(locations[0].id);
      handleLocationChange(locations[0].id);
    }
  }, [userLocation, locations]);

  // Calculate distance between two coordinates (Haversine formula)
  const calculateDistance = (coord1, coord2) => {
    const R = 6371; // Earth's radius in km
    const dLat = (coord2.latitude - coord1.latitude) * Math.PI / 180;
    const dLon = (coord2.longitude - coord1.longitude) * Math.PI / 180;
    const a =
      Math.sin(dLat/2) * Math.sin(dLat/2) +
      Math.cos(coord1.latitude * Math.PI / 180) * Math.cos(coord2.latitude * Math.PI / 180) *
      Math.sin(dLon/2) * Math.sin(dLon/2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
    return R * c; // Distance in km
  };

  // Memoize sorted locations to prevent recalculation on every render
  // MUST be before any early returns to comply with Rules of Hooks
  const sortedNearbyLocations = useMemo(() => {
    // Return empty array if still loading
    if (loading) return [];

    // Debug: Check state at calculation time
    logger.debug('🔍 useMemo sorting - userLocation:', userLocation ? 'SET' : 'NULL',
                 'nearbyLocations:', nearbyLocations.length,
                 'locations:', locations.length);

    const sortedData = nearbyLocations.length > 0 ?
      nearbyLocations
        .map((location, idx) => {
          const hasCoords = location.latitude && location.longitude;
          if (idx === 0) {
            logger.debug('🔍 First location:', location.display_name || location.location_name,
                         'hasCoords:', hasCoords,
                         'lat:', location.latitude, 'lng:', location.longitude);
          }
          return {
            ...location,
            distance: userLocation && hasCoords ?
              calculateDistance(userLocation, {
                latitude: parseFloat(location.latitude),
                longitude: parseFloat(location.longitude),
              }) : null
          };
        })
        .sort((a, b) => (a.distance || 999999) - (b.distance || 999999))
        .slice(0, 5) // Show top 5 closest
      : locations.slice(0, 5);

    // Debug: Log sorted locations (only when data changes)
    if (sortedData.length > 0) {
      logger.debug('🗺️ Sorted locations (top 5):', sortedData.map(l => ({
        name: l.display_name || l.location_name,
        distance: l.distance ? `${(l.distance / 1.6).toFixed(1)}mi` : 'unknown'
      })));
    }

    return sortedData;
  }, [nearbyLocations, userLocation, locations, loading]);

  const loadData = async () => {
    try {
      // Get current user
      const { data: { user } } = await supabase.auth.getUser();
      setCurrentUser(user);

      if (!user) {
        Alert.alert(
          'Authentication Required',
          'You need to be logged in to create assignments. Use the dev login (long-press ODV logo) to continue.',
          [
            {
              text: 'OK',
              onPress: () => navigation.goBack(),
            },
          ]
        );
        return;
      }

      console.log('🔍 Loading badge-aware locations...');

      // Get user's valet profile
      const { data: valetProfile, error: valetError } = await supabase
        .from('valets')
        .select('id, name, is_active')
        .eq('auth_user_id', user.id)
        .single();

      if (valetError || !valetProfile) {
        Alert.alert(
          'Valet Profile Not Found',
          'You need a valet profile to create assignments. Please contact support.',
          [
            {
              text: 'Go Back',
              onPress: () => navigation.goBack(),
            },
          ]
        );
        return;
      }

      if (!valetProfile.is_active) {
        Alert.alert(
          'Account Inactive',
          'Your valet account is inactive. Please contact support.',
          [
            {
              text: 'Go Back',
              onPress: () => navigation.goBack(),
            },
          ]
        );
        return;
      }

      // Load locations with badge-aware filtering
      console.log('🔍 Loading locations for valet:', valetProfile.id);

      // Debug: Check user's badges first
      const { data: debugBadges } = await supabase
        .from('badge_assignments')
        .select(`
          badge_type,
          assignment_context,
          is_active,
          badge_definitions!inner(
            requirements,
            metadata
          )
        `)
        .eq('valet_id', valetProfile.id)
        .eq('is_active', true);

      console.log('🏷️ User badges:', debugBadges);

      const locationAccess = await LocationAccessService.getAccessibleLocations(
        valetProfile.id,
        { includeOverride: true }
      );

      console.log('📍 Location access result:', {
        authorizedCount: locationAccess.authorizedLocations?.length || 0,
        totalCount: locationAccess.allLocations?.length || 0,
        hasOverrideAccess: locationAccess.hasOverrideAccess,
        canOverride: locationAccess.canOverride,
        authorizedLocations: locationAccess.authorizedLocations?.map(l => l.location_name),
        allLocations: locationAccess.allLocations?.map(l => l.location_name)
      });

      if (locationAccess.error) {
        throw new Error(locationAccess.error);
      }

      // Set state - TEMPORARILY show all locations for debugging
      const locationsToShow = locationAccess.allLocations || locationAccess.authorizedLocations || [];
      setLocations(locationsToShow);
      setAllLocations(locationAccess.allLocations || []);
      setHasOverrideAccess(locationAccess.hasOverrideAccess);
      setCanOverride(locationAccess.canOverride);

      // Debug: Check if Renaissance is in the lists
      const allLocs = locationAccess.allLocations || [];
      const authLocs = locationAccess.authorizedLocations || [];

      const renaissanceInAll = allLocs.find(loc =>
        loc.location_name?.toLowerCase().includes('renaissance')
      );
      const renaissanceInAuth = authLocs.find(loc =>
        loc.location_name?.toLowerCase().includes('renaissance')
      );

      logger.info('🏨 Renaissance check:', {
        inAllLocations: !!renaissanceInAll,
        inAuthorizedLocations: !!renaissanceInAuth,
        totalAll: allLocs.length,
        totalAuth: authLocs.length
      });

      // Renaissance location check completed (debug info in logs)

      // Set default selection
      if (locationAccess.authorizedLocations?.length > 0) {
        setSelectedLocation(locationAccess.authorizedLocations[0].id);
      } else if (locationAccess.allLocations?.length > 0 && locationAccess.canOverride) {
        setSelectedLocation(locationAccess.allLocations[0].id);
        setShowOverrideWarning(true);
      }

    } catch (error) {
      logger.error('Error loading locations:', error);
      console.log('🚨 Location loading error details:', {
        message: error.message,
        details: error.details,
        hint: error.hint,
        code: error.code
      });
      Alert.alert('Error', `Failed to load locations: ${error.message}`);
    } finally {
      setLoading(false);
    }
  };

  // Get user's current location
  const getUserLocation = async () => {
    try {
      // Request location permission for Android
      if (Platform.OS === 'android') {
        const granted = await PermissionsAndroid.request(
          PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
          {
            title: 'Location Permission',
            message: 'This app needs access to your location to auto-select the nearest location.',
            buttonNeutral: 'Ask Me Later',
            buttonNegative: 'Cancel',
            buttonPositive: 'OK',
          }
        );
        if (granted !== PermissionsAndroid.RESULTS.GRANTED) {
          Alert.alert('Permission Denied', 'Location permission is required to auto-select nearest location');
          return;
        }
      }

      Geolocation.getCurrentPosition(
        (position) => {
          const userCoords = {
            latitude: position.coords.latitude,
            longitude: position.coords.longitude,
          };

          setUserLocation(userCoords);
          setMapRegion({
            ...userCoords,
            latitudeDelta: 0.05,
            longitudeDelta: 0.05,
          });

          logger.info('📍 User location obtained:', userCoords);

          // GPS success - location obtained
        },
        (error) => {
          logger.error('Error getting user location:', error);

          // GPS failed - using fallback location

          // Set default region to Allentown area for testing
          setMapRegion({
            latitude: 40.6026,
            longitude: -75.4721,
            latitudeDelta: 0.1,
            longitudeDelta: 0.1,
          });
        },
        { enableHighAccuracy: false, timeout: 30000, maximumAge: 60000 }
      );
    } catch (error) {
      logger.error('Error requesting location permission:', error);
      // Set default region (fallback)
      setMapRegion({
        latitude: 37.7749,
        longitude: -122.4194,
        latitudeDelta: 0.1,
        longitudeDelta: 0.1,
      });
    }
  };

  // Filter locations by proximity (only show nearby locations)
  const getNearbyLocations = (userCoords, locationList, maxDistanceKm = 50) => {
    if (!userCoords) return locationList; // Show all if no user location

    return locationList.filter(location => {
      if (!location.latitude || !location.longitude) return false;

      const distance = calculateDistance(userCoords, {
        latitude: parseFloat(location.latitude),
        longitude: parseFloat(location.longitude),
      });

      return distance <= maxDistanceKm;
    });
  };

  // Find closest location to user
  const findClosestLocation = (userCoords, locationList) => {
    if (!userCoords || !locationList.length) return null;

    let closestLocation = null;
    let minDistance = Infinity;

    locationList.forEach(location => {
      if (location.latitude && location.longitude) {
        const distance = calculateDistance(userCoords, {
          latitude: parseFloat(location.latitude),
          longitude: parseFloat(location.longitude),
        });

        if (distance < minDistance) {
          minDistance = distance;
          closestLocation = location;
        }
      }
    });

    logger.info('📍 Closest location:', { location: closestLocation?.location_name, distance: (minDistance / 1.6).toFixed(2) + ' mi' });
    return closestLocation;
  };

  // Load available positions (products) for selected location
  const loadAvailablePositions = async (locationId) => {
    try {
      if (!currentUser) {
        logger.debug('No current user, skipping position load');
        return;
      }

      // Get products/positions for this location based on user's badges
      const { data: valetProfile } = await supabase
        .from('valets')
        .select('id')
        .eq('auth_user_id', currentUser.id)
        .single();

      if (!valetProfile) {
        logger.debug('No valet profile found');
        return;
      }

      // Get user's badges to determine available positions
      const { data: userBadges, error: badgesError } = await supabase
        .from('badge_assignments')
        .select(`
          badge_type,
          assignment_context,
          badge_definitions!inner(
            requirements,
            metadata
          )
        `)
        .eq('valet_id', valetProfile.id)
        .eq('is_active', true);

      if (badgesError) {
        logger.error('Error loading badges:', badgesError);
      }

      // Get location's client_id first
      const { data: locationData } = await supabase
        .from('locations')
        .select('client_id')
        .eq('id', locationId)
        .single();

      if (!locationData?.client_id) {
        logger.warn('No client_id found for location:', locationId);
        setAvailablePositions([]);
        return;
      }

      // Get products/positions for this client (products use clientId, not location_id)
      const { data: products, error: productsError } = await supabase
        .from('products')
        .select('*')
        .eq('clientId', locationData.client_id)
        .eq('active', true)
        .order('name');

      if (productsError) {
        logger.error('Error loading products:', productsError);
        setAvailablePositions([]);
        return;
      }

      // Filter positions based on badges (if product requires specific badge)
      const availableProducts = products?.filter(product => {
        // If product has no badge requirement, it's available to all
        if (!product.required_badge) return true;

        // Check if user has the required badge
        return userBadges?.some(badge =>
          badge.badge_type === product.required_badge ||
          badge.assignment_context?.position === product.required_badge
        );
      }) || [];

      setAvailablePositions(availableProducts);

      // Auto-select first available position
      if (availableProducts.length > 0 && !selectedPosition) {
        setSelectedPosition(availableProducts[0].id);
      }

      logger.info(`📋 Loaded ${availableProducts.length} available positions for location`);

    } catch (error) {
      logger.error('Error loading available positions:', error);
      setAvailablePositions([]);
    }
  };

  // Load location stats (current workers, car counts)
  const loadLocationStats = async (locationId) => {
    setLoadingStats(true);
    try {
      // Get current date for today's assignments
      const today = new Date().toISOString().split('T')[0];

      // Get active valets at this location
      const { data: activeAssignments, error: assignmentsError } = await supabase
        .from('assignments')
        .select(`
          id,
          valet_id,
          status,
          valets!inner (
            id,
            name,
            avatar_url
          )
        `)
        .eq('location_id', locationId)
        .eq('date', today)
        .in('status', ['accepted', 'checked_in', 'active'])
        .order('created_at', { ascending: false });

      if (assignmentsError) throw assignmentsError;

      // Get car counts by status at this location (tickets use created_at, not date)
      const startOfDay = new Date(today + 'T00:00:00');
      const endOfDay = new Date(today + 'T23:59:59');

      const { data: carCounts, error: carsError } = await supabase
        .from('tickets')
        .select('status')
        .eq('location_id', locationId)
        .gte('created_at', startOfDay.toISOString())
        .lte('created_at', endOfDay.toISOString())
        .not('status', 'in', '(completed,cancelled)');

      if (carsError) throw carsError;

      // Count cars by status
      const counts = {
        parked: carCounts?.filter(t => t.status === 'parked').length || 0,
        requested: carCounts?.filter(t => t.status === 'requested').length || 0,
        ready: carCounts?.filter(t => t.status === 'ready').length || 0,
        intake: carCounts?.filter(t => t.status === 'intake').length || 0,
      };

      setLocationStats({
        activeValets: activeAssignments || [],
        carCounts: counts,
        totalCars: carCounts?.length || 0
      });

    } catch (error) {
      logger.error('Error loading location stats:', error);
      setLocationStats(null);
    } finally {
      setLoadingStats(false);
    }
  };

  // Handle location selection change
  const handleLocationChange = (locationId) => {
    setSelectedLocation(locationId);

    // Check if this location requires override
    const isAuthorized = locations.some(loc => loc.id === locationId);
    setShowOverrideWarning(!isAuthorized && canOverride);
  };

  const handleCreateAssignment = async () => {
    if (!selectedLocation) {
      Alert.alert('Required', 'Please select a location');
      return;
    }

    // Check if this requires override approval
    const isAuthorized = locations.some(loc => loc.id === selectedLocation);
    const requiresOverride = !isAuthorized && !hasOverrideAccess;

    if (requiresOverride && !canOverride) {
      Alert.alert(
        'Access Denied',
        'You do not have badge access to this location and cannot override.',
        [{ text: 'OK' }]
      );
      return;
    }

    // Show override confirmation if needed
    if (requiresOverride && canOverride) {
      Alert.alert(
        'Override Required',
        'You do not have badge access to this location. Creating this assignment will require manager approval.',
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Create with Override',
            style: 'destructive',
            onPress: () => createAssignmentWithOverride(true)
          }
        ]
      );
      return;
    }

    // Normal creation
    createAssignmentWithOverride(false);
  };

  const createAssignmentWithOverride = async (isOverride) => {
    setCreating(true);
    try {
      // Check if user is still authenticated - get fresh user from auth service
      const authUser = UnifiedAuthService.getCurrentUser();
      const userId = authUser?.firebaseUser?.uid || authUser?.user?.id || currentUser?.id;

      if (!userId) {
        Alert.alert(
          'Authentication Required',
          'You need to be logged in to create assignments.',
          [
            {
              text: 'Go Back',
              onPress: () => navigation.goBack(),
            },
          ]
        );
        setCreating(false);
        return;
      }

      // Get valet record for current user
      const { data: valet, error: valetError } = await supabase
        .from('valets')
        .select('id')
        .eq('auth_user_id', userId)
        .single();

      if (valetError || !valet) {
        Alert.alert(
          'Valet Profile Not Found',
          'Unable to find your valet profile. Please contact support.',
          [
            {
              text: 'Go Back',
              onPress: () => navigation.goBack(),
            },
          ]
        );
        setCreating(false);
        return;
      }

      // Check if already checked in at this location (RULE: Can't be at same location twice)
      const { data: existingAtLocation, error: existingError } = await supabase
        .from('assignments')
        .select('id, location_id')
        .eq('valet_id', valet.id)
        .eq('location_id', selectedLocation)
        .eq('status', 'active')
        .maybeSingle();

      if (existingError) {
        logger.error('Error checking existing assignments:', existingError);
      }

      if (existingAtLocation) {
        const selectedLoc = allLocations.find(loc => loc.id === selectedLocation) ||
                            locations.find(loc => loc.id === selectedLocation);
        Alert.alert(
          'Already Checked In',
          `You are already checked in at ${selectedLoc?.display_name || selectedLoc?.location_name}. You cannot check into the same location twice.\n\nYou can be at multiple different locations, but not the same one twice.`,
          [{text: 'OK'}]
        );
        setCreating(false);
        return;
      }

      // Get location details to get client_id
      const { data: location, error: locationError } = await supabase
        .from('locations')
        .select('client_id')
        .eq('id', selectedLocation)
        .single();

      if (locationError) throw locationError;

      // Create assignment (self-assigned, starts now)
      const now = new Date();
      const assignmentData = {
        location_id: selectedLocation,
        client_id: location.client_id,
        valet_id: valet.id, // Add valet_id for self-assignment
        product_id: selectedPosition, // Selected position/product
        status: isOverride ? 'pending_approval' : 'in_progress', // Auto check-in since they passed proximity check (on-premise)
        service_type: 'paid_valet',
        date: now.toISOString().split('T')[0], // Just the date part
        start_time: now.toTimeString().split(' ')[0], // Just the time part (HH:MM:SS)
        check_in_time: now.toISOString(), // Set check-in time since we're checking in immediately
        checked_in_at: now.toISOString(), // Also set this for legacy support
        created_by: userId, // Use the auth user ID we verified earlier
        created_at: now.toISOString(),
        // Note: Override approval is handled via status='pending_approval'
        notes: isOverride ? 'Location access override - requires approval' : null
      };

      const { data: assignment, error: assignmentError } = await supabase
        .from('assignments')
        .insert(assignmentData)
        .select()
        .single();

      if (assignmentError) throw assignmentError;

      logger.info('✅ Last-minute assignment created:', assignment.id);

      // Get location info for the assignment
      const selectedLoc = allLocations.find(loc => loc.id === selectedLocation) ||
                          locations.find(loc => loc.id === selectedLocation);

      if (isOverride) {
        Alert.alert(
          'Assignment Created - Pending Approval',
          `Your assignment at ${selectedLoc?.display_name || selectedLoc?.location_name} has been created but requires manager approval due to location access override.`,
          [
            {
              text: 'View Dashboard',
              onPress: () => navigation.navigate('HomeScreen'),
            },
          ]
        );
      } else {
        // Play Mario power-up sound
        try {
          const soundService = require('../../services/voice/AudioService').default;
          if (soundService && soundService.playSound) {
            soundService.playSound('success').catch(err => {
              logger.debug('Could not play success sound:', err);
            });
          }
        } catch (e) {
          logger.debug('Audio service not available for success sound');
        }

        Alert.alert(
          '🎉 Assignment Created!',
          `You are now checked in at ${selectedLoc?.display_name || selectedLoc?.location_name}\n\nReady to GSEAT?`,
          [
            {
              text: 'Go to GSeat',
              style: 'default',
              onPress: () => {
                // Navigate to TicketList (GSeat mode) for this location
                // The ServiceContext will handle Real Rap channel connection
                navigation.navigate('Gseater', {
                  locationId: selectedLocation,
                  assignmentId: assignment.id,
                });
              },
            },
            {
              text: 'Dashboard',
              style: 'default',
              onPress: () => navigation.navigate('HomeScreen'),
            },
          ]
        );
      }
    } catch (error) {
      logger.error('Error creating assignment:', error);
      Alert.alert('Error', 'Failed to create assignment: ' + error.message);
    } finally {
      setCreating(false);
    }
  };

  if (loading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color={COLORS.vegasGold} />
        <Text style={styles.loadingText}>Loading locations...</Text>
      </View>
    );
  }

  const selectedLocationData = locations.find(loc => loc.id === selectedLocation) ||
                               allLocations.find(loc => loc.id === selectedLocation);

  return (
    <View style={styles.container}>
      {/* Enhanced Header */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => navigation.goBack()}
        >
          <Ionicons name="arrow-back" size={24} color={COLORS.text} />
        </TouchableOpacity>

        <View style={styles.headerCenter}>
          <Text style={styles.headerTitle}>Create Assignment</Text>
          <Text style={styles.headerSubtitle}>Self-assign field coverage</Text>
        </View>

        <View style={styles.headerRight}>
          <Image
            source={require('../../assets/images/odv-logo.png')}
            style={styles.odvLogoSmall}
            resizeMode="contain"
          />
        </View>
      </View>

      <ScrollView style={styles.content}>
        {/* Quick Info Section */}
        <View style={styles.infoSection}>
          <View style={styles.infoCard}>
            <Ionicons name="flash" size={20} color={COLORS.vegasGold} />
            <View style={styles.infoContent}>
              <Text style={styles.infoTitle}>Quick Field Assignment</Text>
              <Text style={styles.infoText}>
                Create an immediate assignment for emergency or last-minute coverage
              </Text>
            </View>
          </View>
        </View>

        {/* Map Toggle Button */}
        <TouchableOpacity
          style={styles.mapToggleButton}
          onPress={() => setShowMap(!showMap)}>
          <Ionicons
            name={showMap ? "map" : "map-outline"}
            size={20}
            color={COLORS.vegasGold}
          />
          <Text style={styles.mapToggleText}>
            {showMap ? "Hide Map" : "Show Map"}
          </Text>
          <Ionicons
            name={showMap ? "chevron-up" : "chevron-down"}
            size={16}
            color={COLORS.textSecondary}
          />
        </TouchableOpacity>

        {/* Map Section - collapsed by default */}
        {showMap && mapRegion && (
          <View style={styles.mapSection}>
            {userLocation && (
              <View style={styles.mapInfoBanner}>
                <Ionicons name="information-circle" size={16} color={COLORS.vegasGold} />
                <Text style={styles.mapInfoText}>
                  Showing {nearbyLocations.length} locations within {searchRadius}km of your location
                </Text>
                {nearbyLocations.length === 0 && (
                  <TouchableOpacity
                    style={styles.expandSearchButton}
                    onPress={() => {
                      setSearchRadius(500);
                      setNearbyLocations(locations);
                    }}>
                    <Text style={styles.expandSearchText}>Show All Locations</Text>
                  </TouchableOpacity>
                )}
              </View>
            )}
            <View style={styles.mapContainer}>
              <MapView
                provider={PROVIDER_GOOGLE}
                style={styles.map}
                region={mapRegion}
                onRegionChangeComplete={setMapRegion}
                showsUserLocation={true}
                showsMyLocationButton={true}
                showsCompass={true}
                showsScale={true}
                mapType="standard"
                loadingEnabled={true}
                loadingIndicatorColor={COLORS.vegasGold}
                loadingBackgroundColor={COLORS.darkBg}>

              {/* User location marker */}
              {userLocation && (
                <Marker
                  coordinate={userLocation}
                  title="You are here"
                  pinColor={COLORS.vegasGold}>
                  <View style={styles.userMarker}>
                    <Ionicons name="person" size={20} color="#fff" />
                  </View>
                </Marker>
              )}

              {/* Location markers - show nearby locations with distance info */}
              {nearbyLocations.map(location => {
                if (!location.latitude || !location.longitude) return null;

                const distance = userLocation ?
                  calculateDistance(userLocation, {
                    latitude: parseFloat(location.latitude),
                    longitude: parseFloat(location.longitude),
                  }) : null;

                return (
                  <Marker
                    key={location.id}
                    coordinate={{
                      latitude: parseFloat(location.latitude),
                      longitude: parseFloat(location.longitude),
                    }}
                    title={location.display_name || location.location_name}
                    description={`${location.street_address}${distance ? ` • ${distance.toFixed(1)}km away` : ''}`}
                    pinColor={selectedLocation === location.id ? COLORS.vegasGold : '#666'}
                    onPress={() => {
                      setSelectedLocation(location.id);
                      handleLocationChange(location.id);
                      // Center map on selected location
                      setMapRegion({
                        latitude: parseFloat(location.latitude),
                        longitude: parseFloat(location.longitude),
                        latitudeDelta: 0.02,
                        longitudeDelta: 0.02,
                      });
                    }}
                  />
                );
              })}
            </MapView>
            </View>
          </View>
        )}

        {/* Nearby Locations Header */}
        <View style={styles.locationsHeader}>
          <Ionicons name="location" size={20} color={COLORS.vegasGold} />
          <Text style={styles.locationsHeaderText}>
            {userLocation
              ? `Nearby Locations (${nearbyLocations.length})`
              : 'Available Locations'}
          </Text>
        </View>

        {/* Inline Location List - Top 10 Closest */}
        <FlatList
          data={nearbyLocations.length > 0 ?
            nearbyLocations
              .map(location => ({
                ...location,
                distance: userLocation && location.latitude && location.longitude ?
                  calculateDistance(userLocation, {
                    latitude: parseFloat(location.latitude),
                    longitude: parseFloat(location.longitude),
                  }) : null
              }))
              .sort((a, b) => (a.distance || 0) - (b.distance || 0))
              .slice(0, 10) // Show top 10 closest
            : locations.slice(0, 10)
          }
          keyExtractor={(item) => item.id}
          style={styles.inlineLocationList}
          contentContainerStyle={styles.inlineLocationListContent}
          scrollEnabled={true}
          nestedScrollEnabled={true}
          showsVerticalScrollIndicator={true}
          renderItem={({ item }) => (
            <TouchableOpacity
              style={[
                styles.inlineLocationCard,
                selectedLocation === item.id && styles.inlineLocationCardSelected
              ]}
              onPress={() => {
                setSelectedLocation(item.id);
                handleLocationChange(item.id);
              }}>
              <View style={styles.inlineLocationHeader}>
                <Ionicons
                  name="location-sharp"
                  size={24}
                  color={selectedLocation === item.id ? COLORS.darkBg : COLORS.vegasGold}
                />
                <Text style={[
                  styles.inlineLocationName,
                  selectedLocation === item.id && styles.inlineLocationNameSelected
                ]}>
                  {item.display_name || item.location_name}
                </Text>
              </View>
              <Text style={[
                styles.inlineLocationAddress,
                selectedLocation === item.id && styles.inlineLocationAddressSelected
              ]}>
                {item.street_address || `${item.city}, ${item.state}`}
              </Text>
              {/* Show distance if available */}
              {item.distance && item.distance !== Infinity && (
                <Text style={[
                  styles.inlineLocationDistance,
                  selectedLocation === item.id && styles.inlineLocationDistanceSelected
                ]}>
                  📍 {item.distance.toFixed(1)} km away
                </Text>
              )}
            </TouchableOpacity>
          )}
        />

        {/* Show All Locations Button */}
        {nearbyLocations.length > 10 && (
          <TouchableOpacity
            style={styles.showAllButton}
            onPress={() => setShowLocationPicker(true)}>
            <Text style={styles.showAllButtonText}>
              Show All {nearbyLocations.length} Locations
            </Text>
            <Ionicons name="chevron-forward" size={20} color={COLORS.vegasGold} />
          </TouchableOpacity>
        )}

        {/* Spacer */}
        <View style={{ height: 20 }} />
      </ScrollView>

      {/* Bottom Section - Position Selector + Timer and Buttons */}
      <View style={styles.bottomSection}>
        {/* Position Selector */}
        {selectedLocation && (
          <View style={styles.positionSectionBottom}>
            <Text style={styles.sectionLabel}>Select Position</Text>
            {availablePositions.length > 0 ? (
              <View style={styles.positionGrid}>
                {availablePositions.map(position => (
                  <TouchableOpacity
                    key={position.id}
                    style={[
                      styles.positionButton,
                      selectedPosition === position.id && styles.positionButtonSelected
                    ]}
                    onPress={() => setSelectedPosition(position.id)}>
                    <Text style={[
                      styles.positionButtonText,
                      selectedPosition === position.id && styles.positionButtonTextSelected
                    ]}>
                      {position.name || position.display_name}
                    </Text>
                    {position.required_badge && (
                      <View style={styles.positionBadge}>
                        <Ionicons name="shield-checkmark" size={12} color={COLORS.vegasGold} />
                      </View>
                    )}
                  </TouchableOpacity>
                ))}
              </View>
            ) : (
              <View style={styles.noPositionsContainer}>
                <Ionicons name="information-circle" size={24} color={COLORS.textSecondary} />
                <Text style={styles.noPositionsText}>
                  No positions available for this location
                </Text>
              </View>
            )}
          </View>
        )}

        {showOverrideWarning && (
          <View style={styles.warningBox}>
            <Ionicons name="alert-circle" size={20} color={COLORS.warning} />
            <Text style={styles.warningText}>
              Requires override approval
            </Text>
          </View>
        )}

        {/* Spacer */}
        <View style={{ height: 20 }} />
      </View>

      {/* Bottom Section - Timer and Buttons */}
      <View style={styles.bottomSection}>
        {/* Timer Display */}
        <View style={styles.timerDisplay}>
          <Text style={styles.timerLabel}>Check-In Time</Text>
          <Text style={styles.timerValue}>
            {currentTime.toLocaleTimeString('en-US', {
              hour: '2-digit',
              minute: '2-digit',
              second: '2-digit',
              hour12: true
            })}
          </Text>
        </View>

        {/* Check In Button */}
        <TouchableOpacity
          style={[styles.checkInButton, (creating || !selectedLocation || !selectedPosition) && styles.checkInButtonDisabled]}
          onPress={handleCreateAssignment}
          disabled={creating || !selectedLocation || !selectedPosition}>
          {creating ? (
            <ActivityIndicator color={COLORS.vegasGold} />
          ) : (
            <Text style={styles.checkInButtonText}>CHECK IN</Text>
          )}
        </TouchableOpacity>

        {/* Cancel Button */}
        <TouchableOpacity
          style={styles.cancelButton}
          onPress={() => navigation.goBack()}>
          <Text style={styles.cancelButtonText}>Cancel</Text>
        </TouchableOpacity>
      </View>

      {/* Show All Locations Modal */}
      {showLocationPicker && (
        <View style={styles.locationPickerModal}>
          <View style={styles.locationPickerHeader}>
            <Text style={styles.locationPickerTitle}>
              All Locations ({nearbyLocations.length})
            </Text>
            <TouchableOpacity onPress={() => setShowLocationPicker(false)}>
              <Ionicons name="close" size={24} color={COLORS.text} />
            </TouchableOpacity>
          </View>

          <FlatList
            data={nearbyLocations.length > 0 ?
              nearbyLocations
                .map(location => ({
                  ...location,
                  distance: userLocation && location.latitude && location.longitude ?
                    calculateDistance(userLocation, {
                      latitude: parseFloat(location.latitude),
                      longitude: parseFloat(location.longitude),
                    }) : null
                }))
                .sort((a, b) => (a.distance || 0) - (b.distance || 0))
              : locations
            }
            keyExtractor={(item) => item.id}
            style={styles.locationPickerList}
            contentContainerStyle={styles.locationPickerListContent}
            showsVerticalScrollIndicator={true}
            renderItem={({ item }) => (
              <TouchableOpacity
                style={[
                  styles.locationPickerItem,
                  selectedLocation === item.id && styles.locationPickerItemSelected
                ]}
                onPress={() => {
                  setSelectedLocation(item.id);
                  handleLocationChange(item.id);
                  setShowLocationPicker(false);
                }}>
                <Text style={styles.locationPickerItemName}>
                  {item.display_name || item.location_name}
                </Text>
                <Text style={styles.locationPickerItemAddress}>
                  {item.street_address || `${item.city}, ${item.state}`}
                </Text>
                {/* Show distance if available */}
                {item.distance && item.distance !== Infinity && (
                  <Text style={styles.locationPickerItemDistance}>
                    📍 {(item.distance / 1.6).toFixed(1)} mi away
                  </Text>
                )}
              </TouchableOpacity>
            )}
          />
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
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: COLORS.darkBg,
  },
  loadingText: {
    color: COLORS.textSecondary,
    marginTop: 16,
    fontSize: 16,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: COLORS.darkBg,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(174, 163, 109, 0.3)',
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(174, 163, 109, 0.1)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerCenter: {
    flex: 1,
    alignItems: 'center',
    marginHorizontal: 16,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: COLORS.text,
    marginBottom: 2,
  },
  headerSubtitle: {
    fontSize: 12,
    color: COLORS.textSecondary,
  },
  headerRight: {
    width: 40,
    alignItems: 'center',
  },
  odvLogoSmall: {
    width: 80,
    height: 30,
  },
  content: {
    flex: 1,
  },
  infoSection: {
    padding: 16,
  },
  infoCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(174, 163, 109, 0.1)',
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: 'rgba(174, 163, 109, 0.3)',
  },
  infoContent: {
    flex: 1,
    marginLeft: 12,
  },
  infoTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.text,
    marginBottom: 4,
  },
  infoText: {
    fontSize: 14,
    color: COLORS.textSecondary,
    lineHeight: 20,
  },
  mapSection: {
    margin: 16,
  },
  mapInfoBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 10,
    backgroundColor: 'rgba(174, 163, 109, 0.15)',
    borderRadius: 8,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: COLORS.vegasGold,
  },
  mapInfoText: {
    marginLeft: 8,
    fontSize: 13,
    color: COLORS.vegasGold,
    fontWeight: '500',
  },
  mapContainer: {
    height: 250,
    borderRadius: 12,
    overflow: 'hidden',
    borderWidth: 2,
    borderColor: COLORS.vegasGold,
  },
  map: {
    width: '100%',
    height: '100%',
  },
  noMapContainer: {
    height: 150,
    margin: 16,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: COLORS.border,
    borderStyle: 'dashed',
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: COLORS.cardBg,
  },
  noMapText: {
    marginTop: 12,
    fontSize: 14,
    color: COLORS.textSecondary,
  },
  mapToggleButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginHorizontal: 16,
    marginBottom: 12,
    paddingVertical: 12,
    paddingHorizontal: 16,
    backgroundColor: COLORS.cardBg,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  mapToggleText: {
    flex: 1,
    marginLeft: 8,
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.text,
  },
  locationsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 16,
    marginTop: 8,
    marginBottom: 12,
    paddingVertical: 12,
    paddingHorizontal: 16,
    backgroundColor: COLORS.cardBg,
    borderRadius: 8,
  },
  locationsHeaderContent: {
    flex: 1,
    marginLeft: 8,
  },
  locationsHeaderText: {
    fontSize: 16,
    fontWeight: 'bold',
    color: COLORS.vegasGold,
  },
  radiusText: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  inlineLocationList: {
    height: 500, // Fixed height instead of maxHeight
    marginHorizontal: 16,
  },
  inlineLocationListContent: {
    paddingBottom: 8,
  },
  inlineLocationCard: {
    padding: 16,
    marginBottom: 8,
    backgroundColor: COLORS.cardBg,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: COLORS.border,
  },
  inlineLocationCardSelected: {
    backgroundColor: COLORS.vegasGold,
    borderColor: COLORS.vegasGold,
  },
  inlineLocationHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  inlineLocationName: {
    flex: 1,
    marginLeft: 12,
    fontSize: 16,
    fontWeight: 'bold',
    color: COLORS.text,
  },
  inlineLocationNameSelected: {
    color: COLORS.darkBg,
  },
  inlineLocationAddress: {
    fontSize: 14,
    color: COLORS.textSecondary,
    marginLeft: 36,
  },
  inlineLocationAddressSelected: {
    color: COLORS.darkBg,
    opacity: 0.8,
  },
  inlineLocationDistance: {
    fontSize: 12,
    color: COLORS.vegasGold,
    marginTop: 4,
    marginLeft: 36,
  },
  inlineLocationDistanceSelected: {
    color: COLORS.darkBg,
    opacity: 0.9,
  },
  showAllButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginHorizontal: 16,
    marginTop: 8,
    marginBottom: 16,
    paddingVertical: 14,
    paddingHorizontal: 16,
    backgroundColor: COLORS.cardBg,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: COLORS.vegasGold,
  },
  showAllButtonText: {
    marginRight: 8,
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.vegasGold,
  },
  userMarker: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: COLORS.vegasGold,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 3,
    borderColor: '#fff',
  },
  locationDisplayCard: {
    margin: 16,
    marginTop: 0,
    backgroundColor: COLORS.cardBg,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: COLORS.vegasGold,
    overflow: 'hidden',
  },
  locationDisplayContent: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
  },
  locationDisplayInfo: {
    flex: 1,
    marginLeft: 12,
  },
  locationDisplayName: {
    fontSize: 18,
    fontWeight: 'bold',
    color: COLORS.text,
    marginBottom: 4,
  },
  locationDisplayAddress: {
    fontSize: 14,
    color: COLORS.textSecondary,
  },
  selectLocationButton: {
    flexDirection: 'row',
    alignItems: 'center',
    margin: 16,
    marginTop: 0,
    padding: 20,
    backgroundColor: COLORS.cardBg,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: COLORS.vegasGold,
    borderStyle: 'dashed',
  },
  selectLocationButtonText: {
    flex: 1,
    marginLeft: 12,
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.vegasGold,
  },
  locationPickerModal: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: COLORS.darkBg,
    zIndex: 1000,
  },
  locationPickerHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 20,
    backgroundColor: COLORS.cardBg,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  locationPickerTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: COLORS.vegasGold,
  },
  locationPickerList: {
    flex: 1,
  },
  locationPickerListContent: {
    paddingBottom: 20,
  },
  locationPickerItem: {
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  locationPickerItemSelected: {
    backgroundColor: 'rgba(174, 163, 109, 0.15)',
  },
  locationPickerItemName: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.text,
    marginBottom: 4,
  },
  locationPickerItemAddress: {
    fontSize: 14,
    color: COLORS.textSecondary,
  },
  locationPickerItemDistance: {
    fontSize: 12,
    color: COLORS.vegasGold,
    fontWeight: '600',
    marginTop: 4,
  },
  positionSection: {
    margin: 16,
    marginTop: 0,
  },
  sectionLabel: {
    fontSize: 16,
    fontWeight: 'bold',
    color: COLORS.text,
    marginBottom: 12,
  },
  positionGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  positionButton: {
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: COLORS.border,
    backgroundColor: COLORS.cardBg,
    marginRight: 8,
    marginBottom: 8,
    flexDirection: 'row',
    alignItems: 'center',
  },
  positionButtonSelected: {
    borderColor: COLORS.vegasGold,
    backgroundColor: 'rgba(174, 163, 109, 0.15)',
  },
  positionButtonText: {
    fontSize: 15,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  positionButtonTextSelected: {
    color: COLORS.vegasGold,
  },
  positionBadge: {
    marginLeft: 6,
  },
  noPositionsContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    backgroundColor: COLORS.cardBg,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  noPositionsText: {
    marginLeft: 12,
    flex: 1,
    fontSize: 14,
    color: COLORS.textSecondary,
  },
  warningBox: {
    flexDirection: 'row',
    alignItems: 'center',
    margin: 16,
    marginTop: 0,
    padding: 12,
    backgroundColor: COLORS.warning + '20',
    borderRadius: 8,
    borderLeftWidth: 4,
    borderLeftColor: COLORS.warning,
  },
  warningText: {
    marginLeft: 10,
    color: COLORS.warning,
    fontSize: 14,
    fontWeight: '600',
  },
  bottomSection: {
    padding: 16,
    backgroundColor: COLORS.cardBg,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  timerDisplay: {
    alignItems: 'center',
    marginBottom: 16,
  },
  timerLabel: {
    fontSize: 14,
    color: COLORS.textSecondary,
    marginBottom: 4,
  },
  timerValue: {
    fontSize: 28,
    fontWeight: 'bold',
    color: COLORS.vegasGold,
    fontFamily: 'Rokkitt',
    letterSpacing: 2,
  },
  checkInButton: {
    backgroundColor: '#000',
    padding: 20,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: COLORS.vegasGold,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  checkInButtonDisabled: {
    opacity: 0.5,
  },
  checkInButtonText: {
    color: COLORS.vegasGold,
    fontSize: 24,
    fontWeight: 'bold',
    fontFamily: 'Rokkitt',
    letterSpacing: 6,
  },
  cancelButton: {
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
    backgroundColor: 'rgba(174, 163, 109, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(174, 163, 109, 0.3)',
    marginTop: 16,
  },
  cancelButtonText: {
    color: COLORS.text,
    fontSize: 16,
    fontWeight: '600',
  },
  expandSearchButton: {
    marginLeft: 12,
    paddingHorizontal: 12,
    paddingVertical: 4,
    backgroundColor: COLORS.vegasGold,
    borderRadius: 12,
  },
  expandSearchText: {
    color: '#000',
    fontSize: 12,
    fontWeight: '600',
  },
  radiusControls: {
    padding: 16,
    backgroundColor: COLORS.cardBg,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  radiusLabel: {
    fontSize: 14,
    color: COLORS.text,
    marginBottom: 8,
    fontWeight: '600',
  },
  radiusButtons: {
    flexDirection: 'row',
    justifyContent: 'space-around',
  },
  radiusButton: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.darkBg,
  },
  radiusButtonActive: {
    backgroundColor: COLORS.vegasGold,
    borderColor: COLORS.vegasGold,
  },
  radiusButtonText: {
    fontSize: 12,
    color: COLORS.textSecondary,
    fontWeight: '600',
  },
  radiusButtonTextActive: {
    color: '#000',
  },
  locationSearchSection: {
    backgroundColor: COLORS.cardBg,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  locationSearchSectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  locationSearchIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(174, 163, 109, 0.1)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  positionSectionBottom: {
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
    marginBottom: 16,
  },
  devLoginBadge: {
    position: 'absolute',
    top: -8,
    right: -8,
    backgroundColor: COLORS.warning,
    borderRadius: 4,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderWidth: 1,
    borderColor: '#000',
  },
  devLoginBadgeText: {
    fontSize: 8,
    fontWeight: 'bold',
    color: '#000',
  },
});

export default QuickCreateAssignmentScreen;
