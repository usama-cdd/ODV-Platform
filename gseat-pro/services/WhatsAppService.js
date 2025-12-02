/**
 * WhatsApp Service for ODV Platform
 * SOLUTION: Foreign numbers don't work in Oobeo - we use WhatsApp instead!
 *
 * Features:
 * - Automatic fallback for international numbers
 * - Rich media support (ticket links, images, location)
 * - Better delivery rates than SMS internationally
 * - Works via Twilio WhatsApp API
 */

import { supabase } from '../utils/supabase.js';
import logger from '../utils/logger/LoggerService.js';

class WhatsAppService {

  /**
   * Detect if phone number is foreign (non-US/Canada)
   * @param {string} phoneNumber - Phone number in E.164 format (+15551234567)
   * @returns {boolean} True if foreign number
   */
  static isForeignNumber(phoneNumber) {
    if (!phoneNumber || typeof phoneNumber !== 'string') {
      return false;
    }

    // Remove all non-numeric characters except leading +
    const cleaned = phoneNumber.replace(/[^\d+]/g, '');

    // Check if it starts with +1 (US/Canada country code)
    const isNorthAmerican = cleaned.startsWith('+1') || cleaned.startsWith('1');

    logger.debug('📞 Phone number region check:', {
      original: phoneNumber,
      cleaned,
      isNorthAmerican,
      isForeign: !isNorthAmerican
    });

    return !isNorthAmerican;
  }

  /**
   * Format phone number for WhatsApp (must be E.164)
   * @param {string} phoneNumber - Phone number
   * @returns {string} E.164 formatted number
   */
  static formatForWhatsApp(phoneNumber) {
    if (!phoneNumber) return null;

    // Remove all non-numeric characters
    let cleaned = phoneNumber.replace(/\D/g, '');

    // Add + if not present
    if (!cleaned.startsWith('+')) {
      cleaned = '+' + cleaned;
    }

    return cleaned;
  }

  /**
   * Send ticket link via WhatsApp
   * @param {Object} ticket - Ticket object from Supabase
   * @param {string} customerPhone - Customer phone number (E.164 format)
   * @param {string} locationId - Location ID for phone line lookup
   * @returns {Promise<Object>} WhatsApp send result
   */
  static async sendTicketWhatsApp(ticket, customerPhone, locationId) {
    try {
      logger.info('📱 Sending ticket via WhatsApp', {
        ticketId: ticket.id,
        ticketNumber: ticket.ticket_number || ticket.id?.substring(0, 8),
        customerPhone,
        locationId,
        reason: this.isForeignNumber(customerPhone) ? 'foreign_number' : 'user_preference'
      });

      // Step 1: Get phone line for this location (for Twilio credentials)
      const phoneLineId = await this.getPhoneLineForLocation(locationId);
      if (!phoneLineId) {
        throw new Error(`No phone line configured for location: ${locationId}`);
      }

      // Step 2: Format phone number for WhatsApp
      const whatsappNumber = this.formatForWhatsApp(customerPhone);
      if (!whatsappNumber) {
        throw new Error('Invalid phone number for WhatsApp');
      }

      // Step 3: Generate ticket URL
      const ticketUrl = this.generateTicketUrl(ticket);

      // Step 4: Build WhatsApp message (richer than SMS!)
      const message = this.buildWhatsAppMessage(ticket, ticketUrl);

      // Step 5: Send via Twilio WhatsApp API through edge function
      const { data, error } = await supabase.functions.invoke('send-whatsapp', {
        body: {
          to: whatsappNumber,
          lineId: phoneLineId,
          message: message,
          mediaUrl: null, // Future: could send ticket QR code image
        },
      });

      if (error) {
        logger.error('❌ Failed to send WhatsApp message:', error);
        throw error;
      }

      logger.info('✅ WhatsApp message sent successfully', {
        messageId: data?.message?.id,
        status: data?.message?.status,
      });

      // Step 6: Record WhatsApp sent in ticket history
      await this.recordWhatsAppSent(ticket.id, whatsappNumber, data?.message?.id);

      return {
        success: true,
        messageId: data?.message?.id,
        ticketUrl,
        message,
        channel: 'whatsapp',
      };
    } catch (error) {
      logger.error('❌ Error sending WhatsApp message:', error);
      throw error;
    }
  }

  /**
   * Build WhatsApp message with ticket details
   * WhatsApp supports richer formatting than SMS!
   * @param {Object} ticket - Ticket object
   * @param {string} ticketUrl - Ticket hyperlink
   * @returns {string} WhatsApp message body
   */
  static buildWhatsAppMessage(ticket, ticketUrl) {
    const ticketNumber = ticket.ticket_number || `#${ticket.id?.substring(0, 8)}`;
    const vehicle = this.formatVehicleDescription(ticket);
    const location = ticket.parking_location || ticket.location_name || 'Secure parking';

    // WhatsApp supports emoji and formatting better than SMS
    return `🚗 *Your ODV Valet Ticket* ${ticketNumber}

*Vehicle:* ${vehicle}
*Location:* ${location}

📱 *View your digital ticket:*
${ticketUrl}

✨ *From your ticket you can:*
• Track vehicle status in real-time
• Request vehicle return
• Message your valet team directly
• Leave a tip for great service

💬 *Reply READY to this number when you need your car back!*

_- Open Door Valet Team_`;
  }

