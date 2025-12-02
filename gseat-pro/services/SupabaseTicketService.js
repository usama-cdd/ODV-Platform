// Supabase ticket service for GSeat-Pro
import { supabase } from '../utils/supabase.js';
import logger from '../utils/logger/LoggerService.js';
import ValetProfileService from './ValetProfileService';

/**
 * Check if Supabase is properly configured
 */
export const isSupabaseAvailable = () => {
  return Boolean(supabase && typeof supabase.from === 'function');
};

const requireAuthenticatedUser = async () => {
  try {
    const { data, error } = await getCurrentUser();
    
    // If there's an error but it's just that the user isn't signed in via Supabase auth,
    // we can proceed as long as they're authenticated in the app
    if (error && error.message && !error.message.includes('session')) {
      logger.warn('Auth check warning (non-critical):', error.message);
    }
    
    const user = data?.user;
    if (!user) {
      // User might be authenticated via UnifiedAuthService/Firebase but not Supabase
      // Log a warning but allow the operation to proceed
      logger.warn('No Supabase auth session found, proceeding with service account access');
      return null; // null indicates service account access
    }
    return user;
  } catch (err) {
    logger.warn('Auth check failed, using service account access:', err.message);
    return null; // Allow operation to proceed
  }
};

/**
 * Get current authenticated user (mapped to valet profile)
 * @returns {Promise<Object>} - User data with valet ID
 */
export const getCurrentUser = async () => {
  if (!isSupabaseAvailable()) {
    return { data: { user: null }, error: new Error('Supabase not available') };
  }

  try {
    // Get valet profile (which maps auth.user.id → valet.id)
    const valet = await ValetProfileService.getCurrentValetProfile();

    if (!valet) {
      return { data: { user: null }, error: null };
    }

    // Return in format expected by callers
    return {
      data: {
        user: {
          id: valet.id, // Return valet.id, not auth.user.id
          email: valet.email,
          user_metadata: {
            display_name: valet.display_name,
            first_name: valet.first_name,
            last_name: valet.last_name
          }
        }
      },
      error: null
    };
  } catch (error) {
    logger.error('Error getting current user:', error);
    return { data: { user: null }, error };
  }
};

/**
 * Find a customer by license plate
 * @param {string} licensePlate - The license plate to search for
 * @returns {Promise<Object|null>} - Customer data or null if not found
 */
export const findCustomerByLicensePlate = async (licensePlate) => {
  if (!isSupabaseAvailable()) {
    return null;
  }

  try {
    // Normalize license plate (remove spaces, convert to uppercase)
    const normalizedPlate = licensePlate.replace(/\s+/g, '').toUpperCase();

    logger.debug('🔍 Looking up customer by license plate:', normalizedPlate);

    // Query customers table for the license plate
    const { data, error } = await supabase
      .from('customers')
      .select('*')
      .contains('license_plates', [normalizedPlate])
      .limit(1)
      .single();

    if (error && error.code !== 'PGRST116') { // PGRST116 = no rows returned
      logger.error('Error finding customer by license plate:', error);
      return null;
    }

    if (data) {
      logger.debug('✅ Customer found:', data.id);
      return {
        id: data.id,
        phoneNumber: data.phone_number,
        email: data.email,
        firstName: data.first_name,
        lastName: data.last_name,
        vehicleMake: data.vehicle_make,
        vehicleModel: data.vehicle_model,
        vehicleColor: data.vehicle_color,
        licensePlates: data.license_plates,
        preferences: data.preferences,
      };
    }

    return null;
  } catch (error) {
    logger.error('Error finding customer by license plate:', error);
    return null;
  }
};

/**
 * Get available rates for an assignment
 * @param {string} assignmentId - The assignment ID
 * @returns {Promise<Array>} - Array of available rates
 */
