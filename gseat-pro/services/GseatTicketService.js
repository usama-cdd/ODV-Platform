/**
 * GseatTicketService - Digital Valet Ticket (DVT) Management
 *
 * Handles all operations for GSEATer tickets (digital valet tickets).
 * These are the tickets valets create when parking customer vehicles.
 *
 * Ticket Lifecycle:
 * 1. created/received (Intake) - Customer arrives, ticket created
 * 2. parked - Vehicle is parked in lot
 * 3. requested - Customer requests vehicle
 * 4. retrieving - Valet is pulling the vehicle
 * 5. ready - Vehicle is at valet stand, keys pulled
 * 6. delivered - Vehicle handed to customer
 */

import {supabase} from '../utils/supabase';
import logger from '../utils/logger/LoggerService.js';

class GseatTicketService {
  /**
   * Get tickets for a specific location
   * @param {string} locationId - Location ID to filter tickets (REQUIRED)
   * @param {object} options - Query options
   * @param {string} options.assignmentId - Optional assignment ID to filter
   * @param {number} options.limit - Maximum tickets to return (default: 100)
   * @param {string} options.status - Filter by status (optional)
   * @param {string} options.valetId - Filter by valet (optional)
   * @returns {Promise<Array>} - Array of ticket objects
   */
  static async getTickets(locationId, options = {}) {
    try {
      const {
        assignmentId = null,
        limit = 100,
        status = null,
        valetId = null,
      } = options;

      if (!locationId || locationId === 'undefined' || locationId === 'null') {
        logger.error('[GseatTicketService] locationId is required but got:', locationId);
        logger.error('[GseatTicketService] This will prevent loading orphaned tickets with NULL location_id');
        return [];
      }

      logger.info(`[GseatTicketService] ✅ Loading tickets for location ${locationId}`, options);

      // Build query - ALWAYS filter by location
      // Include stand/client information for consortium locations
      // Include expected retrieval time for color-coded waiting timers
      // Include retriever valet info for glowing borders and banners
      // Include ready_marker valet info for accountability
      let query = supabase
        .from('tickets')
        .select(`
          *,
          stand:actual_client_id (
            id,
            name,
            display_name
          ),
          location:location_id (
            expected_retrieval_time_minutes
          ),
          retriever:retrieving_by (
            id,
            display_name,
            name,
            first_name,
            last_name
          ),
          ready_marker:marked_ready_by (
            id,
            display_name,
            name,
            first_name,
            last_name
          )
        `)
        .eq('location_id', locationId) // This MUST match - never shows NULL location_ids
        .order('created_at', {ascending: false})
        .limit(limit);

      // Optional filters
      // Note: assignment_id filter removed - tickets belong to services, not assignments

      if (status) {
        query = query.eq('status', status);
      }

      if (valetId) {
        query = query.eq('parked_by', valetId);
      }

      const {data: tickets, error} = await query;

      if (error) {
        logger.error('[GseatTicketService] Error fetching tickets:', error);
        return [];
      }

      logger.debug(`[GseatTicketService] Loaded ${tickets?.length || 0} tickets`);

      // Transform to match expected format
      return tickets.map(ticket => ({
        ...ticket,
        // Legacy compatibility fields
        createdAt: ticket.created_at,
        displayStatus: ticket.status,
        ticketNumber: ticket.ticket_number || ticket.id?.slice(-6),
        // Flatten location data for easy access
        expected_retrieval_time_minutes: ticket.location?.expected_retrieval_time_minutes || 5,
        bricksOSData: {
          source: 'supabase',
          ticketId: ticket.id,
        },
      }));
    } catch (error) {
      logger.error('[GseatTicketService] Error in getTickets:', error);
      return [];
    }
  }

  /**
   * Create a new ticket
   * @param {object} ticketData - Ticket data
   * @returns {Promise<object|null>} - Created ticket or null
   */
  static async createTicket(ticketData) {
    try {
      logger.debug('[GseatTicketService] Creating ticket:', ticketData);

      const {data, error} = await supabase
        .from('tickets')
        .insert(ticketData)
        .select()
        .single();

      if (error) {
        logger.error('[GseatTicketService] Error creating ticket:', error);
        return null;
      }

      logger.debug(`[GseatTicketService] Created ticket ${data.id}`);
      return data;
    } catch (error) {
      logger.error('[GseatTicketService] Error in createTicket:', error);
      return null;
    }
  }

  /**
   * Update ticket status
   * @param {string} ticketId - Ticket ID
   * @param {string} newStatus - New status
   * @param {object} additionalData - Additional fields to update
   * @returns {Promise<object|null>} - Updated ticket or null
   */
  static async updateTicketStatus(ticketId, newStatus, additionalData = {}) {
    try {
      logger.debug(`[GseatTicketService] Updating ticket ${ticketId} to ${newStatus}`);

      const updateData = {
        status: newStatus,
        ...additionalData,
      };

      const {data, error} = await supabase
        .from('tickets')
        .update(updateData)
        .eq('id', ticketId)
        .select()
        .single();

      if (error) {
        logger.error('[GseatTicketService] Error updating ticket:', error);
        return null;
      }

      logger.debug(`[GseatTicketService] Updated ticket ${ticketId}`);
      return data;
    } catch (error) {
      logger.error('[GseatTicketService] Error in updateTicketStatus:', error);
      return null;
    }
  }

