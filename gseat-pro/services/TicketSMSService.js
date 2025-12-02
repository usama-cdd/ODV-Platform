/**
 * Ticket SMS Service
 * Sends customer ticket links via Twilio through Supabase edge functions
 * Supports multi-location (50+ locations simultaneous)
 */

import { supabase } from '../utils/supabase.js';
import logger from '../utils/logger/LoggerService.js';

class TicketSMSService {
  /**
   * Send ticket SMS with hyperlink to customer
   * @param {Object} ticket - Ticket object from Supabase
   * @param {string} customerPhone - Customer phone number (E.164 format)
   * @param {string} locationId - Location ID for multi-location support
   * @returns {Promise<Object>} SMS result
   */
  static async sendTicketSMS(ticket, customerPhone, locationId) {
    try {
      logger.debug('📱 Sending ticket SMS', {
        ticketId: ticket.id,
        ticketNumber: ticket.ticket_number || ticket.id?.substring(0, 8),
        customerPhone,
        locationId,
      });

      // Step 1: Get phone line for this location
      const phoneLineId = await this.getPhoneLineForLocation(locationId);
      if (!phoneLineId) {
        throw new Error(`No phone line configured for location: ${locationId}`);
      }

      // Step 2: Generate ticket URL
      const ticketUrl = this.generateTicketUrl(ticket);

      // Step 3: Build SMS message
      const smsBody = this.buildTicketMessage(ticket, ticketUrl);

      // Step 4: Send SMS via phone-send-sms edge function
      const { data, error } = await supabase.functions.invoke('phone-send-sms', {
        body: {
          to: customerPhone,
          lineId: phoneLineId,
          body: smsBody,
        },
      });

      if (error) {
        logger.error('❌ Failed to send ticket SMS:', error);
        throw error;
      }

      logger.debug('✅ Ticket SMS sent successfully', {
        messageId: data?.message?.id,
        status: data?.message?.status,
      });

      // Step 5: Record SMS sent in ticket history
      await this.recordSMSSent(ticket.id, customerPhone, data?.message?.id);

      return {
        success: true,
        messageId: data?.message?.id,
        ticketUrl,
        smsBody,
      };
    } catch (error) {
      logger.error('❌ Error sending ticket SMS:', error);
      throw error;
    }
  }

  /**
   * Get phone line for a specific location
   * Supports 50+ locations with dedicated or shared lines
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
        logger.debug('📍 Using location-specific phone line', {
          locationId,
          phoneLineId: location.metadata.phone_line_id,
        });
        return location.metadata.phone_line_id;
      }

      // Fallback: Use main ODV line for all locations
      const { data: mainLine, error: lineError } = await supabase
        .from('phone_lines')
        .select('id')
        .eq('twilio_number', '+18555257127')
        .eq('status', 'active')
        .single();

      if (lineError || !mainLine) {
        logger.error('❌ No phone line found for location:', locationId);
        return null;
      }

      logger.debug('📞 Using main ODV line', {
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
   * Generate ticket URL with tracking parameters
   * @param {Object} ticket - Ticket object
   * @returns {string} Ticket URL
   */
  static generateTicketUrl(ticket) {
    const ticketIdentifier = ticket.ticket_number || ticket.id;
    const baseUrl = 'https://park.opendoorvalet.com/ticket';

    // Add tracking parameters for analytics
    return `${baseUrl}/${ticketIdentifier}?source=sms&created=${Date.now()}`;
  }

  /**
   * Build SMS message with ticket details and hyperlink
   * @param {Object} ticket - Ticket object
   * @param {string} ticketUrl - Ticket hyperlink
   * @returns {string} SMS message body
   */
  static buildTicketMessage(ticket, ticketUrl) {
    const ticketNumber = ticket.ticket_number || `#${ticket.id?.substring(0, 8)}`;
    const vehicle = this.formatVehicleDescription(ticket);

    return `🚗 Your ODV Valet Ticket ${ticketNumber}

Vehicle: ${vehicle}
Location: ${ticket.parking_location || 'Secure parking'}

📱 View your digital ticket:
${ticketUrl}

✨ From your ticket you can:
• Track vehicle status
• Request vehicle return
• Message your valet team
• Leave a tip

Text READY to this number when you need your vehicle back!

- Open Door Valet Team`;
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
   * Record SMS sent event in ticket communication log
   * @param {string} ticketId - Ticket UUID
   * @param {string} phoneNumber - Customer phone number
   * @param {string} messageId - SMS message ID from Supabase
   */
  static async recordSMSSent(ticketId, phoneNumber, messageId) {
    try {
      // Update ticket with SMS sent timestamp
      await supabase
        .from('tickets')
        .update({
          sms_sent_at: new Date().toISOString(),
          customer_phone: phoneNumber,
        })
        .eq('id', ticketId);

      logger.debug('✅ Recorded SMS sent for ticket', {
        ticketId,
        messageId,
      });
    } catch (error) {
      logger.warn('⚠️  Failed to record SMS sent (non-critical):', error);
    }
  }

  /**
   * Send bulk ticket SMS for multiple customers
   * Supports 50+ locations sending simultaneously
   * @param {Array<Object>} tickets - Array of ticket objects with customer phones
   * @returns {Promise<Object>} Bulk send results
   */
  static async sendBulkTicketSMS(tickets) {
    logger.debug('📨 Sending bulk ticket SMS', {
      count: tickets.length,
      locations: [...new Set(tickets.map(t => t.location_id))].length,
    });

    const results = {
      total: tickets.length,
      sent: 0,
      failed: 0,
      errors: [],
    };

    // Send in parallel batches of 10 to avoid rate limits
    const batchSize = 10;
    for (let i = 0; i < tickets.length; i += batchSize) {
      const batch = tickets.slice(i, i + batchSize);

      const promises = batch.map(ticket =>
        this.sendTicketSMS(
          ticket,
          ticket.customer_phone,
          ticket.location_id
        )
          .then(() => {
            results.sent++;
          })
          .catch(error => {
            results.failed++;
            results.errors.push({
              ticketId: ticket.id,
              error: error.message,
            });
          })
      );

      await Promise.all(promises);
    }

    logger.debug('✅ Bulk SMS complete', results);
    return results;
  }
}

export default TicketSMSService;