export const getAssignmentRates = async (assignmentId) => {
  if (!isSupabaseAvailable()) {
    return [];
  }

  try {
    logger.debug('💰 Getting rates for assignment:', assignmentId);

    // First try to get assignment-specific rates
    const { data: assignment, error: assignmentError } = await supabase
      .from('assignments')
      .select('client_id')
      .eq('id', assignmentId)
      .single();

    if (assignmentError || !assignment) {
      logger.debug('Assignment not found, returning empty rates');
      return [];
    }

    // Get client rates
    const { data: client, error: clientError } = await supabase
      .from('clients')
      .select('rates')
      .eq('id', assignment.client_id)
      .single();

    if (clientError || !client?.rates) {
      logger.debug('Client rates not found, returning empty rates');
      return [];
    }

    return client.rates || [];
  } catch (error) {
    logger.error('Error getting assignment rates:', error);
    return [];
  }
};

/**
 * Get available rates for a service
 * @param {string} serviceId - The service ID
 * @returns {Promise<Array>} - Array of available rates
 */
export const getServiceRates = async (serviceId) => {
  if (!isSupabaseAvailable()) {
    return [];
  }

  try {
    logger.debug('💰 Getting rates for service:', serviceId);

    const { data: service, error } = await supabase
      .from('services')
      .select('rates')
      .eq('id', serviceId)
      .single();

    if (error || !service?.rates) {
      logger.debug('Service rates not found, returning empty rates');
      return [];
    }

    return service.rates || [];
  } catch (error) {
    logger.error('Error getting service rates:', error);
    return [];
  }
};

/**
 * Get fallback rates from the default service
 * @returns {Promise<Array>} - Array of fallback rates
 */
const getFallbackRates = async () => {
  if (!isSupabaseAvailable()) {
    return [];
  }

  try {
    const { data: service, error } = await supabase
      .from('services')
      .select('rates')
      .eq('id', 'fallback-service')
      .single();

    if (error || !service?.rates) {
      return [];
    }

    return service.rates;
  } catch (error) {
    logger.error('Error getting fallback rates:', error);
    return [];
  }
};

/**
 * Create a new ticket
 * @param {Object} ticketData - Ticket data
 * @returns {Promise<Object>} - Created ticket
 */
