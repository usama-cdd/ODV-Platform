import React, {useState, useRef, useEffect} from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  TextInput,
  ScrollView,
  Alert,
  ActivityIndicator,
  Switch,
} from 'react-native';
import {Camera, useCameraDevice, useCameraPermission} from 'react-native-vision-camera';
import {Ionicons} from '../../utils/VectorIcons';
import {COLORS} from '../../constants/colors';
import {supabase} from '../../utils/supabase';
import CameraVisionService from '../../services/CameraVisionService';
import TicketService from '../../services/TicketService';
import AssignmentService from '../../services/AssignmentService';
import ServiceManager from '../../services/ServiceManager';
import ValetProfileService from '../../services/ValetProfileService';
import {Picker} from '@react-native-picker/picker';
import SearchableVehiclePicker from '../vehicle/SearchableVehiclePicker';
import logger from '../../utils/logger/LoggerService';
import PTTButton from '../voice/PTTButton';
import OpalVoiceService from '../../services/voice/OpalVoiceService';
import screenContextService from '../../services/voice/ScreenContextService';

const VEHICLE_COLORS = [
  {name: 'Black', hex: '#000000'},
  {name: 'White', hex: '#FFFFFF'},
  {name: 'Gray', hex: '#808080'},
  {name: 'Red', hex: '#DC143C'},
  {name: 'Blue', hex: '#4169E1'},
  {name: 'Green', hex: '#228B22'},
  {name: 'Brown', hex: '#8B4513'},
  {name: 'Yellow', hex: '#FFD700'},
];

// Vehicle types (body styles) - simple categories instead of specific models
const VEHICLE_TYPES = [
  {id: '1', name: 'Sedan'},
  {id: '2', name: 'SUV'},
  {id: '3', name: 'Truck'},
  {id: '4', name: 'Coupe'},
  {id: '5', name: 'Convertible'},
  {id: '6', name: 'Van'},
  {id: '7', name: 'Wagon'},
  {id: '8', name: 'Hatchback'},
];

/**
 * ImprovedTicketModal - Smart customer/vehicle matching
 *
 * Smart Lookup Logic:
 * 1. License plate first → check for existing vehicle
 * 2. If found → auto-populate customer + vehicle
 * 3. If phone entered → check if customer exists
 * 4. Handle scenarios:
 *    - New plate + known customer → Add vehicle to profile
 *    - Same plate + different vehicle → Update vehicle
 *    - Multiple vehicles → Show selector
 */
