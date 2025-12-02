/**
 * VOICE TICKET TOOLS - Context-Aware Voice Commands for GSeat
 * 
 * Primary voice interface for ticket operations when GSeat screen is active.
 * Handles natural language queries and commands for ticket management.
 */

import { supabase } from '../../utils/supabase';
import logger from '../../utils/logger/LoggerService';
import TicketService from '../TicketService';
import SMSService from '../SMSService';

class VoiceTicketTools {
  constructor() {
    this.currentContext = 'GSeatTicketList';
    this.activeTickets = new Map();
    this.lastQuery = null;
  }

  /**
   * Set the current screen context for voice prioritization
   */
  setContext(screenName, additionalData = {}) {
    this.currentContext = screenName;
    logger.debug(`🎙️ Voice context set to: ${screenName}`, additionalData);
  }

  /**
   * TOOL: Find Vehicle by Description
   * Voice: "Where is the blue Tesla?" "Find the red Honda"
   */
  async findVehicleByDescription(description) {
    try {
      logger.debug(`🔍 Voice search: "${description}"`);
      
      // Parse description for vehicle attributes
      const searchTerms = this.parseVehicleDescription(description);
      
      const { data: tickets, error } = await supabase
        .from('tickets')
        .select(`
          id, license_plate, vehicle_make, vehicle_model, vehicle_color,
          customer_name, customer_phone, status, parking_location,
          parking_details, parked_by, parked_at
        `)
        .or(`vehicle_color.ilike.%${searchTerms.color}%,vehicle_make.ilike.%${searchTerms.make}%,vehicle_model.ilike.%${searchTerms.model}%`)
        .in('status', ['parked', 'requested', 'retrieving', 'ready'])
        .limit(5);

      if (error) throw error;

      if (tickets.length === 0) {
        return {
          success: false,
          message: `No vehicles found matching "${description}". Try being more specific.`,
          suggestions: ['Try "blue Tesla Model 3"', 'Use license plate instead', 'Check if vehicle is still active']
        };
      }

      if (tickets.length === 1) {
        const ticket = tickets[0];
        const location = ticket.parking_details?.formatted || ticket.parking_location || 'Location not set';
        const parkedBy = await this.getValetName(ticket.parked_by);
        const timeAgo = this.getTimeAgo(ticket.parked_at);
        
        return {
          success: true,
          message: `${ticket.vehicle_color} ${ticket.vehicle_make} ${ticket.vehicle_model}, license ${ticket.license_plate}, is parked at ${location}. Parked by ${parkedBy} ${timeAgo}.`,
          ticket: ticket,
          action: 'vehicle_located'
        };
      }

      // Multiple matches - ask for clarification
      const options = tickets.map(t => 
        `${t.vehicle_color} ${t.vehicle_make} ${t.vehicle_model} (${t.license_plate})`
      ).join(', ');
      
      return {
        success: true,
        message: `Found ${tickets.length} vehicles: ${options}. Which one did you mean?`,
        tickets: tickets,
        action: 'clarification_needed'
      };

    } catch (error) {
      logger.error('Voice vehicle search failed:', error);
      return {
        success: false,
        message: 'Sorry, I had trouble searching for that vehicle. Please try again.',
        error: error.message
      };
    }
  }

  /**
   * TOOL: Find Ticket by Number
   * Voice: "Find ticket 58" "Show me ticket 47"
   */
  async findTicketByNumber(ticketNumber) {
    try {
      logger.debug(`🎫 Voice ticket lookup: #${ticketNumber}`);
      
      const { data: ticket, error } = await supabase
        .from('tickets')
        .select(`
          *, 
          assignments(location_id, locations(location_name))
        `)
        .or(`id.eq.${ticketNumber},ticket_sequence.eq.${ticketNumber}`)
        .single();

      if (error || !ticket) {
        return {
          success: false,
          message: `Ticket #${ticketNumber} not found. Please check the number and try again.`,
          suggestions: ['Double-check the ticket number', 'Try searching by vehicle description', 'Check if ticket was completed']
        };
      }

      const vehicle = `${ticket.vehicle_color} ${ticket.vehicle_make} ${ticket.vehicle_model}`;
      const customer = ticket.customer_name || 'Customer';
      const status = this.getStatusDescription(ticket.status);
      const location = ticket.parking_details?.formatted || ticket.parking_location || 'Not set';

      return {
        success: true,
        message: `Ticket #${ticketNumber}: ${vehicle}, customer ${customer}. Status: ${status}. ${this.getLocationInfo(ticket)}`,
        ticket: ticket,
        action: 'ticket_found'
      };

    } catch (error) {
      logger.error('Voice ticket lookup failed:', error);
      return {
        success: false,
        message: 'Sorry, I had trouble finding that ticket. Please try again.',
        error: error.message
      };
    }
  }