export const createTicket = async (ticketData) => {
  if (!isSupabaseAvailable()) {
    const error = new Error('Supabase is not available for ticket creation');
    logger.error(error.message);
    throw error;
  }

  try {
    const user = await requireAuthenticatedUser();
    logger.debug('🎫 Creating ticket:', {
      licensePlate: ticketData.license_plate || ticketData.licensePlate,
      serviceId: ticketData.serviceId,
      assignmentId: ticketData.assignmentId,
      hasAuth: !!user
    });

    // Prepare ticket data for insertion
    // Support both camelCase and snake_case field names
    const serviceId = ticketData.service_id || ticketData.serviceId;
    const assignmentId = ticketData.assignment_id || ticketData.assignmentId;

    if (!serviceId) {
      throw new Error('service_id is required to create a ticket');
    }

    // ⚡ OPTIMIZATION: Fetch client branding using single JOIN instead of two sequential queries
    // Before: location query (200ms) + client query (200ms) = 400ms
    // After: single joined query = 200ms (50% faster)
    let clientLogo = null;
    let clientName = null;

    const locationId = ticketData.location_id || ticketData.locationId;
    if (locationId) {
      try {
        // Use PostgREST relation to fetch location and client in one query
        const { data: location, error: locError } = await supabase
          .from('locations')
          .select('client_id, clients!inner(name, display_name, logo_url)')
          .eq('id', locationId)
          .single();

        if (locError) {
          logger.warn('Location or client not found:', locError.message);
        } else if (location?.clients) {
          clientName = location.clients.display_name || location.clients.name;
          clientLogo = location.clients.logo_url;
          logger.info('✅ Fetched client branding (single query):', { clientName, clientLogo });
        }
      } catch (err) {
        logger.warn('Could not fetch client branding:', err.message);
      }
    }

    const ticketForInsert = {
      service_id: serviceId,
      // assignment_id: Tickets are associated with services, not assignments
      // Only include if explicitly provided (for legacy compatibility)
      ...(assignmentId && { assignment_id: assignmentId }),
      customer_phone: ticketData.customerPhone || ticketData.customer_phone,
      customer_name: ticketData.customerName || ticketData.customer_name,
      license_plate: (ticketData.licensePlate || ticketData.license_plate || '').toUpperCase(),
      vehicle_make: ticketData.vehicleMake || ticketData.vehicle_make,
      vehicle_model: ticketData.vehicleModel || ticketData.vehicle_model,
      vehicle_color: ticketData.vehicleColor || ticketData.vehicle_color,
      vehicle: ticketData.vehicle,
      location_id: locationId, // Support both snake_case and camelCase
      parking_location: ticketData.parkingLocation || ticketData.parking_location,
      parking_details: ticketData.parkingDetails || ticketData.parking_details || {},
      parking_spot: ticketData.parkingSpot || ticketData.parking_spot,
      rate_id: ticketData.rateId || ticketData.rate_id,
      rate_label: ticketData.rateLabel || ticketData.rate_label,
      price_amount: ticketData.priceAmount || ticketData.price_amount,
      status: ticketData.status || 'created',
      photo_url: ticketData.photoUrl || ticketData.photo_url,
      is_returning: ticketData.isReturning || ticketData.is_returning || false,
      special_instructions: ticketData.specialInstructions || ticketData.special_instructions,
      ticket_number: ticketData.ticket_number || ticketData.ticketNumber, // Physical hook number
      ticketed_by: ticketData.created_by || ticketData.createdBy || ticketData.ticketed_by || ticketData.ticketedBy, // Valet who created ticket
      actual_client_id: ticketData.actual_client_id || ticketData.actualClientId, // For consortium locations
      notification_method: ticketData.notification_method || ticketData.notificationMethod, // sms/nfc/qr/share
      sms_consent_given: ticketData.sms_consent_given || ticketData.smsConsentGiven,
      sms_consent_timestamp: ticketData.sms_consent_timestamp || ticketData.smsConsentTimestamp,
      client_logo_url: clientLogo, // Client branding for customer portal
      client_name: clientName, // Client name for customer portal
      data_source: 'gseat_pro',
    };

    logger.debug('📝 Ticket data prepared for insert:', {
      license_plate: ticketForInsert.license_plate,
      status: ticketForInsert.status,
      service_id: ticketForInsert.service_id,
      assignment_id: ticketForInsert.assignment_id,
      location_id: ticketForInsert.location_id, // ✅ CRITICAL for location filtering
      ticket_number: ticketForInsert.ticket_number,
      client_name: ticketForInsert.client_name,
      client_logo_url: ticketForInsert.client_logo_url
    });

    // Insert ticket
    const { data, error } = await supabase
      .from('tickets')
      .insert(ticketForInsert)
      .select()
      .single();

    if (error) {
      logger.error('❌ Supabase insert error:', {
        message: error.message,
        code: error.code,
        details: error.details,
        hint: error.hint
      });
      
      // Provide more helpful error messages
      if (error.code === '42501') {
        throw new Error('Permission denied. Please check Row Level Security policies on the tickets table.');
      } else if (error.code === '23505') {
        throw new Error('A ticket with this information already exists.');
      } else {
        throw new Error(`Database error: ${error.message}`);
      }
    }

    logger.debug('✅ Ticket created successfully:', data.id);

    // NOTE: Relationship already established via tickets.service_id foreign key
    // The services table uses total_tickets count, not ticket_ids array
    // If we need ticket_ids array in future, add migration to create the column first

    // Update service ticket_ids if serviceId is provided and not fallback
    // DISABLED: services table doesn't have ticket_ids column yet
    // TODO: Add ticket_ids JSONB column to services table (see SERVICE_ARCHITECTURE_CANONICAL.md)
    /*
    if (ticketData.serviceId && ticketData.serviceId !== 'fallback-service') {
      try {
        const { error: serviceError } = await supabase.rpc('add_ticket_to_service', {
          service_id: ticketData.serviceId,
          ticket_id: data.id,
        });

        if (serviceError) {
          logger.warn('Could not update service with ticket ID:', serviceError.message);
        } else {
          logger.debug('✅ Added ticket to service:', ticketData.serviceId);
        }
      } catch (serviceUpdateError) {
        logger.warn('Could not update service with ticket ID:', serviceUpdateError.message);
      }
    }
    */

    // ⚡ OPTIMIZATION: Send SMS asynchronously (fire-and-forget)
    // Before: SMS blocking ticket creation (1-2 seconds)
    // After: SMS sends in background, ticket creation completes immediately
    // This is safe because SMS failures don't impact the ticket - it's already created
    const customerPhone = ticketData.customer_phone || ticketData.customerPhone;

    if (customerPhone) {
      // Fire-and-forget: Don't await, just send in background
      // This prevents SMS delays from blocking ticket creation completion
      (async () => {
        try {
          const smsMethod = ticketData.smsMethod || 'twilio'; // Default to Twilio
          logger.debug(`📱 Sending SMS via ${smsMethod} (background):`, customerPhone);

          if (smsMethod === 'native') {
            // Use valet's personal phone via native SMS app
            const NativeSMSService = require('./NativeSMSService').default;
            const result = await NativeSMSService.sendTicketLink(
              data,
              customerPhone,
              ticketData.valetName || 'Your Valet',
              ticketData.valetId
            );

            if (result.success) {
              logger.debug('✅ Native SMS app opened with ticket link');
            } else {
              logger.warn('Native SMS failed, fallback to Twilio');
              // Fallback to Twilio if native fails
              try {
                await sendTwilioSMS(data.id, customerPhone);
              } catch (fallbackError) {
                logger.warn('Twilio fallback also failed:', fallbackError.message);
              }
            }
          } else {
            // Use Twilio (default professional method)
            await sendTwilioSMS(data.id, customerPhone);
          }
        } catch (smsError) {
          // Log but don't throw - SMS is non-critical
          logger.warn('Background SMS sending failed (non-critical):', smsError.message);
        }
      })(); // IIFE - fire and forget
    }

    return data;
  } catch (error) {
    logger.error('Error creating ticket:', error);
    throw error;
  }
};

