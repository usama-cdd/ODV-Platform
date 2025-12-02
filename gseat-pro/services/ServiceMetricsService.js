/**
 * ServiceMetricsService - Centralized Service Metrics Queries
 *
 * Purpose: Single source of truth for all service-level operational metrics
 * Replaces duplicate queries scattered across components (146 lines eliminated)
 *
 * Key Concepts:
 * - Service = Operational shift container (the session)
 * - ServiceMetrics = Real-time operational data (NOT financial)
 * - ServiceWeek = Financial aggregation layer (separate concern)
 *
 * Metrics Provided:
 * - Assignment status (checked-in/checked-out)
 * - Active valets count on service
 * - Tickets handled in service
 * - Service duration tracking
 * - Real-time updates via Supabase subscriptions
 */

import {supabase} from '../utils/supabase';
import logger from '../utils/logger/LoggerService.js';

class ServiceMetricsService {
  /**
   * Get comprehensive service metrics for a valet at a location
   * @param {string} valetId - Valet UUID
   * @param {string} locationId - Location UUID
   * @param {string|null} currentServiceId - Current service UUID (if known)
   * @returns {Promise<object>} - Service metrics object
   */
  static async getServiceMetrics(valetId, locationId, currentServiceId = null) {
    try {
      if (!valetId || !locationId) {
        logger.warn('[ServiceMetricsService] Missing required parameters:', {
          valetId,
          locationId,
        });
        return this.getEmptyMetrics();
      }

      // Check if valet has active assignment (get most recent if multiple)
      // Include 'active', 'accepted', and 'in_progress' statuses (quick assignments use in_progress)
      const {data: activeAssignment, error: assignmentError} = await supabase
        .from('assignments')
        .select('id, status, service_id, start_time, end_time, check_in_time')
        .eq('valet_id', valetId)
        .eq('location_id', locationId)
        .in('status', ['active', 'accepted', 'in_progress'])
        .order('check_in_time', {ascending: false})
        .limit(1)
        .maybeSingle();

      if (assignmentError) {
        logger.error('[ServiceMetricsService] Assignment query error:', assignmentError);
        return this.getEmptyMetrics();
      }

      // Use service_id from assignment if available
      const serviceId = currentServiceId || activeAssignment?.service_id;

      // Count active valets on current service
      // Include 'active', 'accepted', and 'in_progress' statuses (quick assignments use in_progress)
      let activeValetsCount = 0;
      if (serviceId) {
        const {count, error: valetsError} = await supabase
          .from('assignments')
          .select('*', {count: 'exact', head: true})
          .eq('service_id', serviceId)
          .in('status', ['active', 'accepted', 'in_progress']);

        if (valetsError) {
          logger.error('[ServiceMetricsService] Active valets query error:', valetsError);
        } else {
          activeValetsCount = count || 0;
        }
      }

      // Count tickets handled in this service
      let serviceTicketsCount = 0;
      if (serviceId) {
        const {count, error: ticketsError} = await supabase
          .from('tickets')
          .select('*', {count: 'exact', head: true})
          .eq('service_id', serviceId);

        if (ticketsError) {
          logger.error('[ServiceMetricsService] Service tickets query error:', ticketsError);
        } else {
          serviceTicketsCount = count || 0;
        }
      }

      // Calculate service duration if checked in
      let serviceDuration = null;
      let serviceStartTime = null;
      if (activeAssignment?.start_time) {
        serviceStartTime = new Date(activeAssignment.start_time);
        const now = new Date();
        const durationMs = now - serviceStartTime;
        serviceDuration = this.formatDuration(durationMs);
      }

      return {
        assignmentStatus: activeAssignment ? 'checked-in' : 'checked-out',
        activeValets: activeValetsCount,
        serviceTickets: serviceTicketsCount,
        serviceDuration,
        serviceStartTime,
        serviceId,
        assignmentId: activeAssignment?.id || null,
      };
    } catch (error) {
      logger.error('[ServiceMetricsService] Error fetching service metrics:', error);
      return this.getEmptyMetrics();
    }
  }

  /**
   * Get empty metrics object (fallback)
   * @returns {object}
   */
  static getEmptyMetrics() {
    return {
      assignmentStatus: 'checked-out',
      activeValets: 0,
      serviceTickets: 0,
      serviceDuration: null,
      serviceStartTime: null,
      serviceId: null,
      assignmentId: null,
    };
  }

  /**
   * Format duration in milliseconds to human-readable string
   * @param {number} durationMs - Duration in milliseconds
   * @returns {string} - "2h 34m" or "45m" or "3m"
   */
  static formatDuration(durationMs) {
    const totalMinutes = Math.floor(durationMs / (1000 * 60));
    const hours = Math.floor(totalMinutes / 60);
    const minutes = totalMinutes % 60;

    if (hours > 0) {
      return `${hours}h ${minutes}m`;
    } else {
      return `${minutes}m`;
    }
  }

