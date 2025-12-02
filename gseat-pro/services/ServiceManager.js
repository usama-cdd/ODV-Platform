/**
 * ServiceManager - Service Session Management with Contract Fulfillment
 *
 * Manages SERVICE records which act as containers for work sessions.
 * A SERVICE groups:
 * - Multiple ASSIGNMENTS (valets working the same shift)
 * - All TICKETS created during that session
 *
 * ✅ CONTRACT FULFILLMENT TRACKING:
 * - required_valets: How many valets the contract requires
 * - checked_in_count: Real-time count of valets who have checked in
 * - current_coverage_percentage: (checked_in_count / required_valets) * 100
 * - Status auto-updates based on staffing levels
 *
 * Status Lifecycle:
 * draft → scheduled → understaffed|staffed → in_progress → completed → ready_to_invoice → invoiced → paid
 *
 * Architecture:
 * SERVICE (session/shift container)
 *   ├─ Assignment 1 (Valet A) - tracks hours/pay
 *   ├─ Assignment 2 (Valet B) - tracks hours/pay
 *   └─ Tickets - linked to service (NOT individual assignments)
 *
 * Tickets track which valets touched them via status fields:
 * - created_by, parked_by, retrieving_by, delivered_by
 */

import {supabase} from '../utils/supabase';
import logger from '../utils/logger/LoggerService.js';

class ServiceManager {
  /**
   * Ensure a service exists for the current date/location/shift.
   * Creates a new service if one doesn't exist.
   *
   * @param {string} clientId - Client UUID (required)
   * @param {string} locationId - Location UUID (required)
   * @param {Date} date - Service date (defaults to today)
   * @returns {Promise<{success: boolean, service: object|null, created: boolean, error?: string}>}
   */
  static async ensureActiveService(clientId, locationId, date = new Date()) {
    try {
      // Validate required parameters
      if (!clientId) {
        logger.error('[ServiceManager] clientId is required');
        return {success: false, service: null, created: false, error: 'Client ID required'};
      }

      if (!locationId) {
        logger.error('[ServiceManager] locationId is required');
        return {success: false, service: null, created: false, error: 'Location ID required'};
      }

      const serviceDate = date.toISOString().split('T')[0]; // YYYY-MM-DD
      const shift = this.detectShiftFromTime(date);

      logger.debug(`[ServiceManager] Checking for service: ${serviceDate} ${shift} at location ${locationId}`);

      // Check for existing active service
      const {data: existingService, error: fetchError} = await supabase
        .from('services')
        .select('*')
        .eq('client_id', clientId)
        .eq('location_id', locationId)
        .eq('date', serviceDate)
        .eq('service_type', shift)
        .in('status', ['draft', 'scheduled', 'understaffed', 'staffed', 'in_progress']) // Any non-completed status
        .single();

      if (fetchError && fetchError.code !== 'PGRST116') {
        // PGRST116 = no rows found (expected), other errors are real problems
        logger.error('[ServiceManager] Error fetching service:', fetchError);
        return {success: false, service: null, created: false, error: fetchError.message};
      }

      if (existingService) {
        logger.debug(`[ServiceManager] ✅ Found existing service: ${existingService.id}`);
        return {success: true, service: existingService, created: false};
      }

      // No existing service - create a new one
      logger.debug(`[ServiceManager] 🆕 Creating new service for ${serviceDate} ${shift}`);

      const {startTime, endTime} = this.getShiftTimes(shift);

      const newService = {
        client_id: clientId,
        location_id: locationId,
        date: serviceDate,
        service_type: shift,
        shift: shift,
        start_time: startTime,
        end_time: endTime,
        status: 'scheduled', // Service is scheduled with default staffing requirement
        required_valets: 1, // Default: need at least 1 valet (can be overridden per contract)
        checked_in_count: 0, // Will be auto-updated as valets check in
        assignment_ids: [],
        // NOTE: ticket_ids column removed - use tickets.service_id foreign key instead
        // ticket_ids: [],
        created_at: new Date().toISOString(),
      };

      const {data: createdService, error: createError} = await supabase
        .from('services')
        .insert(newService)
        .select()
        .single();

      if (createError) {
        logger.error('[ServiceManager] Error creating service:', createError);
        return {success: false, service: null, created: false, error: createError.message};
      }

      logger.debug(`[ServiceManager] ✅ Created service: ${createdService.id}`);
      return {success: true, service: createdService, created: true};

    } catch (error) {
      logger.error('[ServiceManager] Error in ensureActiveService:', error);
      return {success: false, service: null, created: false, error: error.message};
    }
  }

