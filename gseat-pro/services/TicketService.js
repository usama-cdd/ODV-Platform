// Firebase service for customer profiles and license plate lookups
// MIGRATED TO SUPABASE - Now uses SupabaseTicketService for real operations
import {Platform} from 'react-native';
import ImageResizer from 'react-native-image-resizer';
import logger from '../utils/logger/LoggerService.js';
import {supabase} from '../utils/supabase.js';
import {SUPABASE_URL} from '../utils/env';

// Import Supabase ticket service for real operations
import {
  getCurrentUser as supabaseGetCurrentUser,
  createTicket as supabaseCreateTicket,
  getTicketById as supabaseGetTicketById,
  updateTicketStatus as supabaseUpdateTicketStatus,
  updateTicketTip as supabaseUpdateTicketTip,
  listenForTickets as supabaseListenForTickets,
  getReturningGuests as supabaseGetReturningGuests,
  getAllTickets as supabaseGetAllTickets,
  storeImageProcessingResults as supabaseStoreImageProcessingResults,
  isSupabaseAvailable,
  findCustomerByLicensePlate as supabaseFindCustomerByLicensePlate,
  getAssignmentRates as supabaseGetAssignmentRates,
  getServiceRates as supabaseGetServiceRates
} from './SupabaseTicketService.js';

// Import AI Activity Logger for tracking AI actions
import AIActivityLogger from './voice/AIActivityLogger.js';

// Check if Supabase is available (replaces Firebase check)
const isFirebaseAvailable = () => {
  return isSupabaseAvailable();
};

const ACTIVE_ASSIGNMENT_STATUSES = [
  'accepted',
  'in_progress',
  'completed',
  'scheduled',
  'published',
];

const createSupabaseWriteError = (message, error) => {
  const wrappedError = new Error(message);
  wrappedError.code = error?.code || 'SUPABASE_WRITE_FAILED';
  wrappedError.originalError = error;
  return wrappedError;
};

const buildLocationAddress = location => {
  const parts = [
    location?.street_address,
    location?.city,
    location?.state,
    location?.zip_code,
  ].filter(Boolean);
  return parts.join(', ') || null;
};

const normalizeBadgeMatch = value =>
  typeof value === 'string' ? value.trim().toLowerCase() : null;

const rankAssignmentStatus = status => {
  const index = ACTIVE_ASSIGNMENT_STATUSES.indexOf(status || '');
  return index === -1 ? Number.MAX_SAFE_INTEGER : index;
};

const guessContentType = source => {
  if (typeof source !== 'string') {
    return 'image/jpeg';
  }

  const lower = source.toLowerCase();
  if (lower.endsWith('.png')) {
    return 'image/png';
  }
  if (lower.endsWith('.webp')) {
    return 'image/webp';
  }
  if (lower.endsWith('.heic') || lower.endsWith('.heif')) {
    return 'image/heic';
  }
  if (lower.endsWith('.gif')) {
    return 'image/gif';
  }
  return 'image/jpeg';
};

