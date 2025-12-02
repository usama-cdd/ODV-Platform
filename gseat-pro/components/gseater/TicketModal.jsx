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
  Animated,
  Image,
  Dimensions,
} from 'react-native';
import {Camera, useCameraDevice, useCameraPermission} from 'react-native-vision-camera';
import {Ionicons} from '../../utils/VectorIcons';
import {COLORS} from '../../constants/colors';
import {supabase} from '../../utils/supabase';
import CameraVisionService from '../../services/CameraVisionService';
import TicketService from '../../services/TicketService';
// import AssignmentService from '../../services/AssignmentService';
import AssignmentService from '../../../bricksOS/assignments/logic/AssignmentService.js';
import ServiceManager from '../../services/ServiceManager';
import ValetProfileService from '../../services/ValetProfileService';
import TicketDeliveryOptions from './TicketDeliveryOptions';
import TicketDeliveryService from '../../services/TicketDeliveryService';
import SoundService from '../../services/SoundService';
import AudioService from '../../services/voice/AudioService';
import XpService from '../../services/XpService';
import {Picker} from '@react-native-picker/picker';
import SearchableVehiclePicker from '../vehicle/SearchableVehiclePicker';
import ColorWheel from '../common/ColorWheel';
import logger from '../../utils/logger/LoggerService';

// Color options - MUST match ColorWheel component
// Order based on 2025 BASF Automotive Color Trends (North America market share)
const VEHICLE_COLORS = [
  // Basic colors (most common - 97% of vehicles)
  {name: 'White', hex: '#F3F4F6'},     // 34% market share
  {name: 'Black', hex: '#1F2937'},     // 22%
  {name: 'Silver', hex: '#9CA3AF'},    // 14%
  {name: 'Gray', hex: '#6B7280'},      // 10%
  {name: 'Blue', hex: '#3B82F6'},      // 9%
  {name: 'Red', hex: '#EF4444'},       // 8%
  // Secondary colors (less common - 3% of vehicles)
  {name: 'Green', hex: '#10B981'},     // 1%
  {name: 'Purple', hex: '#9333EA'},    // 1% (Violet)
  {name: 'Beige', hex: '#D4B896'},     // 1%
  {name: 'Yellow', hex: '#F59E0B'},    // <1%
  {name: 'Orange', hex: '#F97316'},    // <1%
  {name: 'Brown', hex: '#92400E'},     // <1%
];

// Vehicle types (body styles) - used for filtering
const VEHICLE_TYPES = [
  {id: 'sedan', name: 'Sedan', icon: 'car-outline'},
  {id: 'suv', name: 'SUV', icon: 'car-sport-outline'},
  {id: 'truck', name: 'Truck', icon: 'square-outline'},
  {id: 'coupe', name: 'Coupe', icon: 'car'},
  {id: 'convertible', name: 'Convertible', icon: 'sunny-outline'},
  {id: 'van', name: 'Van', icon: 'bus-outline'},
  {id: 'wagon', name: 'Wagon', icon: 'bicycle-outline'},
  {id: 'hatchback', name: 'Hatchback', icon: 'ellipse-outline'},
  {id: 'sports', name: 'Sports', icon: 'flash-outline'},
];

