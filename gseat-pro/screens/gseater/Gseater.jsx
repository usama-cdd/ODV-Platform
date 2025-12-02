// 📂 Save this file into: /valet-pro/screens/gseater/TicketListScreen.jsx

import React, {useState, useEffect} from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  SectionList,
  Alert,
  ActivityIndicator,
  Image,
  Modal,
  Vibration,
  TextInput,
} from 'react-native';
import {COLORS} from '../../constants/colors';
import {Ionicons} from '../../utils/VectorIcons';
import ActiveTicketCard from '../../components/common/ActiveTicketCard';
import VehicleLogo from '../../components/common/VehicleLogo';
import VehicleColorStrip from '../../components/common/VehicleColorStrip';
import GseatTicketService from '../../services/GseatTicketService';
import XpService from '../../services/XpService';
import {useLocationContext} from '../../contexts/LocationContext';
import ParkVehicleModal from '../../components/parking/ParkVehicleModal';
import TicketModal from '../../components/gseater/TicketModal';
import LocationSwitcher from '../../components/location/LocationSwitcher';
import LocationConfigModal from '../../components/location/LocationConfigModal';
import VehicleRequestBanner from '../../components/notifications/VehicleRequestBanner';
import { supabase } from '../../utils/supabase';
import SoundService from '../../services/SoundService';
import ValetProfileService from '../../services/ValetProfileService';
import logger from '../../utils/logger/LoggerService.js';
import { useGameSounds } from '../../hooks/useGameSounds';
import GseaterSettingsModal from '../../components/gseater/GseaterSettingsModal';
import ServiceDashboardModal from '../../components/gseater/ServiceDashboardModal';
import HotelInOutModal from '../../components/gseater/HotelInOutModal';
import ServiceManager from '../../services/ServiceManager';
// ✅ Import AssignmentService facade (delegates to specialized services)
// import AssignmentService from '../../services/AssignmentService.js';
import AssignmentService from '../../../bricksOS/assignments/logic/AssignmentService.js';
import ServiceMetricsService from '../../services/ServiceMetricsService';
import TicketSMSService from '../../services/TicketSMSService';
import NativeSMSService from '../../services/NativeSMSService';
import screenContextService from '../../services/voice/ScreenContextService';

// 📋 Contract Fulfillment Components
import ServiceCoverageBadge from '../../components/fulfillment/ServiceCoverageBadge';
import ServiceStatusBar from '../../components/fulfillment/ServiceStatusBar';
import UnderstaffedAlert from '../../components/fulfillment/UnderstaffedAlert';

// 🔍 Valet Assignment Components
import QuickAssignmentModal from '../../components/assignments/QuickAssignmentModal';

// 📬 Client Notification Service
// Note: Using simple Supabase queries for mobile; CommunicationService is available in BricksOS for web
const notifyClientUnavailableService = async (clientId, serviceId, supabaseClient) => {
  try {
    if (!clientId) {
      logger.warn('⚠️ No client ID provided for notification');
      return null;
    }

    // Create a message notification for the client
    const { data, error } = await supabaseClient
      .from('messages')
      .insert([
        {
          user_id: 'system', // System notification
          channel_id: clientId, // Route to client
          content: `Unfortunately, we are unable to meet the staffing requirements for service ${serviceId}. A manager will contact you to discuss alternatives.`,
          message_type: 'service_notification',
          created_at: new Date().toISOString(),
        }
      ])
      .select();

    if (error) throw error;
    logger.info('✅ Client notification created:', { clientId, messageId: data?.[0]?.id });
    return data?.[0];
  } catch (error) {
    logger.warn('⚠️ Could not create message notification:', error);
    // Don't throw - notification is secondary to marking service unavailable
    return null;
  }
};

/**
 * Normalize logo URL to ensure it has a protocol
 * Handles protocol-relative URLs from Bubble (starting with //)
 */
const normalizeLogoUrl = (url) => {
  if (!url) return null;
  if (typeof url !== 'string') return null;

  // If URL starts with //, prepend https:
  if (url.startsWith('//')) {
    return `https:${url}`;
  }

  // If URL already has protocol, return as-is
  if (url.startsWith('http://') || url.startsWith('https://')) {
    return url;
  }

  // For relative URLs, prepend https://
  return `https://${url}`;
};

const TABS = ['Intake', 'Parked', 'Requested', 'Ready'];

