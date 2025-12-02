import React, {useState, useEffect} from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  TouchableWithoutFeedback,
  Pressable,
  TextInput,
  Image,
  ActivityIndicator,
  ScrollView,
  Alert,
} from 'react-native';
import {Ionicons} from '../../utils/VectorIcons';
import {COLORS} from '../../constants/colors';
import {launchCamera} from 'react-native-image-picker';
import {supabase} from '../../utils/supabase';
import logger from '../../utils/logger/LoggerService.js';

// Dynamically import CameraVisionService to prevent crash if it fails to load
let CameraVisionService = null;
try {
  CameraVisionService = require('../../services/CameraVisionService').default;
} catch (error) {
  logger.warn('⚠️ CameraVisionService not available:', error.message);
}

// Common vehicle makes
const VEHICLE_MAKES = [
  'Tesla', 'BMW', 'Mercedes-Benz', 'Audi', 'Lexus', 'Porsche',
  'Land Rover', 'Range Rover', 'Jaguar', 'Bentley', 'Rolls-Royce',
  'Ferrari', 'Lamborghini', 'Maserati', 'Cadillac', 'Lincoln',
  'Acura', 'Infiniti', 'Genesis', 'Volvo', 'Alfa Romeo',
  'Toyota', 'Honda', 'Ford', 'Chevrolet', 'Dodge', 'Jeep',
  'RAM', 'GMC', 'Nissan', 'Mazda', 'Subaru', 'Volkswagen',
  'Hyundai', 'Kia', 'Other'
];

// Common vehicle colors
const VEHICLE_COLORS = [
  {name: 'Black', hex: '#1F2937'},
  {name: 'White', hex: '#F3F4F6'},
  {name: 'Silver', hex: '#9CA3AF'},
  {name: 'Gray', hex: '#6B7280'},
  {name: 'Red', hex: '#EF4444'},
  {name: 'Blue', hex: '#3B82F6'},
  {name: 'Green', hex: '#10B981'},
  {name: 'Yellow', hex: '#F59E0B'},
  {name: 'Orange', hex: '#F97316'},
  {name: 'Brown', hex: '#92400E'},
  {name: 'Gold', hex: '#D97706'},
  {name: 'Purple', hex: '#9333EA'},
];

// Popular models by make
const MODELS_BY_MAKE = {
  'Tesla': ['Model S', 'Model 3', 'Model X', 'Model Y', 'Cybertruck'],
  'BMW': ['3 Series', '5 Series', '7 Series', 'X3', 'X5', 'X7', 'M3', 'M5', 'i4', 'iX'],
  'Mercedes-Benz': ['C-Class', 'E-Class', 'S-Class', 'GLC', 'GLE', 'GLS', 'AMG GT', 'EQS'],
  'Audi': ['A4', 'A6', 'A8', 'Q5', 'Q7', 'Q8', 'e-tron', 'R8'],
  'Lexus': ['ES', 'IS', 'LS', 'RX', 'NX', 'GX', 'LX', 'LC'],
  'Porsche': ['911', 'Cayenne', 'Macan', 'Panamera', 'Taycan', 'Boxster', 'Cayman'],
  'Range Rover': ['Sport', 'Evoque', 'Velar', 'Defender', 'Classic'],
  'Land Rover': ['Discovery', 'Defender', 'Range Rover Sport', 'Range Rover'],
};

// Look up customer by license plate
const lookupCustomerByPlate = async licensePlate => {
  try {
    const {data, error} = await supabase
      .from('customers')
      .select('*')
      .contains('license_plates', [licensePlate])
      .single();

    if (error || !data) return null;
    return {
      customer_name: `${data.first_name || ''} ${data.last_name || ''}`.trim(),
      customer_phone: data.phone_number,
      vehicle_make: data.vehicle_make,
      vehicle_model: data.vehicle_model,
      vehicle_color: data.vehicle_color,
    };
  } catch (error) {
    console.error('Lookup error:', error);
    return null;
  }
};

/**
 * CreateGseatTicket
 * AI-powered Gseat ticket (DVT) creation with camera
 * Auto-detects: make, model, color, license plate
 */