/**
 * TicketModal - Smart customer/vehicle matching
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
const TicketModal = ({
  visible,
  onClose,
  onSubmit,
  currentUser,
  currentService,
  serviceId,
  assignmentId,
  preCreatedTicket, // 🚀 NEW: Ticket created BEFORE modal opened (from Gseater.jsx)
}) => {
  // Camera states
  const [showVehicleCamera, setShowVehicleCamera] = useState(false);
  const [showPlateScanner, setShowPlateScanner] = useState(false);
  const [scanningForPlate, setScanningForPlate] = useState(false);
  const [plateDetected, setPlateDetected] = useState(false);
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
  const [vehicleModels, setVehicleModels] = useState([]); // Actual models for selected make
  const [selectedMake, setSelectedMake] = useState('');
  const [selectedMakeId, setSelectedMakeId] = useState(''); // Store make ID for loading models
  const [selectedModel, setSelectedModel] = useState(''); // Actual model name (e.g., "3 Series")
  const [vehicleColor, setVehicleColor] = useState('');
  const [selectedTypeFilter, setSelectedTypeFilter] = useState(null); // Type filter (sedan, suv, etc.)
  const [selectedVehicleType, setSelectedVehicleType] = useState(''); // Vehicle type (Sedan, SUV, etc.)
  const [showVehicleTypePicker, setShowVehicleTypePicker] = useState(false);
  const [loadingModels, setLoadingModels] = useState(false);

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
  const [showVehicleSelector, setShowVehicleSelector] = useState(false);

  // 🚀 NEW: Auto-set createdTicket when preCreatedTicket prop is received
  useEffect(() => {
    if (preCreatedTicket) {
      logger.info('🎫 Received pre-created ticket via prop, setting state:', preCreatedTicket.id);
      setCreatedTicket(preCreatedTicket);
      setTicketCreationStatus('ready'); // Ticket already exists, camera ready!
      setTicketCreationError(null);
    }
  }, [preCreatedTicket]);

  // ⚡ Performance Metrics - Track ticket creation speed
  const [performanceMetrics, setPerformanceMetrics] = useState({
    modalOpenedAt: null,
    photoCapturedAt: null,
    aiStartedAt: null,
    aiCompletedAt: null,
    submittedAt: null,
  });

  // Voice recording states (PTT)
  const [isRecordingVoice, setIsRecordingVoice] = useState(false);
  const micPulseAnim = useRef(new Animated.Value(1)).current;

  // Delivery method states
  const [deliveryMethod, setDeliveryMethod] = useState('sms'); // 'sms', 'nfc', 'qr', 'share'

  // Valet ID state (needed for ticket creation and delivery)
  const [valetId, setValetId] = useState(null);

  // Enhanced photo experience
  const [capturedPhotoUri, setCapturedPhotoUri] = useState(null);
  const [processingStage, setProcessingStage] = useState('');
  const [customerStats, setCustomerStats] = useState(null);
  const [showProcessingModal, setShowProcessingModal] = useState(false);

  // AI Discovery Progress - Non-blocking analysis
  const [aiProcessing, setAiProcessing] = useState(false);
  const [aiDiscoveries, setAiDiscoveries] = useState({
    make: { found: false, value: null, confidence: 0 },
    model: { found: false, value: null, confidence: 0 },
    color: { found: false, value: null, confidence: 0 },
    plate: { found: false, value: null, confidence: 0 },
  });

  // Animation refs
  const processingAnimation = useRef(new Animated.Value(0)).current;
  const photoScaleAnimation = useRef(new Animated.Value(0)).current;
  const statsAnimation = useRef(new Animated.Value(0)).current;

  // AI Discovery Animations - pulse when field is discovered
  const aiMakeAnimation = useRef(new Animated.Value(0)).current;
  const aiModelAnimation = useRef(new Animated.Value(0)).current;
  const aiColorAnimation = useRef(new Animated.Value(0)).current;
  const aiPlateAnimation = useRef(new Animated.Value(0)).current;

  // License Plate Scanner Animation - scanning line
  const scanLineAnimation = useRef(new Animated.Value(0)).current;

  // Consortium / Multi-Stand states
  const [isConsortium, setIsConsortium] = useState(false);
  const [availableStands, setAvailableStands] = useState([]);
  const [selectedStand, setSelectedStand] = useState(null);
  const [loadingStands, setLoadingStands] = useState(false);
  const [showStandPicker, setShowStandPicker] = useState(false);

  // Ticket delivery states
  const [showDeliveryOptions, setShowDeliveryOptions] = useState(false);
  const [createdTicket, setCreatedTicket] = useState(null);
  const [autoShowQR, setAutoShowQR] = useState(false); // Auto-show QR after instant ticket creation

  // Ticket creation progress (for camera UI)
  const [ticketCreationStatus, setTicketCreationStatus] = useState('idle'); // 'idle', 'creating', 'ready', 'failed'
  const [ticketCreationError, setTicketCreationError] = useState(null);

  // Load consortium stands on mount
  useEffect(() => {
    if (visible && currentService?.location_id) {
      loadConsortiumStands();
    }
  }, [visible, currentService?.location_id]);

  // Load vehicle makes on mount
  useEffect(() => {
    if (visible) {
      loadVehicleMakes();
    }
  }, [visible]);

  // Fetch current valet ID when modal opens
  useEffect(() => {
    if (visible) {
      const fetchValetId = async () => {
        try {
          const id = await ValetProfileService.getCurrentValetId();
          setValetId(id);
          if (!id) {
            logger.warn('⚠️ Unable to fetch valet ID');
          }
        } catch (error) {
          logger.error('❌ Error fetching valet ID:', error);
        }
      };
      fetchValetId();
    }
  }, [visible]);

  // 🚗 CAMERA-FIRST FLOW: Auto-open camera when modal opens
  useEffect(() => {
    if (visible && !capturedPhotoUri) {
      // ⚡ Start performance tracking
      setPerformanceMetrics(prev => ({
        ...prev,
        modalOpenedAt: Date.now(),
      }));

      // Small delay to allow modal animation to complete
      const timer = setTimeout(() => {
        setShowVehicleCamera(true);
      }, 300);
      return () => clearTimeout(timer);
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

  // Helper function to get unique vehicles for a customer
  const getUniqueVehicles = (tickets) => {
    const vehicleMap = new Map();

    tickets.forEach(ticket => {
      if (ticket.vehicle_make && ticket.vehicle_model && ticket.license_plate) {
        const key = `${ticket.license_plate}-${ticket.vehicle_make}-${ticket.vehicle_model}`;
        if (!vehicleMap.has(key)) {
          vehicleMap.set(key, {
            license_plate: ticket.license_plate,
            vehicle_make: ticket.vehicle_make,
            vehicle_model: ticket.vehicle_model,
            vehicle_color: ticket.vehicle_color,
            last_used: ticket.created_at || new Date().toISOString(),
          });
        }
      }
    });

    return Array.from(vehicleMap.values()).sort((a, b) =>
      new Date(b.last_used) - new Date(a.last_used)
    );
  };

  // Helper function to match AI-detected color to predefined color options
  const matchColorToOption = (detectedColor) => {
    if (!detectedColor) return null;

    const colorLower = detectedColor.toLowerCase();
    const availableColors = VEHICLE_COLORS.map(c => c.name);

    // Direct match first
    const directMatch = availableColors.find(color =>
      color.toLowerCase() === colorLower
    );
    if (directMatch) return directMatch;

    // Fuzzy matching for common variations
    const colorMappings = {
      // Gray/Silver
      'grey': 'Gray',
      'metallic gray': 'Gray',
      'dark gray': 'Gray',
      'light gray': 'Gray',
      'charcoal': 'Gray',
      'gunmetal': 'Gray',
      'slate': 'Gray',
      'metallic': 'Silver',
      'chrome': 'Silver',
      'platinum': 'Silver',
      // White
      'pearl white': 'White',
      'off-white': 'White',
      'cream': 'White',
      'ivory': 'White',
      // Black
      'jet black': 'Black',
      'midnight': 'Black',
      'obsidian': 'Black',
      // Blue
      'navy': 'Blue',
      'royal blue': 'Blue',
      'sky blue': 'Blue',
      'dark blue': 'Blue',
      'light blue': 'Blue',
      'azure': 'Blue',
      // Red
      'crimson': 'Red',
      'burgundy': 'Red',
      'maroon': 'Red',
      'cherry': 'Red',
      'scarlet': 'Red',
      // Green
      'forest green': 'Green',
      'dark green': 'Green',
      'lime': 'Green',
      'emerald': 'Green',
      // Yellow
      'bright yellow': 'Yellow',
      'lemon': 'Yellow',
      'gold': 'Yellow',
      'golden': 'Yellow',
      // Orange
      'amber': 'Orange',
      'burnt orange': 'Orange',
      'rust': 'Orange',
      'copper': 'Orange',
      // Brown
      'chocolate': 'Brown',
      'bronze': 'Brown',
      // Beige
      'tan': 'Beige',
      'sand': 'Beige',
      'champagne': 'Beige',
      'cream beige': 'Beige',
      // Purple/Violet
      'violet': 'Purple',
      'lavender': 'Purple',
      'plum': 'Purple',
      'magenta': 'Purple',
    };

    const mappedColor = colorMappings[colorLower];
    if (mappedColor && availableColors.includes(mappedColor)) {
      return mappedColor;
    }

    // Partial matching
    for (const availableColor of availableColors) {
      if (colorLower.includes(availableColor.toLowerCase()) ||
          availableColor.toLowerCase().includes(colorLower)) {
        return availableColor;
      }
    }

    return null; // No match found
  };

  // Auto-lookup when phone changes
  useEffect(() => {
    if (customerPhone && customerPhone.length >= 10) {
      const timer = setTimeout(() => {
        lookupByPhone();
      }, 800);
      return () => clearTimeout(timer);
    }
  }, [customerPhone]);

  // Start scanning line animation when plate scanner opens
  useEffect(() => {
    if (showPlateScanner) {
      Animated.loop(
        Animated.sequence([
          Animated.timing(scanLineAnimation, {
            toValue: 1,
            duration: 2000,
            useNativeDriver: true,
          }),
          Animated.timing(scanLineAnimation, {
            toValue: 0,
            duration: 2000,
            useNativeDriver: true,
          }),
        ])
      ).start();
    } else {
      scanLineAnimation.setValue(0);
    }
  }, [showPlateScanner]);

  // Auto-scan for license plate when scanner is open
  useEffect(() => {
    if (showPlateScanner && !scanningForPlate) {
      const scanInterval = setInterval(async () => {
        if (!cameraRef.current || plateDetected) return;

        try {
          setScanningForPlate(true);

          // Take a quick snapshot for analysis
          const photo = await cameraRef.current.takePhoto({
            flash: 'off',
            qualityPrioritization: 'speed',
          });

          // Analyze for license plate
          const analysis = await CameraVisionService.analyzeVehicle(photo.path);

          if (analysis?.licensePlate && analysis.confidence?.licensePlate > 0.85) {
            // High confidence detection! Auto-capture
            logger.info(`[Auto-Scan] Detected plate: ${analysis.licensePlate} (${Math.round(analysis.confidence.licensePlate * 100)}%)`);

            // Show green flash and play success sound
            setPlateDetected(true);
            SoundService.playPlateDetected();

            // Brief delay to show feedback
            setTimeout(() => {
              setLicensePlate(analysis.licensePlate);
              lookupByLicensePlate();
              setShowPlateScanner(false);
              setPlateDetected(false);
              setScanningForPlate(false);
            }, 500);
          } else {
            setScanningForPlate(false);
          }
        } catch (error) {
          logger.error('[Auto-Scan] Error:', error);
          setScanningForPlate(false);
        }
      }, 2000); // Scan every 2 seconds

      return () => clearInterval(scanInterval);
    }
  }, [showPlateScanner, scanningForPlate, plateDetected]);


  const loadVehicleMakes = async () => {
    if (vehicleMakes.length > 0) {
      logger.info('[TicketModal] Makes already loaded:', vehicleMakes.length);
      return; // Already loaded
    }

    try {
      setLoadingMakes(true);
      logger.info('[TicketModal] Loading vehicle makes...');
      const {data, error} = await supabase
        .from('vehicle_makes')
        .select('id, make_name, logo_url, is_active')
        .eq('is_active', true)
        .order('make_name');

      if (error) {
        logger.error('[TicketModal] Error from Supabase:', error);
        throw error;
      }

      logger.info('[TicketModal] Received makes:', data?.length || 0);

      // Transform to match picker format
      const formattedMakes = (data || []).map(make => ({
        id: make.id,
        name: make.make_name,
        logo_url: make.logo_url,
        is_luxury: false, // We can add this to query if needed
      }));

      logger.info('[TicketModal] Formatted makes:', formattedMakes.length);
      setVehicleMakes(formattedMakes);
    } catch (error) {
      logger.error('[TicketModal] Error loading makes:', error);
      Alert.alert('Error', 'Failed to load vehicle makes: ' + error.message);
    } finally {
      setLoadingMakes(false);
    }
  };

  const loadVehicleModels = async (makeId) => {
    if (!makeId) {
      logger.warn('[TicketModal] No make ID provided for loading models');
      return;
    }

    try {
      setLoadingModels(true);
      logger.info('[TicketModal] Loading models for make ID:', makeId);

      const {data, error} = await supabase
        .from('vehicle_models')
        .select('id, model_name, body_style, year_start, year_end, rarity_tier, is_exotic')
        .eq('make_id', makeId)
        .order('model_name');

      if (error) {
        logger.error('[TicketModal] Error loading models:', error);
        throw error;
      }

      logger.info('[TicketModal] Received models:', data?.length || 0);

      // Transform to match picker format
      const formattedModels = (data || []).map(model => ({
        id: model.id,
        name: model.model_name,
        body_style: model.body_style,
        is_exotic: model.is_exotic,
        rarity_tier: model.rarity_tier,
      }));

      setVehicleModels(formattedModels);
    } catch (error) {
      logger.error('[TicketModal] Error loading vehicle models:', error);
      Alert.alert('Error', 'Failed to load vehicle models: ' + error.message);
      setVehicleModels([]);
    } finally {
      setLoadingModels(false);
    }
  };

  const loadConsortiumStands = async () => {
    if (!currentService?.location_id) {
      logger.info('[TicketModal] No location_id, skipping consortium check');
      return;
    }

    try {
      setLoadingStands(true);
      logger.info('[TicketModal] Checking if location is consortium:', currentService.location_id);

      // First, check if location is a consortium
      const {data: locationData, error: locationError} = await supabase
        .from('locations')
        .select('id, location_name, is_consortium, consortium_name, available_ticket_prefixes')
        .eq('id', currentService.location_id)
        .single();

      if (locationError) {
        logger.error('[TicketModal] Error loading location:', locationError);
        return;
      }

      logger.info('[TicketModal] Location data:', locationData);

      if (!locationData?.is_consortium) {
        logger.info('[TicketModal] Location is not a consortium, no stand selection needed');
        setIsConsortium(false);
        return;
      }

      // Location is a consortium - load available stands (clients)
      logger.info('[TicketModal] Location IS consortium, loading stands...');
      setIsConsortium(true);

      const {data: standsData, error: standsError} = await supabase
        .from('client_locations')
        .select(`
          id,
          client_id,
          clients!inner (
            id,
            name,
            display_name
          )
        `)
        .eq('location_id', currentService.location_id)
        .eq('status', 'active');

      if (standsError) {
        logger.error('[TicketModal] Error loading stands:', standsError);
        throw standsError;
      }

      logger.info('[TicketModal] Loaded stands:', standsData?.length || 0);

      // Format stands for picker
      const formattedStands = (standsData || []).map(lc => ({
        id: lc.client_id,
        name: lc.clients.name,
        displayName: lc.clients.display_name,
        prefix: lc.clients.name.substring(0, 3).toUpperCase(), // First 3 letters as prefix
      }));

      logger.info('[TicketModal] Formatted stands:', formattedStands);
      setAvailableStands(formattedStands);

      // Auto-select if only 1 stand (shouldn't happen for consortiums, but safety)
      if (formattedStands.length === 1) {
        setSelectedStand(formattedStands[0]);
      }

    } catch (error) {
      logger.error('[TicketModal] Error in loadConsortiumStands:', error);
      Alert.alert('Error', 'Failed to load stands: ' + error.message);
    } finally {
      setLoadingStands(false);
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

        // Check if AI camera was already used (vehicle fields populated)
        const aiCameraUsed = photoTaken || (selectedMake && selectedModel && vehicleColor);

        if (!aiCameraUsed) {
          // Get unique vehicles for this customer
          const uniqueVehicles = getUniqueVehicles(customerTickets);

          if (uniqueVehicles.length === 1) {
            // Single vehicle - auto-populate
            const vehicle = uniqueVehicles[0];
            setSelectedMake(vehicle.vehicle_make || '');
            setSelectedModel(vehicle.vehicle_model || '');

            // Smart color matching for auto-selected vehicles
            if (vehicle.vehicle_color) {
              const matchedColor = matchColorToOption(vehicle.vehicle_color);
              setVehicleColor(matchedColor || vehicle.vehicle_color);
            }

            setLicensePlate(vehicle.license_plate || '');

            setMatchStatus({
              type: 'auto_vehicle',
              message: `Auto-selected ${vehicle.vehicle_make} ${vehicle.vehicle_model}`,
            });

            logger.info('[Lookup] Auto-selected single vehicle:', vehicle);
          } else if (uniqueVehicles.length > 1) {
            // Multiple vehicles - show selector
            setMatchStatus({
              type: 'multiple_vehicles',
              message: `${uniqueVehicles.length} vehicles found. Please select one.`,
            });
            setShowVehicleSelector(true);
            logger.info('[Lookup] Multiple vehicles found:', uniqueVehicles.length);
          }
        }

        // Check if vehicle matches (existing logic)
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
          // Customer found but no vehicle info yet (only if AI camera wasn't used)
          if (!aiCameraUsed) {
            setMatchStatus({
              type: 'known_customer',
              message: `Customer found! Enter vehicle details to continue.`,
            });
          }
        }
      }
    } catch (error) {
      logger.error('[Lookup] Error looking up phone:', error);
    }
  };

  const handleVehicleSelection = (vehicle) => {
    setSelectedMake(vehicle.vehicle_make || '');
    setSelectedModel(vehicle.vehicle_model || '');

    // Smart color matching for stored vehicle colors too
    if (vehicle.vehicle_color) {
      const matchedColor = matchColorToOption(vehicle.vehicle_color);
      setVehicleColor(matchedColor || vehicle.vehicle_color);
    }

    setLicensePlate(vehicle.license_plate || '');
    setShowVehicleSelector(false);

    setMatchStatus({
      type: 'vehicle_selected',
      message: `Selected ${vehicle.vehicle_make} ${vehicle.vehicle_model}`,
    });

    logger.info('[VehicleSelection] Vehicle selected:', vehicle);
  };

  const handleTakePhoto = async () => {
    if (!hasPermission) {
      const granted = await requestPermission();
      if (!granted) {
        Alert.alert('Camera Permission', 'Camera access is required');
        return;
      }
    }

    // 🚀 Check if ticket already exists from Gseater.jsx auto-check-in
    if (preCreatedTicket || createdTicket) {
      logger.info('✅ Ticket already exists (via prop or state), opening camera...');
      setTicketCreationStatus('ready');
      setTicketCreationError(null);
      setShowVehicleCamera(true);
      return;
    }

    // 🚀 PARALLEL EXECUTION: Open camera IMMEDIATELY while creating ticket in background
    logger.info('🎫 Creating ticket in PARALLEL with camera opening...');

    // Set status to creating
    setTicketCreationStatus('creating');
    setTicketCreationError(null);

    // Don't await - let it run in background while camera opens
    createTicketBeforeCamera()
      .then(() => {
        setTicketCreationStatus('ready');
        logger.info('✅ Background ticket creation complete!');
      })
      .catch(error => {
        logger.error('❌ Background ticket creation failed:', error);
        setTicketCreationStatus('failed');
        setTicketCreationError(error.message || 'Failed to create ticket');
      });

    // Open camera IMMEDIATELY - don't wait for ticket creation
    setShowVehicleCamera(true);
    logger.info('📸 Camera opened! Ticket creation running in background...');
  };

  /**
   * 🚀 NEW FLOW: Create ticket BEFORE camera opens
   * User presses TICKET button → Ticket created instantly → Camera opens → Photo fills in details
   */
  const createTicketBeforeCamera = async () => {
    try {
      logger.info('🚀 Creating ticket BEFORE camera for instant QR...');

      // Ensure we have required data
      if (!valetId) {
        logger.error('❌ No valet ID - cannot create ticket');
        Alert.alert('Error', 'Unable to verify your valet account. Please contact management.');
        throw new Error('No valet ID');
      }

      // Create service if needed
      let activeServiceId = serviceId;
      if (!activeServiceId && currentService?.location_id && currentService?.client_id) {
        logger.info('📋 Auto-creating service for instant ticket...');
        const serviceResult = await ServiceManager.ensureActiveService(
          currentService.client_id,
          currentService.location_id,
        );
        if (!serviceResult.success) {
          Alert.alert('Error', 'Failed to create service');
          throw new Error('Service creation failed');
        }
        activeServiceId = serviceResult.service.id;
      }

      // Create assignment if needed
      const assignmentResult = await AssignmentService.ensureActiveAssignment(
        valetId,
        currentService?.location_id,
        {skipProximityCheck: true},
      );
      if (!assignmentResult.success) {
        Alert.alert('Error', 'Failed to create assignment');
        throw new Error('Assignment creation failed');
      }

      // Get service location
      const { data: serviceData } = await supabase
        .from('services')
        .select('location_id')
        .eq('id', activeServiceId)
        .single();

      const serviceLocationId = serviceData?.location_id || currentService?.location_id;

      // Find lowest available ticket number
      const { data: existingTickets } = await supabase
        .from('tickets')
        .select('ticket_number')
        .eq('service_id', activeServiceId)
        .not('ticket_number', 'is', null)
        .order('ticket_number', { ascending: true });

      let ticketNumber = 1;
      if (existingTickets && existingTickets.length > 0) {
        const usedNumbers = existingTickets.map(t => t.ticket_number).filter(n => n != null);
        for (let i = 1; i <= usedNumbers.length + 1; i++) {
          if (!usedNumbers.includes(i)) {
            ticketNumber = i;
            break;
          }
        }
      }

      logger.info(`🎫 Assigned ticket number: ${ticketNumber} (hook #${ticketNumber})`);

      // Create ticket with MINIMAL data - Photo/AI will fill in details later
      const ticketData = {
        service_id: activeServiceId,
        location_id: serviceLocationId,
        ticket_number: ticketNumber,
        actual_client_id: selectedStand?.id || null,
        license_plate: '', // Empty - Photo AI will fill this
        vehicle_make: '', // Empty - Photo AI will fill this
        vehicle_model: '', // Empty - Photo AI will fill this
        vehicle_type: '', // Empty - Photo AI or user will fill this
        vehicle_color: '', // Empty - Photo AI will fill this
        customer_phone: customerPhone || '',
        customer_name: showNameField ? customerName : null,
        status: 'created',
        created_by: valetId,
        smsMethod: 'native',
        valetName: currentUser?.user_metadata?.display_name || 'Your Valet',
        valetId: valetId,
        notification_method: deliveryMethod,
        sms_consent_given: smsConsent,
        sms_consent_timestamp: smsConsent ? new Date().toISOString() : null,
      };

      const ticket = await TicketService.createTicket(ticketData);
      logger.info('✅ Instant ticket created (before camera):', ticket.id);

      // Award XP for ticket creation
      try {
        await XpService.awardActionXp('ticket_created', valetId, ticket.id);
      } catch (xpError) {
        logger.error('[XP] Error awarding ticket creation XP:', xpError);
      }

      // 🎉 Ticket created! Save it but DON'T show QR yet
      setCreatedTicket(ticket);
      // QR modal will show AFTER photo is taken

      logger.info('🎉 Ticket created silently! Camera will open next, QR shows after photo...');

    } catch (error) {
      logger.error('❌ Failed to create instant ticket (before camera):', error);
      Alert.alert('Error', 'Failed to create ticket. Please try again.');
      throw error;
    }
  };

  /**
   * 🚀 OLD FLOW (deprecated): Create ticket immediately after photo capture to show QR while AI processes
   * This allows customer to scan QR and get their ticket URL while AI analyzes the photo
   */
  const createTicketAndShowQR = async (photoUri) => {
    try {
      logger.info('🚀 Creating ticket immediately after photo for instant QR...');

      // Ensure we have required data
      if (!valetId) {
        logger.error('❌ No valet ID - cannot create ticket');
        Alert.alert('Error', 'Unable to verify your valet account. Please contact management.');
        return;
      }

      // Create service if needed
      let activeServiceId = serviceId;
      if (!activeServiceId && currentService?.location_id && currentService?.client_id) {
        logger.info('📋 Auto-creating service for instant ticket...');
        const serviceResult = await ServiceManager.ensureActiveService(
          currentService.client_id,
          currentService.location_id,
        );
        if (!serviceResult.success) {
          Alert.alert('Error', 'Failed to create service');
          return;
        }
        activeServiceId = serviceResult.service.id;
      }

      // Create assignment if needed
      const assignmentResult = await AssignmentService.ensureActiveAssignment(
        valetId,
        currentService?.location_id,
        {skipProximityCheck: true},
      );
      if (!assignmentResult.success) {
        Alert.alert('Error', 'Failed to create assignment');
        return;
      }

      // Get service location
      const { data: serviceData } = await supabase
        .from('services')
        .select('location_id')
        .eq('id', activeServiceId)
        .single();

      const serviceLocationId = serviceData?.location_id || currentService?.location_id;

      // Find lowest available ticket number
      const { data: existingTickets } = await supabase
        .from('tickets')
        .select('ticket_number')
        .eq('service_id', activeServiceId)
        .not('ticket_number', 'is', null)
        .order('ticket_number', { ascending: true });

      let ticketNumber = 1;
      if (existingTickets && existingTickets.length > 0) {
        const usedNumbers = existingTickets.map(t => t.ticket_number).filter(n => n != null);
        for (let i = 1; i <= usedNumbers.length + 1; i++) {
          if (!usedNumbers.includes(i)) {
            ticketNumber = i;
            break;
          }
        }
      }

      logger.info(`🎫 Assigned ticket number: ${ticketNumber} (hook #${ticketNumber})`);

      // Create ticket with MINIMAL data - AI will fill in details later
      const ticketData = {
        service_id: activeServiceId,
        location_id: serviceLocationId,
        ticket_number: ticketNumber,
        actual_client_id: selectedStand?.id || null,
        license_plate: '', // Empty - AI will fill this
        vehicle_make: '', // Empty - AI will fill this
        vehicle_model: '', // Empty - AI will fill this
        vehicle_type: '', // Empty - AI or user will fill this
        vehicle_color: '', // Empty - AI will fill this
        customer_phone: customerPhone || '',
        customer_name: showNameField ? customerName : null,
        status: 'created',
        created_by: valetId,
        smsMethod: 'native',
        valetName: currentUser?.user_metadata?.display_name || 'Your Valet',
        valetId: valetId,
        notification_method: deliveryMethod,
        sms_consent_given: smsConsent,
        sms_consent_timestamp: smsConsent ? new Date().toISOString() : null,
      };

      const ticket = await TicketService.createTicket(ticketData);
      logger.info('✅ Instant ticket created:', ticket.id);

      // ⚠️ DO NOT upload photo yet! AI needs to process original high-res photo first
      // Photo will be uploaded AFTER AI processing completes (see processPhotoWithProgressIndicators)
      logger.info('📸 Photo upload deferred until AI processing completes (prevents quality loss)');

      // Award XP for ticket creation
      try {
        await XpService.awardActionXp('ticket_created', valetId, ticket.id);
      } catch (xpError) {
        logger.error('[XP] Error awarding ticket creation XP:', xpError);
      }

      // 🎉 Show QR immediately!
      setCreatedTicket(ticket);
      setShowDeliveryOptions(true);
      setAutoShowQR(true); // Auto-show QR modal

      logger.info('🎉 QR modal showing! AI will continue processing in background...');

    } catch (error) {
      logger.error('❌ Failed to create instant ticket:', error);
      Alert.alert('Error', 'Failed to create ticket. Please try again.');
    }
  };

  const handleCapturePhoto = async () => {
    if (!cameraRef.current) return;

    try {
      // Play power-up sound when photo is captured (gamification)
      SoundService.playBadgeEarned();

      const photo = await cameraRef.current.takePhoto();

      // Ensure we get a string URI, not an object
      let photoUri;
      if (typeof photo === 'string') {
        photoUri = photo.startsWith('file://') ? photo : `file://${photo}`;
      } else if (typeof photo.path === 'string') {
        photoUri = photo.path.startsWith('file://') ? photo.path : `file://${photo.path}`;
      } else {
        logger.error('[Photo] Invalid photo format:', photo);
        Alert.alert('Error', 'Failed to capture photo. Please try again.');
        return;
      }

      // ⚡ Track photo capture time
      setPerformanceMetrics(prev => ({
        ...prev,
        photoCapturedAt: Date.now(),
        aiStartedAt: Date.now(), // AI starts immediately after capture
      }));

      setCapturedPhotoUri(photoUri);
      setPhotoTaken(true);
      setShowVehicleCamera(false);
      // Don't show full-screen modal - let user continue working
      setAiProcessing(true);

      logger.info('[Photo] Captured photo:', { uri: photoUri });

      // 🚀 PARALLEL EXECUTION FALLBACK: If ticket doesn't exist yet, wait or create one
      let ticketToUse = createdTicket;
      if (!ticketToUse) {
        logger.warn('⏳ Ticket not ready yet (photo taken quickly), waiting/creating...');

        // Try waiting up to 2 seconds for background ticket creation
        let attempts = 0;
        while (!createdTicket && attempts < 20) {
          await new Promise(resolve => setTimeout(resolve, 100)); // Wait 100ms
          ticketToUse = createdTicket;
          attempts++;
        }

        // If still no ticket after waiting, create one now
        if (!ticketToUse) {
          logger.info('🎫 Creating ticket now (background creation too slow)...');
          await createTicketAndShowQR(photoUri);
          ticketToUse = createdTicket;
        }

        if (!ticketToUse) {
          logger.error('❌ Failed to create ticket');
          Alert.alert('Error', 'Failed to create ticket. Please try again.');
          return;
        }
      }

      logger.info('📸 Updating existing ticket with photo...', ticketToUse.id);

      // Show QR modal immediately - ticket already has QR code
      setShowDeliveryOptions(true);
      setAutoShowQR(true);

      // Process photo and update ticket in background
      const photoPath = typeof photo === 'string' ? photo : photo.path;
      processPhotoAndUpdateTicket(photoPath, ticketToUse.id); // Don't await - let it run in background
    } catch (error) {
      logger.error('[Photo] Error:', error);
      Alert.alert('Error', 'Failed to capture photo');
      setAiProcessing(false);
    }
  };

  const processPhotoWithEnhancedExperience = async (photoPath) => {
    const processingStages = [
      {
        stage: 'analyzing',
        message: '🔍 Analyzing vehicle...',
        subMessage: 'Why did the car go to therapy? It had too many issues!'
      },
      {
        stage: 'detecting',
        message: '🚗 Detecting make & model...',
        subMessage: 'Every vehicle tells a story of journeys taken and memories made.'
      },
      {
        stage: 'colors',
        message: '🎨 Identifying color...',
        subMessage: 'What\'s a car\'s favorite color? Vroom-ellow!'
      },
      {
        stage: 'finalizing',
        message: '✨ Finalizing details...',
        subMessage: 'Excellence is in the details.'
      },
    ];

    try {
      for (let i = 0; i < processingStages.length; i++) {
        const stage = processingStages[i];
        setProcessingStage(stage.message);

        // Add some realistic processing time with variety
        const delay = 1200 + Math.random() * 800; // 1.2-2.0 seconds
        await new Promise(resolve => setTimeout(resolve, delay));
      }

      // Process with AI
      setProcessingStage('🤖 AI analysis in progress...');
      const analysis = await CameraVisionService.analyzeVehicle(photoPath);

      if (analysis) {
        if (analysis.make) setSelectedMake(analysis.make);
        if (analysis.model) setSelectedModel(analysis.model);

        // Smart color matching - map AI color to predefined options
        if (analysis.color) {
          const matchedColor = matchColorToOption(analysis.color);
          if (matchedColor) {
            setVehicleColor(matchedColor);
            logger.info(`[AI Color] Mapped "${analysis.color}" → "${matchedColor}"`);
          } else {
            setVehicleColor(analysis.color); // Fallback to original
            logger.warn(`[AI Color] No match found for "${analysis.color}"`);
          }
        }

        if (analysis.licensePlate) setLicensePlate(analysis.licensePlate);

        // Check for repeat customer stats
        if (customerPhone) {
          await loadCustomerStats(customerPhone);
        }

        setProcessingStage('✅ Analysis complete!');
        await new Promise(resolve => setTimeout(resolve, 1000));
      }
    } catch (error) {
      logger.error('[Photo Processing] Error:', error);
      setProcessingStage('❌ Analysis failed');
      await new Promise(resolve => setTimeout(resolve, 1000));
    } finally {
      setShowProcessingModal(false);
      processingAnimation.stopAnimation();
      photoScaleAnimation.setValue(0);
      statsAnimation.setValue(0);
    }
  };

  /**
   * Process photo with progressive discovery indicators
   * Non-blocking - user can continue filling form while AI works
   *
   * COST-EFFICIENT: Single AI call returns all fields (plate, make, model, color)
   * Priority: License plate FIRST → triggers database lookup for repeat customers
   */
  /**
   * 🚀 NEW: Process photo and UPDATE existing ticket (ticket was created before camera)
   */
  const processPhotoAndUpdateTicket = async (photoPath, ticketId) => {
    try {
      logger.info('📸 Processing photo to update ticket:', ticketId);

      // Call AI service directly to get analysis results
      logger.info('[AI Photo] Starting vehicle analysis...');
      const analysis = await CameraVisionService.analyzeVehicle(photoPath);

      if (!analysis) {
        logger.warn('⚠️ AI analysis returned no results');
        return;
      }

      logger.info('[AI Photo] Analysis complete:', {
        plate: analysis.licensePlate,
        make: analysis.make,
        model: analysis.model,
        color: analysis.color,
      });

      // Update state for UI display (non-blocking)
      if (analysis.make) setSelectedMake(analysis.make);
      if (analysis.model) setSelectedModel(analysis.model);
      if (analysis.licensePlate) setLicensePlate(analysis.licensePlate);

      // Smart color matching
      if (analysis.color) {
        const matchedColor = matchColorToOption(analysis.color);
        if (matchedColor) {
          setVehicleColor(matchedColor);
          logger.info(`[AI Color] Mapped "${analysis.color}" → "${matchedColor}"`);
        } else {
          setVehicleColor(analysis.color);
          logger.warn(`[AI Color] No match found for "${analysis.color}"`);
        }
      }

      // Update database immediately with fresh AI results (don't wait for state)
      const updateData = {
        license_plate: analysis.licensePlate || '',
        vehicle_make: analysis.make || '',
        vehicle_model: analysis.model || '',
        vehicle_color: analysis.color ? (matchColorToOption(analysis.color) || analysis.color) : '',
      };

      logger.info('💾 Updating ticket in database with AI results:', updateData);

      const { error } = await supabase
        .from('tickets')
        .update(updateData)
        .eq('id', ticketId);

      if (error) {
        logger.error('❌ Failed to update ticket with photo details:', error);
      } else {
        logger.info('✅ Ticket updated with AI-discovered vehicle info!');
      }

    } catch (error) {
      logger.error('❌ Error processing photo and updating ticket:', error);
    }
  };

  const processPhotoWithProgressIndicators = async (photoPath) => {
    try {
      // Start AI analysis
      logger.info('[AI Photo] Starting single vision analysis (all fields)...');

      // Call actual AI service ONCE - returns all fields
      const analysis = await CameraVisionService.analyzeVehicle(photoPath);

      if (analysis) {
        logger.info('[AI Photo] Analysis complete:', {
          plate: analysis.licensePlate,
          make: analysis.make,
          model: analysis.model,
          color: analysis.color,
        });

        // PRIORITY 1: License Plate (triggers customer lookup)
        if (analysis.licensePlate) {
          const confidence = analysis.confidence?.licensePlate || 0.75;
          setAiDiscoveries(prev => ({
            ...prev,
            plate: { found: true, value: analysis.licensePlate, confidence },
          }));

          // Play success chime
          SoundService.playSuccessChime();

          // Trigger reveal animation
          Animated.sequence([
            Animated.timing(aiPlateAnimation, {
              toValue: 1,
              duration: 300,
              useNativeDriver: true,
            }),
            Animated.timing(aiPlateAnimation, {
              toValue: 0,
              duration: 300,
              useNativeDriver: true,
            }),
          ]).start();

          // Smart merge for plate
          if (!licensePlate || confidence > 0.85) {
            setLicensePlate(analysis.licensePlate);
            logger.info(`[AI] Set plate: ${analysis.licensePlate} (confidence: ${confidence})`);

            // Immediately trigger customer lookup (FREE - database query, not AI)
            lookupByLicensePlate();
          } else {
            logger.info(`[AI] Skipped plate override (user: ${licensePlate}, AI: ${analysis.licensePlate}, confidence: ${confidence})`);
          }
        }

        // Progressive reveal for remaining fields (UX animation, data already available)
        const stages = [
          { field: 'make', delay: 400 },
          { field: 'model', delay: 600 },
          { field: 'color', delay: 500 },
        ];

        for (const stage of stages) {
          await new Promise(resolve => setTimeout(resolve, stage.delay));

          // Mark each field as discovered with confidence
          if (stage.field === 'make' && analysis.make) {
            const confidence = analysis.confidence?.make || 0.9;
            setAiDiscoveries(prev => ({
              ...prev,
              make: { found: true, value: analysis.make, confidence },
            }));

            // Play success chime
            SoundService.playSuccessChime();

            // Trigger reveal animation
            Animated.sequence([
              Animated.timing(aiMakeAnimation, {
                toValue: 1,
                duration: 300,
                useNativeDriver: true,
              }),
              Animated.timing(aiMakeAnimation, {
                toValue: 0,
                duration: 300,
                useNativeDriver: true,
              }),
            ]).start();

            // Smart merge: only override if user hasn't entered OR AI is very confident
            if (!selectedMake || confidence > 0.85) {
              setSelectedMake(analysis.make);
              logger.info(`[AI] Set make: ${analysis.make} (confidence: ${confidence})`);
            } else {
              logger.info(`[AI] Skipped make override (user: ${selectedMake}, AI: ${analysis.make}, confidence: ${confidence})`);
            }
          }

          if (stage.field === 'model' && analysis.model) {
            const confidence = analysis.confidence?.model || 0.85;
            setAiDiscoveries(prev => ({
              ...prev,
              model: { found: true, value: analysis.model, confidence },
            }));

            // Play success chime
            SoundService.playSuccessChime();

            // Trigger reveal animation
            Animated.sequence([
              Animated.timing(aiModelAnimation, {
                toValue: 1,
                duration: 300,
                useNativeDriver: true,
              }),
              Animated.timing(aiModelAnimation, {
                toValue: 0,
                duration: 300,
                useNativeDriver: true,
              }),
            ]).start();

            if (!selectedModel || confidence > 0.85) {
              setSelectedModel(analysis.model);
              logger.info(`[AI] Set model: ${analysis.model} (confidence: ${confidence})`);
            } else {
              logger.info(`[AI] Skipped model override (user: ${selectedModel}, AI: ${analysis.model}, confidence: ${confidence})`);
            }
          }

          if (stage.field === 'color' && analysis.color) {
            const confidence = analysis.confidence?.color || 0.8;
            const matchedColor = matchColorToOption(analysis.color);
            const colorValue = matchedColor || analysis.color;

            setAiDiscoveries(prev => ({
              ...prev,
              color: { found: true, value: colorValue, confidence },
            }));

            // Play success chime
            SoundService.playSuccessChime();

            // Trigger reveal animation
            Animated.sequence([
              Animated.timing(aiColorAnimation, {
                toValue: 1,
                duration: 300,
                useNativeDriver: true,
              }),
              Animated.timing(aiColorAnimation, {
                toValue: 0,
                duration: 300,
                useNativeDriver: true,
              }),
            ]).start();

            if (!vehicleColor || confidence > 0.85) {
              setVehicleColor(colorValue);
              logger.info(`[AI] Set color: ${colorValue} (confidence: ${confidence})`);
            } else {
              logger.info(`[AI] Skipped color override (user: ${vehicleColor}, AI: ${colorValue}, confidence: ${confidence})`);
            }
          }

          // Note: Plate is handled first above (before the loop) to trigger customer lookup
        }

        // Check for repeat customer stats
        if (customerPhone) {
          await loadCustomerStats(customerPhone);
        }
      }

      // ⚡ Track AI completion time
      setPerformanceMetrics(prev => ({
        ...prev,
        aiCompletedAt: Date.now(),
      }));

      // 🔄 UPDATE TICKET IN DATABASE - If ticket was created immediately after photo
      if (createdTicket?.id && analysis) {
        try {
          logger.info('🔄 Updating ticket with AI results...');

          const updates = {};
          if (analysis.licensePlate) updates.license_plate = analysis.licensePlate;
          if (analysis.make) updates.vehicle_make = analysis.make;
          if (analysis.model) updates.vehicle_model = analysis.model;
          if (analysis.color) updates.vehicle_color = matchColorToOption(analysis.color) || analysis.color;

          if (Object.keys(updates).length > 0) {
            const { error: updateError } = await supabase
              .from('tickets')
              .update(updates)
              .eq('id', createdTicket.id);

            if (updateError) {
              logger.error('❌ Failed to update ticket with AI results:', updateError);
            } else {
              logger.info('✅ Ticket updated with AI results:', updates);

              // Update local state to reflect changes
              setCreatedTicket(prev => ({ ...prev, ...updates }));
            }
          }

          // 📸 NOW upload the photo (after AI processing)
          // This ensures AI gets the original high-res photo, then we resize for storage
          if (capturedPhotoUri) {
            try {
              logger.info('📸 Uploading vehicle photo (after AI processing)...');
              await TicketService.uploadTicketImage(createdTicket.id, capturedPhotoUri, 'vehicle');
              logger.info('✅ Photo uploaded successfully');
            } catch (photoError) {
              logger.error('❌ Photo upload failed:', photoError);
              // Don't block - photo upload failure is not critical
            }
          }
        } catch (updateError) {
          logger.error('❌ Error updating ticket:', updateError);
          // Don't alert user - not critical, they can update manually
        }
      }

      logger.info('[AI Photo] Analysis complete!');
    } catch (error) {
      logger.error('[AI Photo] Error:', error);
      Alert.alert('AI Analysis', 'Could not analyze photo. Please enter manually.');
    } finally {
      setAiProcessing(false);
    }
  };

  const loadCustomerStats = async (phone) => {
    try {
      const { data: tickets, error } = await supabase
        .from('tickets')
        .select('id, created_at, vehicle_make, vehicle_model')
        .eq('customer_phone', phone)
        .order('created_at', { ascending: false });

      if (error) throw error;

      if (tickets && tickets.length > 0) {
        const totalVisits = tickets.length;
        const firstVisit = new Date(tickets[tickets.length - 1].created_at);
        const lastVisit = new Date(tickets[0].created_at);
        const daysSinceFirst = Math.floor((new Date() - firstVisit) / (1000 * 60 * 60 * 24));
        const uniqueVehicles = [...new Set(tickets.map(t => `${t.vehicle_make} ${t.vehicle_model}`))].length;

        const stats = {
          totalVisits,
          daysSinceFirst,
          uniqueVehicles,
          isVIP: totalVisits >= 10,
          lastVisit: lastVisit.toLocaleDateString(),
        };

        setCustomerStats(stats);

        // Animate stats appearance
        Animated.spring(statsAnimation, {
          toValue: 1,
          useNativeDriver: true,
          tension: 100,
          friction: 8,
        }).start();

        logger.info('[Customer Stats] Loaded stats:', stats);
      }
    } catch (error) {
      logger.error('[Customer Stats] Error loading stats:', error);
    }
  };

  const handleOpenPlateScanner = async () => {
    if (!hasPermission) {
      const granted = await requestPermission();
      if (!granted) return;
    }
    setShowPlateScanner(true);
  };

  // PTT: Start recording when button pressed
  const handleMicPressIn = async () => {
    try {
      logger.debug('🎤 PTT: Mic button pressed - starting recording...');

      // Request microphone permission
      const hasPermission = await AudioService.requestMicrophonePermission();
      if (!hasPermission) {
        Alert.alert('Permission Required', 'Microphone permission is needed for voice input');
        return;
      }

      // Start recording
      setIsRecordingVoice(true);

      // Start pulsating animation
      Animated.loop(
        Animated.sequence([
          Animated.timing(micPulseAnim, {
            toValue: 1.3,
            duration: 500,
            useNativeDriver: true,
          }),
          Animated.timing(micPulseAnim, {
            toValue: 1,
            duration: 500,
            useNativeDriver: true,
          }),
        ])
      ).start();

      // Start speech recognition
      await AudioService.startSpeechRecognition();
      logger.debug('✅ PTT: Recording started');
    } catch (error) {
      logger.error('❌ PTT: Error starting recording:', error);
      setIsRecordingVoice(false);
      micPulseAnim.setValue(1);
    }
  };

  // PTT: Stop recording when button released
  const handleMicPressOut = async () => {
    try {
      logger.debug('🛑 PTT: Mic button released - stopping recording...');

      // Stop recording
      setIsRecordingVoice(false);

      // Stop pulsating animation
      micPulseAnim.stopAnimation();
      micPulseAnim.setValue(1);

      // Stop speech recognition
      await AudioService.stopSpeechRecognition();

      // Get transcription
      const transcription = AudioService.lastTranscription || '';
      logger.debug('📝 PTT: Transcription:', transcription);

      if (transcription) {
        // Extract digits from transcription
        const phoneNumber = extractPhoneNumberFromSpeech(transcription);

        if (phoneNumber) {
          setCustomerPhone(phoneNumber);
          logger.debug('✅ PTT: Phone number set:', phoneNumber);
          SoundService.playTicketCreated(); // Success sound
        } else {
          logger.warn('⚠️ PTT: No digits detected in transcription');
        }
      } else {
        logger.warn('⚠️ PTT: No speech detected');
      }
    } catch (error) {
      logger.error('❌ PTT: Error stopping recording:', error);
      setIsRecordingVoice(false);
      micPulseAnim.setValue(1);
    }
  };

  // Helper function to extract phone number from speech
  const extractPhoneNumberFromSpeech = (text) => {
    // Convert word numbers to digits
    const numberWords = {
      'zero': '0', 'one': '1', 'two': '2', 'three': '3', 'four': '4',
      'five': '5', 'six': '6', 'seven': '7', 'eight': '8', 'nine': '9',
      'oh': '0', 'to': '2', 'for': '4', 'tree': '3'
    };

    let result = text.toLowerCase();

    // Replace word numbers with digits
    Object.entries(numberWords).forEach(([word, digit]) => {
      result = result.replace(new RegExp(word, 'g'), digit);
    });

    // Extract all digits
    const digits = result.replace(/[^\d]/g, '');

    // Format as phone number if we have 10+ digits
    if (digits.length >= 10) {
      // Take first 10 digits and format as (XXX) XXX-XXXX
      return `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6, 10)}`;
    } else if (digits.length > 0) {
      return digits;
    }

    return null;
  };

  const handleSubmit = async () => {
    // 💦 Play splash sound when GSEAT button is pressed
    SoundService.playSplash();

    // Validation
    if (!licensePlate) {
      Alert.alert('Required', 'Please enter license plate');
      return;
    }

    if (!selectedMake || !selectedModel) {
      Alert.alert('Required', 'Please select vehicle make and model');
      return;
    }

    // Phone number only required for SMS delivery method
    if (!customerPhone && deliveryMethod === 'sms') {
      Alert.alert('Required', 'Please enter phone number for SMS delivery');
      return;
    }

    // Validate stand selection for consortium locations
    if (isConsortium && !selectedStand) {
      Alert.alert('Stand Required', 'Please select which stand/client this vehicle is for');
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

      // Create assignment if needed - IMPORTANT: Use valet ID (not auth ID)
      if (!valetId) {
        Alert.alert('Error', 'Unable to verify your valet account. Please contact management.');
        return;
      }

      const assignmentResult = await AssignmentService.ensureActiveAssignment(
        valetId, // Use valet ID, not auth ID
        currentService?.location_id,
        {skipProximityCheck: true}, // Skip GPS check for testing/development
      );
      if (!assignmentResult.success) {
        Alert.alert('Error', 'Failed to create assignment');
        return;
      }
      assignmentCreated = assignmentResult.created === true; // Track if newly created
      if (assignmentCreated) {
        logger.info('✅ Assignment auto-created:', assignmentResult.assignment.id);
      }

      // Get service location for location-based filtering
      const { data: serviceData } = await supabase
        .from('services')
        .select('location_id')
        .eq('id', activeServiceId)
        .single();

      const serviceLocationId = serviceData?.location_id || currentService?.location_id;
      if (!serviceLocationId) {
        logger.warn('⚠️ No location_id found for service, tickets may not filter correctly');
      }

      // Find the lowest available ticket number (like finding an empty hook)
      // Scope ticket numbers per service (not per location) for simplicity
      logger.info('🔢 Finding lowest available ticket number...');
      const { data: existingTickets } = await supabase
        .from('tickets')
        .select('ticket_number')
        .eq('service_id', activeServiceId)
        .not('ticket_number', 'is', null)
        .order('ticket_number', { ascending: true });

      let ticketNumber = 1; // Default to hook #1
      if (existingTickets && existingTickets.length > 0) {
        // Find gaps in ticket numbers (empty hooks)
        const usedNumbers = existingTickets.map(t => t.ticket_number).filter(n => n != null);
        for (let i = 1; i <= usedNumbers.length + 1; i++) {
          if (!usedNumbers.includes(i)) {
            ticketNumber = i;
            break;
          }
        }
      }
      logger.info(`🎫 Assigned ticket number: ${ticketNumber} (hook #${ticketNumber} on podium)`);

      // Create ticket - only needs service_id, not assignment_id
      const ticketData = {
        service_id: activeServiceId,
        location_id: serviceLocationId, // Required for location-based ticket filtering
        ticket_number: ticketNumber, // Physical hook number (1-100+)
        // assignment_id: Not required - tickets are associated with services, not assignments
        actual_client_id: selectedStand?.id || null, // For consortium locations - tracks which stand/client
        license_plate: licensePlate.toUpperCase(),
        vehicle_make: selectedMake,
        vehicle_model: selectedModel,
        vehicle_type: selectedVehicleType, // Sedan, SUV, Coupe, etc.
        vehicle_color: vehicleColor,
        customer_phone: customerPhone,
        customer_name: showNameField ? customerName : null,
        status: 'created', // Must be 'created' to appear in Intake tab
        created_by: valetId, // Use valet ID, not auth ID
        smsMethod: 'native', // Use native SMS until Twilio A2P registration approved
        valetName: currentUser?.user_metadata?.display_name || 'Your Valet',
        valetId: valetId,
        notification_method: deliveryMethod, // Track selected delivery method (sms, nfc, qr, share)
        // TCPA compliance - SMS consent tracking
        sms_consent_given: smsConsent,
        sms_consent_timestamp: smsConsent ? new Date().toISOString() : null,
      };

      const ticket = await TicketService.createTicket(ticketData);

      // Award XP for greeting/creating ticket (10 XP)
      try {
        const xpResult = await XpService.awardActionXp('ticket_created', valetId, ticket.id);
        logger.info(`[XP] Ticket creation XP awarded:`, xpResult);
      } catch (xpError) {
        logger.error('[XP] Error awarding ticket creation XP:', xpError);
        // Don't block ticket creation if XP fails
      }

      // 📸 Upload vehicle photo to Supabase Storage
      if (capturedPhotoUri) {
        try {
          logger.info('📸 Uploading vehicle photo...');
          const photoResult = await TicketService.uploadTicketImage(
            ticket.id,
            capturedPhotoUri,
            'vehicle_photo'
          );

          // Extract URL from result (uploadTicketImage returns {url, path})
          const photoUrl = typeof photoResult === 'string' ? photoResult : photoResult.url;

          // Update ticket with photo URL
          await supabase
            .from('tickets')
            .update({ photo_url: photoUrl })
            .eq('id', ticket.id);

          ticket.photo_url = photoUrl; // Update local ticket object
          logger.info('✅ Vehicle photo uploaded successfully:', photoUrl);

          // Award XP for photo upload (5 XP)
          try {
            const photoXpResult = await XpService.awardActionXp('photo_uploaded', valetId, ticket.id, {
              photoType: 'vehicle',
              photoUri: capturedPhotoUri
            });
            logger.info(`[XP] Photo upload XP awarded:`, photoXpResult);
          } catch (xpError) {
            logger.error('[XP] Error awarding photo XP:', xpError);
          }
        } catch (photoError) {
          logger.warn('⚠️ Photo upload failed (non-blocking):', photoError);
          // Don't fail ticket creation if photo upload fails
        }
      }

      // ⚡ Track submission time and calculate metrics
      const submittedAt = Date.now();
      setPerformanceMetrics(prev => ({
        ...prev,
        submittedAt,
      }));

      // Calculate performance metrics
      const metrics = {
        totalTime: performanceMetrics.modalOpenedAt
          ? (submittedAt - performanceMetrics.modalOpenedAt) / 1000
          : null,
        photoCaptureTime: (performanceMetrics.photoCapturedAt && performanceMetrics.modalOpenedAt)
          ? (performanceMetrics.photoCapturedAt - performanceMetrics.modalOpenedAt) / 1000
          : null,
        aiProcessingTime: (performanceMetrics.aiCompletedAt && performanceMetrics.aiStartedAt)
          ? (performanceMetrics.aiCompletedAt - performanceMetrics.aiStartedAt) / 1000
          : null,
        formCompletionTime: (performanceMetrics.photoCapturedAt && submittedAt)
          ? (submittedAt - performanceMetrics.photoCapturedAt) / 1000
          : null,
      };

      // Log metrics for debugging
      logger.info('⚡ Ticket Creation Performance:', {
        total: `${metrics.totalTime?.toFixed(1)}s`,
        photoCapture: `${metrics.photoCaptureTime?.toFixed(1)}s`,
        aiProcessing: `${metrics.aiProcessingTime?.toFixed(1)}s`,
        formCompletion: `${metrics.formCompletionTime?.toFixed(1)}s`,
      });

      // Save metrics to Supabase (non-blocking)
      supabase
        .from('ticket_performance_metrics')
        .insert({
          ticket_id: ticket.id,
          valet_id: valetId,
          total_seconds: metrics.totalTime,
          photo_capture_seconds: metrics.photoCaptureTime,
          ai_processing_seconds: metrics.aiProcessingTime,
          form_completion_seconds: metrics.formCompletionTime,
          created_at: new Date().toISOString(),
        })
        .then(({ error }) => {
          if (error) logger.warn('Failed to save performance metrics:', error);
        });

      // Play coin sound for XP earned! 🪙
      SoundService.playCoin();

      // Store created ticket and show delivery options
      logger.debug('🎫 Ticket object before storing:', {
        id: ticket.id,
        ticket_number: ticket.ticket_number,
        hasTicketNumber: 'ticket_number' in ticket,
        ticketKeys: Object.keys(ticket)
      });

      setCreatedTicket({
        ...ticket,
        _autoCreated: {
          service: serviceCreated,
          assignment: assignmentCreated,
        }
      });

      // Try automatic delivery first using user's selected method
      const deliveryResult = await TicketDeliveryService.deliverTicket(
        ticket,
        customerPhone,
        {
          valetName: currentUser?.user_metadata?.display_name || 'Your Valet',
          valetId: valetId,
          locationId: currentService?.location_id,
          preferredMethod: deliveryMethod || 'auto' // Use user's selected delivery method
        }
      );

      if (deliveryResult.success) {
        // Check if manual delivery method was selected (qr, share, copy)
        if (deliveryMethod === 'qr' || deliveryMethod === 'share' || deliveryMethod === 'copy') {
          // Immediately show delivery options for manual methods - no confirmation dialog
          setShowDeliveryOptions(true);
        } else {
          // Automatic delivery succeeded (SMS, NFC)
          Alert.alert('✅ Success', 'Ticket created and SMS sent!', [
            { text: 'OK', onPress: () => {
              onSubmit(createdTicket);
              handleClose();
            }}
          ]);
        }
      } else if (deliveryResult.requiresManualDelivery) {
        // Show delivery options for manual delivery
        Alert.alert('✅ Ticket Created', 'Choose how to send the ticket link to customer', [
          { text: 'Show Options', onPress: () => setShowDeliveryOptions(true) },
          { text: 'Skip for Now', onPress: () => {
            onSubmit(createdTicket);
            handleClose();
          }}
        ]);
      } else {
        // Delivery failed but ticket created
        Alert.alert('✅ Ticket Created', `Delivery failed: ${deliveryResult.error}. Choose another delivery method.`, [
          { text: 'Show Options', onPress: () => setShowDeliveryOptions(true) },
          { text: 'Skip for Now', onPress: () => {
            onSubmit(createdTicket);
            handleClose();
          }}
        ]);
      }
    } catch (error) {
      logger.error('[Submit] Error:', error);
      Alert.alert('Error', error.message || 'Failed to create ticket');
    } finally {
      setLoading(false);
    }
  };

  const handleClose = () => {
    // Reset camera state
    setShowVehicleCamera(false);
    setAiProcessing(false);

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
    setShowDeliveryOptions(false);
    setCreatedTicket(null);

    // Reset enhanced photo experience
    setCapturedPhotoUri(null);
    setProcessingStage('');
    setCustomerStats(null);
    setShowProcessingModal(false);

    // Reset AI discoveries
    setAiDiscoveries({
      make: { found: false, value: null, confidence: 0 },
      model: { found: false, value: null, confidence: 0 },
      color: { found: false, value: null, confidence: 0 },
      plate: { found: false, value: null, confidence: 0 },
    });

    // Reset animations
    processingAnimation.setValue(0);
    photoScaleAnimation.setValue(0);
    statsAnimation.setValue(0);

    onClose();
  };

  const handleDeliveryComplete = (method) => {
    logger.debug(`✅ Ticket delivered via ${method}`);
    setShowDeliveryOptions(false);

    if (createdTicket) {
      onSubmit(createdTicket);
    }

    handleClose();
  };

  // Render camera view
  if (showVehicleCamera) {
    return (
      <Modal visible={visible} animationType="slide">
        <View style={styles.cameraContainer}>
          {device && hasPermission ? (
            <>
              <Camera
                ref={cameraRef}
                style={StyleSheet.absoluteFill}
                device={device}
                isActive={showVehicleCamera}
                photo={true}
              />
              {/* Tappable overlay for capture - sits on top of camera */}
              <TouchableOpacity
                style={StyleSheet.absoluteFill}
                onPress={() => {
                  if (ticketCreationStatus !== 'ready') {
                    Alert.alert(
                      'Please Wait',
                      ticketCreationStatus === 'creating'
                        ? 'Creating ticket... Please wait.'
                        : 'Ticket creation failed. Tap retry button above.'
                    );
                    return;
                  }
                  handleCapturePhoto();
                }}
                activeOpacity={1}>
                {/* Rectangular Crop Overlay - Black bars top/bottom */}
                <View style={styles.cropOverlay} pointerEvents="none">
                  {/* Top black bar with ticket creation status */}
                  <View style={styles.cropBarTop}>
                    {/* Ticket Creation Status Indicator */}
                    {ticketCreationStatus === 'creating' && (
                      <View style={styles.ticketStatusContainer}>
                        <ActivityIndicator size="small" color={COLORS.vegasGold} />
                        <Text style={styles.ticketStatusText}>Creating ticket...</Text>
                      </View>
                    )}
                    {ticketCreationStatus === 'ready' && (
                      <View style={styles.ticketStatusContainer}>
                        <Ionicons name="checkmark-circle" size={20} color="#4ade80" />
                        <Text style={[styles.ticketStatusText, {color: '#4ade80'}]}>Ready to capture</Text>
                      </View>
                    )}
                    {ticketCreationStatus === 'failed' && (
                      <View style={styles.ticketStatusContainer}>
                        <Ionicons name="alert-circle" size={20} color="#ef4444" />
                        <Text style={[styles.ticketStatusText, {color: '#ef4444'}]}>Failed - Retry?</Text>
                        <TouchableOpacity
                          style={styles.retryButton}
                          onPress={() => {
                            setTicketCreationStatus('creating');
                            setTicketCreationError(null);
                            createTicketBeforeCamera()
                              .then(() => setTicketCreationStatus('ready'))
                              .catch(err => {
                                setTicketCreationStatus('failed');
                                setTicketCreationError(err.message);
                              });
                          }}
                        >
                          <Ionicons name="refresh" size={18} color="#fff" />
                        </TouchableOpacity>
                      </View>
                    )}
                  </View>

                  {/* Center frame (visible area) */}
                  <View style={styles.cropFrame}>
                    {/* Corner guides */}
                    <View style={[styles.cornerGuide, styles.cornerTopLeft]} />
                    <View style={[styles.cornerGuide, styles.cornerTopRight]} />
                    <View style={[styles.cornerGuide, styles.cornerBottomLeft]} />
                    <View style={[styles.cornerGuide, styles.cornerBottomRight]} />

                    {/* Center hint text */}
                    <View style={styles.cropHintContainer}>
                      <Ionicons name="camera" size={32} color="rgba(255,255,255,0.9)" />
                      <Text style={styles.cropHintText}>TAP ANYWHERE TO CAPTURE</Text>
                      <Text style={styles.cropHintSubtext}>Frame rear of vehicle (license plate)</Text>
                    </View>
                  </View>

                  {/* Bottom black bar */}
                  <View style={styles.cropBarBottom} />
                </View>
              </TouchableOpacity>
            </>
          ) : (
            <View style={{flex: 1, justifyContent: 'center', alignItems: 'center'}}>
              <ActivityIndicator size="large" color={COLORS.vegasGold} />
            </View>
          )}

          <View style={styles.cameraControls}>
            <TouchableOpacity
              style={styles.closeButton}
              onPress={handleClose}>
              <Ionicons name="close" size={32} color="#fff" />
            </TouchableOpacity>
            <TouchableOpacity
              style={[
                styles.captureButton,
                ticketCreationStatus !== 'ready' && styles.captureButtonDisabled
              ]}
              onPress={() => {
                if (ticketCreationStatus !== 'ready') {
                  Alert.alert(
                    'Please Wait',
                    ticketCreationStatus === 'creating'
                      ? 'Creating ticket... Please wait.'
                      : 'Ticket creation failed. Tap retry button above.'
                  );
                  return;
                }
                handleCapturePhoto();
              }}
              disabled={ticketCreationStatus !== 'ready'}
            >
              <Ionicons name="camera" size={32} color={ticketCreationStatus === 'ready' ? "#000" : "#666"} />
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    );
  }

  // Main form
  return (
    <>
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

          {/* Photo Banner - Only show when photo captured (stays at top as header) */}
          {capturedPhotoUri && (
            <View style={styles.photoBannerSection}>
              <TouchableOpacity
                style={styles.photoPreviewLandscape}
                onPress={handleTakePhoto}
                activeOpacity={0.9}>
                <Image
                  source={{ uri: capturedPhotoUri }}
                  style={styles.photoPreviewImage}
                  resizeMode="cover"
                  onError={(error) => {
                    logger.warn('[Photo Preview] Image load error:', error);
                    setCapturedPhotoUri(null);
                  }}
                />
                <View style={styles.photoTapHint}>
                  <Ionicons name="camera" size={20} color="#FFF" />
                  <Text style={styles.retakeButtonText}>TAP PHOTO TO RETAKE</Text>
                </View>
              </TouchableOpacity>
            </View>
          )}

          <ScrollView
            style={styles.scrollContainer}
            contentContainerStyle={styles.scrollContent}
            keyboardShouldPersistTaps="handled">

            {/* FORM FIELDS - Only show after photo is taken */}
            {capturedPhotoUri && (
            <>
            {/* AI Discovery Progress Banner */}
            {aiProcessing && (
              <View style={styles.aiProgressBanner}>
                {/* ODV Logo Background */}
                <Image
                  source={require('../../assets/images/odv-logo.png')}
                  style={styles.aiOverlayLogo}
                  resizeMode="contain"
                />

                <View style={styles.aiProgressHeader}>
                  <ActivityIndicator size="small" color={COLORS.vegasGold} />
                  <Text style={styles.aiProgressTitle}>AI Analyzing Photo...</Text>
                </View>
                <View style={styles.aiProgressGrid}>
                  {/* Make */}
                  <View style={styles.aiProgressItem}>
                    <Ionicons
                      name={aiDiscoveries.make.found ? "checkmark-circle" : "ellipse-outline"}
                      size={20}
                      color={aiDiscoveries.make.found ? "#4CAF50" : COLORS.textSecondary}
                    />
                    <Text style={[
                      styles.aiProgressLabel,
                      aiDiscoveries.make.found && styles.aiProgressLabelFound
                    ]}>
                      Make {aiDiscoveries.make.found && `(${Math.round(aiDiscoveries.make.confidence * 100)}%)`}
                    </Text>
                  </View>

                  {/* Model */}
                  <View style={styles.aiProgressItem}>
                    <Ionicons
                      name={aiDiscoveries.model.found ? "checkmark-circle" : "ellipse-outline"}
                      size={20}
                      color={aiDiscoveries.model.found ? "#4CAF50" : COLORS.textSecondary}
                    />
                    <Text style={[
                      styles.aiProgressLabel,
                      aiDiscoveries.model.found && styles.aiProgressLabelFound
                    ]}>
                      Model {aiDiscoveries.model.found && `(${Math.round(aiDiscoveries.model.confidence * 100)}%)`}
                    </Text>
                  </View>

                  {/* Color */}
                  <View style={styles.aiProgressItem}>
                    <Ionicons
                      name={aiDiscoveries.color.found ? "checkmark-circle" : "ellipse-outline"}
                      size={20}
                      color={aiDiscoveries.color.found ? "#4CAF50" : COLORS.textSecondary}
                    />
                    <Text style={[
                      styles.aiProgressLabel,
                      aiDiscoveries.color.found && styles.aiProgressLabelFound
                    ]}>
                      Color {aiDiscoveries.color.found && `(${Math.round(aiDiscoveries.color.confidence * 100)}%)`}
                    </Text>
                  </View>

                  {/* Plate */}
                  <View style={styles.aiProgressItem}>
                    <Ionicons
                      name={aiDiscoveries.plate.found ? "checkmark-circle" : "ellipse-outline"}
                      size={20}
                      color={aiDiscoveries.plate.found ? "#4CAF50" : COLORS.textSecondary}
                    />
                    <Text style={[
                      styles.aiProgressLabel,
                      aiDiscoveries.plate.found && styles.aiProgressLabelFound
                    ]}>
                      Plate {aiDiscoveries.plate.found && `(${Math.round(aiDiscoveries.plate.confidence * 100)}%)`}
                    </Text>
                  </View>
                </View>
              </View>
            )}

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

            {/* 2. COLOR - Right under photo (most visible) */}
            <View style={styles.section}>
              <ColorWheel
                selectedColor={vehicleColor}
                onColorSelect={setVehicleColor}
                style={styles.colorWheelContainer}
              />
            </View>

            {/* 3, 4 & 5. MAKE + MODEL + TYPE - THREE COLUMNS */}
            <View style={styles.section}>
              <View style={styles.twoColumnRow}>
                {/* Make Column */}
                <View style={styles.column}>
                  <TouchableOpacity
                    style={styles.pickerButton}
                    onPress={() => {
                      logger.info('[TicketModal] Opening make picker. Items:', vehicleMakes.length);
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

                {/* Model Column */}
                <View style={styles.column}>
                  <TouchableOpacity
                    style={styles.pickerButton}
                    onPress={() => setShowModelPicker(true)}
                    disabled={!selectedMake}>
                    <Text style={[styles.pickerButtonText, !selectedModel && styles.placeholderText, !selectedMake && styles.disabledText]}>
                      {selectedModel || 'MODEL'}
                    </Text>
                    <View style={styles.chevronIcon}>
                      <Ionicons name="chevron-down" size={20} color={selectedMake ? COLORS.vegasGold : '#666'} />
                    </View>
                  </TouchableOpacity>
                </View>

                {/* Type Column (Sedan, SUV, etc.) */}
                <View style={styles.column}>
                  <TouchableOpacity
                    style={styles.pickerButton}
                    onPress={() => setShowVehicleTypePicker(true)}>
                    <Text style={[styles.pickerButtonText, !selectedVehicleType && styles.placeholderText]}>
                      {selectedVehicleType || 'TYPE'}
                    </Text>
                    <View style={styles.chevronIcon}>
                      <Ionicons name="chevron-down" size={20} color={COLORS.vegasGold} />
                    </View>
                  </TouchableOpacity>
                </View>
              </View>
            </View>

            {/* 5. LICENSE PLATE + SCANNER INSIDE */}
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

            {/* 5.5 STAND/CLIENT SELECTOR (Consortium Locations Only) */}
            {isConsortium && availableStands.length > 0 && (
              <View style={styles.section}>
                <View style={styles.standSelectorContainer}>
                  <Text style={styles.standLabel}>Which stand is this for?</Text>
                  <TouchableOpacity
                    style={[
                      styles.standButton,
                      !selectedStand && styles.standButtonUnselected,
                      selectedStand && styles.standButtonSelected
                    ]}
                    onPress={() => setShowStandPicker(true)}
                    disabled={loadingStands}>
                    {loadingStands ? (
                      <ActivityIndicator size="small" color={COLORS.vegasGold} />
                    ) : (
                      <>
                        <Ionicons
                          name="storefront"
                          size={20}
                          color={selectedStand ? '#000' : COLORS.vegasGold}
                        />
                        <Text style={[
                          styles.standButtonText,
                          selectedStand && styles.standButtonTextSelected
                        ]}>
                          {selectedStand ? selectedStand.displayName : 'SELECT STAND'}
                        </Text>
                        <Ionicons
                          name="chevron-down"
                          size={20}
                          color={selectedStand ? '#000' : COLORS.vegasGold}
                        />
                      </>
                    )}
                  </TouchableOpacity>
                  {!selectedStand && (
                    <Text style={styles.standWarning}>
                      ⚠️ Required for multi-stand locations
                    </Text>
                  )}
                </View>
              </View>
            )}
            </>
            )}

            {/* DELIVERY METHOD - Only show after we have license plate OR phone */}
            {capturedPhotoUri && (licensePlate || customerPhone) && (
            <>
            {/* 6. DELIVERY METHOD SELECTOR */}
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>TICKET DELIVERY METHOD</Text>
              <View style={styles.deliveryMethodContainer}>
                {/* SMS/Phone */}
                <TouchableOpacity
                  style={[
                    styles.deliveryMethodButton,
                    deliveryMethod === 'sms' && styles.deliveryMethodButtonActive
                  ]}
                  onPress={() => setDeliveryMethod('sms')}
                  activeOpacity={0.7}
                >
                  <Ionicons
                    name="chatbubble"
                    size={32}
                    color={deliveryMethod === 'sms' ? COLORS.vegasGold : '#666'}
                  />
                  <Text style={[
                    styles.deliveryMethodLabel,
                    deliveryMethod === 'sms' && styles.deliveryMethodLabelActive
                  ]}>
                    SMS
                  </Text>
                </TouchableOpacity>

                {/* NFC */}
                <TouchableOpacity
                  style={[
                    styles.deliveryMethodButton,
                    deliveryMethod === 'nfc' && styles.deliveryMethodButtonActive
                  ]}
                  onPress={() => setDeliveryMethod('nfc')}
                  activeOpacity={0.7}
                >
                  <Ionicons
                    name="wifi"
                    size={32}
                    color={deliveryMethod === 'nfc' ? COLORS.vegasGold : '#666'}
                  />
                  <Text style={[
                    styles.deliveryMethodLabel,
                    deliveryMethod === 'nfc' && styles.deliveryMethodLabelActive
                  ]}>
                    NFC
                  </Text>
                </TouchableOpacity>

                {/* QR Code */}
                <TouchableOpacity
                  style={[
                    styles.deliveryMethodButton,
                    deliveryMethod === 'qr' && styles.deliveryMethodButtonActive
                  ]}
                  onPress={() => setDeliveryMethod('qr')}
                  activeOpacity={0.7}
                >
                  <Ionicons
                    name="qr-code"
                    size={32}
                    color={deliveryMethod === 'qr' ? COLORS.vegasGold : '#666'}
                  />
                  <Text style={[
                    styles.deliveryMethodLabel,
                    deliveryMethod === 'qr' && styles.deliveryMethodLabelActive
                  ]}>
                    QR CODE
                  </Text>
                </TouchableOpacity>

                {/* Share/AirDrop */}
                <TouchableOpacity
                  style={[
                    styles.deliveryMethodButton,
                    deliveryMethod === 'share' && styles.deliveryMethodButtonActive
                  ]}
                  onPress={() => setDeliveryMethod('share')}
                  activeOpacity={0.7}
                >
                  <Ionicons
                    name="share-social"
                    size={32}
                    color={deliveryMethod === 'share' ? COLORS.vegasGold : '#666'}
                  />
                  <Text style={[
                    styles.deliveryMethodLabel,
                    deliveryMethod === 'share' && styles.deliveryMethodLabelActive
                  ]}>
                    SHARE
                  </Text>
                </TouchableOpacity>
              </View>
            </View>

            {/* 7. PHONE NUMBER - Only show when SMS is selected */}
            {deliveryMethod === 'sms' && (
              <View style={styles.section}>
                <View style={styles.plateInputContainer}>
                  <TextInput
                    style={styles.plateInput}
                    placeholder="PHONE NUMBER"
                    placeholderTextColor={COLORS.vegasGold}
                    value={customerPhone}
                    onChangeText={setCustomerPhone}
                    keyboardType="phone-pad"
                  />
                  <TouchableOpacity
                    style={[
                      styles.scanIconInside,
                      isRecordingVoice && styles.micRecording
                    ]}
                    onPressIn={handleMicPressIn}
                    onPressOut={handleMicPressOut}
                    activeOpacity={0.7}
                  >
                    <Animated.View style={{ transform: [{ scale: micPulseAnim }] }}>
                      <Ionicons
                        name={isRecordingVoice ? "mic" : "mic-outline"}
                        size={28}
                        color={isRecordingVoice ? '#FF0000' : COLORS.vegasGold}
                      />
                    </Animated.View>
                  </TouchableOpacity>
                </View>
                {isRecordingVoice && (
                  <Text style={styles.recordingHint}>
                    🎤 Recording... Release to process
                  </Text>
                )}
              </View>
            )}



            {/* SMS CONSENT - TCPA Compliance (only for SMS) */}
            {deliveryMethod === 'sms' && customerPhone && (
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

            {/* 8. ADD NAME CHECKBOX */}
            <View style={styles.checkboxRow}>
              <Switch
                value={showNameField}
                onValueChange={setShowNameField}
                trackColor={{false: '#767577', true: COLORS.vegasGold}}
                thumbColor={showNameField ? '#fff' : '#f4f3f4'}
              />
              <Text style={styles.checkboxLabel}>Add customer name?</Text>
            </View>

            {/* 9. NAME INPUT (conditional) */}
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
            </>
            )}

            {/* SUBMIT BUTTON - Only show when photo taken AND (license plate OR phone) */}
            {capturedPhotoUri && (licensePlate || customerPhone) && (
            <TouchableOpacity
              style={[styles.submitButton, loading && styles.submitButtonDisabled]}
              onPress={handleSubmit}
              disabled={loading}>
              {loading ? (
                <ActivityIndicator size="small" color="#000" />
              ) : (
                <>
                  <Ionicons name="car-sport" size={24} color="#6B5D3F" />
                  <Text style={styles.submitButtonText}>GSEAT 💦</Text>
                </>
              )}
            </TouchableOpacity>
            )}

            <View style={{height: 40}} />
          </ScrollView>

          {/* CAMERA BUTTON - Fixed at bottom for thumb access (only when no photo captured) */}
          {!capturedPhotoUri && (
            <TouchableOpacity
              style={styles.cameraButtonFixed}
              onPress={handleTakePhoto}
              activeOpacity={0.8}>
              <View style={styles.cameraButtonContent}>
                <Ionicons name="camera" size={48} color={COLORS.vegasGold} />
                <Text style={styles.cameraButtonTitle}>TAP TO CAPTURE VEHICLE</Text>
                <Text style={styles.cameraButtonSubtitle}>AI will scan make, model, color & plate</Text>
              </View>
            </TouchableOpacity>
          )}
        </View>

        {/* Searchable Vehicle Make Picker */}
        <SearchableVehiclePicker
          visible={showMakePicker}
          onClose={() => setShowMakePicker(false)}
          onSelect={(make) => {
            logger.info('[TicketModal] Make selected:', make.name, 'ID:', make.id);
            setSelectedMake(make.name);
            setSelectedMakeId(make.id);
            setSelectedModel(''); // Reset model when make changes

            // Load models for this make
            loadVehicleModels(make.id);

            // Close make picker
            setShowMakePicker(false);
          }}
          items={vehicleMakes}
          selectedValue={selectedMake}
          title="Select Vehicle Make"
          placeholder="Search makes..."
        />

        {/* Vehicle Model Picker (3 Series, X5, Camry, etc.) */}
        <SearchableVehiclePicker
          visible={showModelPicker}
          onClose={() => setShowModelPicker(false)}
          onSelect={(model) => {
            logger.info('[TicketModal] Model selected:', model.name);
            setSelectedModel(model.name);
            setShowModelPicker(false);
          }}
          items={vehicleModels}
          selectedValue={selectedModel}
          title={`Select ${selectedMake} Model`}
          placeholder={loadingModels ? "Loading models..." : "Search models..."}
          emptyMessage={!selectedMake ? "Select a make first" : loadingModels ? "Loading..." : "No models found"}
          allowManualEntry={true}
        />

        {/* Vehicle Type Picker (Sedan, SUV, Coupe, etc.) */}
        <Modal
          visible={showVehicleTypePicker}
          animationType="slide"
          transparent={true}
          onRequestClose={() => setShowVehicleTypePicker(false)}
        >
          <View style={styles.pickerModalOverlay}>
            <View style={styles.pickerModalContent}>
              <View style={styles.pickerHeader}>
                <Text style={styles.pickerTitle}>Select Vehicle Type</Text>
                <TouchableOpacity
                  onPress={() => setShowVehicleTypePicker(false)}
                  style={styles.pickerCloseButton}
                >
                  <Ionicons name="close" size={24} color={COLORS.vegasGold} />
                </TouchableOpacity>
              </View>
              <ScrollView style={styles.pickerScrollView}>
                {[
                  'Sedan',
                  'Coupe',
                  'SUV',
                  'Truck',
                  'Van',
                  'Convertible',
                  'Hatchback',
                  'Wagon',
                  'Other'
                ].map((type) => (
                  <TouchableOpacity
                    key={type}
                    style={[
                      styles.pickerItem,
                      selectedVehicleType === type && styles.pickerItemSelected
                    ]}
                    onPress={() => {
                      logger.info('[TicketModal] Vehicle type selected:', type);
                      setSelectedVehicleType(type);
                      setShowVehicleTypePicker(false);
                    }}
                  >
                    <Text
                      style={[
                        styles.pickerItemText,
                        selectedVehicleType === type && styles.pickerItemTextSelected
                      ]}
                    >
                      {type}
                    </Text>
                    {selectedVehicleType === type && (
                      <Ionicons name="checkmark" size={20} color={COLORS.vegasGold} />
                    )}
                  </TouchableOpacity>
                ))}
              </ScrollView>
            </View>
          </View>
        </Modal>

        {/* Stand/Client Picker (Consortium locations) */}
        <SearchableVehiclePicker
          visible={showStandPicker}
          onClose={() => setShowStandPicker(false)}
          onSelect={(stand) => {
            logger.info('[TicketModal] Stand selected:', stand.displayName);
            setSelectedStand(stand);
            setShowStandPicker(false);
          }}
          items={availableStands}
          selectedValue={selectedStand?.name}
          title="Select Stand/Client"
          placeholder="Search stands..."
        />
      </View>
    </Modal>

    {/* Photo Processing Modal */}
    <Modal
      visible={showProcessingModal}
      animationType="fade"
      transparent={true}
      onRequestClose={() => {}}
    >
      <View style={styles.processingModalOverlay}>
        <Animated.View
          style={[
            styles.processingModalContent,
            {
              transform: [{
                scale: photoScaleAnimation.interpolate({
                  inputRange: [0, 1],
                  outputRange: [0.8, 1],
                })
              }]
            }
          ]}
        >
          {/* Photo Preview */}
          {capturedPhotoUri && (
            <View style={styles.processingPhotoContainer}>
              <Image
                source={{ uri: capturedPhotoUri }}
                style={styles.processingPhoto}
                resizeMode="cover"
              />
              <View style={styles.processingPhotoOverlay}>
                <Animated.View
                  style={[
                    styles.processingIndicator,
                    {
                      opacity: processingAnimation,
                    }
                  ]}
                />
              </View>
            </View>
          )}

          {/* Processing Status */}
          <View style={styles.processingTextContainer}>
            <Text style={styles.processingTitle}>Analyzing Vehicle</Text>
            <Text style={styles.processingStage}>{processingStage}</Text>

            {/* Customer Stats (if repeat customer) */}
            {customerStats && (
              <Animated.View
                style={[
                  styles.customerStatsContainer,
                  {
                    opacity: statsAnimation,
                    transform: [{
                      translateY: statsAnimation.interpolate({
                        inputRange: [0, 1],
                        outputRange: [20, 0],
                      })
                    }]
                  }
                ]}
              >
                <Text style={styles.statsTitle}>
                  {customerStats.isVIP ? '⭐ VIP Customer!' : '🔄 Returning Customer!'}
                </Text>
                <Text style={styles.statsText}>
                  {customerStats.totalVisits} visits • {customerStats.uniqueVehicles} vehicles
                </Text>
                <Text style={styles.statsText}>
                  Customer for {customerStats.daysSinceFirst} days
                </Text>
              </Animated.View>
            )}
          </View>

          {/* Animated Loading Dots */}
          <View style={styles.loadingDotsContainer}>
            {[0, 1, 2].map((index) => (
              <Animated.View
                key={index}
                style={[
                  styles.loadingDot,
                  {
                    opacity: processingAnimation.interpolate({
                      inputRange: [0, 0.5, 1],
                      outputRange: [0.3, 1, 0.3],
                    }),
                    transform: [{
                      scale: processingAnimation.interpolate({
                        inputRange: [0, 0.5, 1],
                        outputRange: [0.8, 1.2, 0.8],
                      })
                    }]
                  }
                ]}
              />
            ))}
          </View>
        </Animated.View>
      </View>
    </Modal>

    {/* Vehicle Selector Modal for Multiple Vehicles */}
    <Modal
      visible={showVehicleSelector}
      animationType="slide"
      transparent={true}
      onRequestClose={() => setShowVehicleSelector(false)}
    >
      <View style={styles.modalOverlay}>
        <View style={styles.vehicleSelectorModal}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Select Vehicle</Text>
            <TouchableOpacity
              style={styles.modalCloseButton}
              onPress={() => setShowVehicleSelector(false)}
            >
              <Ionicons name="close" size={24} color={COLORS.vegasGold} />
            </TouchableOpacity>
          </View>

          <ScrollView style={styles.vehicleList}>
            {getUniqueVehicles(customerVehicles).map((vehicle, index) => (
              <TouchableOpacity
                key={index}
                style={styles.vehicleItem}
                onPress={() => handleVehicleSelection(vehicle)}
              >
                <View style={styles.vehicleInfo}>
                  <Text style={styles.vehicleMainText}>
                    {vehicle.vehicle_make} {vehicle.vehicle_model}
                  </Text>
                  <Text style={styles.vehicleSubText}>
                    {vehicle.license_plate} • {vehicle.vehicle_color}
                  </Text>
                </View>
                <Ionicons name="chevron-forward" size={20} color={COLORS.vegasGold} />
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>
      </View>
    </Modal>

    {/* License Plate Scanner Modal - Cropped Camera View */}
    <Modal
      visible={showPlateScanner}
      animationType="slide"
      transparent={false}
      onRequestClose={() => setShowPlateScanner(false)}
    >
      <View style={styles.plateScannerContainer}>
        {/* Camera with license plate framing */}
        <Camera
          ref={cameraRef}
          style={StyleSheet.absoluteFill}
          device={device}
          isActive={showPlateScanner}
          photo={true}
          zoom={device?.neutralZoom || 1}
        />

        {/* Dark overlay with license plate cutout */}
        <View style={styles.plateScannerOverlay}>
          <View style={styles.overlayTop} />
          <View style={styles.overlayMiddle}>
            <View style={styles.overlaySide} />
            {/* License Plate Frame */}
            <View style={[
              styles.plateFrame,
              plateDetected && styles.plateFrameDetected
            ]}>
              {/* Corner brackets */}
              <View style={[styles.plateCorner, styles.plateCornerTL]} />
              <View style={[styles.plateCorner, styles.plateCornerTR]} />
              <View style={[styles.plateCorner, styles.plateCornerBL]} />
              <View style={[styles.plateCorner, styles.plateCornerBR]} />

              {/* Animated red scanning line */}
              <Animated.View
                style={[
                  styles.scanLine,
                  {
                    transform: [{
                      translateY: scanLineAnimation.interpolate({
                        inputRange: [0, 1],
                        outputRange: [-60, 60], // Moves from top to bottom of frame
                      })
                    }]
                  }
                ]}
              />

              {/* Guide text / Detection status */}
              <View style={[
                styles.plateGuideContainer,
                plateDetected && styles.plateGuideContainerDetected
              ]}>
                {plateDetected ? (
                  <>
                    <Ionicons name="checkmark-circle" size={20} color="#4CAF50" />
                    <Text style={[styles.plateGuideText, styles.plateGuideTextDetected]}>
                      Plate Detected!
                    </Text>
                  </>
                ) : (
                  <Text style={styles.plateGuideText}>
                    {scanningForPlate ? 'Scanning...' : 'Align license plate here'}
                  </Text>
                )}
              </View>
            </View>
            <View style={styles.overlaySide} />
          </View>
          <View style={styles.overlayBottom} />
        </View>

        {/* Header with close button */}
        <View style={styles.plateScannerHeader}>
          <TouchableOpacity
            style={styles.plateScannerCloseButton}
            onPress={() => setShowPlateScanner(false)}
          >
            <Ionicons name="close-circle" size={40} color="#FFF" />
          </TouchableOpacity>
          <Text style={styles.plateScannerTitle}>Scan License Plate</Text>
        </View>

        {/* Capture button */}
        <View style={styles.plateScannerFooter}>
          <TouchableOpacity
            style={styles.plateCaptureButton}
            onPress={async () => {
              if (!cameraRef.current) return;
              try {
                const photo = await cameraRef.current.takePhoto();
                const photoPath = photo.path.startsWith('file://') ? photo.path : `file://${photo.path}`;

                // Analyze just the license plate region
                const analysis = await CameraVisionService.analyzeVehicle(photo.path);

                if (analysis?.licensePlate) {
                  setLicensePlate(analysis.licensePlate);
                  // Trigger customer lookup
                  lookupByLicensePlate();
                  setShowPlateScanner(false);
                  logger.info(`[Plate Scanner] Detected: ${analysis.licensePlate}`);
                } else {
                  Alert.alert('No Plate Found', 'Could not detect a license plate. Please try again or enter manually.');
                }
              } catch (error) {
                logger.error('[Plate Scanner] Error:', error);
                Alert.alert('Scanner Error', 'Failed to scan plate. Please try again.');
              }
            }}
          >
            <View style={styles.plateCaptureButtonInner} />
          </TouchableOpacity>
          <Text style={styles.plateScannerHint}>
            {plateDetected ? 'Capturing...' : 'Auto-scan active • Tap to capture now'}
          </Text>
        </View>
      </View>
    </Modal>

    {/* Ticket Delivery Options Modal */}
    {createdTicket && (
      <TicketDeliveryOptions
        visible={showDeliveryOptions}
        onClose={() => setShowDeliveryOptions(false)}
        ticket={createdTicket}
        customerPhone={customerPhone}
        valetName={currentUser?.user_metadata?.display_name || 'Your Valet'}
        valetId={valetId}
        locationId={currentService?.location_id}
        onDeliveryComplete={handleDeliveryComplete}
        autoShowQR={autoShowQR} // 🚀 NEW: Auto-show QR after photo captured
      />
    )}
  </>
  );
};

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    justifyContent: 'flex-start',
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    paddingTop: 40, // Space for status bar
  },
  modalContent: {
    backgroundColor: '#1A1A1A',
    borderBottomLeftRadius: 20,
    borderBottomRightRadius: 20,
    height: '90%', // Fixed height to ensure modal is visible
    maxHeight: Dimensions.get('window').height - 80, // Ensure it doesn't cover footer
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

  // Photo Banner Section - Top header when photo captured
  photoBannerSection: {
    padding: 16,
    paddingTop: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#333',
  },

  // Camera Button at BOTTOM - Large landscape button (thumb-friendly, before photo)
  cameraButtonBottom: {
    width: '100%',
    height: 200, // Landscape rectangle - wider than tall
    backgroundColor: 'rgba(174, 163, 109, 0.1)',
    borderWidth: 2,
    borderColor: COLORS.vegasGold,
    borderRadius: 12,
    marginBottom: 16,
    marginTop: 24,
    borderStyle: 'dashed',
  },
  // Camera Button FIXED at bottom - Outside ScrollView for easy thumb access
  cameraButtonFixed: {
    width: '100%',
    height: 180, // Slightly shorter than in-scroll version
    backgroundColor: 'rgba(174, 163, 109, 0.1)',
    borderWidth: 2,
    borderColor: COLORS.vegasGold,
    borderRadius: 12,
    borderStyle: 'dashed',
    marginTop: 8,
  },
  cameraButtonContent: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  cameraButtonTitle: {
    color: COLORS.vegasGold,
    fontSize: 18,
    fontWeight: 'bold',
    letterSpacing: 1,
  },
  cameraButtonSubtitle: {
    color: '#999',
    fontSize: 14,
    textAlign: 'center',
    paddingHorizontal: 20,
  },

  // Photo Preview - Landscape Rectangle (After Photo)
  photoPreviewLandscape: {
    width: '100%',
    height: 200, // Same size as placeholder
    backgroundColor: '#000',
    borderRadius: 12,
    overflow: 'hidden',
    marginBottom: 16,
    position: 'relative',
  },
  photoPreviewImage: {
    width: '100%',
    height: '100%',
  },
  photoTapHint: {
    position: 'absolute',
    bottom: 12,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.7)',
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 20,
    gap: 8,
  },
  retakeButton: {
    position: 'absolute',
    bottom: 12,
    right: 12,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(174, 163, 109, 0.9)',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    gap: 6,
  },
  retakeButtonText: {
    color: '#FFF',
    fontSize: 12,
    fontWeight: 'bold',
    letterSpacing: 0.5,
  },

  // Status Banner - Compact version
  statusBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 6,
    borderRadius: 6,
    marginBottom: 8,
    gap: 6,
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

  // AI Progress Banner
  aiProgressBanner: {
    backgroundColor: 'rgba(174, 163, 109, 0.15)',
    borderColor: COLORS.vegasGold,
    borderWidth: 1,
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
    position: 'relative',
    overflow: 'hidden',
  },
  aiOverlayLogo: {
    position: 'absolute',
    top: '50%',
    left: '50%',
    width: 200,
    height: 200,
    marginLeft: -100,
    marginTop: -100,
    opacity: 0.08,
    zIndex: 0,
  },

  // 🎩 Hospitality Banner - REMOVED (kept for legacy compatibility)
  hospitalityBanner: {
    display: 'none',
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(76, 175, 80, 0.15)',
    borderLeftWidth: 4,
    borderLeftColor: COLORS.vegasGold,
    borderRadius: 8,
    padding: 12,
    marginBottom: 16,
    gap: 12,
  },
  hospitalityTextContainer: {
    flex: 1,
  },
  hospitalityTitle: {
    color: COLORS.vegasGold,
    fontSize: 16,
    fontWeight: 'bold',
    marginBottom: 4,
  },
  hospitalitySubtext: {
    color: '#FFF',
    fontSize: 13,
    lineHeight: 18,
  },
  aiProgressHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 12,
    zIndex: 1,
    position: 'relative',
  },
  aiProgressTitle: {
    color: COLORS.vegasGold,
    fontSize: 16,
    fontWeight: 'bold',
  },
  aiProgressGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginBottom: 8,
    zIndex: 1,
    position: 'relative',
  },
  aiProgressItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minWidth: '45%',
  },
  aiProgressLabel: {
    color: COLORS.textSecondary,
    fontSize: 13,
  },
  aiProgressLabelFound: {
    color: '#4CAF50',
    fontWeight: '600',
  },
  aiProgressSubtext: {
    color: COLORS.textSecondary,
    fontSize: 11,
    fontStyle: 'italic',
    marginTop: 4,
  },

  section: {
    marginBottom: 12,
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
  micRecording: {
    backgroundColor: 'rgba(255, 0, 0, 0.1)',
    borderRadius: 20,
  },
  recordingHint: {
    color: '#FF0000',
    fontSize: 14,
    textAlign: 'center',
    marginTop: 8,
    fontWeight: '600',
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
    color: '#6B5D3F', // Darker gold/bronze for engraved effect
    fontSize: 18,
    fontWeight: 'bold',
    textShadowColor: 'rgba(255, 255, 255, 0.3)', // Light shadow from top (carved in)
    textShadowOffset: {width: 0, height: -1}, // Shadow above text creates depth
    textShadowRadius: 1,
    letterSpacing: 1.5, // Spread letters for engraved look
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
  captureButtonDisabled: {
    backgroundColor: '#444',
    opacity: 0.5,
  },
  ticketStatusContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    gap: 8,
  },
  ticketStatusText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
  retryButton: {
    backgroundColor: COLORS.vegasGold,
    padding: 8,
    borderRadius: 6,
    marginLeft: 8,
  },

  // Rectangular Crop Overlay for Vehicle Camera
  cropOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    justifyContent: 'center',
  },
  cropBarTop: {
    backgroundColor: 'rgba(0, 0, 0, 0.7)', // Semi-transparent black
    height: '28%', // Top 28% blacked out - creates wide landscape frame
  },
  cropFrame: {
    height: '44%', // Landscape rectangle (wider than tall) - perfect for vehicle side shots
    borderWidth: 2,
    borderColor: COLORS.vegasGold,
    borderStyle: 'dashed',
    marginHorizontal: 20,
    position: 'relative',
  },
  cropBarBottom: {
    backgroundColor: 'rgba(0, 0, 0, 0.7)', // Semi-transparent black
    height: '28%', // Bottom 28% blacked out - creates wide landscape frame
  },

  // Corner guides for framing
  cornerGuide: {
    position: 'absolute',
    width: 30,
    height: 30,
    borderColor: COLORS.vegasGold,
    borderWidth: 3,
  },
  cornerTopLeft: {
    top: 0,
    left: 0,
    borderRightWidth: 0,
    borderBottomWidth: 0,
  },
  cornerTopRight: {
    top: 0,
    right: 0,
    borderLeftWidth: 0,
    borderBottomWidth: 0,
  },
  cornerBottomLeft: {
    bottom: 0,
    left: 0,
    borderRightWidth: 0,
    borderTopWidth: 0,
  },
  cornerBottomRight: {
    bottom: 0,
    right: 0,
    borderLeftWidth: 0,
    borderTopWidth: 0,
  },

  // Hint text in center of crop frame
  cropHintContainer: {
    position: 'absolute',
    top: '50%',
    left: 0,
    right: 0,
    alignItems: 'center',
    marginTop: -40,
    gap: 8,
  },
  cropHintText: {
    color: COLORS.vegasGold,
    fontSize: 18,
    fontWeight: 'bold',
    letterSpacing: 2,
    textShadowColor: 'rgba(0, 0, 0, 0.8)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 4,
  },
  cropHintSubtext: {
    color: '#FFF',
    fontSize: 12,
    marginTop: 4,
    textShadowColor: 'rgba(0, 0, 0, 0.8)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 4,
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
  // Stand selector styles
  standSelectorContainer: {
    gap: 12,
  },
  standLabel: {
    color: COLORS.vegasGold,
    fontSize: 14,
    fontWeight: '600',
    textAlign: 'center',
  },
  standButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 16,
    paddingHorizontal: 20,
    borderRadius: 12,
    borderWidth: 2,
    gap: 12,
  },
  standButtonUnselected: {
    backgroundColor: COLORS.darkBg,
    borderColor: COLORS.vegasGold,
  },
  standButtonSelected: {
    backgroundColor: COLORS.vegasGold,
    borderColor: COLORS.vegasGold,
  },
  standButtonText: {
    flex: 1,
    fontSize: 16,
    fontWeight: '700',
    textAlign: 'center',
    color: COLORS.vegasGold,
  },
  standButtonTextSelected: {
    color: '#000',
  },
  standWarning: {
    color: '#FF6347',
    fontSize: 12,
    textAlign: 'center',
    fontStyle: 'italic',
  },

  // Vehicle Selector Modal Styles
  vehicleSelectorModal: {
    backgroundColor: '#1A1A1A',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: '70%',
    minHeight: 300,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#333',
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: COLORS.vegasGold,
  },
  modalCloseButton: {
    padding: 4,
  },
  vehicleList: {
    flex: 1,
    paddingHorizontal: 20,
  },
  vehicleItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#333',
  },
  vehicleInfo: {
    flex: 1,
  },
  vehicleMainText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FFFFFF',
    marginBottom: 4,
  },
  vehicleSubText: {
    fontSize: 14,
    color: '#888',
  },

  // Photo Section Styles
  photoSection: {
    marginBottom: 20,
  },
  photoPreviewContainer: {
    width: '100%',
    height: 160,
    borderRadius: 12,
    overflow: 'hidden',
    position: 'relative',
    marginBottom: 12,
  },
  photoPreview: {
    width: '100%',
    height: '100%',
  },
  photoOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.3)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  photoOverlayText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
    marginTop: 4,
  },
  retakeButton: {
    backgroundColor: 'rgba(174, 163, 109, 0.2)',
    borderWidth: 1,
    borderColor: COLORS.vegasGold,
    borderRadius: 8,
    paddingVertical: 12,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  retakeButtonText: {
    color: COLORS.vegasGold,
    fontSize: 16,
    fontWeight: '600',
  },

  // Processing Modal Styles
  processingModalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.9)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  processingModalContent: {
    backgroundColor: '#1A1A1A',
    borderRadius: 20,
    padding: 24,
    alignItems: 'center',
    maxWidth: 320,
    width: '100%',
  },
  processingPhotoContainer: {
    width: 200,
    height: 150,
    borderRadius: 12,
    overflow: 'hidden',
    position: 'relative',
    marginBottom: 20,
  },
  processingPhoto: {
    width: '100%',
    height: '100%',
  },
  processingPhotoOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.2)',
  },
  processingIndicator: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(174, 163, 109, 0.3)',
  },
  processingTextContainer: {
    alignItems: 'center',
    marginBottom: 20,
  },
  processingTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: COLORS.vegasGold,
    marginBottom: 8,
  },
  processingStage: {
    fontSize: 16,
    color: '#FFFFFF',
    textAlign: 'center',
    marginBottom: 16,
  },
  customerStatsContainer: {
    backgroundColor: 'rgba(174, 163, 109, 0.1)',
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(174, 163, 109, 0.3)',
  },
  statsTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: COLORS.vegasGold,
    marginBottom: 8,
  },
  statsText: {
    fontSize: 14,
    color: '#CCCCCC',
    textAlign: 'center',
    marginBottom: 4,
  },
  loadingDotsContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  loadingDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: COLORS.vegasGold,
  },

  // License Plate Scanner Styles
  plateScannerContainer: {
    flex: 1,
    backgroundColor: '#000',
  },
  plateScannerOverlay: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'center',
    alignItems: 'center',
  },
  overlayTop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    width: '100%',
  },
  overlayMiddle: {
    flexDirection: 'row',
    width: '100%',
  },
  overlaySide: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
  },
  overlayBottom: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    width: '100%',
  },
  plateFrame: {
    width: 280,
    height: 140,
    borderWidth: 2,
    borderColor: COLORS.vegasGold,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
  },
  plateFrameDetected: {
    borderColor: '#4CAF50',
    backgroundColor: 'rgba(76, 175, 80, 0.2)',
  },
  plateCorner: {
    position: 'absolute',
    width: 20,
    height: 20,
    borderColor: COLORS.vegasGold,
  },
  plateCornerTL: {
    top: -2,
    left: -2,
    borderTopWidth: 4,
    borderLeftWidth: 4,
  },
  plateCornerTR: {
    top: -2,
    right: -2,
    borderTopWidth: 4,
    borderRightWidth: 4,
  },
  plateCornerBL: {
    bottom: -2,
    left: -2,
    borderBottomWidth: 4,
    borderLeftWidth: 4,
  },
  plateCornerBR: {
    bottom: -2,
    right: -2,
    borderBottomWidth: 4,
    borderRightWidth: 4,
  },
  plateGuideContainer: {
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 4,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  plateGuideContainerDetected: {
    backgroundColor: 'rgba(76, 175, 80, 0.8)',
  },
  plateGuideText: {
    color: '#FFF',
    fontSize: 14,
    fontWeight: '600',
  },
  plateGuideTextDetected: {
    color: '#FFF',
  },
  scanLine: {
    position: 'absolute',
    width: '100%',
    height: 2,
    backgroundColor: '#FF0000',
    shadowColor: '#FF0000',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.8,
    shadowRadius: 4,
    elevation: 5,
  },
  plateScannerHeader: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    padding: 20,
    paddingTop: 50,
    backgroundColor: 'rgba(0, 0, 0, 0.3)',
  },
  plateScannerCloseButton: {
    marginRight: 12,
  },
  plateScannerTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#FFF',
  },
  plateScannerFooter: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    alignItems: 'center',
    paddingBottom: 50,
    paddingTop: 20,
    backgroundColor: 'rgba(0, 0, 0, 0.3)',
  },
  plateCaptureButton: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: 'rgba(255, 255, 255, 0.3)',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 4,
    borderColor: '#FFF',
    marginBottom: 12,
  },
  plateCaptureButtonInner: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#FFF',
  },
  plateScannerHint: {
    color: '#FFF',
    fontSize: 16,
    fontWeight: '600',
  },

  // Color Wheel Styles
  colorWheelContainer: {
    marginVertical: 0,
  },

  // Delivery Method Styles
  deliveryMethodContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 8,
    marginTop: 12,
  },
  deliveryMethodButton: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: '#333',
    backgroundColor: '#1a1a1a',
    minHeight: 100,
  },
  deliveryMethodButtonActive: {
    borderColor: COLORS.vegasGold,
    backgroundColor: '#2a2520',
  },
  deliveryMethodLabel: {
    color: '#666',
    fontSize: 11,
    fontWeight: '600',
    marginTop: 8,
    letterSpacing: 0.5,
  },
  deliveryMethodLabelActive: {
    color: COLORS.vegasGold,
  },

  // Vehicle Type Picker Modal Styles
  pickerModalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    justifyContent: 'flex-end',
  },
  pickerModalContent: {
    backgroundColor: '#1A1A1A',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: '70%',
  },
  pickerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#333',
  },
  pickerTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: COLORS.vegasGold,
  },
  pickerCloseButton: {
    padding: 4,
  },
  pickerScrollView: {
    maxHeight: 400,
  },
  pickerItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#2a2a2a',
  },
  pickerItemSelected: {
    backgroundColor: 'rgba(174, 163, 109, 0.1)',
  },
  pickerItemText: {
    fontSize: 16,
    color: '#FFF',
  },
  pickerItemTextSelected: {
    color: COLORS.vegasGold,
    fontWeight: 'bold',
  },
});

export default TicketModal;
