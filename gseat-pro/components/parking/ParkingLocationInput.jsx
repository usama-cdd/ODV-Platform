import React, {useState, useEffect} from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  Modal,
  ScrollView,
  Alert,
} from 'react-native';
import {Ionicons} from '../../utils/VectorIcons';
import {COLORS} from '../../constants/colors';
import ParkingLocationMapPicker from './ParkingLocationMapPicker';

/**
 * ParkingLocationInput Component
 * Provides structured input for parking locations using zone-spot format
 */
const ParkingLocationInput = ({value, onChange, onPark, ticketId, locationId}) => {
  const [showModal, setShowModal] = useState(false);
  const [showMapPicker, setShowMapPicker] = useState(false);
  const [zone, setZone] = useState('');
  const [spot, setSpot] = useState('');
  const [level, setLevel] = useState('G'); // Ground by default
  const [notes, setNotes] = useState('');
  const [inputMode, setInputMode] = useState('manual'); // 'manual' or 'map'

  // Common zones for quick selection
  const commonZones = ['A', 'B', 'C', 'D', 'VIP', 'VALET'];
  const levels = ['B2', 'B1', 'G', '2', '3', '4', '5', 'ROOF'];

  // Parse existing value
  useEffect(() => {
    if (value && typeof value === 'string') {
      // Try to parse format like "A12" or "VIP-3" or "B1-A12"
      const match = value.match(/^(?:([B\d]+|G|ROOF)-)?([\w]+)[-]?(\d+)$/i);
      if (match) {
        setLevel(match[1] || 'G');
        setZone(match[2].toUpperCase());
        setSpot(match[3]);
      }
    }
  }, [value]);

  const handleSave = () => {
    if (!zone || !spot) {
      Alert.alert(
        'Required Fields',
        'Please select a zone and enter a spot number',
      );
      return;
    }

    // Format: Level-Zone-Spot (e.g., "G-A12" or "B1-VIP3")
    let location = '';
    if (level !== 'G') {
      location = `${level}-`;
    }
    location += `${zone}${spot}`;

    // Include notes if provided
    const locationData = {
      formatted: location,
      zone,
      spot,
      level,
      notes,
      inputMode: 'manual',
    };

    onChange(locationData);
    setShowModal(false);

    // If onPark callback provided, trigger parking action
    if (onPark) {
      onPark(locationData);
    }
  };

  const handleMapLocationSelected = (mapLocationData) => {
    // Convert map data to our format
    const locationData = {
      ...mapLocationData,
      inputMode: 'map',
      level: 'G', // Default for map selections
      notes: `Map coordinates: ${mapLocationData.latitude.toFixed(6)}, ${mapLocationData.longitude.toFixed(6)}`,
    };

    onChange(locationData);

    // If onPark callback provided, trigger parking action
    if (onPark) {
      onPark(locationData);
    }
  };

  const formatDisplay = () => {
    if (typeof value === 'object' && value && value.formatted) {
      const modeIcon = value.inputMode === 'map' ? '📍 ' : '';
      return `${modeIcon}${value.formatted}`;
    }
    return value || 'Tap to set location';
  };

  return (
    <>
      <TouchableOpacity
        style={styles.locationButton}
        onPress={() => setShowModal(true)}>
        <View style={styles.locationContent}>
          <Ionicons name="location" size={20} color={COLORS.vegasGold} />
          <Text style={styles.locationText}>{formatDisplay()}</Text>
        </View>
        <View style={styles.locationActions}>
          <TouchableOpacity
            style={styles.mapButton}
            onPress={() => setShowMapPicker(true)}>
            <Ionicons name="map" size={18} color={COLORS.vegasGold} />
          </TouchableOpacity>
          <Ionicons
            name="chevron-forward"
            size={20}
            color={COLORS.textSecondary}
          />
        </View>
      </TouchableOpacity>

      <Modal
        visible={showModal}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setShowModal(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Set Parking Location</Text>
              <TouchableOpacity onPress={() => setShowModal(false)}>
                <Ionicons name="close" size={24} color={COLORS.textPrimary} />
              </TouchableOpacity>
            </View>

            <ScrollView
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={styles.scrollContent}>
              {/* Level Selection */}
              <Text style={styles.sectionLabel}>Level</Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                style={styles.levelScroll}>
                {levels.map(lvl => (
                  <TouchableOpacity
                    key={lvl}
                    style={[
                      styles.levelButton,
                      level === lvl && styles.selectedLevel,
                    ]}
                    onPress={() => setLevel(lvl)}>
                    <Text
                      style={[
                        styles.levelText,
                        level === lvl && styles.selectedLevelText,
                      ]}>
                      {lvl}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>

              {/* Zone Selection */}
              <Text style={styles.sectionLabel}>Zone</Text>
              <View style={styles.zoneGrid}>
                {commonZones.map(z => (
                  <TouchableOpacity
                    key={z}
                    style={[styles.zoneButton, zone === z && styles.selectedZone]}
                    onPress={() => setZone(z)}>
                    <Text
                      style={[
                        styles.zoneText,
                        zone === z && styles.selectedZoneText,
                      ]}>
                      {z}
                    </Text>
                  </TouchableOpacity>
                ))}
                <TextInput
                  style={[
                    styles.customZoneInput,
                    zone && !commonZones.includes(zone) && styles.activeInput,
                  ]}
                  placeholder="Other"
                  placeholderTextColor={COLORS.textSecondary}
                  value={!commonZones.includes(zone) ? zone : ''}
                  onChangeText={text => setZone(text.toUpperCase())}
                  maxLength={5}
                  autoCapitalize="characters"
                />
              </View>

              {/* Spot Number */}
              <Text style={styles.sectionLabel}>Spot Number</Text>
              <TextInput
                style={styles.spotInput}
                placeholder="Enter spot number (e.g., 12)"
                placeholderTextColor={COLORS.textSecondary}
                value={spot}
                onChangeText={setSpot}
                keyboardType="numeric"
                maxLength={4}
              />

              {/* Optional Notes */}
              <Text style={styles.sectionLabel}>Notes (Optional)</Text>
              <TextInput
                style={styles.notesInput}
                placeholder="Near elevator, covered, etc."
                placeholderTextColor={COLORS.textSecondary}
                value={notes}
                onChangeText={setNotes}
                multiline
                numberOfLines={2}
              />

              {/* Preview */}
              <View style={styles.preview}>
                <Text style={styles.previewLabel}>Location:</Text>
                <Text style={styles.previewValue}>
                  {level !== 'G' ? `${level}-` : ''}
                  {zone}
                  {spot || '?'}
                </Text>
              </View>

              {/* Action Buttons */}
              <View style={styles.modalActions}>
                <TouchableOpacity
                  style={styles.cancelButton}
                  onPress={() => setShowModal(false)}>
                  <Text style={styles.cancelButtonText}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[
                    styles.saveButton,
                    (!zone || !spot) && styles.disabledButton,
                  ]}
                  onPress={handleSave}
                  disabled={!zone || !spot}>
                  <Text style={styles.saveButtonText}>
                    {onPark ? 'Park Here' : 'Save Location'}
                  </Text>
                </TouchableOpacity>
              </View>
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Map Picker Modal */}
      <ParkingLocationMapPicker
        visible={showMapPicker}
        onClose={() => setShowMapPicker(false)}
        onLocationSelected={handleMapLocationSelected}
        locationId={locationId}
        initialLocation={
          value && value.coordinates
            ? { latitude: value.latitude, longitude: value.longitude }
            : null
        }
      />
    </>
  );
};

const styles = StyleSheet.create({
  locationButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: COLORS.cardBackground,
    borderRadius: 8,
    padding: 15,
    marginVertical: 10,
    borderWidth: 1,
    borderColor: COLORS.darkGold,
  },
  locationContent: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  locationText: {
    color: COLORS.textPrimary,
    fontSize: 16,
    marginLeft: 10,
    fontFamily: 'Poppins-Regular',
    flex: 1,
  },
  locationActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  mapButton: {
    padding: 5,
    borderRadius: 4,
    backgroundColor: 'rgba(174, 163, 109, 0.1)',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: COLORS.darkBg,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: '85%',
    paddingTop: 20,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingBottom: 30,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
    paddingHorizontal: 20,
  },
  modalTitle: {
    fontSize: 20,
    fontFamily: 'Poppins-SemiBold',
    color: COLORS.textPrimary,
  },
  sectionLabel: {
    fontSize: 14,
    fontFamily: 'Poppins-Medium',
    color: COLORS.textSecondary,
    marginTop: 15,
    marginBottom: 8,
  },
  levelScroll: {
    maxHeight: 45,
  },
  levelButton: {
    paddingHorizontal: 20,
    paddingVertical: 10,
    marginRight: 10,
    backgroundColor: COLORS.cardBackground,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: COLORS.darkGold,
  },
  selectedLevel: {
    backgroundColor: COLORS.vegasGold,
    borderColor: COLORS.vegasGold,
  },
  levelText: {
    color: COLORS.textPrimary,
    fontFamily: 'Poppins-Regular',
  },
  selectedLevelText: {
    color: COLORS.darkBg,
    fontFamily: 'Poppins-Medium',
  },
  zoneGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  zoneButton: {
    width: 60,
    height: 60,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: COLORS.cardBackground,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: COLORS.darkGold,
  },
  selectedZone: {
    backgroundColor: COLORS.vegasGold,
    borderColor: COLORS.vegasGold,
  },
  zoneText: {
    fontSize: 18,
    fontFamily: 'Poppins-Medium',
    color: COLORS.textPrimary,
  },
  selectedZoneText: {
    color: COLORS.darkBg,
  },
  customZoneInput: {
    width: 60,
    height: 60,
    textAlign: 'center',
    backgroundColor: COLORS.cardBackground,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: COLORS.darkGold,
    color: COLORS.textPrimary,
    fontFamily: 'Poppins-Medium',
  },
  activeInput: {
    borderColor: COLORS.vegasGold,
  },
  spotInput: {
    backgroundColor: COLORS.cardBackground,
    borderRadius: 8,
    padding: 15,
    fontSize: 16,
    color: COLORS.textPrimary,
    fontFamily: 'Poppins-Regular',
    borderWidth: 1,
    borderColor: COLORS.darkGold,
  },
  notesInput: {
    backgroundColor: COLORS.cardBackground,
    borderRadius: 8,
    padding: 15,
    fontSize: 14,
    color: COLORS.textPrimary,
    fontFamily: 'Poppins-Regular',
    borderWidth: 1,
    borderColor: COLORS.darkGold,
    minHeight: 60,
    textAlignVertical: 'top',
  },
  preview: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.cardBackground,
    padding: 15,
    borderRadius: 8,
    marginTop: 20,
  },
  previewLabel: {
    fontSize: 14,
    color: COLORS.textSecondary,
    fontFamily: 'Poppins-Regular',
  },
  previewValue: {
    fontSize: 18,
    color: COLORS.vegasGold,
    fontFamily: 'Poppins-SemiBold',
    marginLeft: 10,
  },
  modalActions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 25,
    gap: 15,
  },
  cancelButton: {
    flex: 1,
    padding: 15,
    borderRadius: 8,
    backgroundColor: COLORS.cardBackground,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.darkGold,
  },
  cancelButtonText: {
    color: COLORS.textPrimary,
    fontFamily: 'Poppins-Medium',
    fontSize: 16,
  },
  saveButton: {
    flex: 1,
    padding: 15,
    borderRadius: 8,
    backgroundColor: COLORS.vegasGold,
    alignItems: 'center',
  },
  disabledButton: {
    opacity: 0.5,
  },
  saveButtonText: {
    color: COLORS.darkBg,
    fontFamily: 'Poppins-SemiBold',
    fontSize: 16,
  },
});

export default ParkingLocationInput;