  /**
   * Detect shift type from current time
   * @param {Date} date - Date to check
   * @returns {string} - Shift name: 'breakfast', 'lunch', 'dinner', 'late_night'
   */
  static detectShiftFromTime(date) {
    const hour = date.getHours();

    if (hour >= 6 && hour < 11) {
      return 'breakfast';
    } else if (hour >= 11 && hour < 16) {
      return 'lunch';
    } else if (hour >= 16) {
      // Dinner service covers evening through late night
      return 'dinner';
    } else {
      // Late night/early morning hours (midnight - 6am) use dinner
      return 'dinner';
    }
  }

  /**
   * Get start and end times for a shift
   * @param {string} shift - Shift name
   * @returns {{startTime: string, endTime: string}} - HH:MM:SS format
   */
  static getShiftTimes(shift) {
    const shiftTimes = {
      breakfast: {startTime: '06:00:00', endTime: '11:00:00'},
      lunch: {startTime: '11:00:00', endTime: '16:00:00'},
      dinner: {startTime: '16:00:00', endTime: '23:59:59'}, // Covers evening through late night
    };

    return shiftTimes[shift] || shiftTimes.lunch;
  }

  /**
   * Link an assignment to a service
   * Also checks if service fulfillment requirements are now met
   *
   * @param {string} serviceId - Service UUID
   * @param {string} assignmentId - Assignment UUID
   * @returns {Promise<{success: boolean, fulfillmentUpdated?: boolean, error?: string}>}
   */
  static async linkAssignmentToService(serviceId, assignmentId) {
    try {
      logger.debug(`[ServiceManager] Linking assignment ${assignmentId} to service ${serviceId}`);

      // Get current service
      const {data: service, error: fetchError} = await supabase
        .from('services')
        .select('assignment_ids')
        .eq('id', serviceId)
        .single();

      if (fetchError) {
        logger.error('[ServiceManager] Error fetching service:', fetchError);
        return {success: false, error: fetchError.message};
      }

      // Add assignment to array if not already present
      const assignmentIds = service.assignment_ids || [];
      let linked = false;

      if (!assignmentIds.includes(assignmentId)) {
        assignmentIds.push(assignmentId);

        const {error: updateError} = await supabase
          .from('services')
          .update({assignment_ids: assignmentIds})
          .eq('id', serviceId);

        if (updateError) {
          logger.error('[ServiceManager] Error updating service:', updateError);
          return {success: false, error: updateError.message};
        }

        logger.debug(`[ServiceManager] ✅ Linked assignment to service`);
        linked = true;
      }

      // Check if this brings us closer to fulfillment
      if (linked) {
        const fulfillmentResult = await this.updateServiceFulfillmentStatus(serviceId);
        return {
          success: true,
          fulfillmentUpdated: fulfillmentResult.success,
        };
      }

      return {success: true, fulfillmentUpdated: false};

    } catch (error) {
      logger.error('[ServiceManager] Error in linkAssignmentToService:', error);
      return {success: false, error: error.message};
    }
  }

