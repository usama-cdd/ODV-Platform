import React, {useState, useRef, useEffect} from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  TouchableWithoutFeedback,
  TextInput,
  ScrollView,
  Alert,
  Animated,
} from 'react-native';
import {Camera, useCameraDevices} from 'react-native-vision-camera';
import {Ionicons} from '../../utils/VectorIcons';
import {COLORS} from '../../constants/colors';
import CameraVisionService from '../../services/CameraVisionService';
import logger from '../../utils/logger/LoggerService';

/**
 * ManualTicketEntryModal - Traditional form entry with license plate OCR
 * Features:
 * - Cropped camera view shaped like a license plate
 * - Red scanning line through middle
 * - Manual form fields for vehicle info
 * - OCR button to scan license plate
 */
const ManualTicketEntryModal = ({visible, onClose, onSubmit}) => {
  const [licensePlate, setLicensePlate] = useState('');
  const [vehicleMake, setVehicleMake] = useState('');
  const [vehicleModel, setVehicleModel] = useState('');
  const [vehicleColor, setVehicleColor] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [showScanner, setShowScanner] = useState(false);
  const [isScanning, setIsScanning] = useState(false);
  const [hasPermission, setHasPermission] = useState(false);
  const [showColorPicker, setShowColorPicker] = useState(false);

  // Common vehicle colors
  const VEHICLE_COLORS = [
    'Black', 'White', 'Silver', 'Gray', 'Red',
    'Blue', 'Brown', 'Green', 'Beige', 'Orange',
    'Gold', 'Yellow', 'Purple', 'Pink', 'Other'
  ];

  const devices = useCameraDevices();
  const device = devices.back;
  const cameraRef = useRef(null);

  // Animated scanning line
  const scanLinePosition = useRef(new Animated.Value(0)).current;

  // Request camera permission
  useEffect(() => {
    const requestPermission = async () => {
      const permission = await Camera.requestCameraPermission();
      setHasPermission(permission === 'authorized');
    };
    requestPermission();
  }, []);

  // Animate scanning line
  useEffect(() => {
    if (showScanner) {
      Animated.loop(
        Animated.sequence([
          Animated.timing(scanLinePosition, {
            toValue: 1,
            duration: 2000,
            useNativeDriver: true,
          }),
          Animated.timing(scanLinePosition, {
            toValue: 0,
            duration: 2000,
            useNativeDriver: true,
          }),
        ]),
      ).start();
    }
  }, [showScanner]);

  const handleScanLicensePlate = async () => {
    try {
      setIsScanning(true);
      logger.info('📸 Scanning license plate...');

      // Take photo with camera
      if (cameraRef.current) {
        const photo = await cameraRef.current.takePhoto({
          qualityPrioritization: 'quality',
          flash: 'off',
        });

        logger.debug('Photo captured:', photo.path);

        // Use CameraVisionService to detect license plate
        const result = await CameraVisionService.detectLicensePlate(
          `file://${photo.path}`,
        );

        if (result.licensePlate) {
          setLicensePlate(result.licensePlate);
          setShowScanner(false);
          Alert.alert(
            'License Plate Detected',
            `Found: ${result.licensePlate}`,
            [{text: 'OK'}],
          );
        } else {
          Alert.alert(
            'No License Plate Found',
            'Please try again or enter manually',
            [{text: 'OK'}],
          );
        }
      }
    } catch (error) {
      logger.error('Error scanning license plate:', error);
      Alert.alert('Scan Error', 'Failed to scan license plate. Please try again.');
    } finally {
      setIsScanning(false);
    }
  };

  const handleSubmit = () => {
    // Validate required fields
    if (!licensePlate.trim()) {
      Alert.alert('Missing Information', 'License plate is required');
      return;
    }

    const ticketData = {
      license_plate: licensePlate.trim().toUpperCase(),
      make: vehicleMake.trim() || 'Unknown',
      model: vehicleModel.trim() || 'Unknown',
      color: vehicleColor.trim() || 'Unknown',
      vehicle: `${vehicleMake.trim() || 'Unknown'} ${vehicleModel.trim() || 'Unknown'}`,
      customer_name: customerName.trim() || 'Guest',
      customer_phone: customerPhone.trim(),
      status: 'created', // Start as created, valet will park it
      ticket_number: null, // Will be assigned by backend
      photo_url: null,
      front_image_url: null,
    };

    onSubmit(ticketData);
    handleClear();
  };

  const handleClear = () => {
    setLicensePlate('');
    setVehicleMake('');
    setVehicleModel('');
    setVehicleColor('');
    setCustomerName('');
    setCustomerPhone('');
    setShowScanner(false);
  };

  const handleClose = () => {
    handleClear();
    onClose();
  };

  // Scanning line interpolation
  const scanLineTranslateY = scanLinePosition.interpolate({
    inputRange: [0, 1],
    outputRange: [-60, 60], // Move within license plate height (120px)
  });

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent={true}
      onRequestClose={handleClose}>
      <View style={styles.modalOverlay}>
        <TouchableWithoutFeedback onPress={handleClose}>
          <View style={styles.modalDismissArea} />
        </TouchableWithoutFeedback>

        <View style={styles.modalContent}>
          {/* Header */}
          <View style={styles.header}>
            <TouchableOpacity onPress={handleClose} style={styles.closeButton}>
              <Ionicons name="close" size={28} color="#FFF" />
            </TouchableOpacity>
            <Text style={styles.headerTitle}>Manual Entry</Text>
            <View style={{width: 28}} />
          </View>

          <ScrollView
            style={styles.scrollContainer}
            contentContainerStyle={styles.scrollContent}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={true}>
            {/* License Plate Scanner Section */}
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>License Plate</Text>

              {showScanner ? (
                <View style={styles.scannerContainer}>
                  {/* Camera view cropped to license plate shape */}
                  <View style={styles.licensePlateCameraWrapper}>
                    {device && hasPermission ? (
                      <>
                        <Camera
                          ref={cameraRef}
                          style={styles.camera}
                          device={device}
                          isActive={showScanner}
                          photo={true}
                        />
                        {/* License plate frame overlay */}
                        <View style={styles.licensePlateFrame}>
                          {/* Red scanning line */}
                          <Animated.View
                            style={[
                              styles.scanLine,
                              {
                                transform: [{translateY: scanLineTranslateY}],
                              },
                            ]}
                          />
                        </View>
                      </>
                    ) : (
                      <View style={styles.noCamera}>
                        <Ionicons
                          name="camera-off"
                          size={40}
                          color={COLORS.textSecondary}
                        />
                        <Text style={styles.noCameraText}>
                          {!hasPermission
                            ? 'Camera permission required'
                            : 'No camera available'}
                        </Text>
                      </View>
                    )}
                  </View>

                  {/* Scanner controls */}
                  <View style={styles.scannerControls}>
                    <TouchableOpacity
                      style={styles.scanButton}
                      onPress={handleScanLicensePlate}
                      disabled={isScanning}>
                      <Ionicons name="scan" size={24} color="#000" />
                      <Text style={styles.scanButtonText}>
                        {isScanning ? 'Scanning...' : 'Scan Now'}
                      </Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={styles.cancelScanButton}
                      onPress={() => setShowScanner(false)}>
                      <Text style={styles.cancelScanText}>Close Scanner</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              ) : (
                <View style={styles.inputRow}>
                  <TextInput
                    style={styles.input}
                    placeholder="ABC-1234"
                    placeholderTextColor="#666"
                    value={licensePlate}
                    onChangeText={text => setLicensePlate(text.toUpperCase())}
                    autoCapitalize="characters"
                    maxLength={10}
                  />
                  <TouchableOpacity
                    style={styles.scanIconButton}
                    onPress={() => setShowScanner(true)}>
                    <Ionicons name="scan" size={24} color={COLORS.vegasGold} />
                  </TouchableOpacity>
                </View>
              )}
            </View>

            {/* Vehicle Information */}
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Vehicle Information</Text>

              {/* Make and Model on same line */}
              <Text style={styles.label}>Make & Model</Text>
              <View style={styles.twoColumnRow}>
                <TextInput
                  style={[styles.input, styles.halfInput]}
                  placeholder="Toyota"
                  placeholderTextColor="#666"
                  value={vehicleMake}
                  onChangeText={setVehicleMake}
                  autoCapitalize="words"
                />
                <TextInput
                  style={[styles.input, styles.halfInput]}
                  placeholder="Camry"
                  placeholderTextColor="#666"
                  value={vehicleModel}
                  onChangeText={setVehicleModel}
                  autoCapitalize="words"
                />
              </View>

              {/* Color Picker */}
              <Text style={styles.label}>Color</Text>
              <TouchableOpacity
                style={styles.colorPickerButton}
                onPress={() => setShowColorPicker(!showColorPicker)}>
                <Text style={styles.colorPickerButtonText}>
                  {vehicleColor || 'Select Color'}
                </Text>
                <Ionicons
                  name={showColorPicker ? 'chevron-up' : 'chevron-down'}
                  size={20}
                  color={COLORS.vegasGold}
                />
              </TouchableOpacity>

              {/* Color Picker Dropdown */}
              {showColorPicker && (
                <View style={styles.colorPickerDropdown}>
                  {VEHICLE_COLORS.map((color) => (
                    <TouchableOpacity
                      key={color}
                      style={[
                        styles.colorOption,
                        vehicleColor === color && styles.colorOptionSelected,
                      ]}
                      onPress={() => {
                        setVehicleColor(color);
                        setShowColorPicker(false);
                      }}>
                      <View
                        style={[
                          styles.colorDot,
                          {backgroundColor: color.toLowerCase()},
                        ]}
                      />
                      <Text
                        style={[
                          styles.colorOptionText,
                          vehicleColor === color && styles.colorOptionTextSelected,
                        ]}>
                        {color}
                      </Text>
                      {vehicleColor === color && (
                        <Ionicons
                          name="checkmark"
                          size={20}
                          color={COLORS.vegasGold}
                        />
                      )}
                    </TouchableOpacity>
                  ))}
                </View>
              )}
            </View>

            {/* Customer Information */}
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Customer Information</Text>

              <Text style={styles.label}>Name</Text>
              <TextInput
                style={styles.input}
                placeholder="Customer name"
                placeholderTextColor="#666"
                value={customerName}
                onChangeText={setCustomerName}
                autoCapitalize="words"
              />

              <Text style={styles.label}>Phone (Optional)</Text>
              <TextInput
                style={styles.input}
                placeholder="(555) 123-4567"
                placeholderTextColor="#666"
                value={customerPhone}
                onChangeText={setCustomerPhone}
                keyboardType="phone-pad"
              />
            </View>

            {/* Submit Button */}
            <TouchableOpacity
              style={styles.submitButton}
              onPress={handleSubmit}>
              <Ionicons name="checkmark-circle" size={24} color="#000" />
              <Text style={styles.submitButtonText}>Create Ticket</Text>
            </TouchableOpacity>

            <TouchableOpacity style={styles.clearButton} onPress={handleClear}>
              <Text style={styles.clearButtonText}>Clear Form</Text>
            </TouchableOpacity>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
  },
  modalDismissArea: {
    flex: 1,
  },
  modalContent: {
    backgroundColor: '#1A1A1A',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    height: '90%',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#333',
  },
  closeButton: {
    padding: 4,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#FFF',
  },
  scrollContainer: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 40,
  },
  section: {
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: COLORS.vegasGold,
    marginBottom: 12,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: '#9CA3AF',
    marginBottom: 6,
    marginTop: 12,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  input: {
    flex: 1,
    backgroundColor: '#2A2A2A',
    borderWidth: 1,
    borderColor: '#444',
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
    color: '#FFF',
  },
  twoColumnRow: {
    flexDirection: 'row',
    gap: 12,
  },
  halfInput: {
    flex: 1,
  },
  scanIconButton: {
    backgroundColor: 'rgba(174, 163, 109, 0.2)',
    borderWidth: 1,
    borderColor: COLORS.vegasGold,
    borderRadius: 8,
    padding: 12,
  },

  // Color Picker Styles
  colorPickerButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#2A2A2A',
    borderWidth: 1,
    borderColor: '#444',
    borderRadius: 8,
    padding: 12,
  },
  colorPickerButtonText: {
    fontSize: 16,
    color: '#FFF',
  },
  colorPickerDropdown: {
    backgroundColor: '#2A2A2A',
    borderWidth: 1,
    borderColor: '#444',
    borderRadius: 8,
    marginTop: 8,
    maxHeight: 200,
  },
  colorOption: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    gap: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#333',
  },
  colorOptionSelected: {
    backgroundColor: 'rgba(174, 163, 109, 0.2)',
  },
  colorDot: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#666',
  },
  colorOptionText: {
    flex: 1,
    fontSize: 16,
    color: '#FFF',
  },
  colorOptionTextSelected: {
    color: COLORS.vegasGold,
    fontWeight: 'bold',
  },

  // License Plate Scanner Styles
  scannerContainer: {
    alignItems: 'center',
  },
  licensePlateCameraWrapper: {
    width: '100%',
    height: 140, // License plate aspect ratio (wider than tall)
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: '#000',
    position: 'relative',
  },
  camera: {
    flex: 1,
  },
  licensePlateFrame: {
    position: 'absolute',
    top: 10,
    left: 20,
    right: 20,
    bottom: 10,
    borderWidth: 3,
    borderColor: COLORS.vegasGold,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
  },
  scanLine: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 2,
    backgroundColor: '#FF0000',
    shadowColor: '#FF0000',
    shadowOffset: {width: 0, height: 0},
    shadowOpacity: 0.8,
    shadowRadius: 4,
    elevation: 4,
  },
  noCamera: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 12,
  },
  noCameraText: {
    color: COLORS.textSecondary,
    fontSize: 14,
    textAlign: 'center',
  },
  scannerControls: {
    marginTop: 16,
    gap: 12,
    width: '100%',
  },
  scanButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.vegasGold,
    paddingVertical: 14,
    paddingHorizontal: 24,
    borderRadius: 8,
    gap: 8,
  },
  scanButtonText: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#000',
  },
  cancelScanButton: {
    alignItems: 'center',
    paddingVertical: 12,
  },
  cancelScanText: {
    fontSize: 14,
    color: COLORS.textSecondary,
    fontWeight: '600',
  },

  // Form buttons
  submitButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.vegasGold,
    paddingVertical: 16,
    paddingHorizontal: 24,
    borderRadius: 8,
    marginTop: 24,
    gap: 8,
  },
  submitButtonText: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#000',
  },
  clearButton: {
    alignItems: 'center',
    paddingVertical: 12,
    marginTop: 12,
  },
  clearButtonText: {
    fontSize: 14,
    color: COLORS.textSecondary,
    fontWeight: '600',
  },
});

export default ManualTicketEntryModal;