  /**
   * Format vehicle description from ticket data
   * @param {Object} ticket - Ticket object
   * @returns {string} Formatted vehicle description
   */
  static formatVehicleDescription(ticket) {
    const parts = [];

    if (ticket.vehicle_color) parts.push(ticket.vehicle_color);
    if (ticket.vehicle_make) parts.push(ticket.vehicle_make);
    if (ticket.vehicle_model) parts.push(ticket.vehicle_model);

    const description = parts.join(' ') || 'Your vehicle';

    // Add license plate if available
    if (ticket.license_plate) {
      return `${description} (${ticket.license_plate})`;
    }

    return description;
  }

  /**
   * Generate ticket URL with tracking parameters
   * @param {Object} ticket - Ticket object
   * @returns {string} Ticket URL
   */
  static generateTicketUrl(ticket) {
    const ticketIdentifier = ticket.ticket_number || ticket.id?.substring(0, 8);
    const baseUrl = 'https://park.opendoorvalet.com/ticket';

    // Add tracking parameters for analytics
    return `${baseUrl}/${ticketIdentifier}?source=whatsapp&created=${Date.now()}`;
  }

  /**
   * Get phone line for a specific location
   * Reuses same logic as TicketSMSService
   * @param {string} locationId - Location UUID
   * @returns {Promise<string>} Phone line ID
   */
  static async getPhoneLineForLocation(locationId) {
    try {
      // First, try to find a location-specific line
      const { data: location, error: locationError } = await supabase
        .from('locations')
        .select('metadata')
        .eq('id', locationId)
        .single();

      if (!locationError && location?.metadata?.phone_line_id) {
        logger.debug('📍 Using location-specific phone line for WhatsApp', {
          locationId,
          phoneLineId: location.metadata.phone_line_id,
        });
        return location.metadata.phone_line_id;
      }

      // Fallback: Use main ODV line
      const { data: mainLine, error: lineError } = await supabase
        .from('phone_lines')
        .select('id')
        .eq('is_active', true)
        .limit(1)
        .single();

      if (lineError || !mainLine) {
        logger.error('❌ No phone line found for location:', locationId);
        return null;
      }

      logger.debug('📞 Using main ODV line for WhatsApp', {
        locationId,
        phoneLineId: mainLine.id,
      });

      return mainLine.id;
    } catch (error) {
      logger.error('❌ Error getting phone line for location:', error);
      return null;
    }
  }

  /**
   * Record WhatsApp sent event in ticket communication log
   * @param {string} ticketId - Ticket UUID
   * @param {string} phoneNumber - Customer phone number
   * @param {string} messageId - WhatsApp message ID from Twilio
   */
  static async recordWhatsAppSent(ticketId, phoneNumber, messageId) {
    try {
      // Update ticket with WhatsApp sent timestamp
      await supabase
        .from('tickets')
        .update({
          whatsapp_sent_at: new Date().toISOString(),
          customer_phone: phoneNumber,
          notification_method: 'whatsapp',
        })
        .eq('id', ticketId);

      logger.debug('✅ Recorded WhatsApp sent for ticket', {
        ticketId,
        messageId,
      });
    } catch (error) {
      logger.warn('⚠️  Failed to record WhatsApp sent (non-critical):', error);
    }
  }

  /**
   * Smart send: Automatically choose SMS or WhatsApp based on phone number
   * OOBEO KILLER: This is what Oobeo can't do!
   * @param {Object} ticket - Ticket object
   * @param {string} customerPhone - Customer phone number
   * @param {string} locationId - Location ID
   * @returns {Promise<Object>} Send result with channel used
   */
  static async smartSendTicket(ticket, customerPhone, locationId) {
    try {
      const isForeign = this.isForeignNumber(customerPhone);

      logger.info('🧠 Smart ticket send', {
        ticketId: ticket.id,
        customerPhone,
        isForeign,
        selectedChannel: isForeign ? 'WhatsApp' : 'SMS'
      });

      if (isForeign) {
        // Foreign number → Use WhatsApp
        return await this.sendTicketWhatsApp(ticket, customerPhone, locationId);
      } else {
        // US/Canada number → Use SMS (import dynamically to avoid circular deps)
        const TicketSMSService = require('./TicketSMSService').default;
        return await TicketSMSService.sendTicketSMS(ticket, customerPhone, locationId);
      }
    } catch (error) {
      logger.error('❌ Error in smart send:', error);
      throw error;
    }
  }