const ImprovedTicketModal = ({
  visible,
  onClose,
  onSubmit,
  currentUser,
  currentService,
  serviceId,
  assignmentId,
}) => {
  // Camera states
  const [showVehicleCamera, setShowVehicleCamera] = useState(false);
  const [showPlateScanner, setShowPlateScanner] = useState(false);
  const {hasPermission, requestPermission} = useCameraPermission();
  const device = useCameraDevice('back');
  const cameraRef = useRef(null);

  // Form states
  const [licensePlate, setLicensePlate] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [showNameField, setShowNameField] = useState(false);
  const [smsConsent, setSmsConsent] = useState(false);

  // Vehicle states
  const [vehicleMakes, setVehicleMakes] = useState([]);
  const [selectedMake, setSelectedMake] = useState('');
  const [selectedModel, setSelectedModel] = useState(''); // Now vehicle type (Sedan, SUV, etc.)
  const [vehicleColor, setVehicleColor] = useState('');

  // Lookup states
  const [lookingUp, setLookingUp] = useState(false);
  const [customerFound, setCustomerFound] = useState(null);
  const [vehicleFound, setVehicleFound] = useState(null);
  const [customerVehicles, setCustomerVehicles] = useState([]);
  const [matchStatus, setMatchStatus] = useState(null);

  // UI states
  const [loading, setLoading] = useState(false);
  const [loadingMakes, setLoadingMakes] = useState(false);
  const [photoTaken, setPhotoTaken] = useState(false);
  const [processingPhoto, setProcessingPhoto] = useState(false);
  const [showMakePicker, setShowMakePicker] = useState(false);
  const [showModelPicker, setShowModelPicker] = useState(false);

  // PTT Voice state
  const [pttListening, setPttListening] = useState(false);
  const [pttProcessing, setPttProcessing] = useState(false);

  // Load vehicle makes on mount
  useEffect(() => {
    if (visible) {
      loadVehicleMakes();
    }
  }, [visible]);

  // Auto-lookup when license plate changes
  useEffect(() => {
    if (licensePlate && licensePlate.length >= 3) {
      const timer = setTimeout(() => {
        lookupByLicensePlate();
      }, 800); // Debounce
      return () => clearTimeout(timer);
    } else {
      setMatchStatus(null);
      setVehicleFound(null);
    }
  }, [licensePlate]);

  // Auto-lookup when phone changes
  useEffect(() => {
    if (customerPhone && customerPhone.length >= 10) {
      const timer = setTimeout(() => {
        lookupByPhone();
      }, 800);
      return () => clearTimeout(timer);
    }
  }, [customerPhone]);


  const loadVehicleMakes = async () => {
    if (vehicleMakes.length > 0) {
      logger.info('[ImprovedTicketModal] Makes already loaded:', vehicleMakes.length);
      return; // Already loaded
    }

    try {
      setLoadingMakes(true);
      logger.info('[ImprovedTicketModal] Loading vehicle makes...');
      const {data, error} = await supabase
        .from('vehicle_makes')
        .select('id, make_name, logo_url, is_active')
        .eq('is_active', true)
        .order('make_name');

      if (error) {
        logger.error('[ImprovedTicketModal] Error from Supabase:', error);
        throw error;
      }

      logger.info('[ImprovedTicketModal] Received makes:', data?.length || 0);

      // Transform to match picker format
      const formattedMakes = (data || []).map(make => ({
        id: make.id,
        name: make.make_name,
        logo_url: make.logo_url,
        is_luxury: false, // We can add this to query if needed
      }));

      logger.info('[ImprovedTicketModal] Formatted makes:', formattedMakes.length);
      setVehicleMakes(formattedMakes);
    } catch (error) {
      logger.error('[ImprovedTicketModal] Error loading makes:', error);
      Alert.alert('Error', 'Failed to load vehicle makes: ' + error.message);
    } finally {
      setLoadingMakes(false);
    }
  };


  const lookupByLicensePlate = async () => {
    if (!licensePlate || licensePlate.length < 3) return;

    setLookingUp(true);
    try {
      // Search for existing ticket with this plate
      const {data: tickets, error} = await supabase
        .from('tickets')
        .select(`
          id,
          license_plate,
          vehicle_make,
          vehicle_model,
          vehicle_color,
          customer_name,
          customer_phone
        `)
        .ilike('license_plate', licensePlate)
        .order('created_at', {ascending: false})
        .limit(1);

      if (error) throw error;

      if (tickets && tickets.length > 0) {
        const ticket = tickets[0];
        setVehicleFound(ticket);
        setCustomerFound({
          name: ticket.customer_name,
          phone: ticket.customer_phone,
        });

        // Auto-populate fields
        setCustomerPhone(ticket.customer_phone || '');
        setCustomerName(ticket.customer_name || '');
        setSelectedMake(ticket.vehicle_make || '');
        setSelectedModel(ticket.vehicle_model || '');
        setVehicleColor(ticket.vehicle_color || '');
        setShowNameField(!!ticket.customer_name);

        setMatchStatus({
          type: 'full_match',
          message: `Welcome back${ticket.customer_name ? ', ' + ticket.customer_name.split(' ')[0] : ''}!`,
        });
      } else {
        setMatchStatus({
          type: 'new_plate',
          message: 'New license plate',
        });
      }
    } catch (error) {
      logger.error('[Lookup] Error looking up plate:', error);
    } finally {
      setLookingUp(false);
    }
  };

  const lookupByPhone = async () => {
    if (!customerPhone || customerPhone.length < 10) return;

    try {
      // Search for existing customer by phone
      const {data: tickets, error} = await supabase
        .from('tickets')
        .select(`
          id,
          license_plate,
          vehicle_make,
          vehicle_model,
          vehicle_color,
          customer_name,
          customer_phone
        `)
        .eq('customer_phone', customerPhone)
        .order('created_at', {ascending: false});

      if (error) throw error;

      if (tickets && tickets.length > 0) {
        const customerTickets = tickets;
        setCustomerVehicles(customerTickets);

        const latestTicket = customerTickets[0];
        setCustomerFound({
          name: latestTicket.customer_name,
          phone: latestTicket.customer_phone,
        });
        setCustomerName(latestTicket.customer_name || '');
        setShowNameField(!!latestTicket.customer_name);

        // Check if vehicle matches
        if (vehicleFound) {
          // Have both plate and phone data
          if (latestTicket.license_plate === licensePlate) {
            // Same plate - check if vehicle changed
            const vehicleChanged =
              latestTicket.vehicle_make !== selectedMake ||
              latestTicket.vehicle_model !== selectedModel;

            if (vehicleChanged && selectedMake && selectedModel) {
              setMatchStatus({
                type: 'vehicle_update',
                message: `Same plate, new car? Update from ${latestTicket.vehicle_make} ${latestTicket.vehicle_model}?`,
                oldVehicle: `${latestTicket.vehicle_make} ${latestTicket.vehicle_model}`,
                newVehicle: `${selectedMake} ${selectedModel}`,
              });
            }
          } else {
            // Different plate - add new vehicle to customer
            setMatchStatus({
              type: 'add_vehicle',
              message: `Add ${selectedMake} ${selectedModel} to ${latestTicket.customer_name}'s profile?`,
            });
          }
        } else if (!selectedMake || !selectedModel) {
          // Customer found but no vehicle info yet
          setMatchStatus({
            type: 'known_customer',
            message: `Customer found! Enter vehicle details to continue.`,
          });
        }
      }
    } catch (error) {
      logger.error('[Lookup] Error looking up phone:', error);
    }
  };

  const handleTakePhoto = async () => {
    if (!hasPermission) {
      const granted = await requestPermission();
      if (!granted) {
        Alert.alert('Camera Permission', 'Camera access is required');
        return;
      }
    }
    setShowVehicleCamera(true);
  };

  const handleCapturePhoto = async () => {
    if (!cameraRef.current) return;

    setProcessingPhoto(true);
    try {
      const photo = await cameraRef.current.takePhoto();
      setPhotoTaken(true);
      setShowVehicleCamera(false);

      // Process with AI
      const analysis = await CameraVisionService.analyzeVehicle(photo.path);
      console.log('analysis======>>',analysis)

      if (analysis) {
        if (analysis.make) setSelectedMake(analysis.make);
        if (analysis.model) setSelectedModel(analysis.model);
        if (analysis.color) setVehicleColor(analysis.color);
        if (analysis.licensePlate) setLicensePlate(analysis.licensePlate);

        Alert.alert('✅ Photo Analyzed', 'Vehicle details extracted!');
      }
    } catch (error) {
      logger.error('[Photo] Error:', error);
      Alert.alert('Error', 'Failed to process photo');
    } finally {
      setProcessingPhoto(false);
    }
  };

  const handleOpenPlateScanner = async () => {
    if (!hasPermission) {
      const granted = await requestPermission();
      if (!granted) return;
    }
    setShowPlateScanner(true);
  };

  const handleSubmit = async () => {
    // Validation
    if (!licensePlate) {
      Alert.alert('Required', 'Please enter license plate');
      return;
    }

    if (!selectedMake || !selectedModel) {
      Alert.alert('Required', 'Please select vehicle make and model');
      return;
    }

    if (!customerPhone) {
      Alert.alert('Required', 'Please enter phone number');
      return;
    }

    setLoading(true);
    try {
      // Track what was auto-created
      let serviceCreated = false;
      let assignmentCreated = false;

      // Create service if needed
      let activeServiceId = serviceId;
      if (!activeServiceId && currentService?.location_id && currentService?.client_id) {
        logger.info('📋 Auto-creating service for ticket...');
        const serviceResult = await ServiceManager.ensureActiveService(
          currentService.client_id,
          currentService.location_id,
        );
        if (!serviceResult.success) {
          Alert.alert('Error', 'Failed to create service');
          return;
        }
        activeServiceId = serviceResult.service.id;
        serviceCreated = serviceResult.created === true; // Track if newly created
        if (serviceCreated) {
          logger.info('✅ Service auto-created:', activeServiceId);
        }
      }

      // Create assignment if needed - IMPORTANT: Get current valet ID (not auth ID)
      const valetId = await ValetProfileService.getCurrentValetId();
      if (!valetId) {
        Alert.alert('Error', 'Unable to verify your valet account. Please contact management.');
        return;
      }

      logger.info('🔍 [DEBUG] Calling ensureActiveAssignment...', {
        valetId,
        locationId: currentService?.location_id,
      });

      const assignmentResult = await AssignmentService.ensureActiveAssignment(
        valetId, // Use valet ID, not auth ID
        currentService?.location_id,
        {skipProximityCheck: true}, // Skip GPS check for testing/development
      );

      logger.info('🔍 [DEBUG] Assignment result:', {
        success: assignmentResult.success,
        created: assignmentResult.created,
        statusUpdated: assignmentResult.statusUpdated,
        assignmentId: assignmentResult.assignment?.id,
        assignmentStatus: assignmentResult.assignment?.status,
      });

      if (!assignmentResult.success) {
        Alert.alert('Error', 'Failed to create assignment: ' + (assignmentResult.error || 'Unknown error'));
        return;
      }
      assignmentCreated = assignmentResult.created === true; // Track if newly created
      if (assignmentCreated) {
        logger.info('✅ Assignment auto-created:', assignmentResult.assignment.id);
      }
      if (assignmentResult.statusUpdated) {
        logger.info('✅ Assignment status updated to active:', assignmentResult.assignment.id);
      }

      // Create ticket - needs both service_id AND assignment_id (required by RLS policy)
      const ticketData = {
        service_id: activeServiceId,
        // assignment_id: assignmentResult.assignment.id, // ✅ REQUIRED by RLS policy
        assignment_id: assignmentResult.assignment.id, // ✅ REQUIRED by RLS policy
        license_plate: licensePlate.toUpperCase(),
        vehicle_make: selectedMake,
        vehicle_model: selectedModel,
        vehicle_color: vehicleColor,
        customer_phone: customerPhone,
        customer_name: showNameField ? customerName : null,
        status: 'created', // Must be 'created' to appear in Intake tab
        created_by: valetId, // Use valet ID, not auth ID
        smsMethod: 'native', // Use native SMS until Twilio A2P registration approved
        valetName: currentUser?.user_metadata?.display_name || 'Your Valet',
        valetId: valetId,
        // TCPA compliance - SMS consent tracking
        sms_consent_given: smsConsent,
        sms_consent_timestamp: smsConsent ? new Date().toISOString() : null,
      };

      const ticket = await TicketService.createTicket(ticketData);

      Alert.alert('✅ Success', 'Ticket created!');

      // Pass ticket with auto-creation metadata
      onSubmit({
        ...ticket,
        _autoCreated: {
          service: serviceCreated,
          assignment: assignmentCreated,
        }
      });
      handleClose();
    } catch (error) {
      logger.error('[Submit] Error:', error);
      Alert.alert('Error', error.message || 'Failed to create ticket');
    } finally {
      setLoading(false);
    }
  };

  const handleClose = () => {
    // Reset form
    setLicensePlate('');
    setCustomerPhone('');
    setCustomerName('');
    setSelectedMake('');
    setSelectedModel('');
    setVehicleColor('');
    setShowNameField(false);
    setCustomerFound(null);
    setVehicleFound(null);
    setMatchStatus(null);
    setPhotoTaken(false);
    onClose();
  };

  /**
   * PTT Voice Handlers - Opal voice input for hands-free form filling
   */
  const handlePTTPress = async () => {
    logger.debug('🎤 PTT Recording started in ticket modal');
    setPttListening(true);

    try {
      await OpalVoiceService.startRecording();
    } catch (error) {
      logger.error('PTT Start recording error:', error);
      setPttListening(false);
    }
  };

  const handlePTTRelease = async () => {
    logger.debug('🎤 PTT Recording stopped in ticket modal');
    setPttListening(false);
    setPttProcessing(true);

    try {
      const result = await OpalVoiceService.stopRecording();

      if (result.transcription) {
        // Process voice with context-aware system
        const context = await screenContextService.getFullContext();
        await OpalVoiceService.processVoiceCommand(result.transcription, {
          ...context,
          interface: 'ticket_modal_ptt',
        });
      }
    } catch (error) {
      logger.error('PTT Process voice error:', error);
    } finally {
      setPttProcessing(false);
    }
  };

  // Render camera view
  if (showVehicleCamera) {
    return (
      <Modal visible={visible} animationType="slide">
        <View style={styles.cameraContainer}>
          {device && hasPermission ? (
            <Camera
              ref={cameraRef}
              style={StyleSheet.absoluteFill}
              device={device}
              isActive={showVehicleCamera}
              photo={true}
            />
          ) : (
            <View style={{flex: 1, justifyContent: 'center', alignItems: 'center'}}>
              <ActivityIndicator size="large" color={COLORS.vegasGold} />
            </View>
          )}
          <View style={styles.cameraControls}>
            <TouchableOpacity
              style={styles.closeButton}
              onPress={() => setShowVehicleCamera(false)}>
              <Ionicons name="close" size={32} color="#fff" />
            </TouchableOpacity>
            <TouchableOpacity style={styles.captureButton} onPress={handleCapturePhoto}>
              <Ionicons name="camera" size={32} color="#000" />
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    );
  }

  // Main form
  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent={true}
      onRequestClose={handleClose}>
      <View style={styles.modalOverlay}>
        <View style={styles.modalContent}>
          {/* Header */}
          <View style={styles.header}>
            <TouchableOpacity onPress={handleClose}>
              <Ionicons name="close" size={28} color="#FFF" />
            </TouchableOpacity>
            <Text style={styles.headerTitle}>Create Ticket</Text>
            <View style={{width: 28}} />
          </View>

          <ScrollView
            style={styles.scrollContainer}
            contentContainerStyle={styles.scrollContent}
            keyboardShouldPersistTaps="handled">

            {/* 1. PHOTO BUTTON - PRIMARY ACTION */}
            <TouchableOpacity style={styles.photoButton} onPress={handleTakePhoto}>
              <Ionicons name="camera" size={48} color="#000" />
              <Text style={styles.photoButtonText}>
                {photoTaken ? '✓ Photo Taken' : 'Take Vehicle Photo'}
              </Text>
              {processingPhoto && <ActivityIndicator size="small" color="#000" style={{marginLeft: 10}} />}
            </TouchableOpacity>

            {/* Match Status Banner */}
            {matchStatus && (
              <View style={[styles.statusBanner, styles[matchStatus.type]]}>
                <Ionicons
                  name={matchStatus.type === 'full_match' ? 'checkmark-circle' : 'information-circle'}
                  size={20}
                  color={matchStatus.type === 'full_match' ? '#4CAF50' : COLORS.vegasGold}
                />
                <Text style={styles.statusText}>{matchStatus.message}</Text>
              </View>
            )}

            {/* 2. LICENSE PLATE + SCANNER INSIDE */}
            <View style={styles.section}>
              <View style={styles.plateInputContainer}>
                <TextInput
                  style={styles.plateInput}
                  placeholder="LICENSE PLATE"
                  placeholderTextColor={COLORS.vegasGold}
                  value={licensePlate}
                  onChangeText={text => setLicensePlate(text.toUpperCase())}
                  autoCapitalize="characters"
                  maxLength={10}
                />
                <TouchableOpacity style={styles.scanIconInside} onPress={handleOpenPlateScanner}>
                  <Ionicons name="barcode-outline" size={28} color={COLORS.vegasGold} />
                </TouchableOpacity>
                {lookingUp && <ActivityIndicator size="small" color={COLORS.vegasGold} style={styles.loadingIndicator} />}
              </View>
            </View>

            {/* 3 & 4. MAKE + TYPE - TWO COLUMNS */}
            <View style={styles.section}>
              <View style={styles.twoColumnRow}>
                {/* Make Column */}
                <View style={styles.column}>
                  <TouchableOpacity
                    style={styles.pickerButton}
                    onPress={() => {
                      logger.info('[ImprovedTicketModal] Opening make picker. Items:', vehicleMakes.length);
                      if (vehicleMakes.length === 0) {
                        Alert.alert('Loading...', 'Please wait while vehicle makes load');
                        return;
                      }
                      setShowMakePicker(true);
                    }}
                    disabled={loadingMakes}>
                    {loadingMakes ? (
                      <ActivityIndicator size="small" color={COLORS.vegasGold} />
                    ) : (
                      <>
                        <Text style={[styles.pickerButtonText, !selectedMake && styles.placeholderText]}>
                          {selectedMake || 'MAKE'}
                        </Text>
                        <View style={styles.chevronIcon}>
                          <Ionicons name="chevron-down" size={20} color={COLORS.vegasGold} />
                        </View>
                      </>
                    )}
                  </TouchableOpacity>
                </View>

                {/* Type Column */}
                <View style={styles.column}>
                  <TouchableOpacity
                    style={styles.pickerButton}
                    onPress={() => setShowModelPicker(true)}
                    disabled={!selectedMake}>
                    <Text style={[styles.pickerButtonText, !selectedModel && styles.placeholderText, !selectedMake && styles.disabledText]}>
                      {selectedModel || 'TYPE'}
                    </Text>
                    <View style={styles.chevronIcon}>
                      <Ionicons name="chevron-down" size={20} color={selectedMake ? COLORS.vegasGold : '#666'} />
                    </View>
                  </TouchableOpacity>
                </View>
              </View>
            </View>

            {/* 5. COLOR - HORIZONTAL ROW */}
            <View style={styles.section}>
              <View style={styles.colorRowContainer}>
                {VEHICLE_COLORS.map(color => (
                  <TouchableOpacity
                    key={color.name}
                    style={[
                      styles.colorChip,
                      {backgroundColor: color.hex},
                      vehicleColor === color.name && styles.colorChipSelected,
                      vehicleColor && vehicleColor !== color.name && styles.colorChipDimmed
                    ]}
                    onPress={() => setVehicleColor(color.name)}
                  />
                ))}
              </View>
            </View>

            {/* 6. PHONE NUMBER */}
            <View style={styles.section}>
              <TextInput
                style={styles.input}
                placeholder="PHONE NUMBER"
                placeholderTextColor={COLORS.vegasGold}
                value={customerPhone}
                onChangeText={setCustomerPhone}
                keyboardType="phone-pad"
              />
            </View>

            {/* SMS CONSENT - TCPA Compliance */}
            {customerPhone && (
              <TouchableOpacity
                style={styles.consentContainer}
                onPress={() => setSmsConsent(!smsConsent)}
                activeOpacity={0.7}>
                <View style={[styles.checkbox, smsConsent && styles.checkboxChecked]}>
                  {smsConsent && <Ionicons name="checkmark" size={16} color="#000" />}
                </View>
                <Text style={styles.consentText}>
                  I agree to receive text messages from Open Door Valet.{' '}
                  <Text style={styles.consentSubtext}>
                    Reply STOP to opt out.
                  </Text>
                </Text>
              </TouchableOpacity>
            )}

            {/* 7. ADD NAME CHECKBOX */}
            <View style={styles.checkboxRow}>
              <Switch
                value={showNameField}
                onValueChange={setShowNameField}
                trackColor={{false: '#767577', true: COLORS.vegasGold}}
                thumbColor={showNameField ? '#fff' : '#f4f3f4'}
              />
              <Text style={styles.checkboxLabel}>Add customer name?</Text>
            </View>

            {/* 8. NAME INPUT (conditional) */}
            {showNameField && (
              <View style={styles.section}>
                <TextInput
                  style={styles.input}
                  placeholder="CUSTOMER NAME"
                  placeholderTextColor={COLORS.vegasGold}
                  value={customerName}
                  onChangeText={setCustomerName}
                  autoCapitalize="words"
                />
              </View>
            )}

            {/* SUBMIT BUTTON */}
            <TouchableOpacity
              style={[styles.submitButton, loading && styles.submitButtonDisabled]}
              onPress={handleSubmit}
              disabled={loading}>
              {loading ? (
                <ActivityIndicator size="small" color="#000" />
              ) : (
                <>
                  <Ionicons name="checkmark-circle" size={24} color="#000" />
                  <Text style={styles.submitButtonText}>Create Ticket</Text>
                </>
              )}
            </TouchableOpacity>

            <View style={{height: 40}} />
          </ScrollView>
        </View>

        {/* Searchable Vehicle Make Picker */}
        <SearchableVehiclePicker
          visible={showMakePicker}
          onClose={() => setShowMakePicker(false)}
          onSelect={(make) => {
            logger.info('[ImprovedTicketModal] Make selected:', make.name);
            setSelectedMake(make.name);
            setSelectedModel(''); // Reset vehicle type when make changes
          }}
          items={vehicleMakes}
          selectedValue={selectedMake}
          title="Select Vehicle Make"
          placeholder="Search makes..."
        />

        {/* Vehicle Type Picker (Sedan, SUV, etc.) */}
        <SearchableVehiclePicker
          visible={showModelPicker}
          onClose={() => setShowModelPicker(false)}
          onSelect={(type) => {
            setSelectedModel(type.name);
          }}
          items={VEHICLE_TYPES}
          selectedValue={selectedModel}
          title="Select Vehicle Type"
          placeholder="Search types..."
        />

        {/* Floating PTT Button for Opal voice input */}
        <View style={styles.pttContainer}>
          <PTTButton
            onPressIn={handlePTTPress}
            onPressOut={handlePTTRelease}
            aiMode="opal"
            listening={pttListening}
            processing={pttProcessing}
            style={styles.pttButton}
          />
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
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
  headerTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: COLORS.vegasGold,
  },
  scrollContainer: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
  },

  // Photo Button - BIG PRIMARY
  photoButton: {
    backgroundColor: COLORS.vegasGold,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 24,
    borderRadius: 12,
    marginBottom: 16,
    gap: 12,
  },
  photoButtonText: {
    color: '#000',
    fontSize: 18,
    fontWeight: 'bold',
  },

  // Status Banner
  statusBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 8,
    marginBottom: 16,
    gap: 8,
  },
  full_match: {
    backgroundColor: 'rgba(76, 175, 80, 0.2)',
    borderColor: '#4CAF50',
    borderWidth: 1,
  },
  new_plate: {
    backgroundColor: 'rgba(174, 163, 109, 0.2)',
    borderColor: COLORS.vegasGold,
    borderWidth: 1,
  },
  vehicle_update: {
    backgroundColor: 'rgba(255, 152, 0, 0.2)',
    borderColor: '#FF9800',
    borderWidth: 1,
  },
  add_vehicle: {
    backgroundColor: 'rgba(33, 150, 243, 0.2)',
    borderColor: '#2196F3',
    borderWidth: 1,
  },
  known_customer: {
    backgroundColor: 'rgba(156, 39, 176, 0.2)',
    borderColor: '#9C27B0',
    borderWidth: 1,
  },
  statusText: {
    color: '#fff',
    fontSize: 14,
    flex: 1,
  },

  section: {
    marginBottom: 20,
  },
  twoColumnRow: {
    flexDirection: 'row',
    gap: 12,
  },
  column: {
    flex: 1,
  },
  sectionTitle: {
    color: COLORS.vegasGold,
    fontSize: 16,
    fontWeight: 'bold',
    marginBottom: 8,
  },
  label: {
    color: '#ccc',
    fontSize: 14,
    marginBottom: 8,
  },

  // License Plate Container (scanner inside)
  plateInputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#2A2A2A',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#444',
    paddingRight: 4,
  },
  plateInput: {
    flex: 1,
    color: '#fff',
    padding: 16,
    fontSize: 16,
    letterSpacing: 2,
    textAlign: 'center',
    textTransform: 'uppercase',
  },
  scanIconInside: {
    padding: 12,
  },
  loadingIndicator: {
    marginRight: 8,
  },

  // Picker Button (replaces old Picker)
  pickerButton: {
    backgroundColor: '#2A2A2A',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    height: 56,
    paddingHorizontal: 16,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#444',
    position: 'relative',
  },
  pickerButtonDisabled: {
    opacity: 0.5,
  },
  pickerButtonText: {
    color: '#fff',
    fontSize: 16,
    textAlign: 'center',
    flex: 1,
    letterSpacing: 1,
  },
  placeholderText: {
    color: COLORS.vegasGold,
    letterSpacing: 2,
  },
  disabledText: {
    color: '#666',
  },
  chevronIcon: {
    position: 'absolute',
    right: 16,
  },

  // Input
  input: {
    backgroundColor: '#2A2A2A',
    color: '#fff',
    height: 56,
    paddingHorizontal: 16,
    borderRadius: 8,
    fontSize: 16,
    borderWidth: 1,
    borderColor: '#444',
    textAlign: 'center',
    letterSpacing: 1,
  },

  // Color Row (horizontal)
  colorRowContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 10,
  },
  colorChip: {
    flex: 1,
    height: 50,
    borderRadius: 8,
    borderWidth: 3,
    borderColor: 'transparent',
  },
  colorChipSelected: {
    borderColor: COLORS.vegasGold,
    shadowColor: COLORS.vegasGold,
    shadowOffset: {width: 0, height: 0},
    shadowOpacity: 0.5,
    shadowRadius: 6,
    elevation: 8,
  },
  colorChipDimmed: {
    opacity: 0.3,
  },

  // Checkbox
  checkboxRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
    gap: 12,
  },
  checkboxLabel: {
    color: '#ccc',
    fontSize: 16,
  },

  // Submit Button
  submitButton: {
    backgroundColor: COLORS.vegasGold,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 18,
    borderRadius: 12,
    marginTop: 8,
    gap: 12,
  },
  submitButtonDisabled: {
    opacity: 0.5,
  },
  submitButtonText: {
    color: '#000',
    fontSize: 18,
    fontWeight: 'bold',
  },

  // Camera
  cameraContainer: {
    flex: 1,
    backgroundColor: '#000',
  },
  cameraControls: {
    position: 'absolute',
    bottom: 40,
    left: 0,
    right: 0,
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
  },
  closeButton: {
    padding: 16,
  },
  captureButton: {
    backgroundColor: COLORS.vegasGold,
    width: 80,
    height: 80,
    borderRadius: 40,
    justifyContent: 'center',
    alignItems: 'center',
  },
  pttContainer: {
    position: 'absolute',
    bottom: 30,
    right: 20,
    zIndex: 1000,
  },
  pttButton: {
    width: 70,
    height: 70,
    shadowColor: '#000',
    shadowOffset: {width: 0, height: 4},
    shadowOpacity: 0.3,
    shadowRadius: 6,
    elevation: 8,
  },

  // SMS Consent Checkbox Styles (TCPA Compliance)
  consentContainer: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: 'rgba(174, 163, 109, 0.1)',
    borderRadius: 12,
    padding: 16,
    marginHorizontal: 20,
    marginTop: 12,
    borderWidth: 1,
    borderColor: 'rgba(174, 163, 109, 0.3)',
  },
  checkbox: {
    width: 24,
    height: 24,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: '#666',
    backgroundColor: '#1A1A1A',
    marginRight: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  checkboxChecked: {
    backgroundColor: COLORS.vegasGold,
    borderColor: COLORS.vegasGold,
  },
  consentText: {
    flex: 1,
    fontSize: 14,
    color: COLORS.textPrimary,
    lineHeight: 20,
  },
  consentSubtext: {
    fontSize: 12,
    color: COLORS.textSecondary,
    fontStyle: 'italic',
  },
});


export default ImprovedTicketModal;