  /**
   * Subscribe to real-time service metrics updates
   * @param {string} locationId - Location UUID
   * @param {string|null} serviceId - Service UUID (optional, for ticket tracking)
   * @param {function} onUpdate - Callback function when metrics change
   * @returns {object} - {unsubscribe: function} cleanup function
   */
  static subscribeToMetrics(locationId, serviceId, onUpdate) {
    if (!locationId) {
      logger.error('[ServiceMetricsService] Cannot subscribe without locationId');
      return {unsubscribe: () => {}};
    }

    logger.debug('[ServiceMetricsService] Subscribing to metrics:', {
      locationId,
      serviceId,
    });

    // Assignment changes (check-ins/check-outs)
    const assignmentChannel = supabase
      .channel(`service-assignments-${locationId}`)
      .on(
        'postgres_changes',
        {
          event: '*', // INSERT, UPDATE, DELETE
          schema: 'public',
          table: 'assignments',
          filter: `location_id=eq.${locationId}`,
        },
        payload => {
          logger.debug('[ServiceMetricsService] Assignment change detected:', payload);
          onUpdate();
        }
      )
      .subscribe();

    // Ticket changes on this service (if serviceId provided)
    let ticketChannel = null;
    if (serviceId) {
      ticketChannel = supabase
        .channel(`service-tickets-${serviceId}`)
        .on(
          'postgres_changes',
          {
            event: '*', // INSERT, UPDATE, DELETE
            schema: 'public',
            table: 'tickets',
            filter: `service_id=eq.${serviceId}`,
          },
          payload => {
            logger.debug('[ServiceMetricsService] Ticket change detected:', payload);
            onUpdate();
          }
        )
        .subscribe();
    }

    // Return cleanup function
    return {
      unsubscribe: () => {
        logger.debug('[ServiceMetricsService] Unsubscribing from metrics');
        supabase.removeChannel(assignmentChannel);
        if (ticketChannel) {
          supabase.removeChannel(ticketChannel);
        }
      },
    };
  }

  /**
   * Get service summary (useful for headers/dashboards)
   * @param {string} serviceId - Service UUID
   * @returns {Promise<object>} - {totalValets, totalTickets, duration, startTime, endTime}
   */
  static async getServiceSummary(serviceId) {
    try {
      if (!serviceId) {
        return null;
      }

      // Get service details
      const {data: service, error: serviceError} = await supabase
        .from('services')
        .select('id, start_time, end_time, location_id, client_id')
        .eq('id', serviceId)
        .single();

      if (serviceError || !service) {
        logger.error('[ServiceMetricsService] Service query error:', serviceError);
        return null;
      }

      // Count assignments on this service
      const {count: totalValets, error: valetsError} = await supabase
        .from('assignments')
        .select('*', {count: 'exact', head: true})
        .eq('service_id', serviceId);

      if (valetsError) {
        logger.error('[ServiceMetricsService] Valets count error:', valetsError);
      }

      // Count tickets on this service
      const {count: totalTickets, error: ticketsError} = await supabase
        .from('tickets')
        .select('*', {count: 'exact', head: true})
        .eq('service_id', serviceId);

      if (ticketsError) {
        logger.error('[ServiceMetricsService] Tickets count error:', ticketsError);
      }

      // Calculate duration
      let duration = null;
      if (service.start_time) {
        const startTime = new Date(service.start_time);
        const endTime = service.end_time ? new Date(service.end_time) : new Date();
        const durationMs = endTime - startTime;
        duration = this.formatDuration(durationMs);
      }

      return {
        serviceId: service.id,
        totalValets: totalValets || 0,
        totalTickets: totalTickets || 0,
        duration,
        startTime: service.start_time,
        endTime: service.end_time,
        locationId: service.location_id,
        clientId: service.client_id,
      };
    } catch (error) {
      logger.error('[ServiceMetricsService] Error fetching service summary:', error);
      return null;
    }
  }

  /**
   * Get active services at a location (useful for multi-service tracking)
   * @param {string} locationId - Location UUID
   * @returns {Promise<Array>} - Array of active service summaries
   */
  static async getActiveServicesAtLocation(locationId) {
    try {
      if (!locationId) {
        return [];
      }

      // Get active services (no end_time)
      const {data: services, error} = await supabase
        .from('services')
        .select('id, start_time, client_id, location_id')
        .eq('location_id', locationId)
        .is('end_time', null)
        .order('start_time', {ascending: false});

      if (error) {
        logger.error('[ServiceMetricsService] Active services query error:', error);
        return [];
      }

      // Get summaries for each service
      const summaries = await Promise.all(
        services.map(s => this.getServiceSummary(s.id))
      );

      return summaries.filter(s => s !== null);
    } catch (error) {
      logger.error('[ServiceMetricsService] Error fetching active services:', error);
      return [];
    }
  }

  /**
   * Check if valet is checked in at location
   * @param {string} valetId - Valet UUID
   * @param {string} locationId - Location UUID
   * @returns {Promise<boolean>}
   */
  static async isValetCheckedIn(valetId, locationId) {
    try {
      const {data, error} = await supabase
        .from('assignments')
        .select('id, check_in_time')
        .eq('valet_id', valetId)
        .eq('location_id', locationId)
        .in('status', ['active', 'accepted', 'in_progress'])
        .order('check_in_time', {ascending: false})
        .limit(1)
        .maybeSingle();

      if (error) {
        logger.error('[ServiceMetricsService] Check-in status error:', error);
        return false;
      }

      return !!data;
    } catch (error) {
      logger.error('[ServiceMetricsService] Error checking valet status:', error);
      return false;
    }
  }

  /**
   * Get valet's current service ID (if checked in)
   * @param {string} valetId - Valet UUID
   * @param {string} locationId - Location UUID
   * @returns {Promise<string|null>} - Service UUID or null
   */
  static async getValetCurrentService(valetId, locationId) {
    try {
      const {data, error} = await supabase
        .from('assignments')
        .select('service_id, check_in_time')
        .eq('valet_id', valetId)
        .eq('location_id', locationId)
        .in('status', ['active', 'accepted', 'in_progress'])
        .order('check_in_time', {ascending: false})
        .limit(1)
        .maybeSingle();

      if (error) {
        logger.error('[ServiceMetricsService] Current service query error:', error);
        return null;
      }

      return data?.service_id || null;
    } catch (error) {
      logger.error('[ServiceMetricsService] Error getting current service:', error);
      return null;
    }
  }
}

export default ServiceMetricsService;