const fetchValetLocationTuples = async valetId => {
  // Check if user is KOT or Council (can see ALL active locations, not just personal)
  // Query consolidated badges table (both valet_id and user_id)

  // Get auth user ID from valet profile
  const { data: valetProfile } = await supabase
    .from('valets')
    .select('auth_user_id')
    .eq('id', valetId)
    .single();

  const authUserId = valetProfile?.auth_user_id;

  const {data: userBadges, error: badgeError} = await supabase
    .from('badge_assignments')
    .select(`
      badge_type,
      assignment_context,
      badge_definitions!inner(
        requirements,
        metadata
      )
    `)
    .or(`valet_id.eq.${valetId}${authUserId ? `,user_id.eq.${authUserId}` : ''}`)
    .eq('is_active', true);

  if (badgeError) {
    logger.error('Error fetching user badges:', badgeError);
  }

  logger.info(`🎫 User badges for valet ${valetId}:`, userBadges);

  const isKOT = userBadges?.some(b => {
    const badgeType = typeof b.badge_type === 'string' ? b.badge_type.toLowerCase() : '';
    const hasKOTType = badgeType.includes('kot') || badgeType.includes('king');

    // Check requirements (permissions) object from badge_definitions
    const requirements = b.badge_definitions?.requirements || {};
    let hasKOTPermission = false;
    if (requirements && typeof requirements === 'object') {
      hasKOTPermission = requirements.kot === '*' ||
                        requirements['locations:all'] === true ||
                        requirements.admin === true;
    }

    return hasKOTType || hasKOTPermission;
  }) || false;

  const isCouncil = userBadges?.some(b => {
    const badgeType = typeof b.badge_type === 'string' ? b.badge_type.toLowerCase() : '';
    const hasCouncilType = badgeType.includes('council') ||
                          badgeType.includes('admin') ||
                          badgeType.includes('gseater') ||
                          badgeType.includes('real_rap') ||
                          badgeType.includes('realrap') ||
                          badgeType === 'gseater' ||
                          badgeType === 'real_rap';

    // Check requirements (permissions) object from badge_definitions
    const requirements = b.badge_definitions?.requirements || {};
    let hasCouncilPermission = false;
    if (requirements && typeof requirements === 'object') {
      hasCouncilPermission = requirements.council?.is_council === true ||
                            requirements['locations:all'] === true ||
                            requirements.admin === true ||
                            requirements.full_access === true;
    }

    // Check metadata for additional badge types (both badge definition and assignment context)
    const badgeDefMetadata = b.badge_definitions?.metadata || {};
    const assignmentContext = b.assignment_context || {};
    const metadataBadgeType = badgeDefMetadata?.badge_type?.toLowerCase() || '';
    const position = assignmentContext?.position?.toLowerCase() || badgeDefMetadata?.position?.toLowerCase() || '';
    const hasMetadataType = metadataBadgeType.includes('council') ||
                           metadataBadgeType.includes('gseater') ||
                           metadataBadgeType.includes('real_rap') ||
                           position.includes('council') ||
                           position.includes('gseater') ||
                           position.includes('real_rap');

    return hasCouncilType || hasCouncilPermission || hasMetadataType;
  }) || false;

  // Calculate active timeframe: last week, this week, next week
  const today = new Date();
  const lastWeekStart = new Date(today);
  lastWeekStart.setDate(today.getDate() - 7); // 7 days ago
  const nextWeekEnd = new Date(today);
  nextWeekEnd.setDate(today.getDate() + 14); // 14 days from now

  const startDate = lastWeekStart.toISOString().split('T')[0];
  const endDate = nextWeekEnd.toISOString().split('T')[0];

  // KOT/Council/GSEATer/Real Rap: See ALL locations that have ANY active assignments (any valet)
  if (isKOT || isCouncil) {
    logger.info(`User ${valetId} has elevated access (${isKOT ? 'KOT' : 'Council/GSEATer/Real Rap'}) - loading all active locations`);

    // Get all assignments in active timeframe (last week, this week, next week)
    const {data: allAssignments, error: assignmentError} = await supabase
      .from('assignments')
      .select('id, client_id, location_id, service_type, product_id, status, date, valet_id')
      .in('status', ACTIVE_ASSIGNMENT_STATUSES)
      .gte('date', startDate)
      .lte('date', endDate);

    if (assignmentError) {
      throw assignmentError;
    }

    // Get client IDs from assignments (assignments link to clients, not locations directly)
    const assignmentRows = (allAssignments || []).filter(a => a?.client_id);
    const clientIds = Array.from(new Set(assignmentRows.map(a => a.client_id).filter(Boolean)));

    if (clientIds.length === 0) {
      logger.info('No active clients found in timeframe for KOT/Council');
      return [];
    }

    // Get ALL locations for these clients (not just primary)
    const {data: locationRows, error: locationError} = await supabase
      .from('locations')
      .select('id, client_id, location_name, street_address, city, state, zip_code, latitude, longitude, attributes, status')
      .in('client_id', clientIds);

    if (locationError) {
      throw locationError;
    }

    // Get clients info
    const {data: clients, error: clientError} = await supabase
      .from('clients')
      .select('id, name, display_name, logo_url, attributes')
      .in('id', clientIds);

    if (clientError) {
      throw clientError;
    }

    const clientMap = new Map((clients || []).map(c => [c.id, c]));
    const assignmentByLocation = new Map();

    for (const assignment of assignmentRows) {
      const existing = assignmentByLocation.get(assignment.location_id);
      if (!existing || rankAssignmentStatus(assignment.status) < rankAssignmentStatus(existing.status)) {
        assignmentByLocation.set(assignment.location_id, assignment);
      }
    }

    return (locationRows || []).map(location => ({
      assignment: assignmentByLocation.get(location.id) || null,
      client: clientMap.get(location.client_id) || null,
      location
    }));
  }

  // Regular valets: only show locations with YOUR active assignments in timeframe
  // Timeframe: last week (for review), this week (current), next week (prep)
  const {data: assignments, error: assignmentError} = await supabase
    .from('assignments')
    .select(
      'id, client_id, location_id, service_type, product_id, status, date, start_time, end_time',
    )
    .eq('valet_id', valetId)
    .in('status', ACTIVE_ASSIGNMENT_STATUSES)
    .gte('date', startDate)
    .lte('date', endDate);

  if (assignmentError) {
    throw assignmentError;
  }

  const assignmentRows = (assignments || []).filter(
    assignment => assignment?.location_id,
  );

  const locationIds = Array.from(
    new Set(assignmentRows.map(item => item.location_id).filter(Boolean)),
  );

  if (locationIds.length === 0) {
    logger.debug(`Regular valet ${valetId} has no active rostered locations`);
    return [];
  }

  const clientIdsFromAssignments = assignmentRows
    .map(item => item.client_id)
    .filter(Boolean);

  const {data: locationRows, error: locationError} = await supabase
    .from('locations')
    .select(
      'id, client_id, location_name, street_address, city, state, zip_code, latitude, longitude, attributes, status',
    )
    .in('id', locationIds);

  if (locationError) {
    throw locationError;
  }

  const clientIdsFromLocations = (locationRows || [])
    .map(location => location?.client_id)
    .filter(Boolean);

  const uniqueClientIds = Array.from(
    new Set([...clientIdsFromAssignments, ...clientIdsFromLocations]),
  );

  let clients = [];
  if (uniqueClientIds.length > 0) {
    const {data: clientRows, error: clientError} = await supabase
      .from('clients')
      .select('id, name, display_name, logo_url, attributes')
      .in('id', uniqueClientIds);

    if (clientError) {
      throw clientError;
    }

    clients = clientRows || [];
  }

  const clientMap = new Map(clients.map(client => [client.id, client]));

  const assignmentByLocation = new Map();
  for (const assignment of assignmentRows) {
    const existing = assignmentByLocation.get(assignment.location_id);
    if (!existing || rankAssignmentStatus(assignment.status) < rankAssignmentStatus(existing.status)) {
      assignmentByLocation.set(assignment.location_id, assignment);
    }
  }

  return (locationRows || []).map(location => {
    const assignment = assignmentByLocation.get(location.id) || null;
    const client = clientMap.get(location.client_id || assignment?.client_id || '') || null;
    return {assignment, client, location};
  });
};

/**
 * Check if current user has a specific badge
 * @param {string} badgeName - The badge to check for
 * @returns {Promise<boolean>} - Whether user has the badge
 */
export const hasValetBadge = async badgeName => {
  try {
    const {
      data: {user},
      error,
    } = await supabaseGetCurrentUser();

    if (error) {
      logger.error('Error retrieving current user for badge check', error);
    }

    if (!user?.id) {
      return false;
    }

    const normalizedTarget = normalizeBadgeMatch(badgeName);
    if (!normalizedTarget) {
      return false;
    }

    const {data: valetBadges, error: badgeError} = await supabase
      .from('valet_badges')
      .select('badge_id, metadata, is_active')
      .eq('valet_id', user.id)
      .eq('is_active', true);

    if (badgeError) {
      logger.error('Error querying valet badges', badgeError);
      return false;
    }

    const badgeMatches = (valetBadges || []).some(record => {
      const direct = normalizeBadgeMatch(record?.badge_id);
      const metaSlug = normalizeBadgeMatch(record?.metadata?.slug);
      const metaType = normalizeBadgeMatch(record?.metadata?.type);
      return [direct, metaSlug, metaType].some(value => value === normalizedTarget);
    });

    if (badgeMatches) {
      return true;
    }

    const {data: userBadges, error: userBadgeError} = await supabase
      .from('badge_assignments')
      .select(`
        badge_type,
        assignment_context,
        badge_definitions!inner(
          metadata
        )
      `)
      .eq('valet_id', user.id)
      .eq('is_active', true);

    if (userBadgeError) {
      logger.debug('badge_assignments lookup failed', userBadgeError);
      return false;
    }

    return (userBadges || []).some(record => {
      const typeMatch = normalizeBadgeMatch(record?.badge_type);

      // Check metadata from both badge definition and assignment context
      const badgeDefMetadata = record?.badge_definitions?.metadata || {};
      const assignmentContext = record?.assignment_context || {};
      const metaSlug = normalizeBadgeMatch(badgeDefMetadata?.slug || assignmentContext?.slug);
      const metaType = normalizeBadgeMatch(badgeDefMetadata?.type || assignmentContext?.type);

      return [typeMatch, metaSlug, metaType].some(value => value === normalizedTarget);
    });
  } catch (error) {
    logger.error('Error checking valet badge:', error);
    return false;
  }
};