  /**
   * TOOL: Update Ticket Status
   * Voice: "Mark 47 as ready" "Set ticket 23 to retrieving"
   */
  async updateTicketStatus(ticketIdentifier, newStatus, additionalInfo = {}) {
    try {
      logger.debug(`🔄 Voice status update: ${ticketIdentifier} → ${newStatus}`);
      
      // Find the ticket first
      const ticketResult = await this.findTicketByNumber(ticketIdentifier);
      if (!ticketResult.success) {
        return ticketResult;
      }

      const ticket = ticketResult.ticket;
      const validTransition = this.validateStatusTransition(ticket.status, newStatus);
      
      if (!validTransition.valid) {
        return {
          success: false,
          message: `Cannot change ticket #${ticketIdentifier} from ${ticket.status} to ${newStatus}. ${validTransition.reason}`,
          currentStatus: ticket.status,
          allowedStatuses: validTransition.allowedNext
        };
      }

      // Update the ticket
      await TicketService.updateTicketStatus(ticket.id, newStatus, additionalInfo);
      
      // Send notifications if needed
      const notifications = await this.handleStatusNotifications(ticket, newStatus);
      
      return {
        success: true,
        message: `Ticket #${ticketIdentifier} updated to ${newStatus}. ${notifications.message}`,
        ticket: { ...ticket, status: newStatus },
        notifications: notifications.sent,
        action: 'status_updated'
      };

    } catch (error) {
      logger.error('Voice status update failed:', error);
      return {
        success: false,
        message: 'Sorry, I had trouble updating that ticket status. Please try again.',
        error: error.message
      };
    }
  }

  /**
   * TOOL: Send Customer Message
   * Voice: "Tell 47 they forgot their keys" "Message customer 23 that car is ready"
   */
  async sendCustomerMessage(ticketIdentifier, message, messageType = 'info') {
    try {
      logger.debug(`💬 Voice message: ${ticketIdentifier} - "${message}"`);
      
      const ticketResult = await this.findTicketByNumber(ticketIdentifier);
      if (!ticketResult.success) {
        return ticketResult;
      }

      const ticket = ticketResult.ticket;
      
      if (!ticket.customer_phone) {
        return {
          success: false,
          message: `No phone number on file for ticket #${ticketIdentifier}. Cannot send message.`,
          ticket: ticket
        };
      }

      // Send SMS
      const smsResult = await SMSService.sendMessage(
        ticket.customer_phone,
        message,
        { ticketId: ticket.id, type: messageType }
      );

      if (smsResult.success) {
        return {
          success: true,
          message: `Message sent to ${ticket.customer_name || 'customer'} at ${ticket.customer_phone}: "${message}"`,
          ticket: ticket,
          messageId: smsResult.messageId,
          action: 'message_sent'
        };
      } else {
        return {
          success: false,
          message: `Failed to send message to ticket #${ticketIdentifier}. ${smsResult.error}`,
          ticket: ticket
        };
      }

    } catch (error) {
      logger.error('Voice message failed:', error);
      return {
        success: false,
        message: 'Sorry, I had trouble sending that message. Please try again.',
        error: error.message
      };
    }
  }

  /**
   * TOOL: Get Parking Information
   * Voice: "Who parked the BMW?" "When was ticket 58 parked?"
   */
  async getParkingInfo(identifier) {
    try {
      let ticket;
      
      // Try to find by ticket number first, then by vehicle description
      if (/^\d+$/.test(identifier)) {
        const result = await this.findTicketByNumber(identifier);
        if (result.success) ticket = result.ticket;
      } else {
        const result = await this.findVehicleByDescription(identifier);
        if (result.success && result.ticket) ticket = result.ticket;
      }

      if (!ticket) {
        return {
          success: false,
          message: `Could not find vehicle or ticket for "${identifier}". Please be more specific.`
        };
      }

      const parkedBy = await this.getValetName(ticket.parked_by);
      const timeAgo = this.getTimeAgo(ticket.parked_at);
      const location = ticket.parking_details?.formatted || ticket.parking_location || 'Location not recorded';
      
      return {
        success: true,
        message: `${ticket.vehicle_color} ${ticket.vehicle_make} ${ticket.vehicle_model} was parked by ${parkedBy} ${timeAgo} at ${location}.`,
        ticket: ticket,
        parkingInfo: {
          parkedBy: parkedBy,
          parkedAt: ticket.parked_at,
          location: location,
          coordinates: ticket.parking_details?.coordinates
        },
        action: 'parking_info_retrieved'
      };

    } catch (error) {
      logger.error('Voice parking info failed:', error);
      return {
        success: false,
        message: 'Sorry, I had trouble getting that parking information. Please try again.',
        error: error.message
      };
    }
  }

  // Helper Methods
  parseVehicleDescription(description) {
    const colors = ['red', 'blue', 'white', 'black', 'silver', 'gray', 'green', 'yellow', 'orange', 'purple'];
    const makes = ['tesla', 'bmw', 'mercedes', 'audi', 'honda', 'toyota', 'ford', 'chevrolet', 'nissan', 'lexus'];
    
    const words = description.toLowerCase().split(' ');
    
    return {
      color: colors.find(color => words.includes(color)) || '',
      make: makes.find(make => words.includes(make)) || '',
      model: words.find(word => word.length > 2 && !colors.includes(word) && !makes.includes(word)) || ''
    };
  }

