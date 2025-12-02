import { supabase } from '../config/supabase';
import TicketSMSService from './TicketSMSService';
import NFCTicketService from './NFCTicketService';
import logger from '../utils/logger/LoggerService';
import { Platform } from 'react-native';

/**
 * TicketDeliveryService - Manages multiple delivery methods for ticket links
 * 
 * Provides fallback chain:
 * 1. SMS (Twilio) - Primary professional method
 * 2. Native SMS - Fallback from valet's phone
 * 3. Email - Alternative for customers without SMS
 * 4. Manual methods - QR code, share, copy link
 */
class TicketDeliveryService {
  
  /**
   * Attempt to deliver ticket using best available method
   * @param {Object} ticket - Ticket object
   * @param {string} customerPhone - Customer phone number
   * @param {Object} options - Delivery options
   * @returns {Object} Delivery result
   */
  static async deliverTicket(ticket, customerPhone, options = {}) {
    const {
      valetName = 'Your Valet',
      valetId,
      locationId,
      preferredMethod = 'auto', // 'auto', 'sms', 'email', 'manual'
      fallbackEnabled = true
    } = options;

    logger.debug('🚀 Starting ticket delivery', {
      ticketId: ticket.id,
      customerPhone: !!customerPhone,
      customerEmail: !!ticket.customer_email,
      preferredMethod
    });

    const deliveryResults = [];

    try {
      // Auto-select best method if not specified
      if (preferredMethod === 'auto') {
        // Try NFC first on Android (fastest method)
        if (Platform.OS === 'android') {
          const nfcAvailable = await NFCTicketService.isAvailable();
          if (nfcAvailable) {
            return {
              success: false,
              method: 'nfc_available',
              message: 'NFC available - show touch transfer option',
              requiresManualDelivery: true,
              preferNFC: true
            };
          }
        }

        // Fallback to SMS if available
        if (customerPhone) {
          return await this.deliverViaSMS(ticket, customerPhone, locationId, valetName, valetId, fallbackEnabled);
        } else {
          return {
            success: false,
            method: 'none',
            message: 'No phone number available. Use manual delivery methods.',
            requiresManualDelivery: true
          };
        }
      }

      // Specific method requested
      switch (preferredMethod) {
        case 'nfc':
          return await this.deliverViaNFC(ticket, customerPhone);

        case 'sms':
          return await this.deliverViaSMS(ticket, customerPhone, locationId, valetName, valetId, fallbackEnabled);

        case 'qr':
          return {
            success: true,
            method: 'qr',
            message: 'QR code ready to display',
            requiresManualDelivery: true,
            ticketUrl: this.generateTicketUrl(ticket)
          };

        case 'share':
        case 'copy':
        case 'manual':
          return {
            success: true,
            method: preferredMethod,
            message: 'Manual delivery methods available',
            requiresManualDelivery: true,
            ticketUrl: this.generateTicketUrl(ticket)
          };

        default:
          throw new Error(`Unknown delivery method: ${preferredMethod}`);
      }

    } catch (error) {
      logger.error('❌ Ticket delivery failed:', error);
      return {
        success: false,
        method: preferredMethod,
        error: error.message,
        requiresManualDelivery: true
      };
    }
  }

  /**
   * Deliver ticket via NFC (Android only)
   */
  static async deliverViaNFC(ticket, customerPhone = null) {
    try {
      logger.debug('📱 Attempting NFC delivery...');

      const nfcResult = await NFCTicketService.shareTicket(ticket, customerPhone);

      if (nfcResult.success) {
        await this.recordDelivery(ticket.id, 'nfc', 'nfc_transfer');
        return {
          success: true,
          method: 'nfc',
          message: 'Ticket shared via NFC touch',
          ticketUrl: nfcResult.ticketUrl
        };
      } else {
        throw new Error(nfcResult.error || 'NFC transfer failed');
      }

    } catch (error) {
      logger.error('❌ NFC delivery failed:', error);
      throw error;
    }
  }

