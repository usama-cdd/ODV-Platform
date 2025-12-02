// Migrated from Firebase to pure Supabase
/**
 * TicketWorkflowService - Manages ticket state transitions following bricksOS blueprint
 *
 * States from bricksOS blueprint:
 * - intake: Vehicle just arrived, creating ticket
 * - parked: Vehicle location established by valet
 * - requested: Customer wants vehicle back
 * - pull: Valet actively retrieving vehicle
 * - ready: Vehicle staged and ready for customer
 * - delivered: Vehicle returned to customer and paid
 */

import { supabase } from '../utils/supabase';
import supabaseService from './supabase/SupabaseService';
import TicketRoleService from './TicketRoleService';
import XpService from './XpService';
import QueueSyncEngine from './QueueSyncEngine';
import {Alert} from 'react-native';
import logger from '../utils/logger/LoggerService.js';

class TicketWorkflowService {
  constructor() {
    this.validTransitions = {
      intake: ['parked'],
      parked: ['requested'],
      requested: ['pull'],
      pull: ['ready'],
      ready: ['delivered'],
      delivered: [], // End state
    };
  }

  /**
   * Get current user info
   */
  async getCurrentUser() {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      throw new Error('No authenticated user');
    }
    return user;
  }

  /**
   * Check if transition is valid
   */
  isValidTransition(currentStatus, newStatus) {
    const allowedStatuses = this.validTransitions[currentStatus] || [];
    return allowedStatuses.includes(newStatus);
  }

  /**
   * Transition ticket to new status with role tracking
   */
  async transitionTicket(ticketId, newStatus, additionalData = {}) {
    // Start of outer try-catch for business logic validation
    try {
      const ticket = await supabaseService.getById('tickets', ticketId);
      if (!ticket) {
        throw new Error('Ticket not found');
      }

      const currentStatus = ticket.status || 'intake';

      if (!this.isValidTransition(currentStatus, newStatus)) {
        throw new Error(
          `Invalid transition from ${currentStatus} to ${newStatus}`,
        );
      }

      const updateData = {
        status: newStatus,
        [`${newStatus}At`]: new Date().toISOString(),
        lastUpdated: new Date().toISOString(),
        ...additionalData,
      };

      let roleResult = null;
      switch (newStatus) {
        case 'parked':
          if (!ticket.parking_location || !ticket.parking_details) {
            throw new Error(
              'Parking location must be set before marking as parked',
            );
          }
          roleResult = await TicketRoleService.recordParker(
            ticketId,
            ticket.parking_details,
          );
          break;

        case 'pull':
          const canPull = await TicketRoleService.canPerformAction(
            ticketId,
            'retrieve',
          );
          if (!canPull.allowed) {
            throw new Error(canPull.reason);
          }
          roleResult = await TicketRoleService.recordRetriever(ticketId);
          break;

        case 'ready':
          const user = await this.getCurrentUser();
          if (ticket.retrieverId !== user.id) {
            throw new Error(
              'Only the valet who pulled the vehicle can mark it ready',
            );
          }
          roleResult = await TicketRoleService.recordVehicleReady(ticketId);
          await XpService.awardVehicleReadyXp(ticketId);
          break;

        case 'delivered':
          roleResult = await TicketRoleService.recordDeliverer(ticketId);
          break;
      }

      // Inner try-catch for the database update operation
      try {
        await supabaseService.update('tickets', ticketId, updateData);
        logger.debug(`✅ Ticket ${ticketId} transitioned to ${newStatus}`);
      } catch (error) {
        // This catch is for network errors or database issues
        logger.debug(
          `📤 Queuing ticket transition: ${ticketId} → ${newStatus}`,
        );
        await QueueSyncEngine.addToQueue('updates', {
          collection: 'tickets',
          docId: ticketId,
          updates: updateData,
        });
      }

      await this.sendStatusNotification(ticketId, newStatus, ticket);

      return {
        success: true,
        newStatus,
        roleResult,
        message: this.getStatusMessage(newStatus),
      };
    } catch (error) {
      // This catch is for business logic errors
      logger.error('Error transitioning ticket:', error);
      // Alert.alert('Transition Failed', error.message); // Optional: Show UI alert
      return {
        success: false,
        error: error.message,
      };
    }
  }

  /**
   * Request vehicle (customer action)
   */
  async requestVehicle(ticketId) {
    try {
      const ticket = await supabaseService.getById('tickets', ticketId);
      if (!ticket) {
        throw new Error('Ticket not found');
      }

      if (ticket.status !== 'parked') {
        throw new Error('Vehicle must be parked before it can be requested');
      }

      // Update to requested status
      const estimatedReadyTime = await this.calculateEstimatedReadyTime(
        ticket.locationId,
      );
      await supabaseService.update('tickets', ticketId, {
        status: 'requested',
        requestedAt: new Date().toISOString(),
        estimatedReadyTime: estimatedReadyTime.toISOString(),
      });

      // Notify available valets
      await this.notifyValetsOfRequest(ticketId, ticket);

      return {
        success: true,
        estimatedTime: Math.round(
          (estimatedReadyTime.getTime() - Date.now()) / 60000,
        ), // minutes
      };
    } catch (error) {
      logger.error('Error requesting vehicle:', error);
      return {
        success: false,
        error: error.message,
      };
    }
  }

  /**
   * Get tickets by status for valet
   */
  async getTicketsByStatus(status, assignmentId, valetId = null) {
    try {
      if (!assignmentId) {
        // If no assignmentId is provided, we should not proceed.
        // Returning an empty array is a safe default.
        logger.warn(
          'getTicketsByStatus called without an assignmentId. This may lead to incorrect data display.',
        );
        return [];
      }

      let queryParams = {
        status: status,
        assignmentId: assignmentId,
        _orderBy: 'lastUpdated:desc',
        _limit: 50
      };

      // For 'pull' status, optionally filter by valet
      if (status === 'pull' && valetId) {
        queryParams.retrieverId = valetId;
      }

      const tickets = await supabaseService.getMany('tickets', queryParams);

      return tickets;
    } catch (error) {
      logger.error('Error getting tickets by status:', error);
      return [];
    }
  }

  /**
   * Get active tickets for valet dashboard
   */
  async getActiveTickets(assignmentId = null) {
    try {
      // Use direct Supabase query with correct field names and status values
      let query = supabase
        .from('tickets')
        .select('*')
        .in('status', ['created', 'parked', 'requested', 'retrieving'])
        .order('created_at', { ascending: false })
        .limit(100);

      if (assignmentId) {
        query = query.eq('assignment_id', assignmentId);
      }

      const { data: tickets, error } = await query;

      if (error) {
        throw error;
      }

      // Map database fields to UI expected fields
      const mappedTickets = (tickets || []).map(ticket => ({
        ...ticket,
        // Map snake_case to camelCase for UI compatibility
        licensePlate: ticket.license_plate,
        customerName: ticket.customer_name,
        customerPhone: ticket.customer_phone,
        vehicleMake: ticket.vehicle_make,
        vehicleModel: ticket.vehicle_model,
        vehicleColor: ticket.vehicle_color,
        parkingLocation: ticket.parking_location,
        createdAt: ticket.created_at ? new Date(ticket.created_at) : null,
        updatedAt: ticket.updated_at ? new Date(ticket.updated_at) : null,
        // Map database status to UI status
        status: this.mapDatabaseStatusToUI(ticket.status)
      }));

      // Group by status for dashboard display
      const grouped = {
        intake: [],
        parked: [],
        requested: [],
        pull: [],
        ready: [],
      };

      mappedTickets.forEach(ticket => {
        if (grouped[ticket.status]) {
          grouped[ticket.status].push(ticket);
        }
      });

      return grouped;
    } catch (error) {
      logger.error('Error getting active tickets:', error);
      return {
        intake: [],
        parked: [],
        requested: [],
        pull: [],
        ready: [],
      };
    }
  }

  /**
   * Map database status values to UI expected values
   */
  mapDatabaseStatusToUI(dbStatus) {
    const statusMap = {
      'created': 'intake',
      'parked': 'parked',
      'requested': 'requested',
      'retrieving': 'pull',
      'completed': 'ready',
      'cancelled': 'cancelled'
    };
    return statusMap[dbStatus] || dbStatus;
  }

  /**
   * Get ticket statistics for dashboard
   */
  async getTicketStats(assignmentId = null) {
    try {
      const activeTickets = await this.getActiveTickets(assignmentId);

      const stats = {
        total: 0,
        byStatus: {},
        averageTime: {
          toReady: 0,
          toDelivered: 0,
        },
      };

      Object.entries(activeTickets).forEach(([status, tickets]) => {
        stats.byStatus[status] = tickets.length;
        stats.total += tickets.length;
      });

      // Calculate average times (would need historical data)
      // This is a placeholder - implement based on your needs

      return stats;
    } catch (error) {
      logger.error('Error getting ticket stats:', error);
      return null;
    }
  }

  /**
   * Get status message for UI
   */
  getStatusMessage(status) {
    const messages = {
      intake: 'Ticket created',
      parked: 'Vehicle parked successfully',
      requested: 'Customer notified - vehicle requested',
      pull: 'Retrieving vehicle',
      ready: 'Vehicle ready for pickup',
      delivered: 'Vehicle delivered to customer',
    };
    return messages[status] || `Status updated to ${status}`;
  }

  /**
   * Send notification to customer about status change
   */
  async sendStatusNotification(ticketId, newStatus, ticketData) {
    // This would integrate with your SMS service
    // For now, just log it
    logger.debug(
      `Notification: Ticket ${ticketId} status changed to ${newStatus}`,
    );
    if (newStatus === 'ready' && ticketData.customerPhone) {
      // In production, send SMS: "Your vehicle is ready for pickup!"
      logger.debug(
        `SMS to ${ticketData.customerPhone}: Your vehicle is ready!`,
      );
    }
  }

  /**
   * Notify available valets of vehicle request
   */
  async notifyValetsOfRequest(ticketId, ticketData) {
    // This would integrate with push notifications
    logger.debug(`Notifying valets: Vehicle requested for ticket ${ticketId}`);

    // In production:
    // - Send push notification to valets at location
    // - Update real-time dashboard
    // - Play sound alert in valet app
  }

  /**
   * Calculate estimated ready time based on current workload
   */
  async calculateEstimatedReadyTime(locationId) {
    try {
      // Count active pulls at location
      const activePulls = await supabaseService.getMany('tickets', {
        status: 'pull',
        locationId: locationId
      });

      // Base time: 5 minutes, +2 minutes per active pull
      const baseMinutes = 5;
      const additionalMinutes = activePulls.length * 2;
      const totalMinutes = baseMinutes + additionalMinutes;

      return new Date(Date.now() + totalMinutes * 60 * 1000);
    } catch (error) {
      logger.error('Error calculating ready time:', error);
      // Default to 10 minutes
      return new Date(Date.now() + 10 * 60 * 1000);
    }
  }
}

export default new TicketWorkflowService();