const Gseater = ({navigation, route}) => {
  const {currentLocation, setCurrentLocation, availableLocations} = useLocationContext();
  const [activeTab, setActiveTab] = useState('Intake');
  const [returningGuests, setReturningGuests] = useState([]);
  const [refreshing, setRefreshing] = useState(false);
  const [tickets, setTickets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [assignmentId, setAssignmentId] = useState('default-assignment');
  const [showParkModal, setShowParkModal] = useState(false);
  const [showLocationSwitcher, setShowLocationSwitcher] = useState(false);
  const [showLocationConfig, setShowLocationConfig] = useState(false);
  const [selectedTicket, setSelectedTicket] = useState(null);
  const [showManualEntry, setShowManualEntry] = useState(false);
  const [preCreatedTicket, setPreCreatedTicket] = useState(null); // Ticket created BEFORE modal opens
  const [currentUser, setCurrentUser] = useState(null);
  const [requestBannerTicket, setRequestBannerTicket] = useState(null);
  const [isRequestOverdue, setIsRequestOverdue] = useState(false);
  const [currentlyRetrievingTicket, setCurrentlyRetrievingTicket] = useState(null);
  const [showGseaterSettings, setShowGseaterSettings] = useState(false);
  const [showServiceDashboard, setShowServiceDashboard] = useState(false);
  const [showHotelInOut, setShowHotelInOut] = useState(false);
  const [currentServiceId, setCurrentServiceId] = useState(null); // Track active service ID
  const [autoCreationNotification, setAutoCreationNotification] = useState(null); // {type: 'service'|'assignment'|'both', timestamp}
  const [venueType, setVenueType] = useState(null); // 'restaurant' | 'hotel' | etc.

  // Multi-stand/consortium filtering
  const [isConsortiumLocation, setIsConsortiumLocation] = useState(false);
  const [availableStands, setAvailableStands] = useState([]);
  const [selectedStand, setSelectedStand] = useState(null); // null = "All Stands"
  const [loadingStands, setLoadingStands] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);

  // Game sounds hook
  const { playVehicleStatusSound, playActionWithXP } = useGameSounds();

  // Escalation system state
  const escalationTimers = React.useRef({});
  const repeatAlertIntervals = React.useRef({});

  // Configurable escalation timeout (in milliseconds)
  // Default: 3 minutes (180000ms)
  // TODO: Make this configurable per client in client settings
  const ESCALATION_TIMEOUT = 180000; // 3 minutes
  const REPEAT_ALERT_INTERVAL = 30000; // 30 seconds

  // Get current valet ID
  const [valetId, setValetId] = useState(null);

  // Service metrics state (session = service in our architecture)
  const [serviceMetrics, setServiceMetrics] = useState({
    assignmentStatus: null, // 'checked-in' | 'checked-out'
    activeValets: 0,
    serviceTickets: 0,
    serviceDuration: null, // Duration string (e.g., "2h 34m")
    serviceStartTime: null, // When service started
  });

  // ⚡ HYBRID MODEL: Geofencing auto check-in + manual check-out
  const [activeAssignment, setActiveAssignment] = useState(null);
  const [isCheckedIn, setIsCheckedIn] = useState(false);
  const [autoCheckedIn, setAutoCheckedIn] = useState(false); // True if geofencing triggered auto check-in
  const [checkingOut, setCheckingOut] = useState(false);
  const [checkInTime, setCheckInTime] = useState(null); // When they checked in (auto or manual)

  // 📋 Contract Fulfillment State
  const [currentService, setCurrentService] = useState(null); // Full service object with all details
  const [loadingFulfillment, setLoadingFulfillment] = useState(false); // Loading state for fulfillment actions
  const [assignedValets, setAssignedValets] = useState([]); // List of assigned valets with details

  // 🔍 Valet Assignment State
  const [showQuickAssignment, setShowQuickAssignment] = useState(false); // Quick assignment modal

  useEffect(() => {
    const getCurrentUser = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      setCurrentUser(user);

      // Get the correct valet ID using ValetProfileService
      if (user) {
        try {
          const actualValetId = await ValetProfileService.getCurrentValetId();
          setValetId(actualValetId);
          logger.debug(`🆔 Mapped auth user ${user.id} to valet ${actualValetId}`);
        } catch (error) {
          logger.error('Error getting valet ID:', error);
          setValetId('unknown-valet');
        }
      }
    };
    getCurrentUser();
  }, []);

  /**
   * Load consortium stands when location changes
   * Check if current location has multiple stands (Asbury Park, Bordentown)
   */
  useEffect(() => {
    const loadConsortiumStands = async () => {
      if (!currentLocation?.id) {
        setIsConsortiumLocation(false);
        setAvailableStands([]);
        setSelectedStand(null);
        return;
      }

      try {
        setLoadingStands(true);

        // Check if location is consortium and get venue type from primary client
        const { data: locationData, error: locationError } = await supabase
          .from('locations')
          .select(`
            id,
            location_name,
            is_consortium,
            consortium_name,
            available_ticket_prefixes
          `)
          .eq('id', currentLocation.id)
          .single();

        // Get primary client's venue_type through junction table
        let clientVenueType = 'restaurant'; // Default
        if (locationData && !locationError) {
          const { data: primaryClient } = await supabase
            .from('client_locations')
            .select('clients(venue_type)')
            .eq('location_id', currentLocation.id)
            .eq('is_primary', true)
            .single();

          if (primaryClient?.clients?.venue_type) {
            clientVenueType = primaryClient.clients.venue_type;
          }
        }

        if (locationError) {
          logger.error('[TicketListScreen] Error loading location:', locationError);
          setIsConsortiumLocation(false);
          return;
        }

        // Set venue type for hotel-specific features
        setVenueType(clientVenueType);
        logger.info(`[TicketListScreen] Venue type: ${clientVenueType}`);

        if (!locationData?.is_consortium) {
          logger.info('[TicketListScreen] Location is not consortium, no stand filtering');
          setIsConsortiumLocation(false);
          setAvailableStands([]);
          setSelectedStand(null);
          return;
        }

        // Location is consortium - load available stands
        setIsConsortiumLocation(true);

        const { data: standsData, error: standsError } = await supabase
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
          .eq('location_id', currentLocation.id)
          .eq('status', 'active');

        if (standsError) throw standsError;

        // Format stands for dropdown
        const formattedStands = (standsData || []).map(lc => ({
          id: lc.client_id,
          name: lc.clients.name,
          displayName: lc.clients.display_name || lc.clients.name,
          prefix: lc.clients.name.substring(0, 3).toUpperCase(),
        }));

        setAvailableStands(formattedStands);
        logger.info(`[TicketListScreen] Loaded ${formattedStands.length} stands for ${locationData.consortium_name}`);

        // Reset stand filter when location changes
        setSelectedStand(null);
      } catch (error) {
        logger.error('[TicketListScreen] Error loading consortium stands:', error);
        setIsConsortiumLocation(false);
      } finally {
        setLoadingStands(false);
      }
    };

    loadConsortiumStands();
  }, [currentLocation?.id]);

  /**
   * Switch location context when navigating from field assignment creation
   * This ensures tickets load for the correct location when user taps "Start GSeat Mode"
   */
  useEffect(() => {
    const switchToAssignmentLocation = async () => {
      const navLocationId = route?.params?.locationId;

      // Only switch if:
      // 1. Navigation params include locationId
      // 2. It's different from current location
      if (!navLocationId || navLocationId === currentLocation?.id) {
        return;
      }

      // Find the location in available locations (if loaded)
      const targetLocation = availableLocations?.find(loc => loc.id === navLocationId);

      if (targetLocation) {
        logger.info(`📍 Switching to assignment location: ${targetLocation.name || targetLocation.location_name}`);

        // Fetch client logo if not already in location data
        if (!targetLocation.logo_url && targetLocation.client_id) {
          try {
            const { data: clientData } = await supabase
              .from('clients')
              .select('logo_url')
              .eq('id', targetLocation.client_id)
              .single();
            targetLocation.logo_url = clientData?.logo_url;
          } catch (e) {
            logger.debug('Could not fetch client logo:', e);
          }
        }

        setCurrentLocation(targetLocation);
      } else {
        // If not in availableLocations, fetch from database
        try {
          const { data: locationData, error } = await supabase
            .from('locations')
            .select('*')
            .eq('id', navLocationId)
            .single();

          if (!error && locationData) {
            logger.info(`📍 Switching to assignment location (from DB): ${locationData.location_name}`);

            // Try to fetch client logo for this location
            let clientLogo = null;
            try {
              const { data: clientData } = await supabase
                .from('clients')
                .select('logo_url')
                .eq('id', locationData.client_id)
                .single();
              clientLogo = clientData?.logo_url;
            } catch (e) {
              logger.debug('Could not fetch client logo:', e);
            }

            // Normalize location data - add 'name' field for consistency
            const normalizedLocation = {
              ...locationData,
              name: locationData.display_name || locationData.location_name,
              logo_url: locationData.logo_url || clientLogo, // Use location logo or client logo
            };
            setCurrentLocation(normalizedLocation);
          }
        } catch (error) {
          logger.error('Error fetching location for assignment:', error);
        }
      }
    };

    switchToAssignmentLocation();
  }, [route?.params?.locationId, availableLocations]);

  /**
   * Auto-load location from active assignment when Gseater opens
   * If no route params but user has an active assignment, switch to that location
   */
  useEffect(() => {
    const loadActiveAssignmentLocation = async () => {
      // Skip if we already have a locationId from route params
      if (route?.params?.locationId) {
        return;
      }

      // Skip if we don't have a valetId yet
      if (!valetId) {
        return;
      }

      try {
        // Check for active assignment (in_progress or active status)
        const { data: activeAssignment, error } = await supabase
          .from('assignments')
          .select('location_id, locations(id, location_name, display_name, client_id, logo_url)')
          .eq('valet_id', valetId)
          .in('status', ['in_progress', 'active'])
          .order('created_at', { ascending: false })
          .limit(1)
          .single();

        if (error || !activeAssignment) {
          logger.debug('No active assignment found for auto-location switch');
          return;
        }

        const assignmentLocation = activeAssignment.locations;
        if (!assignmentLocation) {
          return;
        }

        // Only switch if different from current location
        if (assignmentLocation.id === currentLocation?.id) {
          return;
        }

        logger.info(`📍 Auto-switching to active assignment location: ${assignmentLocation.location_name}`);

        const normalizedLocation = {
          ...assignmentLocation,
          name: assignmentLocation.display_name || assignmentLocation.location_name,
        };

        setCurrentLocation(normalizedLocation);
      } catch (error) {
        logger.error('Error loading active assignment location:', error);
      }
    };

    loadActiveAssignmentLocation();
  }, [valetId]); // Run when valetId is loaded

  /**
   * Check if valet is already retrieving another vehicle
   * Prevents pulling multiple vehicles simultaneously
   */
  const checkIfValetIsRetrieving = async (valetId) => {
    try {
      const { data, error } = await supabase
        .from('tickets')
        .select('id, vehicle_make, vehicle_model, license_plate, customer_name')
        .eq('retrieving_by', valetId)
        .eq('status', 'retrieving')
        .limit(1);

      if (error) {
        logger.error('Error checking valet retrieving status:', error);
        return null; // Allow action if we can't check (fail open)
      }

      if (data && data.length > 0) {
        const retrievingTicket = data[0];
        logger.warn(`🚫 Valet ${valetId} is already retrieving ticket T${retrievingTicket.id.slice(-6)}`);
        return retrievingTicket; // Return the ticket data instead of just true
      }

      return null;
    } catch (error) {
      logger.error('Error in checkIfValetIsRetrieving:', error);
      return null; // Fail open
    }
  };

  /**
   * Start escalation timer for a vehicle request
   * After timeout, plays urgent alert and marks as overdue
   */
  const startEscalationTimer = (ticket) => {
    // Clear any existing timer for this ticket
    clearEscalationTimer(ticket.id);

    logger.debug(`⏱️ Starting escalation timer for ticket #${ticket.ticketNumber || ticket.id} (${ESCALATION_TIMEOUT/1000}s)`);

    // Set escalation timeout
    const timeoutId = setTimeout(async () => {
      // Check if ticket is still in 'requested' status
      const {data: currentTicket} = await supabase
        .from('tickets')
        .select('status')
        .eq('id', ticket.id)
        .single();

      if (currentTicket && currentTicket.status === 'requested') {
        logger.warn(`⚠️ VEHICLE REQUEST OVERDUE! Ticket #${ticket.ticketNumber || ticket.id}`);

        // Mark as overdue
        setIsRequestOverdue(true);

        // Play urgent peep sound
        SoundService.playUrgentPeep();

        // Start persistent vibration
        SoundService.startPersistentVibration();

        // Start repeating alert every 30 seconds
        const intervalId = setInterval(() => {
          logger.warn(`⚠️ REPEAT ALERT: Ticket #${ticket.ticketNumber || ticket.id} still overdue`);
          SoundService.playUrgentPeep();
        }, REPEAT_ALERT_INTERVAL);

        repeatAlertIntervals.current[ticket.id] = intervalId;
      }
    }, ESCALATION_TIMEOUT);

    escalationTimers.current[ticket.id] = timeoutId;
  };

  /**
   * Clear escalation timer and alerts for a ticket
   */
  const clearEscalationTimer = (ticketId) => {
    // Clear escalation timeout
    if (escalationTimers.current[ticketId]) {
      clearTimeout(escalationTimers.current[ticketId]);
      delete escalationTimers.current[ticketId];
      logger.debug(`✅ Cleared escalation timer for ticket ${ticketId}`);
    }

    // Clear repeat alert interval
    if (repeatAlertIntervals.current[ticketId]) {
      clearInterval(repeatAlertIntervals.current[ticketId]);
      delete repeatAlertIntervals.current[ticketId];
      logger.debug(`✅ Cleared repeat alert for ticket ${ticketId}`);
    }

    // Stop all sounds and vibrations
    SoundService.stopAll();

    // Reset overdue state if this was the overdue ticket
    setIsRequestOverdue(false);
  };

  /**
   * Clear all escalation timers (for cleanup)
   */
  const clearAllEscalationTimers = () => {
    Object.keys(escalationTimers.current).forEach(ticketId => {
      clearEscalationTimer(ticketId);
    });
  };

  // Helper function to update ticket to delivered with optional tip
  const updateTicketToDelivered = async (ticket, tipAmount = 0) => {
    try {
      const updateData = {
        status: 'delivered',
        delivered_at: new Date().toISOString(),
        delivered_by: valetId,
      };

      // Add tip information if provided
      if (tipAmount > 0) {
        updateData.tip_amount = tipAmount;
        updateData.tip_method = 'cash';
        updateData.tip_received_at = new Date().toISOString();
        updateData.tip_received_by = valetId;
      }

      const {error: updateError} = await supabase
        .from('tickets')
        .update(updateData)
        .eq('id', ticket.id);

      if (updateError) throw updateError;

      // Log transaction to audit trail
      await logTicketAction(
        ticket.id,
        'deliver',
        ticket.status,
        'delivered',
        {
          ticket_number: ticket.ticketNumber || ticket.id,
          location_id: ticket.location_id,
          tip_amount: tipAmount,
          tip_method: tipAmount > 0 ? 'cash' : null,
        }
      );

      // Award XP for delivery (1 XP for guest_checked_out)
      try {
        const xpResult = await XpService.awardActionXp('guest_checked_out', valetId, ticket.id);
        logger.info(`[XP] Delivery XP awarded:`, xpResult);

        // Award additional XP for tip if received
        if (tipAmount > 0) {
          const tipXpResult = await XpService.awardActionXp('tip_received', valetId, ticket.id, {tipAmount});
          logger.info(`[XP] Tip XP awarded:`, tipXpResult);
        }
      } catch (xpError) {
        logger.error('[XP] Error awarding delivery XP:', xpError);
        // Don't block delivery flow if XP fails
      }

      // Play delivery sound effect
      playVehicleStatusSound(ticket.status, 'delivered');

      // Update local state
      setTickets(prevTickets =>
        prevTickets.map(t =>
          t.id === ticket.id
            ? {...t, ...updateData}
            : t
        )
      );

      // Show success message
      const tipMessage = tipAmount > 0 ? ` with $${tipAmount.toFixed(2)} cash tip` : '';
      Alert.alert(
        '✅ Vehicle Delivered',
        `Ticket #${ticket.ticketNumber || ticket.id} delivered${tipMessage}`,
        [{text: 'OK'}]
      );

      // Refresh tickets
      await handleRefresh();
    } catch (error) {
      logger.error('Error updating ticket to delivered:', error);
      Alert.alert('Error', 'Failed to mark vehicle as delivered');
    }
  };

  /**
   * Log ticket action to transaction_history JSONB column
   * Creates a complete audit trail of all ticket lifecycle events
   */
  const logTicketAction = async (ticketId, action, oldStatus, newStatus, metadata = {}) => {
    try {
      const timestamp = new Date().toISOString();

      // Fetch current transaction history
      const {data: currentTicket, error: fetchError} = await supabase
        .from('tickets')
        .select('transaction_history')
        .eq('id', ticketId)
        .single();

      if (fetchError) {
        logger.error('Error fetching ticket for transaction log:', fetchError);
        return; // Don't block the action if logging fails
      }

      // Build transaction entry
      const transactionEntry = {
        timestamp,
        action,
        performed_by: valetId,
        old_status: oldStatus,
        new_status: newStatus,
        ...metadata, // Include any additional context (tip_amount, location_id, etc.)
      };

      // Append to existing history or create new array
      const updatedHistory = [
        ...(currentTicket?.transaction_history || []),
        transactionEntry,
      ];

      // Update transaction history
      const {error: updateError} = await supabase
        .from('tickets')
        .update({ transaction_history: updatedHistory })
        .eq('id', ticketId);

      if (updateError) {
        logger.error('Error updating transaction history:', updateError);
        // Don't throw - logging failures shouldn't block the main action
      } else {
        logger.debug(`📝 Transaction logged: ${action} (${oldStatus} → ${newStatus})`);
      }
    } catch (error) {
      logger.error('Exception in logTicketAction:', error);
      // Don't throw - logging failures shouldn't block the main action
    }
  };

  // Handle ticket actions
  const handleTicketAction = async (action, ticket) => {
    try {
      // Ensure we have a valid valet ID before proceeding
      if (!valetId || valetId === 'unknown-valet') {
        Alert.alert('Error', 'Unable to identify valet. Please try again.');
        return;
      }

      // Check if valet is already retrieving another vehicle
      if (ticket.status === 'requested' && action === 'pull') {
        const currentlyRetrievingTicket = await checkIfValetIsRetrieving(valetId);
        if (currentlyRetrievingTicket) {
          // Show action sheet with currently-pulled vehicle info and action options
          const vehicleInfo = `${currentlyRetrievingTicket.vehicle_make || 'Vehicle'} ${currentlyRetrievingTicket.vehicle_model || ''}`.trim();
          const licensePlate = currentlyRetrievingTicket.license_plate ? ` (${currentlyRetrievingTicket.license_plate})` : '';
          const customerName = currentlyRetrievingTicket.customer_name ? `\nCustomer: ${currentlyRetrievingTicket.customer_name}` : '';

          Alert.alert(
            '🚗 Already Pulling a Vehicle',
            `You're currently pulling:\n${vehicleInfo}${licensePlate}${customerName}\n\nWhat would you like to do with this vehicle?`,
            [
              {
                text: '✅ Mark Ready',
                onPress: async () => {
                  // Mark current vehicle as ready
                  await handleTicketAction('ready', currentlyRetrievingTicket);
                }
              },
              {
                text: '🚚 Deliver',
                onPress: async () => {
                  // Deliver current vehicle
                  await handleTicketAction('deliver', currentlyRetrievingTicket);
                }
              },
              {
                text: '🅿️ Re-park',
                onPress: async () => {
                  // Re-park current vehicle (return keys)
                  await handleTicketAction('park', currentlyRetrievingTicket);
                }
              },
              {
                text: 'Cancel',
                style: 'cancel'
              }
            ],
            {cancelable: true}
          );
          return;
        }
      }

      let newStatus;
      switch (action) {
        case 'resendSms':
          // Resend SMS to customer via native SMS app
          try {
            logger.info(`📱 Resending SMS for ticket ${ticket.id}`);

            // Use native SMS (opens SMS app with pre-filled message)
            const result = await NativeSMSService.sendTicketLink(
              ticket,
              ticket.customer_phone,
              currentUser?.user_metadata?.display_name || 'Your Valet',
              valetId
            );

            if (result.success) {
              logger.info('✅ Native SMS app opened');
              Alert.alert('📱 SMS Ready', 'Review the message and tap send!');
            } else {
              logger.warn('Native SMS failed:', result.error);
              Alert.alert('Error', 'Unable to open SMS app. Please check permissions.');
            }
          } catch (error) {
            logger.error('Error resending SMS:', error);
            Alert.alert('Error', 'Failed to open SMS app. Please try again.');
          }
          return;
        case 'create':
          // Show create modal for new ticket
          setSelectedTicket(ticket);
          setShowManualEntry(true);
          return;
        case 'view':
          // Navigate to ticket detail screen
          navigation.navigate('TicketDetail', {ticketId: ticket.id});
          return;
        case 'park':
          // Check if coming from ready status (keys need to be returned)
          if (ticket.status === 'ready') {
            // Prompt for keys returned
            Alert.alert(
              '🔑 Keys Returned?',
              'Are you returning this vehicle to parked status? Have the keys been returned?',
              [
                {
                  text: 'Cancel',
                  style: 'cancel'
                },
                {
                  text: 'Yes, Keys Returned',
                  onPress: async () => {
                    try {
                      const timestamp = new Date().toISOString();

                      // Move to parked and track re-park history
                      const updateData = {
                        status: 'parked',
                        // Clear ready fields (keys returned)
                        marked_ready_by: null,
                        marked_ready_at: null,
                        // Track re-park history
                        reparked_by: valetId,
                        reparked_at: timestamp,
                        reparked_from_ready: true,
                        // Preserve who originally marked it ready (for history)
                        last_marked_ready_by: ticket.marked_ready_by,
                        last_marked_ready_at: ticket.marked_ready_at,
                      };

                      const {error} = await supabase
                        .from('tickets')
                        .update(updateData)
                        .eq('id', ticket.id);

                      if (error) throw error;

                      // Log transaction to audit trail
                      await logTicketAction(
                        ticket.id,
                        'repark',
                        ticket.status,
                        'parked',
                        {
                          ticket_number: ticket.ticketNumber || ticket.id,
                          location_id: ticket.location_id,
                          reparked_from_ready: true,
                          keys_returned: true,
                        }
                      );

                      // Update local state
                      setTickets(prevTickets =>
                        prevTickets.map(t =>
                          t.id === ticket.id
                            ? {...t, ...updateData}
                            : t
                        )
                      );

                      logger.info(`🔑 Keys returned, vehicle re-parked: Ticket #${ticket.ticketNumber || ticket.id} by valet ${valetId}`);

                      // Switch to parked tab
                      setActiveTab('Parked');

                      // Refresh tickets
                      await handleRefresh();
                    } catch (error) {
                      logger.error('Error moving vehicle to parked:', error);
                      Alert.alert('Error', 'Failed to move vehicle to parked');
                    }
                  }
                }
              ]
            );
            return;
          }

          // Normal park flow for other statuses
          setSelectedTicket(ticket);
          setShowParkModal(true);
          return;
        case 'pull':
          // Valet is pulling the vehicle
          logger.info(`🚗 Pulling vehicle for ticket #${ticket.ticketNumber || ticket.id} (current status: ${ticket.status})`);

          const timestamp = new Date().toISOString();
          let updateData = {};

          // Handle different workflows based on current status
          if (ticket.status === 'parked') {
            // Valet pulling from parked: parked → retrieving (skip 'requested' status)
            updateData = {
              status: 'retrieving',
              retrieving_at: timestamp,
              retrieving_by: valetId, // Who is retrieving the vehicle
              requested_at: timestamp, // Also set requested_at for completeness
              requested_by: valetId,
            };
            logger.debug('🚗 Vehicle being retrieved: parked → retrieving');
          } else if (ticket.status === 'requested') {
            // Valet starts pulling: requested → retrieving (valet is retrieving)
            updateData = {
              status: 'retrieving',
              retrieving_at: timestamp,
              retrieving_by: valetId, // Who is retrieving the vehicle
            };
            logger.debug('🚗 Vehicle being retrieved: requested → retrieving');
          } else if (ticket.status === 'retrieving') {
            // Valet marks ready: pulled → ready (vehicle at valet stand)
            updateData = {
              status: 'ready',
              marked_ready_by: valetId,
              marked_ready_at: timestamp,
            };
            logger.debug('✅ Vehicle marked ready: retrieving → ready');
          } else {
            logger.warn(`⚠️ Cannot perform action on ticket with status: ${ticket.status}`);
            Alert.alert('Invalid Action', `Cannot perform action on vehicle with status: ${ticket.status}`);
            return;
          }

          // Update ticket in database
          const {error: pullError} = await supabase
            .from('tickets')
            .update(updateData)
            .eq('id', ticket.id);

          if (pullError) throw pullError;

          // Log transaction to audit trail
          await logTicketAction(
            ticket.id,
            'pull',
            ticket.status,
            updateData.status,
            {
              ticket_number: ticket.ticketNumber || ticket.id,
              location_id: ticket.location_id,
              parking_location: ticket.parking_location,
            }
          );

          // Play sound effect for status change
          playVehicleStatusSound(ticket.status, updateData.status);

          // Only award XP and send notifications when actually marking ready
          if (updateData.status === 'ready') {
            // Award XP for marking vehicle ready
            await XpService.awardVehicleReadyXp(ticket.id, valetId);

            // Check location settings for SMS notification preference
            const shouldNotifyGuest = currentLocation?.notify_guest_on_ready !== false;

            if (shouldNotifyGuest && ticket.customer_phone) {
              // TODO: Send SMS to guest that vehicle is ready
              logger.debug(`📱 Would send SMS to ${ticket.customer_phone}: "Your vehicle is ready!"`);
            }
          }

          // Update local state
          setTickets(prevTickets =>
            prevTickets.map(t =>
              t.id === ticket.id
                ? {...t, ...updateData}
                : t
            )
          );

          // Clear escalation timer
          clearEscalationTimer(ticket.id);

          // Auto-switch to appropriate tab and show visual feedback
          if (updateData.status === 'requested') {
            logger.debug(`📋 Vehicle Requested: Ticket #${ticket.ticketNumber || ticket.id}`);
            // Auto-switch to Requested tab to show the vehicle
            setActiveTab('Requested');
            // Play coin sound for action feedback
            playActionWithXP('ticket_status_update');
          } else if (updateData.status === 'retrieving') {
            logger.debug(`🚶 Valet En Route: Ticket #${ticket.ticketNumber || ticket.id}`);
            // Already on Requested tab, just refresh
            setActiveTab('Requested');
            // Play task complete sound
            playActionWithXP('vehicle_retrieve_start');
          } else if (updateData.status === 'ready') {
            logger.debug(`✅ Vehicle Ready: Ticket #${ticket.ticketNumber || ticket.id}`);
            // Auto-switch to Ready tab
            setActiveTab('Ready');
            // Play success sound
            playActionWithXP('vehicle_ready');
          }

          // Refresh tickets
          await handleRefresh();
          return;
        case 'unpull':
          // Valet is putting keys back (ready → requested)
          logger.info(`🔄 Unpulling keys for ticket #${ticket.ticketNumber || ticket.id}`);

          if (ticket.status !== 'ready') {
            logger.warn(`⚠️ Cannot unpull ticket with status: ${ticket.status}`);
            Alert.alert('Invalid Action', 'Can only unpull tickets that are ready');
            return;
          }

          // Update ticket status back to requested, clear ready fields
          const {error: unpullError} = await supabase
            .from('tickets')
            .update({
              status: 'requested',
              marked_ready_by: null,
              marked_ready_at: null,
            })
            .eq('id', ticket.id);

          if (unpullError) throw unpullError;

          // Log transaction to audit trail
          await logTicketAction(
            ticket.id,
            'unpull',
            ticket.status,
            'requested',
            {
              ticket_number: ticket.ticketNumber || ticket.id,
              location_id: ticket.location_id,
              keys_returned: true,
            }
          );

          // Update local state
          setTickets(prevTickets =>
            prevTickets.map(t =>
              t.id === ticket.id
                ? {...t, status: 'requested', marked_ready_by: null, marked_ready_at: null}
                : t
            )
          );

          // No alert needed - just log and refresh
          logger.debug(`🔑 Keys Returned: Ticket #${ticket.ticketNumber || ticket.id}`);

          // Refresh tickets
          await handleRefresh();
          return;
        case 'cancelRequest':
          // Cancel vehicle request and return to parked (requested → parked)
          logger.info(`🔄 Cancelling request for ticket #${ticket.ticketNumber || ticket.id}`);

          if (ticket.status !== 'requested') {
            logger.warn(`⚠️ Cannot cancel request for ticket with status: ${ticket.status}`);
            Alert.alert('Invalid Action', 'Can only cancel requests for vehicles with requested status');
            return;
          }

          // Update ticket status back to parked, clear request fields
          const {error: cancelError} = await supabase
            .from('tickets')
            .update({
              status: 'parked',
              requested_at: null,
              requested_by: null,
              retrieving_at: null,
              retrieving_by: null,
            })
            .eq('id', ticket.id);

          if (cancelError) throw cancelError;

          // Log transaction to audit trail
          await logTicketAction(
            ticket.id,
            'cancel_request',
            ticket.status,
            'parked',
            {
              cancelled_by: valetId,
              ticket_number: ticket.ticketNumber || ticket.id,
              location_id: ticket.location_id,
            }
          );

          // Update local state
          setTickets(prevTickets =>
            prevTickets.map(t =>
              t.id === ticket.id
                ? {...t, status: 'parked', requested_at: null, requested_by: null, retrieving_at: null, retrieving_by: null}
                : t
            )
          );

          // Log and provide feedback
          logger.debug(`🅿️ Request Cancelled: Ticket #${ticket.ticketNumber || ticket.id}`);

          // Switch to Parked tab
          setActiveTab('Parked');

          // Play action sound
          playActionWithXP('ticket_status_update');

          // Refresh tickets
          await handleRefresh();
          return;
        case 'markReady':
          // Valet marks vehicle as ready at the front (retrieving → ready)
          logger.info(`✅ Marking vehicle ready for ticket #${ticket.ticketNumber || ticket.id}`);

          // Update ticket status to 'ready'
          const {error: readyError} = await supabase
            .from('tickets')
            .update({
              status: 'ready',
              marked_ready_by: valetId,
              marked_ready_at: new Date().toISOString(),
            })
            .eq('id', ticket.id);

          if (readyError) throw readyError;

          // Log transaction to audit trail
          await logTicketAction(
            ticket.id,
            'mark_ready',
            ticket.status,
            'ready',
            {
              ticket_number: ticket.ticketNumber || ticket.id,
              location_id: ticket.location_id,
            }
          );

          // Update local state
          setTickets(prevTickets =>
            prevTickets.map(t =>
              t.id === ticket.id
                ? {...t, status: 'ready', marked_ready_by: valetId, marked_ready_at: new Date().toISOString()}
                : t
            )
          );

          // No alert needed - just log and refresh
          logger.debug(`✅ Vehicle Ready: Ticket #${ticket.ticketNumber || ticket.id}`);

          // Refresh tickets
          await handleRefresh();
          return;
        case 'request':
          newStatus = 'requested';
          break;
        case 'ready':
          newStatus = 'ready';
          // Award XP for marking vehicle as ready
          await XpService.awardVehicleReadyXp(ticket.id, valetId);
          break;
        case 'delete':
          // Delete ticket from database
          try {
            // Log transaction BEFORE deletion (can't log after it's deleted!)
            await logTicketAction(
              ticket.id,
              'delete',
              ticket.status,
              'deleted',
              {
                ticket_number: ticket.ticketNumber || ticket.id,
                location_id: ticket.location_id,
                customer_name: ticket.customer_name,
                license_plate: ticket.license_plate,
              }
            );

            const {error: deleteError} = await supabase
              .from('tickets')
              .delete()
              .eq('id', ticket.id);

            if (deleteError) throw deleteError;

            // Remove from local state
            setTickets(prevTickets => prevTickets.filter(t => t.id !== ticket.id));

            logger.info(`🗑️ Ticket deleted: #${ticket.ticket_number || ticket.id}`);

            // Play delete sound
            playActionWithXP('delete');
          } catch (error) {
            logger.error('Error deleting ticket:', error);
            Alert.alert('Error', 'Failed to delete ticket. Please try again.');
          }
          return;
        case 'deliver':
          // Prompt for cash tip before marking as delivered
          Alert.prompt(
            '💰 Cash Tip Received?',
            'Enter any cash tip amount (leave blank if no tip)',
            [
              {
                text: 'No Tip',
                onPress: async () => {
                  await updateTicketToDelivered(ticket, 0);
                },
                style: 'cancel'
              },
              {
                text: 'Add Tip',
                onPress: async (tipAmount) => {
                  const amount = parseFloat(tipAmount) || 0;
                  await updateTicketToDelivered(ticket, amount);
                }
              }
            ],
            'plain-text',
            '',
            'numeric'
          );
          return; // Exit early since we handle the update in the prompt callbacks
        case 'tip':
          // Navigate to tip screen
          navigation.navigate('TipScreen', {ticketId: ticket.id});
          return;
        default:
          return;
      }

      // Update ticket status in Supabase
      const {error: updateError} = await supabase
        .from('tickets')
        .update({status: newStatus})
        .eq('id', ticket.id);

      if (updateError) throw updateError;

      // Show success message for other actions
      Alert.alert('Success', `Ticket #${ticket.id} marked as ${newStatus}`);

      // Refresh tickets
      handleRefresh();
    } catch (error) {
      logger.error('Error updating ticket status:', error);
      Alert.alert('Error', 'Failed to update ticket status. Please try again.');
    }
  };

  // Fetch tickets using Supabase service
  useEffect(() => {
    const fetchTickets = async () => {
      try {
        setLoading(true);
        logger.debug('🎯 Loading tickets for field operations...');

        // Get assignment ID from route params or use default
        const currentAssignmentId =
          route?.params?.assignmentId || 'default-assignment';
        setAssignmentId(currentAssignmentId);

        // Get location ID from context
        const locationId = currentLocation?.id;

        if (!locationId) {
          logger.warn('⚠️ No location selected, waiting for location...');
          logger.warn('⚠️ currentLocation object:', JSON.stringify(currentLocation));
          setTickets([]);
          setLoading(false);
          return;
        }

        logger.info(`📍 Fetching tickets for location: ${currentLocation.display_name || currentLocation.location_name} (${locationId})`);
        logger.info(`📍 Full currentLocation:`, JSON.stringify(currentLocation, null, 2));

        // Fetch tickets from Supabase - FILTERED BY LOCATION
        const tickets = await GseatTicketService.getTickets(locationId, {
          assignmentId: currentAssignmentId,
          limit: 100,
        });

        if (tickets.length > 0) {
          logger.debug(
            `✅ Loaded ${tickets.length} tickets for ${currentLocation.display_name || currentLocation.location_name}`,
          );
          setTickets(tickets);

          // Check if current valet is retrieving any vehicle
          if (valetId) {
            const retrievingTicket = tickets.find(
              ticket => ticket.status === 'retrieving' && ticket.retrieving_by === valetId
            );
            setCurrentlyRetrievingTicket(retrievingTicket || null);
          }
        } else {
          logger.debug(`⚠️ No tickets found for ${currentLocation.display_name || currentLocation.location_name}`);
          setTickets([]);
          setCurrentlyRetrievingTicket(null);
        }
      } catch (error) {
        logger.error('❌ Error fetching tickets:', error);
        setTickets([]);
      } finally {
        setLoading(false);
      }
    };

    fetchTickets();
  }, [route?.params?.assignmentId, currentLocation?.id, valetId]);

  // Register screen context for voice AI
  useEffect(() => {
    if (tickets && currentLocation) {
      const ticketCounts = {
        intake: tickets.filter(t => ['created', 'received'].includes(t.status?.toLowerCase())).length,
        parked: tickets.filter(t => t.status?.toLowerCase() === 'parked').length,
        requested: tickets.filter(t => ['requested', 'retrieving'].includes(t.status?.toLowerCase())).length,
        ready: tickets.filter(t => t.status?.toLowerCase() === 'ready').length,
        total: tickets.length
      };

      screenContextService.setScreenContext('GSeater', {
        tickets: tickets,
        activeTab: activeTab,
        location: currentLocation,
        ticketCounts: ticketCounts,
        selectedStand: selectedStand
      });

      logger.debug('🎤 Voice context registered:', {
        screen: 'GSeater',
        location: currentLocation.display_name || currentLocation.location_name,
        ticketCounts
      });
    }

    // Cleanup on unmount
    return () => {
      screenContextService.clearContext();
    };
  }, [tickets, activeTab, currentLocation?.id, selectedStand]);

  // Filter tickets based on active tab (with BricksOS status mapping) AND selected stand AND search query
  const filteredTickets = tickets.filter(ticket => {
    // Map status to tab names
    const statusMapping = {
      Intake: ['created', 'received'], // Intake: customers onboarded but not parked yet
      Parked: ['parked'],
      Requested: ['requested', 'retrieving'], // Show requested AND retrieving in this tab
      Ready: ['ready'], // Only show actually ready vehicles (keys pulled)
    };

    const targetStatuses = statusMapping[activeTab] || [
      activeTab.toLowerCase(),
    ];
    const matchesTab = targetStatuses.includes(ticket.status?.toLowerCase());

    // Search filtering - if search query exists, filter by license, phone, name, make, color
    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase().trim();
      const matchesSearch =
        ticket.license_plate?.toLowerCase().includes(query) ||
        ticket.customer_phone?.replace(/\D/g, '').includes(query.replace(/\D/g, '')) ||
        ticket.customer_name?.toLowerCase().includes(query) ||
        ticket.vehicle_make?.toLowerCase().includes(query) ||
        ticket.vehicle_model?.toLowerCase().includes(query) ||
        ticket.vehicle_color?.toLowerCase().includes(query);

      if (!matchesSearch) return false;
    }

    // Filter by selected stand (if consortium location and stand selected)
    if (isConsortiumLocation && selectedStand) {
      const matchesStand = ticket.actual_client_id === selectedStand.id;
      return matchesTab && matchesStand;
    }

    // If we're on the Requested tab, highlight returning guests at the top
    if (activeTab === 'Requested' && ticket.isReturning) {
      return matchesTab;
    }
    return matchesTab;
  });

  // Sort tickets: retrieving tickets first (orange glow at top), then by oldest first (FIFO)
  const sortedTickets = filteredTickets.sort((a, b) => {
    // First priority: retrieving tickets go to top (actively being pulled)
    if (a.status === 'retrieving' && b.status !== 'retrieving') return -1;
    if (b.status === 'retrieving' && a.status !== 'retrieving') return 1;

    // Second priority: oldest tickets first (first-come-first-serve)
    const aTime = new Date(a.createdAt || a.created_at);
    const bTime = new Date(b.createdAt || b.created_at);
    return aTime - bTime; // Ascending order (oldest first)
  });

  // Group tickets by location (use currentLocation from context)
  const ticketsByLocation = {};

  sortedTickets.forEach(ticket => {
    // Priority: currentLocation context > ticket location fields > parking location
    const location =
      currentLocation?.name ||
      currentLocation?.clientName ||
      ticket.locationName ||
      ticket.parkingLocation?.section ||
      ticket.bricksOSData?.locationName ||
      'Location';
    if (!ticketsByLocation[location]) {
      ticketsByLocation[location] = [];
    }
    ticketsByLocation[location].push(ticket);
  });

  // Convert to sections for SectionList
  const ticketSections = Object.keys(ticketsByLocation).map(location => ({
    title: location,
    data: ticketsByLocation[location],
  }));

  // Sort sections by number of tickets (most tickets first)
  ticketSections.sort((a, b) => {
    return b.data.length - a.data.length;
  });

  /**
   * ⚡ STRICT CHECK-IN MODEL: Handle valet check-in to assignment
   * This is called when valet explicitly clicks "Check In" button
   * Changes assignment status from 'accepted' to 'in_progress'
   */
  const handleCheckInAssignment = async () => {
    try {
      if (!activeAssignment?.id) {
        Alert.alert('Error', 'No active assignment found');
        return;
      }

      setCheckingIn(true);
      logger.info(`✅ Checking in to assignment: ${activeAssignment.id}`);

      const result = await AssignmentService.checkInAssignment(activeAssignment.id);

      if (!result.success) {
        Alert.alert('Error', result.error || 'Failed to check in');
        return;
      }

      // Update local state
      setActiveAssignment({...activeAssignment, status: 'in_progress'});
      setIsCheckedIn(true);

      logger.info('✅ Successfully checked in!');
      Alert.alert(
        '✅ Checked In',
        `You're now checked in at ${currentLocation?.location_name || 'this location'}. You can now create tickets.`,
        [{text: 'Got it!'}]
      );
    } catch (error) {
      logger.error('Error checking in:', error);
      Alert.alert('Error', 'Failed to check in. Please try again.');
    } finally {
      setCheckingIn(false);
    }
  };

  /**
   * ⚡ HYBRID MODEL: Handle valet check-out from assignment
   * This is called when valet manually ends their shift
   * Records check-out time in assignment_check_ins table
   */
  const handleCheckOutAssignment = async () => {
    try {
      if (!activeAssignment?.id) {
        Alert.alert('Error', 'No active assignment found');
        return;
      }

      setCheckingOut(true);
      logger.info(`🛑 Checking out from assignment: ${activeAssignment.id}`);

      // Update check-out record in assignment_check_ins
      const { error } = await supabase
        .from('assignment_check_ins')
        .update({
          checkOutTime: new Date().toISOString(),
          checkOutLocation: currentLocation ? {
            latitude: currentLocation.latitude,
            longitude: currentLocation.longitude
          } : null
        })
        .eq('assignmentId', activeAssignment.id)
        .eq('valetId', valetId)
        .is('checkOutTime', null); // Update only active check-in record

      if (error) throw error;

      // Update local state
      setIsCheckedIn(false);
      setAutoCheckedIn(false);
      setCheckInTime(null);

      logger.info('✅ Successfully checked out!');
      Alert.alert(
        '✅ Shift Ended',
        'Your shift has been completed. Great work today!',
        [{text: 'Thanks!'}]
      );
    } catch (error) {
      logger.error('Error checking out:', error);
      Alert.alert('Error', 'Failed to check out. Please try again.');
    } finally {
      setCheckingOut(false);
    }
  };

  /**
   * Load active assignment when location changes
   */
  useEffect(() => {
    const loadActiveAssignment = async () => {
      if (!currentLocation?.id || !valetId) {
        setActiveAssignment(null);
        setIsCheckedIn(false);
        setAutoCheckedIn(false);
        return;
      }

      try {
        logger.debug(`🔍 Loading active assignment for valet ${valetId} at location ${currentLocation.id}`);
        const assignment = await AssignmentService.getActiveAssignment(valetId, currentLocation.id);

        if (assignment) {
          setActiveAssignment(assignment);
          // Status is 'in_progress' if already checked in (either manual or auto)
          const checkedIn = assignment.status === 'in_progress';
          setIsCheckedIn(checkedIn);
          logger.debug(`✅ Found active assignment:`, assignment.id, 'Status:', assignment.status);
        } else {
          setActiveAssignment(null);
          setIsCheckedIn(false);
          setAutoCheckedIn(false);
          logger.debug(`⚠️ No active assignment found for this location`);
        }
      } catch (error) {
        logger.error('Error loading active assignment:', error);
        setActiveAssignment(null);
        setIsCheckedIn(false);
        setAutoCheckedIn(false);
      }
    };

    loadActiveAssignment();
  }, [currentLocation?.id, valetId]);

  /**
   * Sync isCheckedIn state whenever activeAssignment status changes
   * This ensures the banner shows correct status when assignment auto-updates
   */
  useEffect(() => {
    if (activeAssignment?.id) {
      const checkedIn = activeAssignment.status === 'in_progress';
      setIsCheckedIn(checkedIn);
      logger.debug(`🔄 Synced isCheckedIn to match activeAssignment status: ${activeAssignment.status} -> ${checkedIn}`);
    }
  }, [activeAssignment?.id, activeAssignment?.status]);

  /**
   * ⚡ HYBRID MODEL: Listen for geofencing auto check-in events
   * When LocationContext detects valet entering geofence (50m radius),
   * it automatically checks them in. We update UI to reflect this.
   */
  useEffect(() => {
    if (!activeAssignment?.id || !valetId) return;

    // Check if this assignment has been auto-checked-in by geofencing service
    const checkGeofencingStatus = async () => {
      // Query assignment_check_ins table for this assignment
      const { data: checkInRecord, error } = await supabase
        .from('assignment_check_ins')
        .select('*')
        .eq('assignmentId', activeAssignment.id)
        .eq('valetId', valetId)
        .eq('checkOutTime', null) // Still checked in (no checkout time)
        .order('checkInTime', { ascending: false })
        .limit(1)
        .single();

      if (!error && checkInRecord) {
        logger.info(`✅ Geofencing auto check-in detected:`, checkInRecord.checkInTime);
        setIsCheckedIn(true);
        setAutoCheckedIn(true);
        setCheckInTime(checkInRecord.checkInTime);
        setActiveAssignment({...activeAssignment, status: 'in_progress'});
      }
    };

    // Check immediately and set up polling for geofence detection
    checkGeofencingStatus();

    // Poll every 5 seconds for geofencing auto check-in
    const interval = setInterval(checkGeofencingStatus, 5000);

    return () => clearInterval(interval);
  }, [activeAssignment?.id, valetId]);

  /**
   * Handle create ticket with auto-check-in
   * Ensures valet has an active service and assignment before creating tickets
   */
  const handleCreateTicketPress = async () => {
    try {
      // ⚡ HYBRID MODEL: Allow ticket creation if assignment exists
      // Geofencing will auto check-in when valet arrives at location (50m radius)
      // No manual check-in button needed - seamless experience

      if (!activeAssignment?.id) {
        Alert.alert(
          'No Active Assignment',
          'You must accept an assignment first before creating tickets.',
          [{text: 'OK'}]
        );
        return;
      }

      // Validate required data
      if (!valetId || valetId === 'unknown-valet') {
        Alert.alert('Error', 'Unable to identify valet. Please try again.');
        return;
      }

      if (!currentLocation?.id) {
        Alert.alert('Error', 'Please select a location first.');
        return;
      }

      if (!currentLocation?.clientId && !currentLocation?.client_id) {
        Alert.alert('Error', 'Location is missing client information.');
        return;
      }

      // Show note if not yet checked in (geofencing will trigger soon)
      if (!isCheckedIn) {
        logger.debug('⏱️ Not yet checked in - geofencing will auto-check-in when within 50m');
        Alert.alert(
          '⏱️ Waiting for Auto Check-In',
          'Geofencing will automatically check you in when you arrive at the location (within 50m).\n\nYou can create the ticket now and it will be linked to your shift once check-in happens.',
          [{text: 'Create Ticket Anyway', style: 'default'}, {text: 'Wait', style: 'cancel'}]
        );
        return;
      }

      logger.info('🎫 Create ticket button pressed - valet is checked in...');

      // Step 1: Ensure SERVICE exists for this location/date/shift
      logger.debug('[Auto-Check-In] Step 1: Ensuring active service...');
      const serviceResult = await ServiceManager.ensureActiveService(
        currentLocation.clientId || currentLocation.client_id,
        currentLocation.id
      );

      if (!serviceResult.success) {
        logger.error('[Auto-Check-In] Failed to ensure service:', serviceResult.error);
        Alert.alert('Error', `Failed to create service: ${serviceResult.error || 'Unknown error'}`);
        return;
      }

      if (serviceResult.created) {
        logger.info(`✅ [Auto-Check-In] Created new service: ${serviceResult.service.id}`);
      } else {
        logger.info(`✅ [Auto-Check-In] Using existing service: ${serviceResult.service.id}`);
      }

      // Step 2: Ensure ASSIGNMENT exists for this valet (clock them in)
      logger.debug('[Auto-Check-In] Step 2: Ensuring active assignment...');
      const assignmentResult = await AssignmentService.ensureActiveAssignment(
        valetId,
        currentLocation.id,
        {skipProximityCheck: true} // Skip GPS check for ticket creation
      );

      if (!assignmentResult.success) {
        logger.error('[Auto-Check-In] Failed to ensure assignment:', assignmentResult.error);

        // Check if denied by roster authorization
        if (assignmentResult.deniedByKOT) {
          Alert.alert(
            'Not Authorized',
            assignmentResult.error || 'You are not authorized to work at this location.',
            [{text: 'OK'}]
          );
        } else {
          Alert.alert('Error', `Failed to check in: ${assignmentResult.error || 'Unknown error'}`);
        }
        return;
      }

      if (assignmentResult.created) {
        logger.info(`✅ [Auto-Check-In] Created new assignment: ${assignmentResult.assignment.id}`);

        // Link assignment to service
        await ServiceManager.linkAssignmentToService(
          serviceResult.service.id,
          assignmentResult.assignment.id
        );
      } else {
        logger.info(`✅ [Auto-Check-In] Using existing assignment: ${assignmentResult.assignment.id}`);
      }

      // Step 3: Store service_id for ticket creation
      setCurrentServiceId(serviceResult.service.id);

      // Step 4: 🚀 IMPROVED UX: Open modal IMMEDIATELY, create ticket in parallel
      logger.info('🎫 Opening modal IMMEDIATELY! Ticket creation will happen in parallel with camera loading...');

      // Open modal first - user sees progress immediately
      setShowManualEntry(true);

      // Create ticket in background (non-blocking)
      (async () => {
        try {
          const { data: serviceData } = await supabase
            .from('services')
            .select('location_id')
            .eq('id', serviceResult.service.id)
            .single();

          const serviceLocationId = serviceData?.location_id || currentLocation.id;

          // Find lowest available ticket number
          const { data: existingTickets } = await supabase
            .from('tickets')
            .select('ticket_number')
            .eq('service_id', serviceResult.service.id)
            .order('ticket_number', { ascending: false });

          const highestNumber = existingTickets?.[0]?.ticket_number || 0;
          const ticketNumber = highestNumber + 1;

          // Create ticket with empty vehicle fields (AI will fill these)
          const ticketData = {
            service_id: serviceResult.service.id,
            location_id: serviceLocationId,
            ticket_number: ticketNumber,
            license_plate: '', // Empty - Photo AI will fill this
            vehicle_make: '', // Empty - Photo AI will fill this
            vehicle_model: '', // Empty - Photo AI will fill this
            vehicle_type: '', // Empty - Photo AI or user will fill this
            vehicle_color: '', // Empty - Photo AI will fill this
            customer_phone: '',
            customer_name: null,
            status: 'created',
            created_by: valetId,
            smsMethod: 'native',
            valetName: currentUser?.user_metadata?.display_name || 'Your Valet',
            valetId: valetId,
            notification_method: null,
            sms_consent_given: false,
            sms_consent_timestamp: null,
          };

          const TicketService = await import('../../services/TicketService').then(m => m.default);
          const ticket = await TicketService.createTicket(ticketData);

          logger.info('✅ Background ticket created!', {
            ticketId: ticket.id,
            ticketNumber: ticket.ticket_number
          });

          // Award XP for ticket creation
          try {
            await XpService.awardActionXp('ticket_created', valetId, ticket.id);
          } catch (xpError) {
            logger.error('[XP] Error awarding ticket creation XP:', xpError);
          }

          // Set pre-created ticket - modal will automatically update
          setPreCreatedTicket(ticket);
          logger.info('✅ Pre-created ticket set! Modal will update automatically.');
        } catch (error) {
          logger.error('❌ Background ticket creation failed:', error);
          // Don't close modal - TicketModal will handle creation via handleTakePhoto
        }
      })();

      logger.info('✅ [Auto-Check-In] Complete! Modal opening with parallel ticket creation...');

    } catch (error) {
      logger.error('[Auto-Check-In] Unexpected error:', error);
      Alert.alert('Error', 'An unexpected error occurred. Please try again.');
    }
  };

  // 📋 Load current service data for contract fulfillment UI
  useEffect(() => {
    const loadCurrentService = async () => {
      if (!currentServiceId) {
        setCurrentService(null);
        setAssignedValets([]);
        return;
      }

      try {
        const { data: service, error } = await supabase
          .from('services')
          .select('*')
          .eq('id', currentServiceId)
          .single();

        if (error) {
          logger.error('Error loading current service:', error);
          setCurrentService(null);
          setAssignedValets([]);
          return;
        }

        setCurrentService(service);
        logger.debug(`📋 Loaded service ${currentServiceId}`);

        // Load assigned valets for this service
        // Note: Try both service.assignment_ids AND query by service_id as fallback
        let assignmentsToLoad = service.assignment_ids;

        if (!assignmentsToLoad || assignmentsToLoad.length === 0) {
          // Fallback: fetch assignments by service_id
          const { data: serviceAssignments, error: fallbackError } = await supabase
            .from('assignments')
            .select('id, valet_id, status')
            .eq('service_id', currentServiceId);

          if (!fallbackError && serviceAssignments && serviceAssignments.length > 0) {
            assignmentsToLoad = serviceAssignments.map(a => a.id);
            // Update the service object with the found assignments
            setCurrentService(prev => ({
              ...prev,
              assignment_ids: assignmentsToLoad
            }));
          }
        }

        if (assignmentsToLoad && assignmentsToLoad.length > 0) {
          try {
            // Fetch assignments - valet details can be loaded separately if needed
            const { data: assignments, error: assignError } = await supabase
              .from('assignments')
              .select('id, valet_id, status')
              .in('id', assignmentsToLoad);

            if (!assignError && assignments) {
              const valets = assignments.map(a => ({
                id: a.valet_id,
                name: a.valet_id ? `Valet ${a.valet_id.substring(0, 8)}` : 'Unassigned',
                status: a.status === 'in_progress' ? 'checked_in' : 'assigned',
                powerScore: 0, // TODO: Load separately if needed
              }));
              setAssignedValets(valets);

              // 🔢 Calculate checked_in_count - how many are actually checked in
              const checkedInCount = assignments.filter(a => a.status === 'in_progress').length;
              setCurrentService(prev => ({
                ...prev,
                checked_in_count: checkedInCount
              }));
            }
          } catch (error) {
            logger.error('Error loading assigned valets:', error);
            setAssignedValets([]);
          }
        } else {
          // No service-specific assignments - check if current valet is checked in at this location
          // If they are, treat them as assigned to this service
          if (activeAssignment && activeAssignment.status === 'in_progress') {
            logger.debug('📍 Current valet is checked in - showing as assigned to service');
            setAssignedValets([{
              id: valetId,
              name: 'You (Checked In)',
              status: 'checked_in',
              powerScore: 0
            }]);
            // Also update currentService to show this assignment
            setCurrentService(prev => ({
              ...prev,
              assignment_ids: [activeAssignment.id],
              checked_in_count: 1  // 🔢 Current valet is checked in
            }));
          } else {
            setAssignedValets([]);
            // No valets assigned or checked in
            setCurrentService(prev => ({
              ...prev,
              checked_in_count: 0
            }));
          }
        }
      } catch (error) {
        logger.error('Unexpected error loading service:', error);
        setCurrentService(null);
        setAssignedValets([]);
      }
    };

    loadCurrentService();

    // Subscribe to real-time updates on this service using modern Supabase channel API
    const channel = supabase.channel(`services:${currentServiceId}`);

    channel
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'services',
          filter: `id=eq.${currentServiceId}`,
        },
        payload => {
          if (payload.new) {
            setCurrentService(payload.new);
            logger.debug('📋 Service updated in real-time:', payload.new);
          }
        }
      )
      .subscribe();

    return () => {
      channel.unsubscribe();
    };
  }, [currentServiceId]);

  // Fetch service metrics using ServiceMetricsService (centralized)
  useEffect(() => {
    const fetchServiceMetrics = async () => {
      if (!currentLocation?.id || !valetId) return;

      try {
        // Use centralized service for metrics
        const metrics = await ServiceMetricsService.getServiceMetrics(
          valetId,
          currentLocation.id,
          currentServiceId
        );

        setServiceMetrics(metrics);
      } catch (error) {
        logger.error('[TicketListScreen] Error fetching service metrics:', error);
      }
    };

    // Initial fetch
    fetchServiceMetrics();

    // Subscribe to real-time updates
    const subscription = ServiceMetricsService.subscribeToMetrics(
      currentLocation?.id,
      currentServiceId,
      fetchServiceMetrics // Callback to refresh metrics
    );

    // Cleanup subscription
    return () => {
      subscription.unsubscribe();
    };
  }, [currentLocation?.id, valetId, currentServiceId]);

  // Real-time listener for vehicle requests
  useEffect(() => {
    if (!currentLocation?.id) return;

    logger.debug('🔔 Setting up real-time listener for vehicle requests at:', currentLocation.display_name || currentLocation.location_name);

    // Subscribe to ticket updates for this location
    const channel = supabase
      .channel(`ticket-requests-${currentLocation.id}`)
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'tickets',
          filter: `location_id=eq.${currentLocation.id}`,
        },
        (payload) => {
          const updatedTicket = payload.new;
          const oldTicket = payload.old;

          // 🎫 Check if customer confirmed receipt (auto-close QR modal)
          if (
            updatedTicket.customer_confirmed_receipt &&
            !oldTicket.customer_confirmed_receipt
          ) {
            logger.info('✅ Customer confirmed receipt for ticket:', updatedTicket.id);

            // Auto-close QR modal if this ticket is currently selected
            if (selectedTicket?.id === updatedTicket.id) {
              logger.info('🚪 Auto-closing QR modal - customer confirmed receipt');
              setSelectedTicket(null);

              // Play success sound
              SoundService.playSuccess();
            }

            // Update tickets list
            setTickets(prevTickets =>
              prevTickets.map(t =>
                t.id === updatedTicket.id ? {...t, ...updatedTicket} : t
              )
            );
          }

          // Check if status changed to 'requested' (guest requesting their vehicle)
          if (
            updatedTicket.status === 'requested' &&
            oldTicket.status !== 'requested'
          ) {
            logger.info('🚗 GUEST REQUESTING VEHICLE:', updatedTicket);

            // 🚗 Play notification: Honk honk sound (road runner style like Oobeo)
            const useVoiceAnnouncements = false;
            SoundService.playVehicleRequestAnnouncement(updatedTicket, useVoiceAnnouncements);

            // 📳 Vibrate: Double beep pattern (beep beep / honk honk)
            // Pattern: [wait, vibrate, wait, vibrate]
            Vibration.vibrate([0, 200, 100, 200]);

            // 🔔 Show banner notification (non-blocking)
            setRequestBannerTicket(updatedTicket);

            // ⏱️ Start escalation timer for overdue alerts
            startEscalationTimer(updatedTicket);

            // Update tickets list
            setTickets(prevTickets =>
              prevTickets.map(t =>
                t.id === updatedTicket.id ? {...t, ...updatedTicket} : t
              )
            );

            // Update returning guests list
            setReturningGuests(prev => {
              const exists = prev.some(t => t.id === updatedTicket.id);
              if (!exists) {
                return [...prev, updatedTicket];
              }
              return prev;
            });
          }

          // Check if status changed away from 'requested' (ticket being handled)
          if (
            oldTicket.status === 'requested' &&
            updatedTicket.status !== 'requested'
          ) {
            logger.info('✅ Vehicle request handled for ticket:', updatedTicket.id);

            // Clear escalation timer and alerts
            clearEscalationTimer(updatedTicket.id);

            // Clear banner if this was the displayed ticket
            if (requestBannerTicket?.id === updatedTicket.id) {
              setRequestBannerTicket(null);
            }

            // Update tickets list
            setTickets(prevTickets =>
              prevTickets.map(t =>
                t.id === updatedTicket.id ? {...t, ...updatedTicket} : t
              )
            );

            // Remove from returning guests
            setReturningGuests(prev => prev.filter(t => t.id !== updatedTicket.id));
          }

          // ✅ ALWAYS update the ticket in the list for ANY change (status, location, photos, etc.)
          // This ensures real-time updates work for all ticket modifications, not just status changes
          logger.debug('🔄 Updating ticket in real-time:', updatedTicket.id, updatedTicket.status);
          setTickets(prevTickets =>
            prevTickets.map(t =>
              t.id === updatedTicket.id ? {...t, ...updatedTicket} : t
            )
          );
        }
      )
      .subscribe();

    // Cleanup subscription on unmount or location change
    return () => {
      logger.debug('🔕 Cleaning up real-time listener');
      supabase.removeChannel(channel);

      // Clear all escalation timers and alerts
      clearAllEscalationTimers();
    };
  }, [currentLocation?.id]);

  // Handle refresh with Supabase
  const handleRefresh = async () => {
    try {
      setRefreshing(true);
      logger.debug('🔄 Refreshing tickets...');

      // Get location ID from context
      const locationId = currentLocation?.id;

      if (!locationId) {
        logger.warn('⚠️ Cannot refresh: no location selected');
        setRefreshing(false);
        return;
      }

      const refreshedTickets = await GseatTicketService.getTickets(locationId, {
        assignmentId,
        limit: 100,
      });
      setTickets(refreshedTickets);

      logger.debug(`✅ Refreshed ${refreshedTickets.length} tickets for ${currentLocation.display_name || currentLocation.location_name}`);
    } catch (error) {
      logger.error('❌ Error refreshing tickets:', error);
    } finally {
      setRefreshing(false);
    }
  };

  /**
   * 📋 Handle "Find Valets" action from UnderstaffedAlert
   * Opens QuickAssignmentModal to assign available valets
   */
  const handleFindValets = () => {
    if (!currentServiceId) {
      Alert.alert('Error', 'No service selected');
      return;
    }
    logger.info('🔍 Opening valet assignment for service:', currentServiceId);
    setShowQuickAssignment(true);
  };

  /**
   * 📋 Handle "Mark Unavailable" action from UnderstaffedAlert
   * This marks the service as unable to fulfill requirements and notifies the client
   */
  const handleMarkUnavailable = () => {
    logger.info('⚠️ Marking service as unavailable:', currentServiceId);
    Alert.alert(
      'Mark Service Unavailable',
      'This will mark the service as unable to meet contract requirements. The client will be notified.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Confirm',
          style: 'destructive',
          onPress: async () => {
            try {
              // Step 1: Update service status to indicate it cannot be fulfilled
              const { error: updateError } = await supabase
                .from('services')
                .update({ status: 'unable_to_fulfill' })
                .eq('id', currentServiceId);

              if (updateError) throw updateError;
              logger.info('✅ Service marked as unable to fulfill');

              // Step 2: Create client notification
              if (currentService?.client_id) {
                await notifyClientUnavailableService(
                  currentService.client_id,
                  currentServiceId,
                  supabase
                );
              }

              // Step 3: Refresh service data locally
              setCurrentService(prev => ({...prev, status: 'unable_to_fulfill'}));

              Alert.alert(
                'Success',
                'Service marked unavailable. Client has been notified and a manager will follow up.'
              );

              // Refresh the ticket list
              await handleRefresh();
            } catch (error) {
              logger.error('Error marking service unavailable:', error);
              Alert.alert('Error', 'Failed to update service status. Please try again.');
            }
          }
        }
      ]
    );
  };


  return (
    <View style={styles.container}>
      {/* Vehicle Request Banner (shows on top of everything) */}
      {requestBannerTicket && (
        <VehicleRequestBanner
          ticket={requestBannerTicket}
          isOverdue={isRequestOverdue}
          onPress={() => {
            // Switch to Requested tab to show the ticket
            setActiveTab('Requested');
            setRequestBannerTicket(null);
            // Clear escalation if user is handling it
            clearEscalationTimer(requestBannerTicket.id);
          }}
          onDismiss={() => {
            setRequestBannerTicket(null);
            // Clear escalation when dismissed
            clearEscalationTimer(requestBannerTicket.id);
          }}
        />
      )}



      {/* Enhanced Location Header with Client Logo */}
      {currentLocation && (
        <View style={styles.locationHeader}>
          {/* Tappable Location Info - Opens GSEATer Settings */}
          <TouchableOpacity
            style={styles.locationHeaderContent}
            onPress={() => {
              // Open Service Dashboard
              logger.debug('🏢 Location header tapped - opening Service Dashboard');
              setShowServiceDashboard(true);
            }}
            activeOpacity={0.7}>
            {currentLocation?.logo_url || currentLocation?.logoUrl || currentLocation?.clientLogo ? (
              <Image
                source={{
                  uri: normalizeLogoUrl(currentLocation.logo_url || currentLocation.logoUrl || currentLocation.clientLogo),
                }}
                style={styles.clientLogo}
                resizeMode="contain"
              />
            ) : (
              <View style={styles.logoPlaceholder}>
                <Text style={styles.logoPlaceholderText}>
                  {currentLocation?.clientName?.charAt(0) || 'C'}
                </Text>
              </View>
            )}
            <View style={styles.locationTextContainer}>
              <Text style={styles.locationName}>
                {currentLocation?.display_name || currentLocation?.location_name || currentLocation?.clientName || currentLocation?.name || 'Location'}
              </Text>
              <View style={styles.serviceMetricsRow}>
                {/* Auto-Creation Notification (5-second display) */}
                {autoCreationNotification && (
                  <View style={styles.autoCreationBadge}>
                    <Ionicons
                      name={autoCreationNotification.type === 'both' ? 'flash' : autoCreationNotification.type === 'service' ? 'albums' : 'document-text'}
                      size={12}
                      color="#4ade80"
                    />
                    <Text style={styles.autoCreationText}>
                      {autoCreationNotification.type === 'both'
                        ? 'Service + Assignment Created'
                        : autoCreationNotification.type === 'service'
                        ? 'Service Created'
                        : 'Assignment Created'}
                    </Text>
                  </View>
                )}

                {/* Assignment Status */}
                <View style={styles.metricBadge}>
                  <Ionicons
                    name={serviceMetrics.assignmentStatus === 'checked-in' ? 'checkmark-circle' : 'log-out-outline'}
                    size={12}
                    color={serviceMetrics.assignmentStatus === 'checked-in' ? '#4ade80' : '#9ca3af'}
                  />
                  <Text style={[styles.metricText, serviceMetrics.assignmentStatus === 'checked-in' && styles.metricTextActive]}>
                    {serviceMetrics.assignmentStatus === 'checked-in' ? 'Checked In' : 'Not Checked In'}
                  </Text>
                </View>

                {/* Active Valets Count */}
                {currentServiceId && serviceMetrics.activeValets > 0 && (
                  <View style={styles.metricBadge}>
                    <Ionicons name="people" size={12} color={COLORS.vegasGold} />
                    <Text style={styles.metricText}>
                      {serviceMetrics.activeValets} {serviceMetrics.activeValets === 1 ? 'Valet' : 'Valets'}
                    </Text>
                  </View>
                )}

                {/* Service Tickets */}
                {currentServiceId && serviceMetrics.serviceTickets > 0 && (
                  <View style={styles.metricBadge}>
                    <Ionicons name="car" size={12} color={COLORS.vegasGold} />
                    <Text style={styles.metricText}>
                      {serviceMetrics.serviceTickets} {serviceMetrics.serviceTickets === 1 ? 'Ticket' : 'Tickets'}
                    </Text>
                  </View>
                )}
              </View>
            </View>

            {/* GSEATer Settings Icon */}
            <View style={styles.configIcon}>
              <Ionicons name="settings" size={22} color={COLORS.vegasGold} />
            </View>
          </TouchableOpacity>

          {/* Hotel In/Out Button (Only for hotels) */}
          {venueType === 'hotel' && (
            <TouchableOpacity
              style={styles.hotelInOutButton}
              onPress={() => setShowHotelInOut(true)}>
              <Ionicons name="car-sport" size={20} color={COLORS.vegasGold} />
              <Text style={styles.hotelInOutButtonText}>In/Out</Text>
            </TouchableOpacity>
          )}

          {/* Location Switcher Button (Separate from tappable area) */}
          <TouchableOpacity
            style={styles.locationSwitcherButton}
            onPress={() => setShowLocationSwitcher(true)}>
            <Ionicons name="swap-horizontal" size={20} color={COLORS.vegasGold} />
          </TouchableOpacity>
        </View>
      )}

      {/* 📋 Contract Fulfillment Widgets - REMOVED
          Service staffing requirements (breakfast service, coverage badges, etc.)
          were appearing during active valet operations and pushing tabs down.

          Staffing verification belongs in pre-shift check-in flow, NOT during
          active ticket operations. This was showing incorrect services (e.g.,
          "breakfast" at La Grange which doesn't do breakfast) and disrupting
          the valet workflow.

          If staffing needs to be displayed, it should be:
          1. Part of check-in flow before service starts
          2. A dedicated management screen/tab
          3. NOT displayed during active ticket operations
      */}

      {/* 🔍 Quick Assignment Modal - Assign valet to service */}
      <QuickAssignmentModal
        visible={showQuickAssignment}
        onClose={() => setShowQuickAssignment(false)}
        onAssignmentCreated={async (assignment) => {
          logger.info('✅ Valet assigned to service:', {
            assignmentId: assignment.id,
            valetId: assignment.valet_id,
            serviceId: currentServiceId,
          });

          // Refresh current service data to see updated assignment count
          if (currentServiceId) {
            try {
              const { data: updatedService } = await supabase
                .from('services')
                .select('*')
                .eq('id', currentServiceId)
                .single();

              if (updatedService) {
                setCurrentService(updatedService);
                logger.info('📋 Service refreshed with new assignment');
              }
            } catch (error) {
              logger.error('Error refreshing service:', error);
            }
          }

          // Refresh tickets to show any updates
          await handleRefresh();

          // Show success message
          Alert.alert(
            'Success',
            'Valet has been assigned to the service',
            [{ text: 'OK' }]
          );
        }}
      />

      {/* Tab Bar */}
      <View style={styles.tabBar}>
        {TABS.map(tab => {
          // Count tickets for each tab
          const tabCount = tickets.filter(t => {
            const statusMapping = {
              Intake: ['created', 'received'],
              Parked: ['parked'],
              Requested: ['requested', 'retrieving'], // Count requested and retrieving
              Ready: ['ready'], // Only count actually ready vehicles
            };
            return statusMapping[tab]?.includes(t.status?.toLowerCase());
          }).length;

          // Show indicator for returning guests on the Requested tab
          const hasReturningGuests =
            tab === 'Requested' && returningGuests.length > 0;

          return (
            <TouchableOpacity
              key={tab}
              style={[styles.tabItem, activeTab === tab && styles.activeTab]}
              onPress={() => setActiveTab(tab)}>
              <View style={styles.tabContent}>
                <Text
                  style={[
                    styles.tabText,
                    activeTab === tab && styles.activeTabText,
                  ]}>
                  {tab}
                </Text>
                {(tabCount > 0 || hasReturningGuests) && (
                  <View style={styles.sectionBadge}>
                    <Text style={styles.sectionBadgeText}>
                      {hasReturningGuests ? returningGuests.length : tabCount}
                    </Text>
                  </View>
                )}
              </View>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* Compact Search Bar */}
      <View style={styles.searchContainer}>
        <Ionicons name="search" size={18} color={COLORS.vegasGold} style={styles.searchIcon} />
        <TextInput
          style={styles.searchInput}
          placeholder="Search"
          placeholderTextColor={COLORS.vegasGold}
          value={searchQuery}
          onChangeText={setSearchQuery}
          autoCapitalize="none"
          autoCorrect={false}
          clearButtonMode="while-editing"
        />
        {searchQuery.length > 0 && (
          <TouchableOpacity onPress={() => setSearchQuery('')} style={styles.clearButton}>
            <Ionicons name="close-circle" size={20} color={COLORS.vegasGold} />
          </TouchableOpacity>
        )}
      </View>

      {/* Stand Filter Dropdown (Consortium Locations Only) */}
      {isConsortiumLocation && availableStands.length > 0 && (
        <View style={styles.standFilterContainer}>
          <Text style={styles.standFilterLabel}>Filter by Stand:</Text>
          <View style={styles.standButtons}>
            {/* "All Stands" button */}
            <TouchableOpacity
              style={[
                styles.standFilterButton,
                !selectedStand && styles.standFilterButtonActive
              ]}
              onPress={() => setSelectedStand(null)}>
              <Text style={[
                styles.standFilterButtonText,
                !selectedStand && styles.standFilterButtonTextActive
              ]}>
                All Stands
              </Text>
            </TouchableOpacity>

            {/* Individual stand buttons */}
            {availableStands.map(stand => (
              <TouchableOpacity
                key={stand.id}
                style={[
                  styles.standFilterButton,
                  selectedStand?.id === stand.id && styles.standFilterButtonActive
                ]}
                onPress={() => setSelectedStand(stand)}>
                <Text style={[
                  styles.standFilterButtonText,
                  selectedStand?.id === stand.id && styles.standFilterButtonTextActive
                ]}>
                  {stand.prefix}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>
      )}

      {loading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={COLORS.vegasGold} />
          <Text style={styles.loadingText}>Loading BricksOS tickets...</Text>
        </View>
      ) : (
        /* Ticket List Grouped by Location */
        <SectionList
          sections={ticketSections}
          keyExtractor={item => item.id}
          contentContainerStyle={{
            paddingBottom: currentlyRetrievingTicket ? 160 : 80, // Extra padding when retrieving indicator is shown
            padding: 10,
          }}
          renderItem={({item}) => (
            <ActiveTicketCard
              ticket={item}
              onAction={handleTicketAction}
              isReturning={item.isReturning}
            />
          )}
          renderSectionHeader={() => null}
          ListEmptyComponent={() => (
            <View style={styles.emptyContainer}>
              <Text style={styles.emptyText}>No {activeTab} tickets</Text>
              {currentLocation && (
                <Text style={styles.emptySubtext}>
                  No tickets found for {currentLocation.display_name || currentLocation.location_name}
                </Text>
              )}
            </View>
          )}
          refreshing={refreshing}
          onRefresh={handleRefresh}
        />
      )}

      {/* Park Vehicle Modal */}
      <ParkVehicleModal
        visible={showParkModal}
        ticket={selectedTicket}
        onClose={() => {
          setShowParkModal(false);
          setSelectedTicket(null);
        }}
        onParked={(ticket, location) => {
          // Update local state to reflect parked status
          setTickets(prevTickets =>
            prevTickets.map(t =>
              t.id === ticket.id
                ? {
                    ...t,
                    status: 'parked',
                    parkingLocation: location.formatted,
                    parkingDetails: location,
                  }
                : t,
            ),
          );
          // Switch to parked tab
          setActiveTab('Parked');
        }}
        valetId={valetId}
        locationId={currentLocation?.id}
      />

      {/* Ticket Modal - Smart Lookup & Color Picker (AI-Powered with Progress Indicators) */}
      <TicketModal
        visible={showManualEntry}
        onClose={() => {
          setShowManualEntry(false);
          setPreCreatedTicket(null); // Clear pre-created ticket on close
        }}
        preCreatedTicket={preCreatedTicket}
        onSubmit={(newTicket) => {
          // Modal handles creation, just update local state
          logger.info('✅ Ticket created via TicketModal:', newTicket.id);

          // Check if service or assignment was auto-created
          if (newTicket._autoCreated) {
            const {service, assignment} = newTicket._autoCreated;

            if (service && assignment) {
              logger.info('🎯 Auto-created both service AND assignment for ticket');
              setAutoCreationNotification({type: 'both', timestamp: Date.now()});
            } else if (service) {
              logger.info('📋 Auto-created service for ticket');
              setAutoCreationNotification({type: 'service', timestamp: Date.now()});
            } else if (assignment) {
              logger.info('📝 Auto-created assignment for ticket');
              setAutoCreationNotification({type: 'assignment', timestamp: Date.now()});
            }

            // Auto-dismiss notification after 5 seconds
            if (service || assignment) {
              setTimeout(() => {
                setAutoCreationNotification(null);
              }, 5000);
            }

            // Update service ID if one was created
            if (service && newTicket.service_id) {
              setCurrentServiceId(newTicket.service_id);
            }

            // Update assignment ID if one was created
            if (assignment && newTicket.assignment_id) {
              setAssignmentId(newTicket.assignment_id);
            }
          }

          setTickets(prev => [newTicket, ...prev]);
          setShowManualEntry(false);
          setActiveTab('Intake');
        }}
        currentUser={currentUser}
        currentService={{
          location_id: currentLocation?.id,
          client_id: currentLocation?.clientId || currentLocation?.client_id,
        }}
        serviceId={currentServiceId}
        assignmentId={assignmentId}
      />

      {/* Location Switcher Modal */}
      <Modal
        visible={showLocationSwitcher}
        animationType="slide"
        transparent={false}
        onRequestClose={() => setShowLocationSwitcher(false)}>
        <LocationSwitcher
          navigation={navigation}
          onClose={(locationSelected) => {
            setShowLocationSwitcher(false);
            // If a location was selected, refresh tickets for new location
            if (locationSelected) {
              handleRefresh();
            }
          }}
        />
      </Modal>

      {/* Bottom Currently Retrieving Indicator */}
      {currentlyRetrievingTicket && (
        <View style={styles.bottomRetrievingIndicator}>
          <View style={styles.bottomRetrievingContent}>
            {/* Vehicle Logo */}
            <View style={styles.bottomRetrievingLogo}>
              <VehicleLogo
                makeName={currentlyRetrievingTicket.vehicle_make}
                size={32}
              />
            </View>

            {/* Vehicle Info */}
            <View style={styles.bottomRetrievingInfo}>
              <Text style={styles.bottomRetrievingTitle}>
                🚶 Currently Retrieving
              </Text>
              <View style={styles.bottomRetrievingVehicleRow}>
                <Text style={styles.bottomRetrievingVehicle}>
                  {currentlyRetrievingTicket.vehicle_make} {currentlyRetrievingTicket.vehicle_model}
                </Text>
                <View style={styles.retrievingIndicators}>
                  {currentlyRetrievingTicket.vehicle_make && (
                    <VehicleLogo
                      makeName={currentlyRetrievingTicket.vehicle_make}
                      size={16}
                      style={styles.retrievingLogo}
                    />
                  )}
                  {currentlyRetrievingTicket.vehicle_color && (
                    <VehicleColorStrip
                      color={currentlyRetrievingTicket.vehicle_color}
                      size="small"
                      style={styles.retrievingColorStrip}
                    />
                  )}
                </View>
              </View>
              <Text style={styles.bottomRetrievingDetails}>
                Ticket #{currentlyRetrievingTicket.ticketNumber || currentlyRetrievingTicket.id}
                {currentlyRetrievingTicket.retrieving_at && (() => {
                  const now = new Date();
                  const start = new Date(currentlyRetrievingTicket.retrieving_at);
                  const diffMs = now - start;
                  const diffMins = Math.floor(diffMs / 60000);

                  let duration = '';
                  if (diffMins < 1) duration = '< 1m';
                  else if (diffMins < 60) duration = `${diffMins}m`;
                  else {
                    const hours = Math.floor(diffMins / 60);
                    const mins = diffMins % 60;
                    duration = mins > 0 ? `${hours}h ${mins}m` : `${hours}h`;
                  }

                  return ` • Retrieving for ${duration}`;
                })()}
              </Text>
            </View>

            {/* Status Icon */}
            <View style={styles.bottomRetrievingIcon}>
              <Ionicons name="car" size={24} color="#FFA500" />
            </View>
          </View>
        </View>
      )}

      {/* 3D Gold Bar Button: CHECK IN or TICKET - Only on Intake Tab */}
      {activeTab === 'Intake' && (
        <View style={styles.goldBarContainer}>
          <TouchableOpacity
            style={styles.goldBarButton}
            onPress={() => {
              // Play satisfying click sound
              SoundService.playTicketCreated();

              // Haptic feedback
              Vibration.vibrate(50);

              // If no active assignment, navigate to assignments to accept one
              // If checked in, open ticket creation
              if (!activeAssignment) {
                Alert.alert(
                  'No Active Assignment',
                  'You need to accept an assignment before creating tickets.',
                  [
                    {text: 'Cancel', style: 'cancel'},
                    {
                      text: 'View Assignments',
                      onPress: () => navigation.navigate('Assignments')
                    }
                  ]
                );
              } else if (activeAssignment.status !== 'in_progress') {
                // Has assignment but not checked in - offer to check in
                Alert.alert(
                  'Check In Required',
                  'Check in to your assignment to start creating tickets.',
                  [
                    {text: 'Cancel', style: 'cancel'},
                    {
                      text: 'Check In Now',
                      onPress: handleCheckInAssignment
                    }
                  ]
                );
              } else {
                // Checked in - create ticket
                handleCreateTicketPress();
              }
            }}
            activeOpacity={0.85}>
            {/* 3D Depth Layers */}
            <View style={styles.goldBarDepth3} />
            <View style={styles.goldBarDepth2} />
            <View style={styles.goldBarDepth1} />

            {/* Main Gold Surface */}
            <View style={styles.goldBarSurface}>
              <View style={styles.goldBarShine} />
              <Text style={styles.goldBarText}>
                {!activeAssignment
                  ? 'ACCEPT ASSIGNMENT'
                  : activeAssignment.status !== 'in_progress'
                  ? 'CHECK IN'
                  : 'TICKET'}
              </Text>
            </View>
          </TouchableOpacity>
        </View>
      )}

      {/* GSEATer Settings Modal */}
      <GseaterSettingsModal
        visible={showGseaterSettings}
        onClose={() => setShowGseaterSettings(false)}
      />

      {/* Service Dashboard Modal - REMOVED
          Staffing requirements should be confirmed BEFORE service starts,
          not during active valet operations. This modal was appearing at
          wrong times (after QR code closes) and disrupting workflow.

          If staffing dashboard is needed, it should be:
          1. A separate screen/tab accessed deliberately
          2. Part of pre-shift check-in flow
          3. Not a popup during ticket operations
      */}

      {/* Hotel In/Out Modal */}
      <HotelInOutModal
        visible={showHotelInOut}
        onClose={() => setShowHotelInOut(false)}
        locationId={currentLocation?.id}
        onTicketReturn={handleRefresh}
      />

    </View>
  );
};

const styles = StyleSheet.create({
  locationHeader: {
    backgroundColor: '#111',
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#333',
    flexDirection: 'row',
    alignItems: 'center',
  },
  locationHeaderContent: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
  },
  clientLogo: {
    width: 50,
    height: 50,
    marginRight: 12,
    borderRadius: 8,
  },
  logoPlaceholder: {
    width: 50,
    height: 50,
    backgroundColor: COLORS.vegasGold,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  logoPlaceholderText: {
    color: COLORS.darkBg,
    fontSize: 24,
    fontWeight: 'bold',
  },
  locationTextContainer: {
    flex: 1,
  },
  locationName: {
    color: '#FFF',
    fontSize: 20,
    fontWeight: 'bold',
    marginBottom: 4,
  },
  serviceMetricsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 4,
    flexWrap: 'wrap',
  },
  metricBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(174, 163, 109, 0.1)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 12,
    gap: 4,
  },
  metricText: {
    color: '#9ca3af',
    fontSize: 11,
    fontWeight: '600',
  },
  metricTextActive: {
    color: '#4ade80',
  },
  autoCreationBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(74, 222, 128, 0.2)', // Green with transparency
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    gap: 5,
    borderWidth: 1,
    borderColor: '#4ade80',
  },
  autoCreationText: {
    color: '#4ade80',
    fontSize: 11,
    fontWeight: '700',
  },
  configIcon: {
    marginRight: 12,
  },
  hotelInOutButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    padding: 8,
    marginLeft: 12,
    backgroundColor: 'rgba(174, 163, 109, 0.15)',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: COLORS.vegasGold,
  },
  hotelInOutButtonText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.vegasGold,
  },
  locationSwitcherButton: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: 8,
    marginLeft: 12,
  },

  sectionBadge: {
    backgroundColor: '#222',
    borderRadius: 12,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderWidth: 1,
    borderColor: COLORS.vegasGold,
  },
  sectionBadgeText: {
    color: COLORS.vegasGold,
    fontWeight: 'bold',
    fontSize: 12,
  },
  container: {
    flex: 1,
    backgroundColor: '#000',
  },
  tabBar: {
    flexDirection: 'row',
    backgroundColor: '#111',
    borderBottomWidth: 1,
    borderBottomColor: '#333',
  },
  tabItem: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 12,
  },
  tabContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  activeTab: {
    borderBottomWidth: 3,
    borderBottomColor: COLORS.vegasGold,
  },
  tabText: {
    color: COLORS.textSecondary,
    fontSize: 14,
    fontWeight: '600',
  },
  activeTabText: {
    color: COLORS.vegasGold,
    fontWeight: 'bold',
  },

  // Search bar styles
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(174, 163, 109, 0.1)',
    marginHorizontal: 10,
    marginVertical: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: COLORS.vegasGold,
  },
  searchIcon: {
    marginRight: 8,
  },
  searchInput: {
    flex: 1,
    color: COLORS.textPrimary,
    fontSize: 14,
    padding: 0,
  },
  clearButton: {
    marginLeft: 8,
    padding: 2,
  },

  emptyContainer: {
    marginTop: 40,
    alignItems: 'center',
  },
  emptyText: {
    color: COLORS.textSecondary,
    fontSize: 16,
    fontWeight: 'bold',
    marginBottom: 8,
  },
  emptySubtext: {
    color: COLORS.textSecondary,
    fontSize: 14,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    color: COLORS.textSecondary,
    fontSize: 16,
    marginTop: 12,
  },

  retrievingBanner: {
    backgroundColor: 'rgba(255, 165, 0, 0.1)',
    borderLeftWidth: 4,
    borderLeftColor: '#FFA500',
    marginHorizontal: 16,
    marginVertical: 8,
    borderRadius: 8,
  },
  retrievingBannerContent: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
  },
  retrievingBannerText: {
    marginLeft: 12,
    flex: 1,
  },
  retrievingBannerTitle: {
    color: '#FFA500',
    fontSize: 14,
    fontWeight: 'bold',
    marginBottom: 2,
  },
  retrievingBannerSubtitle: {
    color: '#FFA500',
    fontSize: 12,
    opacity: 0.8,
  },
  bottomRetrievingIndicator: {
    position: 'absolute',
    bottom: 80, // Move up above footer/navigation
    left: 0,
    right: 0,
    backgroundColor: '#1a1a1a',
    borderTopWidth: 2,
    borderTopColor: '#FFA500',
    borderRadius: 8,
    marginHorizontal: 16,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: -2,
    },
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
    elevation: 5,
    zIndex: 1000, // Ensure it's above other elements
  },
  bottomRetrievingContent: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  bottomRetrievingLogo: {
    marginRight: 12,
  },
  bottomRetrievingInfo: {
    flex: 1,
  },
  bottomRetrievingTitle: {
    color: '#FFA500',
    fontSize: 12,
    fontWeight: 'bold',
    marginBottom: 2,
  },
  bottomRetrievingVehicleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 2,
  },
  bottomRetrievingVehicle: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
    flex: 1,
  },
  retrievingIndicators: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  retrievingLogo: {
    marginRight: 2,
  },
  retrievingColorStrip: {
    // Additional styling if needed
  },
  bottomRetrievingDetails: {
    color: '#9CA3AF',
    fontSize: 11,
  },
  bottomRetrievingIcon: {
    marginLeft: 12,
  },

  // ⚡ STRICT CHECK-IN MODEL: Check-In Status Bar
  checkInStatusBar: {
    position: 'absolute',
    bottom: 90,
    left: 0,
    right: 0,
    marginHorizontal: 16,
    marginBottom: 8,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderWidth: 2,
  },
  checkInStatusBarActive: {
    backgroundColor: '#1a3a1a',
    borderColor: '#4CAF50',
  },
  checkInStatusBarPending: {
    backgroundColor: '#1a2a3a',
    borderColor: '#4A90E2',
  },
  checkInStatusBarInactive: {
    backgroundColor: '#3a2a1a',
    borderColor: '#FFA500',
  },
  checkInStatusContent: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  checkInStatusIcon: {
    marginRight: 12,
  },
  checkInStatusText: {
    flex: 1,
  },
  checkInStatusTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#FFFFFF',
    marginBottom: 2,
  },
  checkInStatusSubtitle: {
    fontSize: 12,
    color: '#AAAAAA',
  },
  checkInStatusButton: {
    backgroundColor: '#aea36d',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 6,
    marginLeft: 12,
  },
  checkInStatusButtonText: {
    color: '#000000',
    fontSize: 13,
    fontWeight: 'bold',
  },

  // 3D Gold Bar Button Styles
  goldBarContainer: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    paddingHorizontal: 16,
    paddingBottom: 20,
    paddingTop: 12,
  },
  goldBarButton: {
    position: 'relative',
    height: 70,
    borderRadius: 12,
    overflow: 'visible',
  },
  // Layered 3D depth effect (darkest to lightest)
  goldBarDepth3: {
    position: 'absolute',
    bottom: -6,
    left: 0,
    right: 0,
    height: 70,
    backgroundColor: '#6B5D3F', // Darkest shadow layer
    borderRadius: 12,
  },
  goldBarDepth2: {
    position: 'absolute',
    bottom: -4,
    left: 0,
    right: 0,
    height: 70,
    backgroundColor: '#8A7A55', // Mid shadow layer
    borderRadius: 12,
  },
  goldBarDepth1: {
    position: 'absolute',
    bottom: -2,
    left: 0,
    right: 0,
    height: 70,
    backgroundColor: '#9D8E63', // Light shadow layer
    borderRadius: 12,
  },
  goldBarSurface: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 70,
    backgroundColor: COLORS.vegasGold, // Main gold surface
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
    // Top highlight for metallic effect
    borderTopWidth: 2,
    borderTopColor: '#D4C68A', // Lighter gold highlight
    borderBottomWidth: 2,
    borderBottomColor: '#8A7A55', // Darker gold shadow
    // Gold shimmer shadow
    shadowColor: '#FFD700',
    shadowOffset: {width: 0, height: 4},
    shadowOpacity: 0.6,
    shadowRadius: 8,
    elevation: 8,
  },
  goldBarShine: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 28,
    backgroundColor: 'rgba(255, 255, 255, 0.25)', // White shine overlay
    borderTopLeftRadius: 12,
    borderTopRightRadius: 12,
  },
  goldBarText: {
    color: '#000', // Black for engraved effect
    fontSize: 28, // Bigger text
    fontWeight: '900',
    letterSpacing: 4, // More spacing for bold engraved look
    // Darker shadow below creates depth (carved in)
    textShadowColor: 'rgba(0, 0, 0, 0.6)',
    textShadowOffset: {width: 0, height: 2},
    textShadowRadius: 3,
    textAlign: 'center',
    // Additional styling for embossed look
    textTransform: 'uppercase',
  },

  // Stand Filter Styles (Consortium Locations)
  standFilterContainer: {
    backgroundColor: '#1a1a1a',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#2a2a2a',
  },
  standFilterLabel: {
    color: COLORS.vegasGold,
    fontSize: 12,
    fontWeight: '600',
    marginBottom: 8,
    letterSpacing: 0.5,
  },
  standButtons: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  standFilterButton: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: '#2a2a2a',
    borderWidth: 1,
    borderColor: '#3a3a3a',
  },
  standFilterButtonActive: {
    backgroundColor: COLORS.vegasGold,
    borderColor: COLORS.vegasGold,
  },
  standFilterButtonText: {
    color: '#888',
    fontSize: 13,
    fontWeight: '600',
  },
  standFilterButtonTextActive: {
    color: '#000',
  },

  // 📋 Contract Fulfillment Styles
  fulfillmentContainer: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: '#FAFAFA',
    borderTopWidth: 1,
    borderTopColor: '#E8E8E8',
  },

  editRequirementsButton: {
    marginTop: 12,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: COLORS.vegasGold,
    backgroundColor: '#FFF9F0',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },

  editRequirementsText: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.vegasGold,
  },
});

export default Gseater;