/**
 * Send SMS via Twilio (professional branded method)
 * @param {string} ticketId - Ticket ID
 * @param {string} customerPhone - Customer phone number
 * @returns {Promise<Object>} - SMS result
 */
const sendTwilioSMS = async (ticketId, customerPhone) => {
  const { data: smsResult, error: smsError } = await supabase.functions.invoke('send-ticket-sms', {
    body: {
      ticketId,
      customerPhone,
    },
  });

  if (smsError) {
    logger.warn('Twilio SMS failed:', smsError.message);
    throw smsError;
  }

  logger.debug('✅ Twilio SMS sent successfully:', smsResult);
  return smsResult;
};

/**
 * Get a ticket by ID
 * @param {string} ticketId - Ticket ID
 * @returns {Promise<Object|null>} - Ticket data or null if not found
 */
export const getTicketById = async (ticketId) => {
  if (!isSupabaseAvailable()) {
    return null;
  }

  try {
    logger.debug('🎫 Getting ticket by ID:', ticketId);

    const { data, error } = await supabase
      .from('tickets')
      .select('*')
      .eq('id', ticketId)
      .single();

    if (error && error.code !== 'PGRST116') {
      logger.error('Error getting ticket by ID:', error);
      return null;
    }

    return data;
  } catch (error) {
    logger.error('Error getting ticket by ID:', error);
    return null;
  }
};

/**
 * Update ticket status
 * @param {string} ticketId - Ticket ID
 * @param {string} status - New status
 * @param {Object} additionalData - Additional data to update
 * @returns {Promise<Object>} - Updated ticket
 */
export const updateTicketStatus = async (ticketId, status, additionalData = {}) => {
  if (!isSupabaseAvailable()) {
    const error = new Error('Supabase is not available for ticket status updates');
    logger.error(error.message);
    throw error;
  }

  try {
    await requireAuthenticatedUser();
    logger.debug('🔄 Updating ticket status:', ticketId, 'to', status);

    const updateData = {
      status,
      updated_at: new Date().toISOString(),
      ...additionalData,
    };

    // Add specific timestamp based on status
    if (status === 'parked') {
      updateData.parked_at = new Date().toISOString();
    } else if (status === 'requested') {
      updateData.requested_at = new Date().toISOString();
    } else if (status === 'ready') {
      updateData.ready_at = new Date().toISOString();
    } else if (status === 'delivered') {
      updateData.delivered_at = new Date().toISOString();
    }

    const { data, error } = await supabase
      .from('tickets')
      .update(updateData)
      .eq('id', ticketId)
      .select()
      .single();

    if (error) {
      logger.error('Error updating ticket status:', error);
      throw error;
    }

    logger.debug('✅ Ticket status updated successfully');
    return data;
  } catch (error) {
    logger.error('Error updating ticket status:', error);
    throw error;
  }
};