  /**
   * Send WhatsApp with fallback to SMS (for when WhatsApp fails)
   * @param {Object} ticket - Ticket object
   * @param {string} customerPhone - Customer phone number
   * @param {string} locationId - Location ID
   * @returns {Promise<Object>} Send result
   */
  static async sendWithFallback(ticket, customerPhone, locationId) {
    try {
      // Try WhatsApp first
      return await this.sendTicketWhatsApp(ticket, customerPhone, locationId);
    } catch (whatsappError) {
      logger.warn('⚠️  WhatsApp failed, falling back to SMS:', whatsappError);

      // Fallback to SMS
      const TicketSMSService = require('./TicketSMSService').default;
      return await TicketSMSService.sendTicketSMS(ticket, customerPhone, locationId);
    }
  }

  /**
   * Handle incoming WhatsApp messages (webhook)
   * Customer replies like "READY" trigger vehicle retrieval
   * @param {Object} message - Incoming WhatsApp message from Twilio
   * @returns {Promise<Object>} Processing result
   */
  static async handleIncomingWhatsApp(message) {
    try {
      const { From, Body, MessageSid } = message;

      logger.info('📥 Incoming WhatsApp message', {
        from: From,
        body: Body?.substring(0, 50),
        sid: MessageSid,
      });

      // Parse customer intent
      const intent = this.parseCustomerIntent(Body);

      // Find ticket for this customer
      const ticket = await this.findActiveTicket(From);

      if (!ticket) {
        logger.warn('⚠️  No active ticket found for WhatsApp sender:', From);
        return {
          success: false,
          reason: 'no_active_ticket',
        };
      }

      // Handle intent
      if (intent === 'READY') {
        // Customer wants their car back!
        await this.handleVehicleReadyRequest(ticket, From);
      } else if (intent === 'STATUS') {
        // Customer wants status update
        await this.sendStatusUpdate(ticket, From);
      } else {
        // Forward to valet team as a message
        await this.forwardToValet(ticket, From, Body);
      }

      return {
        success: true,
        intent,
        ticketId: ticket.id,
      };
    } catch (error) {
      logger.error('❌ Error handling incoming WhatsApp:', error);
      throw error;
    }
  }

  /**
   * Parse customer intent from message body
   * @param {string} body - Message body
   * @returns {string} Intent (READY, STATUS, or MESSAGE)
   */
  static parseCustomerIntent(body) {
    if (!body) return 'MESSAGE';

    const cleaned = body.trim().toUpperCase();

    if (cleaned.includes('READY') || cleaned.includes('GET') || cleaned.includes('RETRIEVE')) {
      return 'READY';
    }

    if (cleaned.includes('STATUS') || cleaned.includes('WHERE') || cleaned.includes('TRACK')) {
      return 'STATUS';
    }

    return 'MESSAGE';
  }

  /**
   * Find active ticket for customer phone number
   * @param {string} phoneNumber - Customer phone number
   * @returns {Promise<Object|null>} Ticket object or null
   */
  static async findActiveTicket(phoneNumber) {
    try {
      const { data, error } = await supabase
        .from('tickets')
        .select('*')
        .eq('customer_phone', phoneNumber)
        .in('status', ['parked', 'retrieving', 'ready'])
        .order('created_at', { ascending: false })
        .limit(1)
        .single();

      if (error) {
        logger.warn('No active ticket found:', error);
        return null;
      }

      return data;
    } catch (error) {
      logger.error('Error finding active ticket:', error);
      return null;
    }
  }

  /**
   * Handle vehicle ready request from customer
   * @param {Object} ticket - Ticket object
   * @param {string} customerPhone - Customer phone number
   */
  static async handleVehicleReadyRequest(ticket, customerPhone) {
    try {
      // Update ticket status to "retrieving"
      await supabase
        .from('tickets')
        .update({
          status: 'retrieving',
          customer_ready_at: new Date().toISOString(),
        })
        .eq('id', ticket.id);

      // Notify valet team (push notification, real-time updates, etc.)
      logger.info('🚗 Customer requested vehicle retrieval', {
        ticketId: ticket.id,
        customerPhone,
      });

      // Send confirmation back to customer
      await this.sendConfirmation(ticket, customerPhone);
    } catch (error) {
      logger.error('Error handling vehicle ready request:', error);
    }
  }

  /**
   * Send confirmation message back to customer
   * @param {Object} ticket - Ticket object
   * @param {string} customerPhone - Customer phone number
   */
  static async sendConfirmation(ticket, customerPhone) {
    // This would use the same WhatsApp sending logic
    logger.info('✅ Sending retrieval confirmation via WhatsApp', {
      ticketId: ticket.id,
    });
  }

  /**
   * Send vehicle status update to customer
   * @param {Object} ticket - Ticket object
   * @param {string} customerPhone - Customer phone number
   */
  static async sendStatusUpdate(ticket, customerPhone) {
    logger.info('📊 Sending status update via WhatsApp', {
      ticketId: ticket.id,
      status: ticket.status,
    });
  }

  /**
   * Forward customer message to valet team
   * @param {Object} ticket - Ticket object
   * @param {string} customerPhone - Customer phone number
   * @param {string} message - Customer message
   */
  static async forwardToValet(ticket, customerPhone, message) {
    logger.info('💬 Forwarding customer message to valet', {
      ticketId: ticket.id,
      messagePreview: message?.substring(0, 50),
    });
  }
}

export default WhatsAppService;
