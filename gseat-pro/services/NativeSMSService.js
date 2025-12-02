/**
 * Native SMS Service
 * Allows valets to send ticket links from their personal phone via native SMS app
 * GAME CHANGER: Works offline, more personal, FREE!
 */

import { Linking, Platform, Alert, NativeModules, PermissionsAndroid } from 'react-native';
import { supabase } from '../utils/supabase';
import AsyncStorage from '@react-native-async-storage/async-storage';

const { SmsModule } = NativeModules;

class NativeSMSService {

  /**
   * Send ticket link via valet's phone (AUTOMATIC on Android)
   * Android: Sends automatically using SmsManager
   * iOS: Opens SMS app pre-filled (manual send)
   */
  static async sendTicketLink(ticket, customerPhone, valetName, valetId) {
    try {
      // Generate ticket URL - ticket_number is now numeric (integer)
      const ticketNumber = ticket.ticket_number || ticket.id?.substring(0, 8).toUpperCase() || 'UNKNOWN';
      const ticketUrl = `https://park.opendoorvalet.com/ticket/${ticketNumber}`;

      console.log('📱 [NativeSMS] Building ticket link:', {
        ticket_number: ticket.ticket_number,
        ticket_number_type: typeof ticket.ticket_number,
        ticket_id: ticket.id,
        calculated_ticketNumber: ticketNumber,
        final_url: ticketUrl
      });

      // Build personalized SMS message
      const message = this.buildSMSMessage(ticket, ticketUrl, valetName);

      // ANDROID: Automatic sending with SmsManager
      if (Platform.OS === 'android' && SmsModule) {
        return await this.sendAutomaticSMS(ticket, customerPhone, message, valetId, valetName, ticketUrl);
      }

      // iOS: Manual sending via SMS app
      return await this.sendManualSMS(ticket, customerPhone, message, valetId, valetName, ticketUrl);

    } catch (error) {
      console.error('Error sending native SMS:', error);
      Alert.alert(
        'SMS Error',
        'Could not send SMS. Try using Twilio method instead.',
        [{ text: 'OK' }]
      );
      return {
        success: false,
        error: error.message
      };
    }
  }

  /**
   * Send SMS automatically on Android using native SmsManager
   */
  static async sendAutomaticSMS(ticket, customerPhone, message, valetId, valetName, ticketUrl) {
    try {
      // Check SMS permission
      const hasPermission = await SmsModule.hasPermission();

      if (!hasPermission) {
        // Request permission using PermissionsAndroid
        const granted = await PermissionsAndroid.request(
          PermissionsAndroid.PERMISSIONS.SEND_SMS,
          {
            title: 'SMS Permission',
            message: 'ODV needs permission to send SMS from your phone to customers',
            buttonNeutral: 'Ask Me Later',
            buttonNegative: 'Cancel',
            buttonPositive: 'OK',
          }
        );

        if (granted !== PermissionsAndroid.RESULTS.GRANTED) {
          console.log('SMS permission denied, falling back to manual');
          // Fallback to manual SMS
          return await this.sendManualSMS(ticket, customerPhone, message, valetId, valetName, ticketUrl);
        }
      }

      // Send SMS automatically
      const result = await SmsModule.sendSms(customerPhone, message);

      if (result.success) {
        // Log the send
        await this.logNativeSMS(ticket.id, customerPhone, valetId, valetName);

        return {
          success: true,
          method: 'native_automatic',
          ticketUrl,
          message: 'SMS sent automatically from your phone'
        };
      }

      throw new Error('SMS send failed');

    } catch (error) {
      console.error('Automatic SMS failed, falling back to manual:', error);
      // Fallback to manual SMS
      return await this.sendManualSMS(ticket, customerPhone, message, valetId, valetName, ticketUrl);
    }
  }

  /**
   * Send SMS manually by opening SMS app (iOS or Android fallback)
   */
  static async sendManualSMS(ticket, customerPhone, message, valetId, valetName, ticketUrl) {
    // Format SMS URL for platform
    const smsUrl = Platform.select({
      ios: `sms:${customerPhone}&body=${encodeURIComponent(message)}`,
      android: `sms:${customerPhone}?body=${encodeURIComponent(message)}`
    });

    // Check if device can open SMS
    const canOpen = await Linking.canOpenURL(smsUrl);

    if (!canOpen) {
      throw new Error('Cannot open SMS app on this device');
    }

    // Open native SMS app with pre-filled message
    await Linking.openURL(smsUrl);

    // Log the send attempt (will confirm when valet actually sends)
    await this.logNativeSMS(ticket.id, customerPhone, valetId, valetName);

    return {
      success: true,
      method: 'native_manual',
      ticketUrl,
      message: 'SMS app opened with ticket link ready to send'
    };
  }