  /**
   * Get a single ticket by ID
   * @param {string} ticketId - Ticket ID
   * @returns {Promise<object|null>} - Ticket or null
   */
  static async getTicketById(ticketId) {
    try {
      const {data, error} = await supabase
        .from('tickets')
        .select('*')
        .eq('id', ticketId)
        .single();

      if (error) {
        logger.error('[GseatTicketService] Error fetching ticket:', error);
        return null;
      }

      return data;
    } catch (error) {
      logger.error('[GseatTicketService] Error in getTicketById:', error);
      return null;
    }
  }

  /**
   * Mark ticket as parked
   * @param {string} ticketId - Ticket ID
   * @param {string} valetId - Valet who parked it
   * @param {object} parkingLocation - Parking location details
   * @returns {Promise<object|null>} - Updated ticket or null
   */
  static async markAsParked(ticketId, valetId, parkingLocation) {
    return this.updateTicketStatus(ticketId, 'parked', {
      parked_by: valetId,
      parked_at: new Date().toISOString(),
      parking_location: parkingLocation,
    });
  }

  /**
   * Mark ticket as requested (customer wants their car)
   * @param {string} ticketId - Ticket ID
   * @param {string} requestedBy - Who initiated the request (valet or system)
   * @returns {Promise<object|null>} - Updated ticket or null
   */
  static async markAsRequested(ticketId, requestedBy) {
    return this.updateTicketStatus(ticketId, 'requested', {
      requested_by: requestedBy,
      requested_at: new Date().toISOString(),
    });
  }

  /**
   * Mark ticket as retrieving (valet is pulling the car)
   * @param {string} ticketId - Ticket ID
   * @param {string} valetId - Valet retrieving the vehicle
   * @returns {Promise<object|null>} - Updated ticket or null
   */
  static async markAsRetrieving(ticketId, valetId) {
    return this.updateTicketStatus(ticketId, 'retrieving', {
      retrieving_by: valetId,
      retrieving_at: new Date().toISOString(),
    });
  }

  /**
   * Mark ticket as ready (vehicle at valet stand, keys pulled)
   * @param {string} ticketId - Ticket ID
   * @param {string} valetId - Valet who pulled the keys
   * @returns {Promise<object|null>} - Updated ticket or null
   */
  static async markAsReady(ticketId, valetId) {
    return this.updateTicketStatus(ticketId, 'ready', {
      marked_ready_by: valetId,
      marked_ready_at: new Date().toISOString(),
    });
  }

  /**
   * Mark ticket as delivered (handed to customer)
   * @param {string} ticketId - Ticket ID
   * @param {string} valetId - Valet who delivered it
   * @param {number} tipAmount - Cash tip amount (optional)
   * @returns {Promise<object|null>} - Updated ticket or null
   */
  static async markAsDelivered(ticketId, valetId, tipAmount = 0) {
    const updateData = {
      delivered_by: valetId,
      delivered_at: new Date().toISOString(),
    };

    if (tipAmount > 0) {
      updateData.tip_amount = tipAmount;
      updateData.tip_method = 'cash';
      updateData.tip_received_at = new Date().toISOString();
      updateData.tip_received_by = valetId;
    }

    return this.updateTicketStatus(ticketId, 'delivered', updateData);
  }

  /**
   * Get active tickets for a valet (what they're currently working on)
   * @param {string} valetId - Valet ID
   * @param {string} locationId - Location ID
   * @returns {Promise<object>} - Object with categorized tickets
   */
  static async getActiveTicketsForValet(valetId, locationId) {
    try {
      const tickets = await this.getTickets(locationId, {valetId});

      return {
        retrieving: tickets.filter(t => t.status === 'retrieving' && t.retrieving_by === valetId),
        ready: tickets.filter(t => t.status === 'ready' && t.marked_ready_by === valetId),
        parked: tickets.filter(t => t.status === 'parked' && t.parked_by === valetId),
      };
    } catch (error) {
      logger.error('[GseatTicketService] Error in getActiveTicketsForValet:', error);
      return {retrieving: [], ready: [], parked: []};
    }
  }

  /**
   * Get ticket counts by status for a location
   * @param {string} locationId - Location ID
   * @returns {Promise<object>} - Status counts
   */
  static async getTicketCounts(locationId) {
    try {
      const tickets = await this.getTickets(locationId);

      return {
        intake: tickets.filter(t => ['created', 'received'].includes(t.status)).length,
        parked: tickets.filter(t => t.status === 'parked').length,
        requested: tickets.filter(t => ['requested', 'retrieving'].includes(t.status)).length,
        ready: tickets.filter(t => t.status === 'ready').length,
        total: tickets.length,
      };
    } catch (error) {
      logger.error('[GseatTicketService] Error in getTicketCounts:', error);
      return {intake: 0, parked: 0, requested: 0, ready: 0, total: 0};
    }
  }
}

export default GseatTicketService;