  /**
   * Link a ticket to a service
   *
   * DEPRECATED: Tickets are linked via tickets.service_id foreign key.
   * No need to maintain a separate array in services table.
   *
   * @param {string} serviceId - Service UUID
   * @param {string} ticketId - Ticket UUID
   * @returns {Promise<{success: boolean, error?: string}>}
   */
  static async linkTicketToService(serviceId, ticketId) {
    // Relationship already established via tickets.service_id foreign key
    logger.debug(`[ServiceManager] Ticket ${ticketId} already linked to service ${serviceId} via foreign key`);
    return {success: true};

    /* DISABLED: services.ticket_ids column doesn't exist
    try {
      logger.debug(`[ServiceManager] Linking ticket ${ticketId} to service ${serviceId}`);

      // Get current service
      const {data: service, error: fetchError} = await supabase
        .from('services')
        .select('ticket_ids')
        .eq('id', serviceId)
        .single();

      if (fetchError) {
        logger.error('[ServiceManager] Error fetching service:', fetchError);
        return {success: false, error: fetchError.message};
      }

      // Add ticket to array if not already present
      const ticketIds = service.ticket_ids || [];
      if (!ticketIds.includes(ticketId)) {
        ticketIds.push(ticketId);

        const {error: updateError} = await supabase
          .from('services')
          .update({ticket_ids: ticketIds})
          .eq('id', serviceId);

        if (updateError) {
          logger.error('[ServiceManager] Error updating service:', updateError);
          return {success: false, error: updateError.message};
        }

        logger.debug(`[ServiceManager] ✅ Linked ticket to service`);
      }

      return {success: true};

    } catch (error) {
      logger.error('[ServiceManager] Error in linkTicketToService:', error);
      return {success: false, error: error.message};
    }
    */
  }

  /**
   * Get active service for location/date
   * @param {string} locationId - Location UUID
   * @param {Date} date - Service date
   * @returns {Promise<object|null>} - Service or null
   */
  static async getActiveService(locationId, date = new Date()) {
    try {
      const serviceDate = date.toISOString().split('T')[0];
      const shift = this.detectShiftFromTime(date);

      const {data: service, error} = await supabase
        .from('services')
        .select('*')
        .eq('location_id', locationId)
        .eq('date', serviceDate)
        .eq('service_type', shift)
        .in('status', ['draft', 'scheduled', 'understaffed', 'staffed', 'in_progress'])
        .single();

      if (error && error.code !== 'PGRST116') {
        logger.error('[ServiceManager] Error fetching active service:', error);
        return null;
      }

      return service || null;

    } catch (error) {
      logger.error('[ServiceManager] Error in getActiveService:', error);
      return null;
    }
  }

  /**
   * ✅ CONTRACT FULFILLMENT: Update service with required staffing level
   * This sets the contract requirement (e.g., "need 2 valets Friday")
   *
   * @param {string} serviceId - Service UUID
   * @param {number} requiredValets - Number of valets required by contract
   * @returns {Promise<{success: boolean, service?: object, error?: string}>}
   */
  static async updateServiceRequiredValets(serviceId, requiredValets) {
    try {
      if (!serviceId || requiredValets < 1) {
        logger.error('[ServiceManager] Invalid parameters: serviceId or requiredValets');
        return {success: false, error: 'Service ID and required valets (>0) are required'};
      }

      logger.debug(`[ServiceManager] 📋 Setting required valets for service ${serviceId}: ${requiredValets}`);

      const {data: updatedService, error} = await supabase
        .from('services')
        .update({required_valets: requiredValets})
        .eq('id', serviceId)
        .select()
        .single();

      if (error) {
        logger.error('[ServiceManager] Error updating required valets:', error);
        return {success: false, error: error.message};
      }

      logger.info(`[ServiceManager] ✅ Updated service requirement: ${requiredValets} valets needed`);
      return {success: true, service: updatedService};

    } catch (error) {
      logger.error('[ServiceManager] Error in updateServiceRequiredValets:', error);
      return {success: false, error: error.message};
    }
  }