  /**
   * Build SMS message body with ticket link
   * Personalized with valet's name for that human touch
   */
  static buildSMSMessage(ticket, ticketUrl, valetName) {
    const vehicle = this.formatVehicle(ticket);
    const location = ticket.parking_location || ticket.location_name || 'Secure parking';

    return `🚗 Your ODV Valet Ticket

${ticketUrl}

Vehicle: ${vehicle}
Location: ${location}

View your digital ticket to:
• Track vehicle status
• Request return
• Message me directly
• Leave a tip

Text me here when ready for your car!

- ${valetName}`;
  }

  /**
   * Format vehicle description from ticket data
   */
  static formatVehicle(ticket) {
    const parts = [
      ticket.vehicle_color,
      ticket.vehicle_make,
      ticket.vehicle_model
    ].filter(Boolean);

    if (parts.length > 0) {
      const vehicle = parts.join(' ');
      return ticket.license_plate ? `${vehicle} (${ticket.license_plate})` : vehicle;
    }

    return ticket.vehicle || 'Your vehicle';
  }

  /**
   * Log native SMS send in database
   * Tracks that valet OPENED sms app (actual send is up to them)
   */
  static async logNativeSMS(ticketId, customerPhone, valetId, valetName) {
    try {
      const timestamp = new Date().toISOString();

      // Update ticket record
      const { error: ticketError } = await supabase
        .from('tickets')
        .update({
          native_sms_sent_at: timestamp,
          native_sms_sent_by: valetId,
          sms_method: 'native'
        })
        .eq('id', ticketId);

      if (ticketError) {
        console.warn('Could not update ticket SMS log:', ticketError);
      }

      // Store in AsyncStorage for offline capability
      await this.storeOfflineLog({
        ticket_id: ticketId,
        customer_phone: customerPhone,
        valet_id: valetId,
        valet_name: valetName,
        sent_at: timestamp,
        method: 'native'
      });

      console.log(`✅ Native SMS logged for ticket ${ticketId}`);

    } catch (error) {
      console.error('Error logging native SMS:', error);
      // Don't throw - logging shouldn't block the flow
    }
  }

  /**
   * Store SMS log offline for later sync
   */
  static async storeOfflineLog(logData) {
    try {
      const existingLogs = await AsyncStorage.getItem('native_sms_queue');
      const logs = existingLogs ? JSON.parse(existingLogs) : [];

      logs.push(logData);

      await AsyncStorage.setItem('native_sms_queue', JSON.stringify(logs));
    } catch (error) {
      console.error('Error storing offline SMS log:', error);
    }
  }

  /**
   * Sync offline SMS logs when back online
   */
  static async syncOfflineLogs() {
    try {
      const logsJson = await AsyncStorage.getItem('native_sms_queue');
      if (!logsJson) return;

      const logs = JSON.parse(logsJson);
      if (logs.length === 0) return;

      console.log(`📤 Syncing ${logs.length} offline SMS logs...`);

      for (const log of logs) {
        const { error } = await supabase
          .from('tickets')
          .update({
            native_sms_sent_at: log.sent_at,
            native_sms_sent_by: log.valet_id,
            sms_method: 'native'
          })
          .eq('id', log.ticket_id);

        if (error) {
          console.warn('Failed to sync SMS log:', error);
        }
      }

      // Clear synced logs
      await AsyncStorage.removeItem('native_sms_queue');
      console.log('✅ Offline SMS logs synced');

    } catch (error) {
      console.error('Error syncing offline SMS logs:', error);
    }
  }

  /**
   * Check if native SMS is available on device
   */
  static async isAvailable() {
    try {
      const testUrl = Platform.select({
        ios: 'sms:',
        android: 'sms:'
      });

      return await Linking.canOpenURL(testUrl);
    } catch (error) {
      return false;
    }
  }

  /**
   * Get SMS method preference for valet
   */
  static async getPreference(valetId) {
    try {
      const pref = await AsyncStorage.getItem(`sms_method_${valetId}`);
      return pref || 'twilio'; // Default to Twilio
    } catch (error) {
      return 'twilio';
    }
  }

  /**
   * Set SMS method preference for valet
   */
  static async setPreference(valetId, method) {
    try {
      await AsyncStorage.setItem(`sms_method_${valetId}`, method);
    } catch (error) {
      console.error('Error saving SMS preference:', error);
    }
  }
}

export default NativeSMSService;