  async getValetName(valetId) {
    if (!valetId) return 'Unknown valet';
    
    try {
      const { data: valet } = await supabase
        .from('valets')
        .select('name, first_name, last_name')
        .eq('id', valetId)
        .single();
      
      return valet?.name || `${valet?.first_name} ${valet?.last_name}`.trim() || 'Unknown valet';
    } catch {
      return 'Unknown valet';
    }
  }

  getTimeAgo(timestamp) {
    if (!timestamp) return 'at an unknown time';
    
    const now = new Date();
    const then = new Date(timestamp);
    const diffMs = now - then;
    const diffMins = Math.floor(diffMs / 60000);
    
    if (diffMins < 1) return 'just now';
    if (diffMins < 60) return `${diffMins} minutes ago`;
    
    const diffHours = Math.floor(diffMins / 60);
    if (diffHours < 24) return `${diffHours} hours ago`;
    
    const diffDays = Math.floor(diffHours / 24);
    return `${diffDays} days ago`;
  }

  getStatusDescription(status) {
    const descriptions = {
      'created': 'Just created, not parked yet',
      'parked': 'Parked and secure',
      'requested': 'Customer requested, being retrieved',
      'retrieving': 'Valet is getting the vehicle',
      'ready': 'Ready at valet stand',
      'completed': 'Service completed'
    };
    
    return descriptions[status] || status;
  }

  getLocationInfo(ticket) {
    if (ticket.status === 'ready') {
      return 'Vehicle is at the valet stand.';
    }
    
    if (ticket.parking_location) {
      return `Parked at ${ticket.parking_location}.`;
    }
    
    return 'Parking location not recorded.';
  }

  validateStatusTransition(currentStatus, newStatus) {
    const validTransitions = {
      'created': ['parked'],
      'parked': ['requested'],
      'requested': ['retrieving'],
      'retrieving': ['ready'],
      'ready': ['completed']
    };
    
    const allowed = validTransitions[currentStatus] || [];
    
    if (allowed.includes(newStatus)) {
      return { valid: true };
    }
    
    return {
      valid: false,
      reason: `Invalid transition from ${currentStatus} to ${newStatus}`,
      allowedNext: allowed
    };
  }

  async handleStatusNotifications(ticket, newStatus) {
    const notifications = [];
    
    if (newStatus === 'ready' && ticket.customer_phone) {
      try {
        await SMSService.sendMessage(
          ticket.customer_phone,
          `Your ${ticket.vehicle_make} ${ticket.vehicle_model} is ready for pickup at the valet stand.`,
          { ticketId: ticket.id, type: 'ready_notification' }
        );
        notifications.push('Customer notified via SMS');
      } catch (error) {
        logger.error('Failed to send ready notification:', error);
      }
    }
    
    return {
      sent: notifications,
      message: notifications.length > 0 ? notifications.join('. ') : 'No notifications sent.'
    };
  }

  /**
   * TOOL: Customer Arrived
   * Voice: "Customer 47 is here" "Customer arrived for 58"
   */
  async customerArrived(ticketNumber) {
    try {
      logger.debug(`👋 Customer arrived for ticket: ${ticketNumber}`);

      const ticketResult = await this.findTicketByNumber(ticketNumber);
      if (!ticketResult.success) {
        return ticketResult;
      }

      const ticket = ticketResult.ticket;

      // Check if ticket is in a state where customer can pick up
      if (!['parked', 'requested', 'retrieving', 'ready'].includes(ticket.status)) {
        return {
          success: false,
          message: `Ticket #${ticketNumber} is ${ticket.status}. Customer cannot pick up yet.`,
          ticket: ticket,
          currentStatus: ticket.status
        };
      }

      // If already ready, just confirm
      if (ticket.status === 'ready') {
        return {
          success: true,
          message: `Ticket #${ticketNumber} is already ready for pickup. Vehicle is at valet stand.`,
          ticket: ticket,
          action: 'already_ready'
        };
      }

      // If parked or requested, start retrieval process
      const newStatus = ticket.status === 'parked' ? 'requested' : 'retrieving';

      const updateResult = await this.updateTicketStatus(ticketNumber, newStatus, {
        customer_arrived_at: new Date().toISOString(),
        retrieval_requested_by: 'customer_arrival'
      });

      if (updateResult.success) {
        // Send notification to team
        const vehicle = `${ticket.vehicle_color} ${ticket.vehicle_make} ${ticket.vehicle_model}`;
        const location = ticket.parking_details?.formatted || ticket.parking_location || 'Unknown location';

        return {
          success: true,
          message: `Customer arrived for ticket #${ticketNumber}. ${vehicle} at ${location}. Status updated to ${newStatus}.`,
          ticket: { ...ticket, status: newStatus },
          action: 'retrieval_started',
          retrievalInfo: {
            vehicle: vehicle,
            location: location,
            customerPhone: ticket.customer_phone
          }
        };
      }

      return updateResult;

    } catch (error) {
      logger.error('Customer arrival processing failed:', error);
      return {
        success: false,
        message: 'Sorry, I had trouble processing the customer arrival. Please try again.',
        error: error.message
      };
    }
  }
}

// Export singleton instance
export default new VoiceTicketTools();