  /**
   * ✅ CONTRACT FULFILLMENT: Check if service meets staffing requirements
   * Auto-updates service status based on assignment count
   *
   * Status transitions:
   * - If assignments >= required_valets: scheduled → staffed
   * - If assignments < required_valets: scheduled → understaffed
   *
   * @param {string} serviceId - Service UUID
   * @returns {Promise<{success: boolean, service?: object, isFulfilled: boolean, coverage: number, error?: string}>}
   */
  static async updateServiceFulfillmentStatus(serviceId) {
    try {
      // Get current service
      const {data: service, error: fetchError} = await supabase
        .from('services')
        .select('*')
        .eq('id', serviceId)
        .single();

      if (fetchError || !service) {
        logger.error('[ServiceManager] Error fetching service:', fetchError);
        return {success: false, isFulfilled: false, coverage: 0, error: 'Service not found'};
      }

      const requiredValets = service.required_valets || 1;
      const assignmentCount = (service.assignment_ids || []).length;
      const isFulfilled = assignmentCount >= requiredValets;

      // Determine new status based on fulfillment
      let newStatus = service.status;
      if (service.status === 'scheduled' || service.status === 'understaffed' || service.status === 'staffed') {
        newStatus = isFulfilled ? 'staffed' : 'understaffed';
      }

      logger.debug(
        `[ServiceManager] 📊 Fulfillment check: ${assignmentCount}/${requiredValets} assignments. ` +
        `Status: ${service.status} → ${newStatus} (${isFulfilled ? '✅ Fulfilled' : '⚠️ Understaffed'})`
      );

      // Update service status if changed
      let updatedService = service;
      if (newStatus !== service.status) {
        const {data: updated, error: updateError} = await supabase
          .from('services')
          .update({status: newStatus})
          .eq('id', serviceId)
          .select()
          .single();

        if (updateError) {
          logger.error('[ServiceManager] Error updating service status:', updateError);
          return {success: false, isFulfilled, coverage: (assignmentCount / requiredValets) * 100, error: updateError.message};
        }

        updatedService = updated;
        logger.info(`[ServiceManager] ✅ Service status updated: ${newStatus}`);
      }

      return {
        success: true,
        service: updatedService,
        isFulfilled,
        coverage: (assignmentCount / requiredValets) * 100,
      };

    } catch (error) {
      logger.error('[ServiceManager] Error in updateServiceFulfillmentStatus:', error);
      return {success: false, isFulfilled: false, coverage: 0, error: error.message};
    }
  }

  /**
   * ✅ CONTRACT FULFILLMENT: Get service coverage details
   * Returns staffing level and fulfillment percentage
   *
   * @param {string} serviceId - Service UUID
   * @returns {Promise<{success: boolean, coverage: number, required: number, assigned: number, isStaffed: boolean, error?: string}>}
   */
  static async getServiceCoverage(serviceId) {
    try {
      const {data: service, error} = await supabase
        .from('services')
        .select('required_valets, assignment_ids, current_coverage_percentage')
        .eq('id', serviceId)
        .single();

      if (error || !service) {
        logger.error('[ServiceManager] Error fetching service coverage:', error);
        return {success: false, coverage: 0, required: 0, assigned: 0, isStaffed: false, error: 'Service not found'};
      }

      const required = service.required_valets || 1;
      const assigned = (service.assignment_ids || []).length;
      const coverage = (assigned / required) * 100;
      const isStaffed = coverage >= 100;

      return {
        success: true,
        coverage: Math.round(coverage),
        required,
        assigned,
        isStaffed,
      };

    } catch (error) {
      logger.error('[ServiceManager] Error in getServiceCoverage:', error);
      return {success: false, coverage: 0, required: 0, assigned: 0, isStaffed: false, error: error.message};
    }
  }

  /**
   * ✅ CONTRACT FULFILLMENT: Increment checked-in count for a service
   * Called when a valet checks in to their assignment
   *
   * @param {string} serviceId - Service UUID
   * @returns {Promise<{success: boolean, checkedInCount: number, error?: string}>}
   */
  static async incrementServiceCheckInCount(serviceId) {
    try {
      const {data: service, error: fetchError} = await supabase
        .from('services')
        .select('checked_in_count, required_valets')
        .eq('id', serviceId)
        .single();

      if (fetchError || !service) {
        logger.error('[ServiceManager] Error fetching service:', fetchError);
        return {success: false, checkedInCount: 0, error: 'Service not found'};
      }

      const newCount = (service.checked_in_count || 0) + 1;
      const requiredValets = service.required_valets || 1;

      const {error: updateError} = await supabase
        .from('services')
        .update({checked_in_count: newCount})
        .eq('id', serviceId);

      if (updateError) {
        logger.error('[ServiceManager] Error updating checked in count:', updateError);
        return {success: false, checkedInCount: newCount, error: updateError.message};
      }

      logger.info(`[ServiceManager] ✅ Valet checked in (${newCount}/${requiredValets})`);

      return {success: true, checkedInCount: newCount};

    } catch (error) {
      logger.error('[ServiceManager] Error in incrementServiceCheckInCount:', error);
      return {success: false, checkedInCount: 0, error: error.message};
    }
  }