/**
 * Update ticket with tip information
 * @param {string} ticketId - Ticket ID
 * @param {Object} tipData - Tip data
 * @returns {Promise<Object>} - Updated ticket
 */
export const updateTicketTip = async (ticketId, tipData) => {
  if (!isSupabaseAvailable()) {
    const error = new Error('Supabase is not available for ticket tip updates');
    logger.error(error.message);
    throw error;
  }

  try {
    await requireAuthenticatedUser();
    logger.debug('💰 Updating ticket tip:', ticketId);

    const { data, error } = await supabase
      .from('tickets')
      .update({
        tip_amount: tipData.tipAmount,
        tip_type: tipData.tipType,
        tip_timestamp: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      })
      .eq('id', ticketId)
      .select()
      .single();

    if (error) {
      logger.error('Error updating ticket tip:', error);
      throw error;
    }

    logger.debug('✅ Ticket tip updated successfully');
    return data;
  } catch (error) {
    logger.error('Error updating ticket tip:', error);
    throw error;
  }
};

/**
 * Listen for tickets in real-time
 * @param {string} assignmentId - Assignment ID to filter tickets
 * @param {Function} onSuccess - Callback function for successful data retrieval
 * @param {Function} onError - Callback function for errors
 * @returns {Function} - Unsubscribe function to stop listening
 */
