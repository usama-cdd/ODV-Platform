import NfcManager, { NfcTech, Ndef } from 'react-native-nfc-manager';
import { Platform, Alert } from 'react-native';
import logger from '../utils/logger/LoggerService';

/**
 * NFCTicketService - Touch-to-transfer ticket links via NFC
 * 
 * Perfect for valet operations:
 * - Instant transfer (just touch phones)
 * - No typing required
 * - Professional, high-tech experience
 * - Works offline (no internet needed for transfer)
 */
class NFCTicketService {
  
  static isInitialized = false;
  static isSupported = null;

  /**
   * Initialize NFC Manager
   */
  static async initialize() {
    if (this.isInitialized) return true;

    try {
      // Only works on Android
      if (Platform.OS !== 'android') {
        this.isSupported = false;
        return false;
      }

      const supported = await NfcManager.isSupported();
      this.isSupported = supported;

      if (supported) {
        await NfcManager.start();
        this.isInitialized = true;
        logger.debug('✅ NFC initialized successfully');
        return true;
      } else {
        logger.debug('❌ NFC not supported on this device');
        return false;
      }
    } catch (error) {
      logger.error('❌ NFC initialization failed:', error);
      this.isSupported = false;
      return false;
    }
  }

  /**
   * Check if NFC is available and enabled
   */
  static async isAvailable() {
    try {
      if (Platform.OS !== 'android') return false;
      
      if (!this.isInitialized) {
        await this.initialize();
      }

      if (!this.isSupported) return false;

      // Check if NFC is enabled
      const enabled = await NfcManager.isEnabled();
      return enabled;
    } catch (error) {
      logger.error('❌ NFC availability check failed:', error);
      return false;
    }
  }

  /**
   * Share ticket via NFC (Android only)
   * @param {Object} ticket - Ticket object
   * @param {string} customerPhone - Customer phone (optional)
   * @returns {Promise<Object>} Result object
   */
  static async shareTicket(ticket, customerPhone = null) {
    try {
      logger.debug('📱 Starting NFC ticket share...');

      // Check availability
      const available = await this.isAvailable();
      if (!available) {
        throw new Error('NFC not available on this device');
      }

      // Generate ticket data
      const ticketNumber = ticket.ticket_number || ticket.id?.substring(0, 8);
      const ticketUrl = `https://park.opendoorvalet.com/ticket/${ticketNumber}?source=nfc&created=${Date.now()}`;
      
      const ticketData = {
        ticketNumber: ticketNumber,
        ticketUrl: ticketUrl,
        vehicle: `${ticket.vehicle_color || ''} ${ticket.vehicle_make || ''} ${ticket.vehicle_model || ''}`.trim(),
        licensePlate: ticket.license_plate,
        instructions: 'Text READY when you want your vehicle back',
        timestamp: new Date().toISOString(),
        source: 'nfc_transfer'
      };

      // Create NFC message
      const message = this.createNFCMessage(ticketData);

      // Start NFC sharing session
      await NfcManager.requestTechnology(NfcTech.Ndef);

      // Show instructions to user
      Alert.alert(
        '📱 NFC Ready',
        'Touch the customer\'s phone to transfer the ticket link',
        [
          { 
            text: 'Cancel', 
            onPress: () => this.cancelNFCSession(),
            style: 'cancel'
          }
        ]
      );

      // Write the message and wait for connection
      await NfcManager.ndefHandler.writeNdefMessage(message);

      // Success
      logger.debug('✅ NFC ticket shared successfully');
      
      return {
        success: true,
        method: 'nfc',
        message: 'Ticket shared via NFC touch',
        ticketUrl: ticketUrl,
        ticketData: ticketData
      };

    } catch (error) {
      logger.error('❌ NFC ticket sharing failed:', error);
      
      // Clean up
      await this.cancelNFCSession();
      
      // Handle specific error types
      if (error.message.includes('not available')) {
        return {
          success: false,
          error: 'NFC not available on this device',
          suggestion: 'Try QR code or share link instead'
        };
      } else if (error.message.includes('disabled')) {
        return {
          success: false,
          error: 'NFC is disabled',
          suggestion: 'Ask customer to enable NFC in Settings'
        };
      } else {
        return {
          success: false,
          error: 'NFC transfer failed',
          suggestion: 'Try QR code or share link instead'
        };
      }
    }
  }

  /**
   * Create NFC NDEF message with ticket data
   */
  static createNFCMessage(ticketData) {
    try {
      // Create multiple record types for maximum compatibility
      const records = [
        // 1. URL record (most important - direct link)
        Ndef.uriRecord(ticketData.ticketUrl),
        
        // 2. Text record with ticket info
        Ndef.textRecord(
          `🚗 ODV Valet Ticket #${ticketData.ticketNumber}\n` +
          `Vehicle: ${ticketData.vehicle}\n` +
          `License: ${ticketData.licensePlate}\n` +
          `Link: ${ticketData.ticketUrl}\n` +
          `Instructions: ${ticketData.instructions}`
        ),
        
        // 3. JSON data record for apps that can parse it
        Ndef.textRecord(JSON.stringify(ticketData), 'en', 'application/json')
      ];

      return records;
    } catch (error) {
      logger.error('❌ Failed to create NFC message:', error);
      throw error;
    }
  }

  /**
   * Cancel NFC session and clean up
   */
  static async cancelNFCSession() {
    try {
      await NfcManager.cancelTechnologyRequest();
      logger.debug('🔄 NFC session cancelled');
    } catch (error) {
      logger.warn('⚠️ Error cancelling NFC session:', error);
    }
  }

  /**
   * Check NFC status and provide user guidance
   */
  static async getNFCStatus() {
    try {
      if (Platform.OS !== 'android') {
        return {
          available: false,
          enabled: false,
          reason: 'NFC only available on Android devices',
          suggestion: 'Use QR code or share link instead'
        };
      }

      const supported = await NfcManager.isSupported();
      if (!supported) {
        return {
          available: false,
          enabled: false,
          reason: 'This device does not support NFC',
          suggestion: 'Use QR code or share link instead'
        };
      }

      const enabled = await NfcManager.isEnabled();
      if (!enabled) {
        return {
          available: true,
          enabled: false,
          reason: 'NFC is disabled on this device',
          suggestion: 'Enable NFC in Settings → Connected devices → NFC'
        };
      }

      return {
        available: true,
        enabled: true,
        reason: 'NFC ready for ticket sharing',
        suggestion: 'Touch phones together to transfer ticket'
      };

    } catch (error) {
      logger.error('❌ NFC status check failed:', error);
      return {
        available: false,
        enabled: false,
        reason: 'Unable to check NFC status',
        suggestion: 'Use QR code or share link instead'
      };
    }
  }

  /**
   * Prompt user to enable NFC if disabled
   */
  static promptEnableNFC() {
    Alert.alert(
      '📱 Enable NFC',
      'To use touch-to-transfer, please enable NFC in your phone settings:\n\n' +
      '1. Go to Settings\n' +
      '2. Connected devices (or Connections)\n' +
      '3. Turn on NFC\n\n' +
      'Then try again!',
      [
        { text: 'Use Other Method', style: 'cancel' },
        { text: 'OK', style: 'default' }
      ]
    );
  }

  /**
   * Clean up NFC resources
   */
  static async cleanup() {
    try {
      if (this.isInitialized) {
        await this.cancelNFCSession();
        await NfcManager.stop();
        this.isInitialized = false;
        logger.debug('🔄 NFC cleanup completed');
      }
    } catch (error) {
      logger.warn('⚠️ NFC cleanup error:', error);
    }
  }
}

export default NFCTicketService;