  /**
   * ✅ AUTO-ASSIGNMENT: Create placeholder assignments for required valets
   * When a service requires N valets, creates N "open" assignments waiting for acceptance
   *
   * Example: Service requires 2 valets → creates 2 assignments with status 'pending'
   * Valets see these as available opportunities and accept them
   *
   * @param {string} serviceId - Service UUID
   * @param {string} clientId - Client UUID
   * @param {string} locationId - Location UUID
   * @returns {Promise<{success: boolean, created: number, assignments: Array, error?: string}>}
   */
  static async autoCreateAssignmentsForService(serviceId, clientId, locationId) {
    try {
      // Fetch service details
      const {data: service, error: fetchError} = await supabase
        .from('services')
        .select('*')
        .eq('id', serviceId)
        .single();

      if (fetchError || !service) {
        logger.error('[ServiceManager] Error fetching service:', fetchError);
        return {success: false, created: 0, assignments: [], error: 'Service not found'};
      }

      const requiredValets = service.required_valets || 1;
      const existingCount = (service.assignment_ids || []).length;
      const neededCount = requiredValets - existingCount;

      if (neededCount <= 0) {
        logger.debug(`[ServiceManager] Service already has ${existingCount} assignments (needs ${requiredValets})`);
        return {success: true, created: 0, assignments: [], error: null};
      }

      logger.info(`[ServiceManager] 🚀 Auto-creating ${neededCount} assignments for service ${serviceId}`);

      const createdAssignments = [];

      // Create N placeholder assignments
      for (let i = 0; i < neededCount; i++) {
        const assignmentData = {
          location_id: locationId,
          client_id: clientId,
          service_id: serviceId,
          status: 'pending', // Waiting for valet acceptance
          date: service.date,
          start_time: service.start_time,
          end_time: service.end_time,
          service_type: service.service_type,
          created_at: new Date().toISOString(),
          notes: `Auto-created assignment ${i + 1}/${neededCount} for ${service.service_type} service`,
        };

        const {data: assignment, error: insertError} = await supabase
          .from('assignments')
          .insert(assignmentData)
          .select()
          .single();

        if (insertError) {
          logger.error(`[ServiceManager] Error creating assignment ${i + 1}:`, insertError);
          continue;
        }

        createdAssignments.push(assignment);
        logger.debug(`[ServiceManager] ✅ Created assignment ${i + 1}/${neededCount}: ${assignment.id}`);
      }

      // Update service's assignment_ids array
      if (createdAssignments.length > 0) {
        const existingIds = service.assignment_ids || [];
        const allIds = [...existingIds, ...createdAssignments.map(a => a.id)];

        const {error: updateError} = await supabase
          .from('services')
          .update({assignment_ids: allIds})
          .eq('id', serviceId);

        if (updateError) {
          logger.error('[ServiceManager] Error updating service assignment_ids:', updateError);
          // Don't fail - assignments were created successfully
        }

        logger.info(`[ServiceManager] ✅ Created ${createdAssignments.length} assignments for service`);
      }

      return {
        success: true,
        created: createdAssignments.length,
        assignments: createdAssignments,
      };

    } catch (error) {
      logger.error('[ServiceManager] Error in autoCreateAssignmentsForService:', error);
      return {success: false, created: 0, assignments: [], error: error.message};
    }
  }
}

export default ServiceManager;