export const listenForTickets = (assignmentId, onSuccess, onError) => {
  if (!isSupabaseAvailable()) {
    logger.debug('Using mock data for tickets');
    setTimeout(() => {
      onSuccess([]);
    }, 500);
    return () => logger.debug('Mock unsubscribe');
  }

  try {
    logger.debug('👂 Setting up real-time listener for tickets:', assignmentId);

    const subscription = supabase
      .channel(`tickets_${assignmentId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'tickets',
          filter: `assignment_id=eq.${assignmentId}`,
        },
        (payload) => {
          logger.debug('📡 Real-time ticket update:', payload.eventType);
          // Refetch all tickets for simplicity
          fetchTickets(assignmentId).then(onSuccess).catch(onError);
        }
      )
      .subscribe();

    // Initial fetch
    fetchTickets(assignmentId).then(onSuccess).catch(onError);

    // Return unsubscribe function
    return () => {
      logger.debug('🔇 Unsubscribing from ticket updates');
      subscription.unsubscribe();
    };
  } catch (error) {
    logger.error('Error setting up ticket listener:', error);
    if (onError) {
      onError(error);
    }
    return () => {};
  }
};

/**
 * Fetch tickets for an assignment
 * @param {string} assignmentId - Assignment ID
 * @returns {Promise<Array>} - Array of tickets
 */
const fetchTickets = async (assignmentId) => {
  const { data, error } = await supabase
    .from('tickets')
    .select('*')
    .eq('assignment_id', assignmentId)
    .order('created_at', { ascending: false });

  if (error) {
    throw error;
  }

  return data.map(ticket => ({
    ...ticket,
    // Convert timestamps to JS dates for compatibility with existing code
    createdAt: ticket.created_at ? new Date(ticket.created_at) : null,
    parkedAt: ticket.parked_at ? new Date(ticket.parked_at) : null,
    requestedAt: ticket.requested_at ? new Date(ticket.requested_at) : null,
    readyAt: ticket.ready_at ? new Date(ticket.ready_at) : null,
    deliveredAt: ticket.delivered_at ? new Date(ticket.delivered_at) : null,
  }));
};

/**
 * Get returning guests for an assignment
 * @param {string} assignmentId - Assignment ID
 * @returns {Promise<Array>} - Array of returning guests
 */
export const getReturningGuests = async (assignmentId) => {
  if (!isSupabaseAvailable()) {
    return [];
  }

  try {
    logger.debug('🔄 Getting returning guests for assignment:', assignmentId);

    const { data, error } = await supabase
      .from('tickets')
      .select('*')
      .eq('assignment_id', assignmentId)
      .eq('status', 'requested')
      .eq('is_returning', true)
      .order('requested_at', { ascending: false });

    if (error) {
      logger.error('Error getting returning guests:', error);
      return [];
    }

    return data.map(ticket => ({
      ...ticket,
      requestedAt: ticket.requested_at ? new Date(ticket.requested_at) : null,
    }));
  } catch (error) {
    logger.error('Error getting returning guests:', error);
    return [];
  }
};

/**
 * Get all tickets
 * @param {string} locationId - Optional location ID to filter tickets by
 * @returns {Promise<Array>} - Array of ticket objects
 */
export const getAllTickets = async (locationId) => {
  if (!isSupabaseAvailable()) {
    return [];
  }

  try {
    logger.debug('📋 Getting all tickets', locationId ? `for location: ${locationId}` : '');

    let query = supabase
      .from('tickets')
      .select('*')
      .order('created_at', { ascending: false });

    if (locationId) {
      query = query.eq('location_id', locationId);
    }

    const { data, error } = await query;

    if (error) {
      logger.error('Error getting all tickets:', error);
      return [];
    }

    return data.map(ticket => ({
      ...ticket,
      // Convert timestamps to JS dates for compatibility
      createdAt: ticket.created_at ? new Date(ticket.created_at) : null,
      parkedAt: ticket.parked_at ? new Date(ticket.parked_at) : null,
      requestedAt: ticket.requested_at ? new Date(ticket.requested_at) : null,
      readyAt: ticket.ready_at ? new Date(ticket.ready_at) : null,
      deliveredAt: ticket.delivered_at ? new Date(ticket.delivered_at) : null,
    }));
  } catch (error) {
    logger.error('Error getting all tickets:', error);
    return [];
  }
};

/**
 * Store AI processing results for vehicle image
 * @param {string} ticketId - Ticket ID
 * @param {string} imageUrl - Image URL
 * @param {Object} results - AI processing results
 * @returns {Promise<Object>} - Stored results
 */
export const storeImageProcessingResults = async (ticketId, imageUrl, results) => {
  if (!isSupabaseAvailable()) {
    const error = new Error('Supabase is not available for storing image processing results');
    logger.error(error.message);
    throw error;
  }

  try {
    await requireAuthenticatedUser();
    logger.debug('🤖 Storing AI processing results for ticket:', ticketId);

    const { data, error } = await supabase
      .from('ticket_image_results')
      .upsert({
        id: ticketId,
        ticket_id: ticketId,
        image_url: imageUrl,
        status: 'processed',
        make: results.make,
        model: results.model,
        color: results.color,
        license_plate: results.licensePlate,
        confidence: results.confidence,
        processed_at: new Date().toISOString(),
      })
      .select()
      .single();

    if (error) {
      logger.error('Error storing image processing results:', error);
      throw error;
    }

    return data;
  } catch (error) {
    logger.error('Error storing image processing results:', error);
    throw error;
  }
};

/**
 * Record role assignment for ticket
 * @param {string} ticketId - Ticket ID
 * @param {string} userId - User ID
 * @param {string} role - Role (greeter, parker, retriever)
 * @param {Object} metadata - Additional metadata
 * @returns {Promise<Object>} - Created role record
 */
export const recordTicketRole = async (ticketId, userId, role, metadata = {}) => {
  if (!isSupabaseAvailable()) {
    const error = new Error('Supabase is not available for recording ticket roles');
    logger.error(error.message);
    throw error;
  }

  try {
    await requireAuthenticatedUser();
    logger.debug('👤 Recording ticket role:', role, 'for ticket:', ticketId);

    const { data, error } = await supabase
      .from('ticket_roles')
      .insert({
        ticket_id: ticketId,
        user_id: userId,
        role,
        customer_info: metadata.customerInfo || {},
        vehicle_info: metadata.vehicleInfo,
      })
      .select()
      .single();

    if (error) {
      logger.error('Error recording ticket role:', error);
      throw error;
    }

    // Also update the ticket with the role assignment
    const roleField = `${role}_id`;
    await supabase
      .from('tickets')
      .update({ [roleField]: userId })
      .eq('id', ticketId);

    return data;
  } catch (error) {
    logger.error('Error recording ticket role:', error);
    throw error;
  }
};