const CreateGseatTicket = ({visible, onClose, onSubmit, ticket}) => {
  const [photo, setPhoto] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [vehicleData, setVehicleData] = useState({
    ticket_number: '',
    make: '',
    model: '',
    color: '',
    license_plate: '',
    customer_name: '',
    customer_phone: '',
  });
  const [customerFound, setCustomerFound] = useState(false);
  const [showMakePicker, setShowMakePicker] = useState(false);
  const [showModelPicker, setShowModelPicker] = useState(false);
  const [showColorPicker, setShowColorPicker] = useState(false);
  const [makeSearchQuery, setMakeSearchQuery] = useState('');
  const [customMake, setCustomMake] = useState('');

  // Log when modal opens
  useEffect(() => {
    if (visible) {
      logger.debug('📋 CreateGseatTicket modal opened');
      logger.debug('📋 STANDARD BOTTOM SHEET PATTERN - should work now!');
      setError(null);
    } else {
      logger.debug('📋 CreateGseatTicket modal closed');
    }
  }, [visible]);

  // Launch camera and analyze
  const handleTakePhoto = async () => {
    try {
      logger.debug('📷 Opening camera for ticket photo...');
      setError(null);

      const result = await launchCamera({
        mediaType: 'photo',
        quality: 0.8,
        saveToPhotos: false,
      });

      if (result.didCancel) {
        logger.debug('Camera cancelled by user');
        return;
      }

      if (result.errorCode) {
        const errorMsg = `Camera error: ${result.errorCode} - ${result.errorMessage}`;
        logger.error(errorMsg);
        setError(errorMsg);
        Alert.alert('Camera Error', result.errorMessage || 'Failed to open camera');
        return;
      }

      const photoUri = result.assets?.[0]?.uri;
      if (!photoUri) {
        logger.error('No photo URI in camera result');
        setError('No photo captured');
        Alert.alert('Error', 'Failed to capture photo');
        return;
      }

      logger.debug('✅ Photo captured:', photoUri);
      setPhoto(photoUri);
      setLoading(true);

      // Use AI vision to detect vehicle details (if available)
      if (CameraVisionService) {
        try {
          logger.debug('🔍 Analyzing vehicle with AI vision...');
          const analysis = await CameraVisionService.analyzeVehicle(photoUri);

          if (analysis.success) {
            const detectedPlate = analysis.licensePlate || '';
            logger.debug('Vehicle detected:', {make: analysis.make, model: analysis.model, plate: detectedPlate});

            // Check if license plate exists in database
            const customerProfile = await lookupCustomerByPlate(detectedPlate);

            if (customerProfile) {
              logger.debug('✅ Customer found in database!');
              setCustomerFound(true);
              setVehicleData({
                make: customerProfile.vehicle_make || analysis.make || '',
                model: customerProfile.vehicle_model || analysis.model || '',
                color: customerProfile.vehicle_color || analysis.color || '',
                license_plate: detectedPlate,
                customer_name: customerProfile.customer_name || '',
                customer_phone: customerProfile.customer_phone || '',
              });
            } else {
              logger.debug('No customer profile found for plate:', detectedPlate);
              setCustomerFound(false);
              setVehicleData({
                make: analysis.make || '',
                model: analysis.model || '',
                color: analysis.color || '',
                license_plate: detectedPlate,
                customer_name: '',
                customer_phone: '',
              });
            }
          } else {
            logger.warn('AI analysis failed, manual entry required:', analysis.error);
            setError('AI detection unavailable - please enter vehicle info manually');
          }
        } catch (visionError) {
          logger.error('Vision service error:', visionError);
          setError('AI detection failed - please enter vehicle info manually');
          // Don't crash, just let user enter data manually
        }
      } else {
        logger.debug('⚠️ CameraVisionService not available, skipping AI analysis');
        setError('AI detection unavailable - please enter vehicle info manually');
      }
    } catch (error) {
      logger.error('❌ Camera error:', error);
      setError(`Camera error: ${error.message}`);
      Alert.alert('Error', error.message || 'Failed to take photo');
    } finally {
      setLoading(false);
    }
  };

  // Submit ticket
  const handleSubmit = () => {
    if (!vehicleData.license_plate) {
      alert('License plate is required');
      return;
    }

    onSubmit({
      ...ticket,
      ...vehicleData,
      vehicle: `${vehicleData.make} ${vehicleData.model}`.trim(),
      photo_url: photo,
      front_image_url: photo,
      status: 'parked',
    });

    // Reset and close
    setPhoto(null);
    setVehicleData({make: '', model: '', color: '', license_plate: ''});
    onClose();
  };

  // Filter makes based on search
  const filteredMakes = VEHICLE_MAKES.filter(make =>
    make.toLowerCase().includes(makeSearchQuery.toLowerCase())
  );

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent={true}
      onRequestClose={onClose}
    >
      <View style={styles.modalOverlay}>
        <TouchableWithoutFeedback onPress={onClose}>
          <View style={styles.modalDismissArea} />
        </TouchableWithoutFeedback>

        <View style={styles.modalContent}>
          <ScrollView
            style={styles.scrollContainer}
            contentContainerStyle={styles.scrollContent}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={true}
          >
          {/* Header */}
          <View style={styles.header}>
            <Text style={styles.title}>Smart Ticket Create</Text>
            <TouchableOpacity
              onPress={() => {
                logger.debug('❌ Close button tapped');
                onClose();
              }}
              style={styles.closeButton}>
              <Ionicons name="close-circle" size={32} color={COLORS.vegasGold} />
            </TouchableOpacity>
          </View>

          {/* Error banner */}
          {error && (
            <View style={styles.errorBanner}>
              <Ionicons name="alert-circle" size={20} color="#F59E0B" />
              <Text style={styles.errorText}>{error}</Text>
            </View>
          )}

          {/* Photo preview */}
          {photo ? (
            <Image source={{uri: photo}} style={styles.photoPreview} />
          ) : (
            <TouchableOpacity
              style={styles.cameraButton}
              onPress={() => {
                logger.debug('🔘 Camera button tapped!');
                handleTakePhoto();
              }}
              activeOpacity={0.7}>
              <Ionicons name="camera" size={48} color={COLORS.vegasGold} />
              <Text style={styles.cameraText}>Take Vehicle Photo</Text>
              <Text style={styles.cameraSubtext}>
                AI will auto-detect make, model, color & plate
              </Text>
            </TouchableOpacity>
          )}

          {/* Loading indicator */}
          {loading && (
            <View style={styles.loadingContainer}>
              <ActivityIndicator size="large" color={COLORS.vegasGold} />
              <Text style={styles.loadingText}>Analyzing vehicle...</Text>
            </View>
          )}

          {/* Form fields */}
          <View style={styles.form}>
            <View style={styles.formRow}>
              <Text style={styles.label}>Ticket Number</Text>
              <TextInput
                style={[styles.input, styles.ticketNumberInput]}
                value={vehicleData.ticket_number || ''}
                onChangeText={text => setVehicleData({...vehicleData, ticket_number: text})}
                placeholder="Auto-generated"
                placeholderTextColor="#6B7280"
              />
            </View>

            <View style={styles.formRow}>
              <Text style={styles.label}>License Plate *</Text>
              <View style={styles.plateInputRow}>
                <TextInput
                  style={[styles.input, styles.plateInput, styles.plateInputWithButton]}
                  value={vehicleData.license_plate}
                  onChangeText={text => {
                    logger.debug('⌨️ License plate input changed:', text);
                    setVehicleData({...vehicleData, license_plate: text.toUpperCase()});
                  }}
                  onFocus={() => logger.debug('🔍 License plate input focused')}
                  placeholder="ABC123"
                  placeholderTextColor="#6B7280"
                  autoCapitalize="characters"
                />
                <TouchableOpacity
                  style={styles.scanPlateButton}
                  onPress={async () => {
                    try {
                      logger.debug('📷 Opening camera for license plate OCR...');
                      const result = await launchCamera({
                        mediaType: 'photo',
                        quality: 0.8,
                        saveToPhotos: false,
                      });

                      if (result.didCancel) return;
                      if (result.errorCode) {
                        Alert.alert('Camera Error', result.errorMessage || 'Failed to open camera');
                        return;
                      }

                      const photoUri = result.assets?.[0]?.uri;
                      if (!photoUri) {
                        Alert.alert('Error', 'Failed to capture photo');
                        return;
                      }

                      setLoading(true);

                      // Three-tier fallback system for license plate detection
                      if (CameraVisionService) {
                        // TIER 1: Try OpenAI Vision API first (cloud-based, most accurate)
                        try {
                          logger.debug('🤖 Attempting OpenAI Vision OCR...');
                          const aiResult = await CameraVisionService.detectLicensePlate(photoUri);

                          if (aiResult.licensePlate && aiResult.confidence > 0.5) {
                            logger.debug('✅ OpenAI Vision detected plate:', aiResult.licensePlate);
                            setVehicleData({...vehicleData, license_plate: aiResult.licensePlate.toUpperCase()});
                            setLoading(false);
                            return;
                          }

                          logger.warn('⚠️ OpenAI Vision failed or low confidence, trying ML Kit...');
                        } catch (aiError) {
                          logger.warn('❌ OpenAI Vision error, falling back to ML Kit:', aiError.message);
                        }

                        // TIER 2: Fallback to Google ML Kit (on-device, offline, fast)
                        try {
                          logger.debug('📱 Attempting ML Kit OCR (offline)...');
                          const mlkitResult = await CameraVisionService.detectLicensePlateWithMLKit(photoUri);

                          if (mlkitResult.licensePlate) {
                            logger.debug('✅ ML Kit detected plate:', mlkitResult.licensePlate);
                            setVehicleData({...vehicleData, license_plate: mlkitResult.licensePlate.toUpperCase()});
                            setLoading(false);
                            return;
                          }

                          logger.warn('⚠️ ML Kit failed to detect license plate, manual entry required');
                        } catch (mlkitError) {
                          logger.warn('❌ ML Kit error, falling back to manual entry:', mlkitError.message);
                        }
                      }

                      // TIER 3: Final fallback - Manual entry
                      setLoading(false);
                      Alert.alert(
                        'OCR Failed',
                        'Could not automatically detect license plate. Please enter it manually from the photo.',
                        [{text: 'OK'}]
                      );
                    } catch (error) {
                      setLoading(false);
                      logger.error('License plate scan error:', error);
                      Alert.alert('Error', 'Failed to scan license plate');
                    }
                  }}
                  activeOpacity={0.7}>
                  <Ionicons name="barcode" size={24} color={COLORS.vegasGold} />
                </TouchableOpacity>
              </View>
            </View>

            <View style={styles.formRow}>
              <Text style={styles.label}>Make</Text>
              <TouchableOpacity
                style={styles.pickerButton}
                onPress={() => setShowMakePicker(!showMakePicker)}>
                <Text style={styles.pickerButtonText}>
                  {vehicleData.make || 'Select Make'}
                </Text>
                <Ionicons name="chevron-down" size={20} color={COLORS.vegasGold} />
              </TouchableOpacity>
              {showMakePicker && (
                <View style={styles.pickerDropdown}>
                  <TextInput
                    style={styles.searchInput}
                    placeholder="Search makes..."
                    placeholderTextColor="#6B7280"
                    value={makeSearchQuery}
                    onChangeText={setMakeSearchQuery}
                  />
                  <ScrollView style={styles.pickerScrollView} nestedScrollEnabled>
                    {filteredMakes.map(make => (
                      <TouchableOpacity
                        key={make}
                        style={styles.pickerItem}
                        onPress={() => {
                          setVehicleData({...vehicleData, make, model: ''});
                          setShowMakePicker(false);
                          setMakeSearchQuery('');
                        }}>
                        <Text style={styles.pickerItemText}>{make}</Text>
                      </TouchableOpacity>
                    ))}
                    <View style={styles.addCustomSection}>
                      <Text style={styles.addCustomLabel}>Not in list?</Text>
                      <View style={styles.addCustomRow}>
                        <TextInput
                          style={styles.customMakeInput}
                          placeholder="Type custom make..."
                          placeholderTextColor="#6B7280"
                          value={customMake}
                          onChangeText={setCustomMake}
                        />
                        <TouchableOpacity
                          style={styles.addCustomButton}
                          onPress={() => {
                            if (customMake.trim()) {
                              setVehicleData({...vehicleData, make: customMake.trim(), model: ''});
                              setShowMakePicker(false);
                              setCustomMake('');
                              setMakeSearchQuery('');
                            }
                          }}>
                          <Ionicons name="add-circle" size={24} color={COLORS.vegasGold} />
                        </TouchableOpacity>
                      </View>
                    </View>
                  </ScrollView>
                </View>
              )}
            </View>

            <View style={styles.formRow}>
              <Text style={styles.label}>Model</Text>
              <TouchableOpacity
                style={styles.pickerButton}
                onPress={() => setShowModelPicker(!showModelPicker)}>
                <Text style={styles.pickerButtonText}>
                  {vehicleData.model || 'Select Model'}
                </Text>
                <Ionicons name="chevron-down" size={20} color={COLORS.vegasGold} />
              </TouchableOpacity>
              {showModelPicker && vehicleData.make && MODELS_BY_MAKE[vehicleData.make] && (
                <ScrollView style={styles.pickerDropdown} nestedScrollEnabled>
                  {MODELS_BY_MAKE[vehicleData.make].map(model => (
                    <TouchableOpacity
                      key={model}
                      style={styles.pickerItem}
                      onPress={() => {
                        setVehicleData({...vehicleData, model});
                        setShowModelPicker(false);
                      }}>
                      <Text style={styles.pickerItemText}>{model}</Text>
                    </TouchableOpacity>
                  ))}
                  <TouchableOpacity
                    style={styles.pickerItem}
                    onPress={() => setShowModelPicker(false)}>
                    <TextInput
                      style={styles.customInput}
                      placeholder="Type custom model..."
                      placeholderTextColor="#6B7280"
                      value={vehicleData.model}
                      onChangeText={text => setVehicleData({...vehicleData, model: text})}
                    />
                  </TouchableOpacity>
                </ScrollView>
              )}
            </View>

            <View style={styles.formRow}>
              <Text style={styles.label}>Color</Text>
              <TouchableOpacity
                style={styles.pickerButton}
                onPress={() => setShowColorPicker(!showColorPicker)}>
                <View style={styles.colorPreview}>
                  {vehicleData.color && (
                    <View
                      style={[
                        styles.colorDot,
                        {backgroundColor: VEHICLE_COLORS.find(c => c.name === vehicleData.color)?.hex || COLORS.vegasGold}
                      ]}
                    />
                  )}
                  <Text style={styles.pickerButtonText}>
                    {vehicleData.color || 'Select Color'}
                  </Text>
                </View>
                <Ionicons name="chevron-down" size={20} color={COLORS.vegasGold} />
              </TouchableOpacity>
              {showColorPicker && (
                <View style={styles.colorPickerGrid}>
                  {VEHICLE_COLORS.map(color => (
                    <TouchableOpacity
                      key={color.name}
                      style={styles.colorOption}
                      onPress={() => {
                        setVehicleData({...vehicleData, color: color.name});
                        setShowColorPicker(false);
                      }}>
                      <View style={[styles.colorCircle, {backgroundColor: color.hex}]} />
                      <Text style={styles.colorName}>{color.name}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              )}
            </View>

            {/* Customer info - auto-filled if found */}
            {customerFound && (
              <View style={styles.customerFoundBanner}>
                <Ionicons name="checkmark-circle" size={20} color="#10B981" />
                <Text style={styles.customerFoundText}>Customer recognized!</Text>
              </View>
            )}

            <View style={styles.formRow}>
              <Text style={styles.label}>Customer Phone</Text>
              <TextInput
                style={styles.input}
                value={vehicleData.customer_phone}
                onChangeText={text =>
                  setVehicleData({...vehicleData, customer_phone: text})
                }
                placeholder="+1-555-0000"
                placeholderTextColor="#6B7280"
                keyboardType="phone-pad"
                editable={!customerFound}
              />
            </View>
          </View>

          {/* Actions */}
          <View style={styles.actions}>
            {photo && (
              <TouchableOpacity style={styles.retakeButton} onPress={handleTakePhoto}>
                <Ionicons name="camera" size={20} color={COLORS.vegasGold} />
                <Text style={styles.retakeText}>Retake</Text>
              </TouchableOpacity>
            )}

            <TouchableOpacity
              style={styles.submitButton}
              onPress={handleSubmit}
              disabled={!vehicleData.license_plate}>
              <Text style={styles.submitButtonText}>Create Ticket</Text>
            </TouchableOpacity>
          </View>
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
    height: '90%', // Force height instead of maxHeight
  },
  scrollContainer: {
    flex: 1,
  },
  scrollContent: {
    padding: 20,
    paddingBottom: 40,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  title: {
    fontSize: 22,
    fontWeight: 'bold',
    color: COLORS.vegasGold,
  },
  closeButton: {
    padding: 4,
  },
  photoPreview: {
    width: '100%',
    height: 200,
    borderRadius: 12,
    marginBottom: 16,
  },
  cameraButton: {
    backgroundColor: 'rgba(174, 163, 109, 0.1)',
    borderWidth: 2,
    borderColor: COLORS.vegasGold,
    borderStyle: 'dashed',
    borderRadius: 12,
    padding: 40,
    alignItems: 'center',
    marginBottom: 20,
  },
  cameraText: {
    fontSize: 18,
    fontWeight: 'bold',
    color: COLORS.vegasGold,
    marginTop: 12,
  },
  cameraSubtext: {
    fontSize: 13,
    color: '#9CA3AF',
    marginTop: 6,
    textAlign: 'center',
  },
  loadingContainer: {
    alignItems: 'center',
    marginVertical: 20,
  },
  loadingText: {
    color: COLORS.vegasGold,
    marginTop: 12,
    fontSize: 14,
  },
  form: {
    marginBottom: 20,
  },
  formRow: {
    marginBottom: 16,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.textPrimary,
    marginBottom: 6,
  },
  input: {
    backgroundColor: '#2A2A2A',
    borderWidth: 1,
    borderColor: 'rgba(174, 163, 109, 0.3)',
    borderRadius: 8,
    padding: 12,
    color: '#FFFFFF',
    fontSize: 16,
  },
  plateInput: {
    fontSize: 18,
    fontWeight: 'bold',
    letterSpacing: 1,
  },
  plateInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  plateInputWithButton: {
    flex: 1,
  },
  scanPlateButton: {
    backgroundColor: 'rgba(174, 163, 109, 0.1)',
    borderWidth: 1,
    borderColor: COLORS.vegasGold,
    borderRadius: 8,
    padding: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  ticketNumberInput: {
    fontSize: 18,
    fontWeight: 'bold',
    textAlign: 'center',
  },
  actions: {
    flexDirection: 'row',
    gap: 12,
  },
  retakeButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'transparent',
    borderWidth: 2,
    borderColor: COLORS.vegasGold,
    borderRadius: 8,
    paddingVertical: 14,
    gap: 8,
  },
  retakeText: {
    color: COLORS.vegasGold,
    fontSize: 16,
    fontWeight: 'bold',
  },
  submitButton: {
    flex: 2,
    backgroundColor: COLORS.vegasGold,
    borderRadius: 8,
    paddingVertical: 14,
    alignItems: 'center',
  },
  submitButtonText: {
    color: '#000',
    fontSize: 16,
    fontWeight: 'bold',
  },
  customerFoundBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(16, 185, 129, 0.1)',
    padding: 10,
    borderRadius: 6,
    marginBottom: 12,
    gap: 8,
  },
  customerFoundText: {
    color: '#10B981',
    fontSize: 14,
    fontWeight: '600',
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(245, 158, 11, 0.1)',
    padding: 12,
    borderRadius: 6,
    marginBottom: 12,
    gap: 8,
    borderWidth: 1,
    borderColor: 'rgba(245, 158, 11, 0.3)',
  },
  errorText: {
    color: '#F59E0B',
    fontSize: 13,
    fontWeight: '500',
    flex: 1,
  },
  pickerButton: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#2A2A2A',
    borderWidth: 1,
    borderColor: 'rgba(174, 163, 109, 0.3)',
    borderRadius: 8,
    padding: 12,
  },
  pickerButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
  },
  pickerDropdown: {
    backgroundColor: '#1A1A1A',
    borderWidth: 1,
    borderColor: COLORS.vegasGold,
    borderRadius: 8,
    marginTop: 8,
    maxHeight: 300,
  },
  pickerScrollView: {
    maxHeight: 200,
  },
  searchInput: {
    backgroundColor: '#2A2A2A',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(174, 163, 109, 0.3)',
    padding: 12,
    color: '#FFFFFF',
    fontSize: 16,
  },
  pickerItem: {
    padding: 12,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(174, 163, 109, 0.2)',
  },
  pickerItemText: {
    color: '#FFFFFF',
    fontSize: 16,
  },
  customInput: {
    color: '#FFFFFF',
    fontSize: 16,
  },
  colorPreview: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  colorDot: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.3)',
  },
  colorPickerGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginTop: 12,
    padding: 12,
    backgroundColor: '#1A1A1A',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: COLORS.vegasGold,
  },
  colorOption: {
    alignItems: 'center',
    width: '22%',
  },
  colorCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 2,
    borderColor: 'rgba(255, 255, 255, 0.3)',
    marginBottom: 4,
  },
  colorName: {
    color: '#FFFFFF',
    fontSize: 11,
    textAlign: 'center',
  },
  addCustomSection: {
    padding: 12,
    borderTopWidth: 2,
    borderTopColor: COLORS.vegasGold,
    backgroundColor: 'rgba(174, 163, 109, 0.1)',
  },
  addCustomLabel: {
    color: COLORS.vegasGold,
    fontSize: 12,
    fontWeight: 'bold',
    marginBottom: 8,
  },
  addCustomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  customMakeInput: {
    flex: 1,
    backgroundColor: '#2A2A2A',
    borderWidth: 1,
    borderColor: 'rgba(174, 163, 109, 0.3)',
    borderRadius: 6,
    padding: 10,
    color: '#FFFFFF',
    fontSize: 16,
  },
  addCustomButton: {
    padding: 8,
  },
});

export default CreateGseatTicket;