/**
 * Find a customer by license plate
 * @param {string} licensePlate - The license plate to search for
 * @returns {Promise<Object|null>} - Customer data or null if not found
 */
export const findCustomerByLicensePlate = async licensePlate => {
  return await supabaseFindCustomerByLicensePlate(licensePlate);
};

/**
 * Get available ticket rates for an assignment
 * @param {string} assignmentId - The assignment ID
 * @returns {Promise<Array>} - Array of available rates
 */
export const getAssignmentRates = async assignmentId => {
  return await supabaseGetAssignmentRates(assignmentId);
};

/**
 * Get available rates for a service
 * @param {string} serviceId - The service ID
 * @returns {Promise<Array>} - Array of available rates
 */
export const getServiceRates = async serviceId => {
  return await supabaseGetServiceRates(serviceId);
};

/**
 * Create a new ticket
 * @param {Object} ticketData - Ticket data
 * @param {Object} context - Execution context (optional)
 * @param {string} context.invokedBy - 'user' | 'ai' | 'system'
 * @param {string} context.agent - AI agent name (e.g., 'opal', 'gseat-voice-agent')
 * @param {number} context.confidence - AI confidence score (0-100)
 * @param {string} context.patternKey - Learning pattern key
 * @param {Array} context.userBadges - User's badges for permissions
 * @returns {Promise<Object>} - Created ticket
 */
export const createTicket = async (ticketData, context = {}) => {
  const {
    invokedBy = 'user',
    agent = null,
    confidence = null,
    patternKey = null,
    userBadges = [],
    startTime = Date.now()
  } = context;

  try {
    // Execute business logic (unchanged)
    const ticket = await supabaseCreateTicket(ticketData);

    // Track AI actions separately
    if (invokedBy === 'ai') {
      await AIActivityLogger.log({
        action: 'create_ticket',
        agent,
        userId: ticketData.valet_id,
        confidence,
        patternKey,
        inferredParams: context.inferredParams || [],
        executionTime: Date.now() - startTime,
        success: true,
        result: { ticketId: ticket.id },
      });
    }

    return ticket;
  } catch (error) {
    // Log AI errors
    if (invokedBy === 'ai') {
      await AIActivityLogger.log({
        action: 'create_ticket',
        agent,
        userId: ticketData.valet_id,
        confidence,
        patternKey,
        success: false,
        result: { error: error.message },
      });
    }

    // Enhanced error logging - show actual database error
    logger.error('❌ Failed to create ticket:', {
      error: error.message,
      code: error.code,
      details: error.details,
      hint: error.hint,
      originalError: error.originalError,
      ticketData: {
        license_plate: ticketData.license_plate,
        service_id: ticketData.service_id,
        assignment_id: ticketData.assignment_id,
        valet_id: ticketData.valetId || ticketData.created_by
      }
    });
    
    // Pass through specific database errors instead of generic message
    if (error.message.includes('Permission denied') || 
        error.message.includes('42501') ||
        error.message.includes('RLS') ||
        error.message.includes('policy')) {
      throw new Error('Permission denied. Database security policy blocking ticket creation. Check RLS policies and user permissions.');
    }
    
    // Pass through the actual error message if it's helpful
    throw createSupabaseWriteError(
      error.message || 'Unable to create ticket. Please sign in and try again.',
      error,
    );
  }
};

/**
 * Get a ticket by ID
 * @param {string} ticketId - Ticket ID
 * @returns {Promise<Object|null>} - Ticket data or null if not found
 */
export const getTicketById = async ticketId => {
  return await supabaseGetTicketById(ticketId);
};

/**
 * Update ticket with tip information
 * @param {string} ticketId - Ticket ID
 * @param {Object} tipData - Tip data
 * @param {Object} context - Execution context (optional)
 * @param {string} context.invokedBy - 'user' | 'ai' | 'system'
 * @param {string} context.agent - AI agent name
 * @param {number} context.confidence - AI confidence score (0-100)
 * @param {string} context.patternKey - Learning pattern key
 * @param {Array} context.userBadges - User's badges for permissions
 * @returns {Promise<Object>} - Updated ticket
 */
export const updateTicketTip = async (ticketId, tipData, context = {}) => {
  const {
    invokedBy = 'user',
    agent = null,
    confidence = null,
    patternKey = null,
    userBadges = [],
    startTime = Date.now()
  } = context;

  try {
    // Execute business logic (unchanged)
    const result = await supabaseUpdateTicketTip(ticketId, tipData);

    // Track AI actions separately
    if (invokedBy === 'ai') {
      await AIActivityLogger.log({
        action: 'update_ticket_tip',
        agent,
        confidence,
        patternKey,
        inferredParams: context.inferredParams || [],
        executionTime: Date.now() - startTime,
        success: true,
        result: { ticketId, tipAmount: tipData.tip_amount },
      });
    }

    return result;
  } catch (error) {
    // Log AI errors
    if (invokedBy === 'ai') {
      await AIActivityLogger.log({
        action: 'update_ticket_tip',
        agent,
        confidence,
        patternKey,
        success: false,
        result: { error: error.message, ticketId },
      });
    }

    logger.error('Failed to update ticket tip:', error);
    throw createSupabaseWriteError(
      'Unable to update tip right now. Please sign in and retry.',
      error,
    );
  }
};

/**
 * Update ticket status
 * @param {string} ticketId - Ticket ID
 * @param {string} status - New status
 * @param {Object} additionalData - Additional data to update (parking info, role tracking, etc.)
 * @param {Object} context - Execution context (optional)
 * @param {string} context.invokedBy - 'user' | 'ai' | 'system'
 * @param {string} context.agent - AI agent name
 * @param {number} context.confidence - AI confidence score (0-100)
 * @param {string} context.patternKey - Learning pattern key
 * @param {Array} context.userBadges - User's badges for permissions
 * @returns {Promise<Object>} - Updated ticket
 */