  /**
   * Deliver ticket via SMS (Twilio only)
   */
  static async deliverViaSMS(ticket, customerPhone, locationId, valetName, valetId, fallbackEnabled = true) {
    if (!customerPhone) {
      throw new Error('Customer phone number is required for SMS delivery');
    }

    try {
      // Twilio SMS (only reliable method)
      logger.debug('📱 Sending SMS via Twilio...');
      const twilioResult = await TicketSMSService.sendTicketSMS(ticket, customerPhone, locationId);

      if (twilioResult.success) {
        await this.recordDelivery(ticket.id, 'sms_twilio', customerPhone, twilioResult.messageId);
        return {
          success: true,
          method: 'sms_twilio',
          message: 'SMS sent successfully',
          messageId: twilioResult.messageId,
          ticketUrl: twilioResult.ticketUrl
        };
      }

    } catch (twilioError) {
      logger.error('❌ SMS delivery failed:', twilioError.message);
      throw new Error(`SMS delivery failed: ${twilioError.message}`);
    }
  }



  /**
   * Generate ticket URL
   */
  static generateTicketUrl(ticket) {
    const ticketNumber = ticket.ticket_number || ticket.id?.substring(0, 8);
    return `https://park.opendoorvalet.com/ticket/${ticketNumber}?source=delivery&created=${Date.now()}`;
  }

  /**
   * Record delivery attempt in database
   */
  static async recordDelivery(ticketId, method, recipient, messageId = null) {
    try {
      const { error } = await supabase
        .from('ticket_communications')
        .insert({
          ticket_id: ticketId,
          type: `delivery_${method}`,
          recipient: recipient,
          message_id: messageId,
          sent_at: new Date().toISOString(),
          status: 'sent'
        });

      if (error) {
        logger.warn('Failed to record delivery:', error);
      }
    } catch (error) {
      logger.warn('Failed to record delivery:', error);
    }
  }

  /**
   * Get delivery history for a ticket
   */
  static async getDeliveryHistory(ticketId) {
    try {
      const { data, error } = await supabase
        .from('ticket_communications')
        .select('*')
        .eq('ticket_id', ticketId)
        .like('type', 'delivery_%')
        .order('sent_at', { ascending: false });

      if (error) throw error;

      return data || [];
    } catch (error) {
      logger.error('Failed to get delivery history:', error);
      return [];
    }
  }

  /**
   * Check if ticket has been successfully delivered
   */
  static async isTicketDelivered(ticketId) {
    try {
      const history = await this.getDeliveryHistory(ticketId);
      return history.some(record => record.status === 'sent');
    } catch (error) {
      logger.error('Failed to check delivery status:', error);
      return false;
    }
  }

  /**
   * Get available delivery methods for customer
   */
  static async getAvailableDeliveryMethods(customerPhone) {
    const methods = [];

    // NFC first (Android only, fastest method)
    if (Platform.OS === 'android') {
      const nfcAvailable = await NFCTicketService.isAvailable();
      if (nfcAvailable) {
        methods.push(
          { id: 'nfc', name: 'Touch Transfer', icon: 'radio', primary: true, fastest: true }
        );
      }
    }

    // SMS second
    if (customerPhone) {
      methods.push(
        { id: 'sms_twilio', name: 'Send SMS', icon: 'chatbubble-ellipses', primary: true }
      );
    }

    // Manual methods always available
    methods.push(
      { id: 'qr_code', name: 'Show QR Code', icon: 'qr-code', primary: false },
      { id: 'share', name: 'Share Link', icon: 'share', primary: false },
      { id: 'copy', name: 'Copy Link', icon: 'copy', primary: false }
    );

    return methods;
  }

  /**
   * Validate delivery options
   */
  static validateDeliveryOptions(customerPhone) {
    const issues = [];

    if (!customerPhone) {
      issues.push('No phone number provided - only manual delivery available');
    }

    if (customerPhone && !/^\+?[\d\s\-\(\)]+$/.test(customerPhone)) {
      issues.push('Invalid phone number format');
    }

    return {
      isValid: issues.length === 0,
      issues: issues,
      hasAutomaticOptions: !!customerPhone
    };
  }
}

export default TicketDeliveryService;
