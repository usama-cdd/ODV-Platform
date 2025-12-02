import React, {useState, useEffect, useRef} from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  Image,
  Dimensions,
  Animated,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import MapView, {Marker, PROVIDER_GOOGLE} from 'react-native-maps';
import {Ionicons} from '../../utils/VectorIcons';
import {COLORS} from '../../constants/colors';
import TicketService from '../../services/TicketService';
import CameraVisionService from '../../services/CameraVisionService';
import LocationTrackingService from '../../services/LocationTrackingService';
import SoundService from '../../services/SoundService';
import XpService from '../../services/XpService';
import ParkingMapOverlay from './ParkingMapOverlay';
import ParkingLocationService from '../../../bricksOS/locations/logic/ParkingLocationService';
import logger from '../../utils/logger/LoggerService.js';

const {width, height} = Dimensions.get('window');

/**
 * ParkVehicleModal - Fast parking flow
 * Hit Park → Drop pin → Optional spot # / photo → Done! 🪙
 */
const ParkVehicleModal = ({visible, ticket, onClose, onParked, valetId, locationId}) => {
  const [loading, setLoading] = useState(true);
  const [pinDropped, setPinDropped] = useState(false);
  const [parkingCoordinate, setParkingCoordinate] = useState(null);
  const [spotNumber, setSpotNumber] = useState('');
  const [parkingPhoto, setParkingPhoto] = useState(null);
  const [mapRegion, setMapRegion] = useState(null);
  const [saving, setSaving] = useState(false);
  const [parkingMapOverlay, setParkingMapOverlay] = useState(null);
  const [showMapOverlay, setShowMapOverlay] = useState(false);

  const mapRef = useRef(null);
  const bottomSheetAnim = useRef(new Animated.Value(-200)).current;

  // Initialize map when modal opens
  useEffect(() => {
    if (visible) {
      initializeMap();
      // Reset state
      setPinDropped(false);
      setParkingCoordinate(null);
      setSpotNumber('');
      setParkingPhoto(null);
    }
  }, [visible]);

  // Animate bottom sheet when pin dropped
  useEffect(() => {
    if (pinDropped) {
      Animated.spring(bottomSheetAnim, {
        toValue: 0,
        useNativeDriver: true,
        tension: 65,
        friction: 11,
      }).start();
    } else {
      Animated.spring(bottomSheetAnim, {
        toValue: -200,
        useNativeDriver: true,
      }).start();
    }
  }, [pinDropped]);

  const initializeMap = async () => {
    try {
      setLoading(true);

      // Check if location has custom parking map overlay
      if (locationId) {
        const overlay = await ParkingLocationService.getParkingMapOverlay(locationId);
        if (overlay) {
          setParkingMapOverlay(overlay);
          setShowMapOverlay(true); // Auto-show if available
          logger.debug('📍 Parking map overlay loaded:', overlay);
        }
      }

      // Get current location
      const location = await LocationTrackingService.getCurrentLocation();

      const coordinate = {
        latitude: location?.latitude || 40.7589,
        longitude: location?.longitude || -73.9851,
      };

      // Set initial map region
      const region = {
        ...coordinate,
        latitudeDelta: 0.005,
        longitudeDelta: 0.005,
      };
      setMapRegion(region);

      // Auto-drop pin at valet's current location!
      setParkingCoordinate(coordinate);
      setPinDropped(true);

      // Play coin sound immediately
      SoundService.playParkingSound();

      logger.debug('📍 Pin auto-dropped at valet location:', coordinate);

      setLoading(false);
    } catch (error) {
      logger.error('Error initializing map:', error);
      setLoading(false);
    }
  };

  // Handle map press to drop pin
  const handleMapPress = (event) => {
    const coordinate = event.nativeEvent.coordinate;
    setParkingCoordinate(coordinate);
    setPinDropped(true);

    // Play coin sound immediately when pin drops!
    SoundService.playParkingSound();

    logger.debug('📍 Pin dropped at:', coordinate);
  };

  // Handle photo capture
  const handleTakePhoto = async () => {
    try {
      const photo = await CameraVisionService.captureVehiclePhoto();
      if (photo) {
        setParkingPhoto(photo);
        logger.debug('📷 Parking photo captured:', photo.uri);
      }
    } catch (error) {
      logger.error('Error capturing parking photo:', error);
    }
  };

  // Confirm parking and save
  const handleConfirmParking = async () => {
    if (!parkingCoordinate) {
      return;
    }

    setSaving(true);
    try {
      // Build location string
      let locationStr = `${parkingCoordinate.latitude.toFixed(6)}, ${parkingCoordinate.longitude.toFixed(6)}`;
      if (spotNumber.trim()) {
        locationStr = `${spotNumber.trim()} (${locationStr})`;
      }

      // Update ticket with parking information
      const updateData = {
        status: 'parked',
        parking_location: locationStr,
        parking_details: {
          coordinates: parkingCoordinate,
          spotNumber: spotNumber.trim() || null,
        },
        parking_photo: parkingPhoto ? parkingPhoto.uri : null,
        parked_at: new Date().toISOString(),
        parked_by: valetId,
      };

      await TicketService.updateTicketStatus(ticket.id, 'parked', updateData);

      // Award XP for parking (3 XP)
      try {
        const xpResult = await XpService.awardActionXp('vehicle_parked', valetId, ticket.id);
        logger.info(`[XP] Parking XP awarded:`, xpResult);

        // Award XP for photo if uploaded (5 XP)
        if (parkingPhoto) {
          const photoXpResult = await XpService.awardActionXp('photo_uploaded', valetId, ticket.id, {
            photoType: 'parking',
            photoUri: parkingPhoto.uri
          });
          logger.info(`[XP] Photo upload XP awarded:`, photoXpResult);
        }
      } catch (xpError) {
        logger.error('[XP] Error awarding parking XP:', xpError);
        // Don't block parking flow if XP fails
      }

      // Success! Play power-up sound 🍄
      SoundService.playBadgeEarned();

      onParked(ticket, {formatted: locationStr, coordinates: parkingCoordinate});
      onClose();
    } catch (error) {
      logger.error('Error parking vehicle:', error);
    } finally {
      setSaving(false);
    }
  };

  // Cancel and close
  const handleCancel = () => {
    onClose();
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      onRequestClose={onClose}
    >
      <View style={styles.container}>
        {/* Map View */}
        {loading ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color={COLORS.vegasGold} />
            <Text style={styles.loadingText}>Loading map...</Text>
          </View>
        ) : (
          <MapView
            ref={mapRef}
            provider={PROVIDER_GOOGLE}
            style={styles.map}
            initialRegion={mapRegion}
            onPress={handleMapPress}
            showsUserLocation={true}
            showsMyLocationButton={true}
          >
            {/* Show dropped pin */}
            {parkingCoordinate && (
              <Marker
                coordinate={parkingCoordinate}
                pinColor={COLORS.vegasGold}
                title={spotNumber || 'Parking Location'}
              >
                <View style={styles.customPin}>
                  <Ionicons name="location-sharp" size={40} color={COLORS.vegasGold} />
                </View>
              </Marker>
            )}
          </MapView>
        )}

        {/* Parking Map Overlay (if configured) */}
        {showMapOverlay && parkingMapOverlay && (
          <ParkingMapOverlay
            mapUrl={parkingMapOverlay.mapUrl}
            config={parkingMapOverlay.config}
            visible={showMapOverlay}
            onPinDrop={handleMapPress}
            onClose={() => setShowMapOverlay(false)}
          />
        )}

        {/* Top Bar - Vehicle Info & Close */}
        <View style={styles.topBar}>
          <View style={styles.vehicleInfo}>
            <Ionicons name="car" size={20} color={COLORS.vegasGold} />
            <Text style={styles.vehicleText}>
              {ticket?.vehicle_make && ticket?.vehicle_model
                ? `${ticket.vehicle_make} ${ticket.vehicle_model}`
                : ticket?.vehicle || 'Unknown Vehicle'}
            </Text>
          </View>
          <View style={styles.topBarActions}>
            {/* Toggle Map Overlay Button (only if available) */}
            {parkingMapOverlay && (
              <TouchableOpacity
                onPress={() => setShowMapOverlay(!showMapOverlay)}
                style={styles.mapToggleButton}
              >
                <Ionicons
                  name={showMapOverlay ? 'map' : 'image'}
                  size={24}
                  color={COLORS.vegasGold}
                />
              </TouchableOpacity>
            )}
            <TouchableOpacity onPress={handleCancel} style={styles.closeButton}>
              <Ionicons name="close-circle" size={32} color={COLORS.text} />
            </TouchableOpacity>
          </View>
        </View>

        {/* Instruction Text - only show while loading */}
        {loading && (
          <View style={styles.instructionBar}>
            <Ionicons name="information-circle" size={20} color={COLORS.vegasGold} />
            <Text style={styles.instructionText}>Dropping pin at your location...</Text>
          </View>
        )}

        {/* Bottom Sheet - Shows after pin drop */}
        {pinDropped && (
          <Animated.View
            style={[
              styles.bottomSheet,
              {transform: [{translateY: bottomSheetAnim}]},
            ]}
          >
            <KeyboardAvoidingView
              behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
              style={styles.bottomSheetContent}
            >
              {/* Optional Spot Number */}
              <View style={styles.inputRow}>
                <Ionicons name="location-outline" size={20} color={COLORS.vegasGold} />
                <TextInput
                  style={styles.spotInput}
                  placeholder="Spot # (optional, e.g., C4)"
                  placeholderTextColor={COLORS.textSecondary}
                  value={spotNumber}
                  onChangeText={setSpotNumber}
                  autoCapitalize="characters"
                  maxLength={10}
                />
              </View>

              {/* Action Buttons */}
              <View style={styles.actionButtons}>
                {/* Photo Button */}
                <TouchableOpacity
                  style={styles.photoButton}
                  onPress={handleTakePhoto}
                >
                  {parkingPhoto ? (
                    <View style={styles.photoPreview}>
                      <Image source={{uri: parkingPhoto.uri}} style={styles.photoThumb} />
                      <Ionicons name="checkmark-circle" size={16} color={COLORS.success} />
                    </View>
                  ) : (
                    <>
                      <Ionicons name="camera" size={24} color={COLORS.vegasGold} />
                      <Text style={styles.photoButtonText}>Photo</Text>
                    </>
                  )}
                </TouchableOpacity>

                {/* Done Button */}
                <TouchableOpacity
                  style={[styles.doneButton, saving && styles.disabledButton]}
                  onPress={handleConfirmParking}
                  disabled={saving}
                >
                  {saving ? (
                    <ActivityIndicator size="small" color={COLORS.darkBg} />
                  ) : (
                    <>
                      <Ionicons name="checkmark-circle" size={24} color={COLORS.darkBg} />
                      <Text style={styles.doneButtonText}>Park Here</Text>
                    </>
                  )}
                </TouchableOpacity>
              </View>

              {/* Re-drop pin hint */}
              <Text style={styles.hintText}>
                Tap map again to move pin
              </Text>
            </KeyboardAvoidingView>
          </Animated.View>
        )}
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.darkBg,
  },
  map: {
    width: width,
    height: height,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: COLORS.darkBg,
  },
  loadingText: {
    marginTop: 15,
    fontSize: 16,
    color: COLORS.text,
    fontFamily: 'Poppins-Regular',
  },
  topBar: {
    position: 'absolute',
    top: 50,
    left: 20,
    right: 20,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: 'rgba(31, 41, 55, 0.95)',
    borderRadius: 12,
    padding: 15,
    borderWidth: 1,
    borderColor: COLORS.vegasGold,
  },
  vehicleInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  vehicleText: {
    fontSize: 16,
    fontFamily: 'Poppins-SemiBold',
    color: COLORS.text,
  },
  topBarActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  mapToggleButton: {
    padding: 5,
  },
  closeButton: {
    padding: 5,
  },
  instructionBar: {
    position: 'absolute',
    top: 130,
    left: 20,
    right: 20,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: 'rgba(174, 163, 109, 0.95)',
    borderRadius: 8,
    padding: 12,
  },
  instructionText: {
    fontSize: 14,
    fontFamily: 'Poppins-Medium',
    color: COLORS.darkBg,
    flex: 1,
  },
  customPin: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  bottomSheet: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: COLORS.background,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderWidth: 1,
    borderColor: COLORS.vegasGold,
    shadowColor: '#000',
    shadowOffset: {width: 0, height: -4},
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 10,
  },
  bottomSheetContent: {
    padding: 20,
    paddingBottom: 30,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: COLORS.inputBg,
    borderRadius: 8,
    paddingHorizontal: 15,
    marginBottom: 15,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  spotInput: {
    flex: 1,
    fontSize: 16,
    color: COLORS.text,
    fontFamily: 'Poppins-Regular',
    paddingVertical: 12,
  },
  actionButtons: {
    flexDirection: 'row',
    gap: 15,
    marginBottom: 10,
  },
  photoButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: COLORS.inputBg,
    borderRadius: 8,
    padding: 15,
    borderWidth: 1,
    borderColor: COLORS.vegasGold,
    flex: 1,
  },
  photoButtonText: {
    fontSize: 16,
    fontFamily: 'Poppins-Medium',
    color: COLORS.vegasGold,
  },
  photoPreview: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  photoThumb: {
    width: 40,
    height: 30,
    borderRadius: 4,
  },
  doneButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: COLORS.vegasGold,
    borderRadius: 8,
    padding: 15,
    flex: 2,
  },
  disabledButton: {
    opacity: 0.5,
  },
  doneButtonText: {
    fontSize: 16,
    fontFamily: 'Poppins-SemiBold',
    color: COLORS.darkBg,
  },
  hintText: {
    fontSize: 12,
    fontFamily: 'Poppins-Regular',
    color: COLORS.textSecondary,
    textAlign: 'center',
    marginTop: 5,
  },
});

export default ParkVehicleModal;