export const updateTicketStatus = async (
  ticketId,
  status,
  additionalData = {},
  context = {},
) => {
  const {
    invokedBy = 'user',
    agent = null,
    confidence = null,
    patternKey = null,
    userBadges = [],
    startTime = Date.now()
  } = context;

  try {
    // Execute business logic (unchanged)
    const result = await supabaseUpdateTicketStatus(ticketId, status, additionalData);

    // Track AI actions separately
    if (invokedBy === 'ai') {
      await AIActivityLogger.log({
        action: 'update_ticket_status',
        agent,
        confidence,
        patternKey,
        inferredParams: context.inferredParams || [],
        executionTime: Date.now() - startTime,
        success: true,
        result: { ticketId, status },
      });
    }

    return result;
  } catch (error) {
    // Log AI errors
    if (invokedBy === 'ai') {
      await AIActivityLogger.log({
        action: 'update_ticket_status',
        agent,
        confidence,
        patternKey,
        success: false,
        result: { error: error.message, ticketId, status },
      });
    }

    logger.error('Failed to update ticket status:', {
      message: error.message,
      code: error.code,
      ticketId,
      status,
      stack: error.stack
    });
    
    // If the error already has a helpful message, pass it through
    // Otherwise, use a generic message
    if (error.message && (
      error.message.includes('Permission denied') ||
      error.message.includes('Ticket not found') ||
      error.message.includes('Authentication required') ||
      error.message.includes('log out and log back in') ||
      error.message.includes('Failed to update status')
    )) {
      // Pass through the specific error message from SupabaseTicketService
      throw error;
    }
    
    // For other errors, wrap with generic message but preserve original message
    const errorMessage = error.message || 'Unable to update ticket status. Please sign in and try again.';
    throw createSupabaseWriteError(errorMessage, error);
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
  return supabaseListenForTickets(assignmentId, onSuccess, onError);
};

/**
 * Get returning guests for an assignment
 * @param {string} assignmentId - Assignment ID
 * @returns {Promise<Array>} - Array of returning guests
 */
export const getReturningGuests = async assignmentId => {
  return await supabaseGetReturningGuests(assignmentId);
};

/**
 * Get available locations for the user to switch between
 * @returns {Promise<Array>} - Array of location objects
 */
export const getAvailableLocations = async () => {
  // Check if Firebase is available
  if (!isFirebaseAvailable()) {
    logger.debug('Using mock data for locations');
    return Promise.resolve([
      {
        id: 'bellagio-main',
        name: 'Main Entrance',
        address: '3600 S Las Vegas Blvd, Las Vegas, NV 89109',
        coordinates: {latitude: 36.1123, longitude: -115.1764},
        clientId: 'bellagio',
        clientName: 'Bellagio',
        logoUrl:
          'https://upload.wikimedia.org/wikipedia/en/thumb/b/b6/Bellagio_logo.svg/320px-Bellagio_logo.svg.png',
        rosterRole: 'Lead Valet',
      },
      {
        id: 'aria-valet',
        name: 'Valet Entrance',
        address: '3730 S Las Vegas Blvd, Las Vegas, NV 89158',
        coordinates: {latitude: 36.1072, longitude: -115.1762},
        clientId: 'aria',
        clientName: 'Aria Resort & Casino',
        logoUrl:
          'https://upload.wikimedia.org/wikipedia/en/thumb/f/f3/Aria_Resort_%26_Casino_logo.svg/320px-Aria_Resort_%26_Casino_logo.svg.png',
        rosterRole: 'Valet',
      },
      {
        id: 'mgm-grand-north',
        name: 'North Entrance',
        address: '3799 S Las Vegas Blvd, Las Vegas, NV 89109',
        coordinates: {latitude: 36.1026, longitude: -115.1703},
        clientId: 'mgm-grand',
        clientName: 'MGM Grand',
        logoUrl:
          'https://upload.wikimedia.org/wikipedia/commons/thumb/8/80/MGM_Grand_Las_Vegas_logo.svg/320px-MGM_Grand_Las_Vegas_logo.svg.png',
        rosterRole: 'Valet',
      },
      {
        id: 'wynn-main',
        name: 'Main Entrance',
        address: '3131 S Las Vegas Blvd, Las Vegas, NV 89109',
        coordinates: {latitude: 36.1291, longitude: -115.1667},
        clientId: 'wynn',
        clientName: 'Wynn Las Vegas',
        logoUrl:
          'https://upload.wikimedia.org/wikipedia/commons/thumb/8/8e/Wynn_Resorts_Logo.svg/320px-Wynn_Resorts_Logo.svg.png',
        rosterRole: 'Valet Captain',
      },
      {
        id: 'venetian-main',
        name: 'Main Entrance',
        address: '3355 S Las Vegas Blvd, Las Vegas, NV 89109',
        coordinates: {latitude: 36.1211, longitude: -115.1697},
        clientId: 'venetian',
        clientName: 'The Venetian',
        logoUrl:
          'https://upload.wikimedia.org/wikipedia/commons/thumb/9/9d/Venetian_Las_Vegas_logo.svg/320px-Venetian_Las_Vegas_logo.svg.png',
        rosterRole: 'Valet',
      },
    ]);
  }

  try {
    const {
      data: {user},
      error,
    } = await supabaseGetCurrentUser();

    if (error) {
      logger.error('Error retrieving current user for locations', error);
    }

    const valetId = user?.id; // Use auth user ID directly
    if (!valetId) {
      logger.debug('No authenticated user found');
      return [];
    }

    const tuples = await fetchValetLocationTuples(valetId);

    if (!tuples.length) {
      logger.debug('No roster locations found for valet', {valetId});
      return [];
    }

    const unique = new Map();

    for (const {assignment, client, location} of tuples) {
      if (!location?.id) {
        continue;
      }

      if (!unique.has(location.id)) {
        const latitude =
          typeof location.latitude === 'number'
            ? location.latitude
            : location.latitude
            ? Number(location.latitude)
            : null;
        const longitude =
          typeof location.longitude === 'number'
            ? location.longitude
            : location.longitude
            ? Number(location.longitude)
            : null;

        unique.set(location.id, {
          id: location.id,
          name: location.location_name || 'Unknown Location',
          address: buildLocationAddress(location) || 'Address unavailable',
          coordinates:
            latitude != null && !Number.isNaN(latitude) &&
            longitude != null && !Number.isNaN(longitude)
              ? {latitude, longitude}
              : null,
          clientId: location.client_id || assignment?.client_id || null,
          clientName:
            client?.display_name ||
            client?.name ||
            assignment?.client_id ||
            'Unknown Client',
          logoUrl:
            client?.logo_url ||
            client?.logo ||
            client?.attributes?.logoUrl ||
            client?.attributes?.logoUrl ||
            client?.attributes?.logo_url ||
            null,
          rosterRole:
            assignment?.service_type || assignment?.product_id || 'Valet',
          assignmentId: assignment?.id || null,
          status: assignment?.status || location.status || null,
        });
      }
    }

    const response = Array.from(unique.values()).sort((a, b) => {
      const nameA = (a.clientName || '').toLowerCase();
      const nameB = (b.clientName || '').toLowerCase();
      if (nameA === nameB) {
        return (a.name || '').localeCompare(b.name || '');
      }
      return nameA.localeCompare(nameB);
    });

    logger.debug('Loaded valet locations from Supabase', {
      valetId,
      count: response.length,
    });

    return response;
  } catch (error) {
    logger.error('Error getting available locations:', error);
    return [];
  }
};

/**
 * Get all tickets
 * @param {string} locationId - Optional location ID to filter tickets by
 * @returns {Promise<Array>} - Array of ticket objects
 */
export const getAllTickets = async locationId => {
  return await supabaseGetAllTickets(locationId);
};

/**
 * Get mock tickets for development and testing
 * @param {string} locationId - Location ID to filter tickets by
 * @returns {Promise<Array>} - Array of ticket objects
 */
export const getMockTickets = locationId => {
  const allTickets = [
    // Bellagio Main Entrance Tickets
    {
      id: 'ticket1',
      status: 'created',
      licensePlate: 'ABC123',
      customerName: 'John Smith',
      vehicleMake: 'BMW',
      vehicleModel: 'X5',
      vehicleColor: 'Black',
      createdAt: new Date(Date.now() - 30 * 60 * 1000), // 30 minutes ago
      parkingLocation: 'Bellagio Main Entrance',
      locationId: 'bellagio-main',
      isReturning: false,
    },
    {
      id: 'ticket2',
      status: 'parked',
      licensePlate: 'DEF456',
      customerName: 'Jane Doe',
      vehicleMake: 'Mercedes',
      vehicleModel: 'E-Class',
      vehicleColor: 'Silver',
      createdAt: new Date(Date.now() - 60 * 60 * 1000), // 1 hour ago
      parkedAt: new Date(Date.now() - 55 * 60 * 1000), // 55 minutes ago
      parkingLocation: 'Bellagio Main Entrance',
      locationId: 'bellagio-main',
      isReturning: false,
    },
    {
      id: 'ticket3',
      status: 'requested',
      licensePlate: 'GHI789',
      customerName: 'Robert Johnson',
      vehicleMake: 'Audi',
      vehicleModel: 'Q5',
      vehicleColor: 'White',
      createdAt: new Date(Date.now() - 90 * 60 * 1000), // 1.5 hours ago
      parkedAt: new Date(Date.now() - 85 * 60 * 1000), // 1.42 hours ago
      requestedAt: new Date(Date.now() - 5 * 60 * 1000), // 5 minutes ago
      parkingLocation: 'Bellagio Main Entrance',
      locationId: 'bellagio-main',
      isReturning: true,
    },
    {
      id: 'ticket4',
      status: 'ready',
      licensePlate: 'JKL012',
      customerName: 'Sarah Williams',
      vehicleMake: 'Lexus',
      vehicleModel: 'RX',
      vehicleColor: 'Blue',
      createdAt: new Date(Date.now() - 120 * 60 * 1000), // 2 hours ago
      parkedAt: new Date(Date.now() - 115 * 60 * 1000), // 1.92 hours ago
      requestedAt: new Date(Date.now() - 15 * 60 * 1000), // 15 minutes ago
      readyAt: new Date(Date.now() - 5 * 60 * 1000), // 5 minutes ago
      parkingLocation: 'Bellagio Main Entrance',
      locationId: 'bellagio-main',
      isReturning: false,
    },

    // Aria Valet Entrance Tickets
    {
      id: 'ticket5',
      status: 'created',
      licensePlate: 'MNO345',
      customerName: 'Michael Brown',
      vehicleMake: 'Porsche',
      vehicleModel: '911',
      vehicleColor: 'Red',
      createdAt: new Date(Date.now() - 20 * 60 * 1000), // 20 minutes ago
      parkingLocation: 'Aria Valet Entrance',
      locationId: 'aria-valet',
      isReturning: false,
    },
    {
      id: 'ticket6',
      status: 'parked',
      licensePlate: 'PQR678',
      customerName: 'Emily Davis',
      vehicleMake: 'Tesla',
      vehicleModel: 'Model S',
      vehicleColor: 'Black',
      createdAt: new Date(Date.now() - 70 * 60 * 1000), // 1.17 hours ago
      parkedAt: new Date(Date.now() - 65 * 60 * 1000), // 1.08 hours ago
      parkingLocation: 'Aria Valet Entrance',
      locationId: 'aria-valet',
      isReturning: false,
    },
    {
      id: 'ticket7',
      status: 'requested',
      licensePlate: 'STU901',
      customerName: 'David Wilson',
      vehicleMake: 'Range Rover',
      vehicleModel: 'Sport',
      vehicleColor: 'Green',
      createdAt: new Date(Date.now() - 100 * 60 * 1000), // 1.67 hours ago
      parkedAt: new Date(Date.now() - 95 * 60 * 1000), // 1.58 hours ago
      requestedAt: new Date(Date.now() - 3 * 60 * 1000), // 3 minutes ago
      parkingLocation: 'Aria Valet Entrance',
      locationId: 'aria-valet',
      isReturning: true,
    },

    // MGM Grand North Entrance Tickets
    {
      id: 'ticket8',
      status: 'created',
      licensePlate: 'VWX234',
      customerName: 'Jennifer Taylor',
      vehicleMake: 'Cadillac',
      vehicleModel: 'Escalade',
      vehicleColor: 'White',
      createdAt: new Date(Date.now() - 15 * 60 * 1000), // 15 minutes ago
      parkingLocation: 'MGM Grand North Entrance',
      locationId: 'mgm-grand-north',
      isReturning: false,
    },
    {
      id: 'ticket9',
      status: 'parked',
      licensePlate: 'YZA567',
      customerName: 'Christopher Lee',
      vehicleMake: 'Jaguar',
      vehicleModel: 'F-Type',
      vehicleColor: 'Silver',
      createdAt: new Date(Date.now() - 80 * 60 * 1000), // 1.33 hours ago
      parkedAt: new Date(Date.now() - 75 * 60 * 1000), // 1.25 hours ago
      parkingLocation: 'MGM Grand North Entrance',
      locationId: 'mgm-grand-north',
      isReturning: false,
    },
    {
      id: 'ticket10',
      status: 'ready',
      licensePlate: 'BCD890',
      customerName: 'Amanda Martinez',
      vehicleMake: 'Maserati',
      vehicleModel: 'Ghibli',
      vehicleColor: 'Blue',
      createdAt: new Date(Date.now() - 110 * 60 * 1000), // 1.83 hours ago
      parkedAt: new Date(Date.now() - 105 * 60 * 1000), // 1.75 hours ago
      requestedAt: new Date(Date.now() - 20 * 60 * 1000), // 20 minutes ago
      readyAt: new Date(Date.now() - 10 * 60 * 1000), // 10 minutes ago
      parkingLocation: 'MGM Grand North Entrance',
      locationId: 'mgm-grand-north',
      isReturning: true,
    },

    // Wynn Main Entrance Tickets
    {
      id: 'ticket11',
      status: 'created',
      licensePlate: 'EFG123',
      customerName: 'Daniel Thompson',
      vehicleMake: 'Bentley',
      vehicleModel: 'Continental GT',
      vehicleColor: 'Black',
      createdAt: new Date(Date.now() - 25 * 60 * 1000), // 25 minutes ago
      parkingLocation: 'Wynn Main Entrance',
      locationId: 'wynn-main',
      isReturning: false,
    },
    {
      id: 'ticket12',
      status: 'parked',
      licensePlate: 'HIJ456',
      customerName: 'Olivia Garcia',
      vehicleMake: 'Lamborghini',
      vehicleModel: 'Urus',
      vehicleColor: 'Yellow',
      createdAt: new Date(Date.now() - 65 * 60 * 1000), // 1.08 hours ago
      parkedAt: new Date(Date.now() - 60 * 60 * 1000), // 1 hour ago
      parkingLocation: 'Wynn Main Entrance',
      locationId: 'wynn-main',
      isReturning: false,
    },
    {
      id: 'ticket13',
      status: 'requested',
      licensePlate: 'KLM789',
      customerName: 'James Anderson',
      vehicleMake: 'Ferrari',
      vehicleModel: '488',
      vehicleColor: 'Red',
      createdAt: new Date(Date.now() - 95 * 60 * 1000), // 1.58 hours ago
      parkedAt: new Date(Date.now() - 90 * 60 * 1000), // 1.5 hours ago
      requestedAt: new Date(Date.now() - 2 * 60 * 1000), // 2 minutes ago
      parkingLocation: 'Wynn Main Entrance',
      locationId: 'wynn-main',
      isReturning: true,
    },

    // Venetian Main Entrance Tickets
    {
      id: 'ticket14',
      status: 'created',
      licensePlate: 'NOP012',
      customerName: 'Sophia Rodriguez',
      vehicleMake: 'Rolls-Royce',
      vehicleModel: 'Ghost',
      vehicleColor: 'White',
      createdAt: new Date(Date.now() - 35 * 60 * 1000), // 35 minutes ago
      parkingLocation: 'Venetian Main Entrance',
      locationId: 'venetian-main',
      isReturning: false,
    },
    {
      id: 'ticket15',
      status: 'parked',
      licensePlate: 'QRS345',
      customerName: 'William Clark',
      vehicleMake: 'Aston Martin',
      vehicleModel: 'DB11',
      vehicleColor: 'Gray',
      createdAt: new Date(Date.now() - 75 * 60 * 1000), // 1.25 hours ago
      parkedAt: new Date(Date.now() - 70 * 60 * 1000), // 1.17 hours ago
      parkingLocation: 'Venetian Main Entrance',
      locationId: 'venetian-main',
      isReturning: false,
    },
  ];

  // If locationId is provided, filter tickets by location
  if (locationId) {
    return Promise.resolve(
      allTickets.filter(ticket => ticket.locationId === locationId),
    );
  }

  // Otherwise return all tickets
  return Promise.resolve(allTickets);
};

/**
 * Get user roster information
 * @param {string} userId - User ID
 * @returns {Promise<Array>} - Array of roster objects
 */
export const getUserRoster = async userId => {
  // Check if Firebase is available
  if (!isFirebaseAvailable()) {
    logger.debug('Using mock data for user roster');
    return Promise.resolve([
      {
        id: 'roster1',
        userId: userId,
        clientId: 'bellagio',
        locationId: 'bellagio-main',
        role: 'Lead Valet',
        status: 'active',
        clientName: 'Bellagio',
        locationName: 'Main Entrance',
        clientLogo:
          'https://upload.wikimedia.org/wikipedia/en/6/66/Bellagio_logo.svg',
        coordinates: {latitude: 36.1129, longitude: -115.1765},
      },
      {
        id: 'roster2',
        userId: userId,
        clientId: 'aria',
        locationId: 'aria-valet',
        role: 'Valet',
        status: 'active',
        clientName: 'Aria Resort & Casino',
        locationName: 'Valet Entrance',
        clientLogo:
          'https://upload.wikimedia.org/wikipedia/commons/thumb/d/d9/Aria_hotel_logo.svg/1200px-Aria_hotel_logo.svg.png',
        coordinates: {latitude: 36.1072, longitude: -115.1762},
      },
      {
        id: 'roster3',
        userId: userId,
        clientId: 'mgm-grand',
        locationId: 'mgm-grand-north',
        role: 'Valet',
        status: 'active',
        clientName: 'MGM Grand',
        locationName: 'North Entrance',
        clientLogo:
          'https://upload.wikimedia.org/wikipedia/commons/thumb/6/6d/MGM_Grand_Las_Vegas_logo.svg/1200px-MGM_Grand_Las_Vegas_logo.svg.png',
        coordinates: {latitude: 36.1026, longitude: -115.1703},
      },
      {
        id: 'roster4',
        userId: userId,
        clientId: 'wynn',
        locationId: 'wynn-main',
        role: 'Valet Captain',
        status: 'active',
        clientName: 'Wynn Las Vegas',
        locationName: 'Main Entrance',
        clientLogo:
          'https://upload.wikimedia.org/wikipedia/commons/thumb/a/a1/Wynn_Resorts_logo.svg/1200px-Wynn_Resorts_logo.svg.png',
        coordinates: {latitude: 36.1275, longitude: -115.1664},
      },
      {
        id: 'roster5',
        userId: userId,
        clientId: 'venetian',
        locationId: 'venetian-main',
        role: 'Valet',
        status: 'active',
        clientName: 'The Venetian',
        locationName: 'Main Entrance',
        clientLogo:
          'https://upload.wikimedia.org/wikipedia/commons/thumb/4/4f/The_Venetian_Las_Vegas_logo.svg/1200px-The_Venetian_Las_Vegas_logo.svg.png',
        coordinates: {latitude: 36.1211, longitude: -115.1697},
      },
    ]);
  }

  try {
    let effectiveUserId = userId;
    if (!effectiveUserId) {
      const {
        data: {user},
        error,
      } = await supabaseGetCurrentUser();

      if (error) {
        logger.error('Error getting current user for roster lookup', error);
      }

      effectiveUserId = user?.id || null;
    }

    if (!effectiveUserId) {
      logger.warn('No authenticated user available for roster lookup');
      return [];
    }

    const tuples = await fetchValetLocationTuples(effectiveUserId);

    if (!tuples.length) {
      logger.debug('No active roster assignments found for valet', {
        valetId: effectiveUserId,
      });
      return [];
    }

    const rosterByLocation = new Map();

    for (const {assignment, client, location} of tuples) {
      if (!location?.id) {
        continue;
      }

      if (!rosterByLocation.has(location.id)) {
        const latitude =
          typeof location.latitude === 'number'
            ? location.latitude
            : location.latitude
            ? Number(location.latitude)
            : null;
        const longitude =
          typeof location.longitude === 'number'
            ? location.longitude
            : location.longitude
            ? Number(location.longitude)
            : null;

        rosterByLocation.set(location.id, {
          id: `${effectiveUserId}-${location.id}`,
          userId: effectiveUserId,
          clientId: location.client_id || assignment?.client_id || null,
          locationId: location.id,
          role: assignment?.service_type || assignment?.product_id || 'Valet',
          status:
            assignment?.status ||
            (location.status === 'active' ? 'active' : location.status) ||
            'active',
          clientName:
            client?.display_name || client?.name || 'Unknown Client',
          locationName: location.location_name || 'Unknown Location',
          clientLogo:
            client?.logo_url ||
            client?.logo ||
            client?.attributes?.logoUrl ||
            client?.attributes?.logo_url ||
            null,
          coordinates:
            latitude != null && !Number.isNaN(latitude) &&
            longitude != null && !Number.isNaN(longitude)
              ? {latitude, longitude}
              : null,
          assignmentId: assignment?.id || null,
          assignmentStatus: assignment?.status || null,
          assignmentDate: assignment?.date || null,
          assignmentStartTime: assignment?.start_time || null,
          assignmentEndTime: assignment?.end_time || null,
        });
      }
    }

    return Array.from(rosterByLocation.values()).sort((a, b) => {
      const nameA = (a.clientName || '').toLowerCase();
      const nameB = (b.clientName || '').toLowerCase();
      if (nameA === nameB) {
        return (a.locationName || '').localeCompare(b.locationName || '');
      }
      return nameA.localeCompare(nameB);
    });
  } catch (error) {
    logger.error('Error getting user roster:', error);
    return [];
  }
};

/**
 * Resize image before upload to reduce memory footprint
 * AI analysis uses full resolution, but storage only needs display-appropriate size
 * 4000x3000 → 400x300 reduces 50MB decode → ~100-200KB file
 * @param {string} uri - Original image URI (file:// path)
 * @returns {Promise<string>} - Resized image URI
 */
const resizeImageBeforeUpload = async (uri) => {
  if (!uri) {
    return uri;
  }

  try {
    logger.debug('📸 Starting image resize for upload');

    const resizedUri = await ImageResizer.createResizedImage(
      uri,
      400, // width
      300, // height
      'JPEG',
      80, // quality (80% to balance file size and visual quality)
      0, // rotation
      null, // outputPath (uses temp directory)
      false, // keepAspectRatio
    );

    logger.debug(`✅ Image resized successfully: ${resizedUri.uri}`);
    return resizedUri.uri;
  } catch (error) {
    logger.warn(`⚠️ Image resize failed, uploading original: ${error.message}`);
    // Fallback to original URI if resize fails
    return uri;
  }
};

/**
 * Upload an image to Supabase Storage (React Native compatible)
 * @param {string} uri - Local image URI (file:// path)
 * @param {string} path - Storage path (bucket/folder/filename)
 * @returns {Promise<string>} - Public URL of uploaded image
 */
export const uploadImage = async (uri, path) => {
  // Check if Supabase is available
  if (!isFirebaseAvailable()) {
    logger.debug('Using mock data for image upload');
    return Promise.resolve('https://example.com/mock-image.jpg');
  }

  try {
    if (!path) {
      throw new Error('Storage path is required for image upload');
    }

    const [bucketCandidate, ...restPath] = path.split('/');
    const bucket = bucketCandidate || 'uploads';
    const objectPath = restPath.length
      ? restPath.join('/')
      : `${Date.now()}_${Math.random().toString(36).slice(2)}.jpg`;

    // Resize image before upload to reduce memory footprint
    // AI analysis already used full resolution - storage only needs display size
    const resizedUri = await resizeImageBeforeUpload(uri);

    // React Native: Use FormData for file uploads
    // IMPORTANT: Android needs the file:// prefix
    const fileName = uri.split('/').pop() || `photo_${Date.now()}.jpg`;
    const fileType = guessContentType(resizedUri);

    // Create FormData for multipart upload with resized image
    const formData = new FormData();
    formData.append('file', {
      uri: resizedUri, // Use resized URI to reduce memory footprint
      name: fileName,
      type: fileType,
    });

    logger.debug(`📤 Uploading resized file: ${fileName}, type: ${fileType}, resized: ${resizedUri !== uri}`);

    // Get auth session for upload
    const {data: {session}} = await supabase.auth.getSession();
    if (!session?.access_token) {
      throw new Error('No authentication session found');
    }

    // Upload using Supabase Storage REST API directly (FormData compatible)
    const uploadUrl = `${SUPABASE_URL}/storage/v1/object/${bucket}/${objectPath}`;
    logger.debug(`📤 Uploading to: ${uploadUrl}`);

    logger.debug(`📤 Starting fetch request to: ${uploadUrl}`);
    const uploadResponse = await fetch(uploadUrl, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${session.access_token}`,
        // Don't set Content-Type - FormData will set it with boundary
      },
      body: formData,
    });

    logger.debug(`📤 Upload response status: ${uploadResponse.status}`);

    if (!uploadResponse.ok) {
      const errorText = await uploadResponse.text();
      logger.error('Upload failed:', {status: uploadResponse.status, error: errorText});
      throw new Error(`Upload failed: ${uploadResponse.status} ${uploadResponse.statusText}`);
    }

    // Get public URL
    const {data: publicUrlData} = supabase.storage
      .from(bucket)
      .getPublicUrl(objectPath);

    logger.debug(`✅ Image uploaded successfully: ${publicUrlData?.publicUrl}`);
    return publicUrlData?.publicUrl || null;
  } catch (error) {
    logger.error('Error uploading image:', error);
    throw error;
  }
};

/**
 * Create a new ticket with offline queue support
 * @param {Object} ticketData - Ticket data
 * @returns {Promise<Object>} - Created ticket or queue info
 */
export const createTicketWithQueue = async ticketData => {
  // Check if Firebase is available
  if (!isFirebaseAvailable()) {
    logger.debug('Using mock data for ticket creation');
    const mockTicket = {
      id: `ticket_${Date.now()}`,
      ...ticketData,
      createdAt: new Date(),
      status: 'intake',
    };
    return Promise.resolve(mockTicket);
  }

  try {
    const createdTicket = await createTicket({
      ...ticketData,
      status: ticketData?.status || 'intake',
    });

    logger.debug('✅ Ticket created via Supabase', {
      ticketId: createdTicket?.id || createdTicket?.ticket_number,
    });

    return createdTicket;
  } catch (error) {
    logger.debug('📤 Queuing ticket creation (offline)');

    // Generate offline ID
    const offlineId = `offline_${Date.now()}_${Math.random()
      .toString(36)
      .substr(2, 9)}`;

    // Add to queue for later sync
    // Note: QueueSyncEngine import removed to fix circular dependency
    // TODO: Implement offline queue handling differently
    logger.debug('📤 Offline mode: Would queue ticket creation', {
      action: 'create',
      payload: {
        ...ticketData,
        status: 'intake',
        offlineCreated: true,
      },
    });

    // Return offline ticket immediately for UI
    return {
      id: offlineId,
      ...ticketData,
      status: 'intake',
      createdAt: new Date(),
      isOffline: true,
    };
  }
};

/**
 * Upload ticket image with queue support
 * @param {string} ticketId - Ticket ID
 * @param {string} imagePath - Local image path
 * @param {string} imageType - Type (front, rear, damage)
 * @returns {Promise<Object>} - Upload result
 */
export const uploadTicketImage = async (ticketId, imagePath, imageType) => {
  // Check if Firebase is available
  if (!isFirebaseAvailable()) {
    logger.debug('Using mock data for image upload');
    return Promise.resolve({
      url: 'https://example.com/mock-image.jpg',
      path: `mock/images/${ticketId}_${imageType}.jpg`,
    });
  }

  try {
    // Try direct upload first
    const storagePath = `tickets/${ticketId}/${imageType}_${Date.now()}.jpg`;
    const downloadURL = await uploadImage(imagePath, storagePath);

    logger.debug(`✅ Image uploaded: ${downloadURL}`);
    return {
      url: downloadURL,
      path: storagePath,
    };
  } catch (error) {
    logger.debug('📤 Queuing image upload (offline)');

    // Add to media queue
    // Note: QueueSyncEngine import removed to fix circular dependency
    // TODO: Implement offline queue handling differently
    logger.debug('📤 Offline mode: Would queue image upload', {
      ticketId,
      imagePath,
      imageType,
    });

    // Return local path for immediate UI use
    return {
      url: imagePath, // Local path for now
      path: `queued/tickets/${ticketId}/${imageType}.jpg`,
      isOffline: true,
    };
  }
};

/**
 * Process a vehicle image to extract make, model, color, and license plate
 * @param {string} imageUri - Local image URI or remote URL
 * @param {string} ticketId - Ticket ID for storing results
 * @returns {Promise<Object>} - Vehicle details (make, model, color, licensePlate)
 */
export const processVehicleImage = async (imageUri, ticketId) => {
  // Check if Supabase is available
  if (!isFirebaseAvailable()) {
    logger.debug('Using mock data for vehicle image processing');
    // Return mock vehicle data
    return Promise.resolve({
      make: 'Toyota',
      model: 'Camry',
      color: 'Silver',
      licensePlate: 'ABC123',
      confidence: 0.95,
    });
  }

  try {
    // Use EnhancedCameraVisionService for AI-powered vehicle detection
    const EnhancedCameraVisionService = require('./EnhancedCameraVisionService').default;

    logger.info('🤖 Processing vehicle image with AI:', {imageUri, ticketId});

    // Analyze the vehicle image using Plate Recognizer + OpenAI fallback
    const result = await EnhancedCameraVisionService.analyzeVehicleFromUri(imageUri);

    if (result.success && result.analysis) {
      const vehicleData = {
        make: result.analysis.make || '',
        model: result.analysis.model || '',
        color: result.analysis.color || '',
        licensePlate: result.analysis.licensePlate || '',
        confidence: result.analysis.confidence || 0.85,
      };

      logger.info('✅ Vehicle detected:', vehicleData);

      // Store the processing results
      await supabaseStoreImageProcessingResults(ticketId, imageUri, vehicleData);

      return vehicleData;
    } else {
      // AI detection failed, return empty data for manual entry
      logger.warn('⚠️ AI detection failed, returning empty data for manual entry');
      return {
        make: '',
        model: '',
        color: '',
        licensePlate: '',
        confidence: 0,
      };
    }
  } catch (error) {
    logger.error('Error processing vehicle image:', error);

    // Return empty data rather than throwing
    return {
      make: '',
      model: '',
      color: '',
      licensePlate: '',
      confidence: 0,
      error: error.message,
    };
  }
};

// Export default object for convenience
export default {
  findCustomerByLicensePlate,
  getAssignmentRates,
  getServiceRates,
  createTicket,
  createTicketWithQueue,
  getTicketById,
  updateTicketTip,
  updateTicketStatus,
  listenForTickets,
  getReturningGuests,
  getAllTickets,
  uploadImage,
  uploadTicketImage,
  processVehicleImage,
};
