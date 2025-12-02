import { Platform, PermissionsAndroid, Alert, Linking } from 'react-native';
import SendSMS from 'react-native-sms';
import logger from '../utils/logger/LoggerService';

/**
 * AndroidSMSFallback - Native Android SMS as last resort
 * 
 * Only used when:
 * 1. Twilio SMS fails
 * 2. NFC not available
 * 3. Customer wants SMS specifically
 * 
 * Handles permissions and graceful fallbacks
 */
class AndroidSMSFallback {

  /**
   * Check if SMS is available on this device
   */
  static async isAvailable() {
    if (Platform.OS !== 'android') {
      return false;
    }

    try {
      // Check if SMS permission is granted
      const hasPermission = await PermissionsAndroid.check(
        PermissionsAndroid.PERMISSIONS.SEND_SMS
      );
      
      return hasPermission;
    } catch (error) {
      logger.error('SMS availability check failed:', error);
      return false;
    }
  }

  /**
   * Request SMS permission from user
   */
  static async requestSMSPermission() {
    if (Platform.OS !== 'android') {
      return false;
    }

    try {
      const granted = await PermissionsAndroid.request(
        PermissionsAndroid.PERMISSIONS.SEND_SMS,
        {
          title: 'SMS Permission Required',
          message: 'This app needs SMS permission to send ticket links when other methods fail.',
          buttonNeutral: 'Ask Me Later',
          buttonNegative: 'Cancel',
          buttonPositive: 'OK',
        }
      );

      return granted === PermissionsAndroid.RESULTS.GRANTED;
    } catch (error) {
      logger.error('SMS permission request failed:', error);
      return false;
    }
  }

  /**
   * Send ticket via native Android SMS
   * @param {Object} ticket - Ticket object
   * @param {string} customerPhone - Customer phone number
   * @param {string} valetName - Valet name
   * @returns {Promise<Object>} Result object
   */
  static async sendTicketSMS(ticket, customerPhone, valetName = 'Your Valet') {
    try {
      logger.debug('📱 Attempting Android SMS fallback...');

      // Check platform
      if (Platform.OS !== 'android') {
        throw new Error('Android SMS only available on Android devices');
      }

      // Check and request permission
      let hasPermission = await this.isAvailable();
      
      if (!hasPermission) {
        logger.debug('📱 Requesting SMS permission...');
        hasPermission = await this.requestSMSPermission();
        
        if (!hasPermission) {
          throw new Error('SMS permission denied by user');
        }
      }

      // Generate ticket data
      const ticketNumber = ticket.ticket_number || ticket.id?.substring(0, 8);
      const ticketUrl = `https://park.opendoorvalet.com/ticket/${ticketNumber}?source=android_sms&created=${Date.now()}`;
      
      const vehicle = `${ticket.vehicle_color || ''} ${ticket.vehicle_make || ''} ${ticket.vehicle_model || ''}`.trim();
      
      // Create SMS message
      const message = `🚗 Your ODV Valet Ticket #${ticketNumber}\n\n` +
                     `Vehicle: ${vehicle}\n` +
                     `License: ${ticket.license_plate}\n\n` +
                     `View ticket & pay: ${ticketUrl}\n\n` +
                     `Text READY when you want your vehicle back.\n\n` +
                     `- ${valetName}`;

      // Send SMS using react-native-sms
      const smsOptions = {
        body: message,
        recipients: [customerPhone],
        successTypes: ['sent', 'queued'],
        allowAndroidSendWithoutReadPermission: true
      };

      return new Promise((resolve, reject) => {
        SendSMS.send(smsOptions, (completed, cancelled, error) => {
          if (completed) {
            logger.debug('✅ Android SMS sent successfully');
            resolve({
              success: true,
              method: 'android_sms',
              message: 'SMS sent via Android',
              ticketUrl: ticketUrl
            });
          } else if (cancelled) {
            logger.debug('⚠️ Android SMS cancelled by user');
            resolve({
              success: false,
              cancelled: true,
              message: 'SMS cancelled by user'
            });
          } else if (error) {
            logger.error('❌ Android SMS failed:', error);
            reject(new Error(`Android SMS failed: ${error}`));
          } else {
            logger.error('❌ Android SMS failed: Unknown error');
            reject(new Error('Android SMS failed: Unknown error'));
          }
        });
      });

    } catch (error) {
      logger.error('❌ Android SMS fallback failed:', error);
      throw error;
    }
  }

  /**
   * Open SMS app with pre-filled message (alternative approach)
   */
  static async openSMSApp(ticket, customerPhone, valetName = 'Your Valet') {
    try {
      if (Platform.OS !== 'android') {
        throw new Error('SMS app opening only available on Android');
      }

      // Generate message
      const ticketNumber = ticket.ticket_number || ticket.id?.substring(0, 8);
      const ticketUrl = `https://park.opendoorvalet.com/ticket/${ticketNumber}?source=sms_app&created=${Date.now()}`;
      
      const vehicle = `${ticket.vehicle_color || ''} ${ticket.vehicle_make || ''} ${ticket.vehicle_model || ''}`.trim();
      
      const message = `🚗 Your ODV Valet Ticket #${ticketNumber}\n\n` +
                     `Vehicle: ${vehicle}\n` +
                     `View ticket: ${ticketUrl}\n\n` +
                     `Text READY when ready.\n- ${valetName}`;

      // Create SMS URL
      const smsUrl = `sms:${customerPhone}?body=${encodeURIComponent(message)}`;
      
      // Open SMS app
      const canOpen = await Linking.canOpenURL(smsUrl);
      if (canOpen) {
        await Linking.openURL(smsUrl);
        return {
          success: true,
          method: 'sms_app',
          message: 'SMS app opened with ticket message'
        };
      } else {
        throw new Error('Cannot open SMS app on this device');
      }

    } catch (error) {
      logger.error('❌ SMS app opening failed:', error);
      throw error;
    }
  }

  /**
   * Get SMS status and guidance
   */
  static async getSMSStatus() {
    if (Platform.OS !== 'android') {
      return {
        available: false,
        reason: 'SMS fallback only available on Android',
        suggestion: 'Use QR code or share link instead'
      };
    }

    try {
      const hasPermission = await this.isAvailable();
      
      if (hasPermission) {
        return {
          available: true,
          reason: 'Android SMS ready as fallback',
          suggestion: 'Can send SMS when Twilio fails'
        };
      } else {
        return {
          available: false,
          reason: 'SMS permission not granted',
          suggestion: 'Grant SMS permission to enable fallback'
        };
      }
    } catch (error) {
      return {
        available: false,
        reason: 'Cannot check SMS status',
        suggestion: 'Use other delivery methods'
      };
    }
  }

  /**
   * Show permission explanation to user
   */
  static showPermissionExplanation() {
    Alert.alert(
      '📱 SMS Fallback',
      'We can use your phone\'s SMS as a backup when our professional SMS service fails.\n\n' +
      'This requires SMS permission, but we only use it as a last resort.\n\n' +
      'Your choice - you can always use QR codes or share links instead!',
      [
        { text: 'No Thanks', style: 'cancel' },
        { text: 'Grant Permission', onPress: () => this.requestSMSPermission() }
      ]
    );
  }
}

export default AndroidSMSFallback;
