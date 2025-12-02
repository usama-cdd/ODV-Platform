import { Platform } from 'react-native';
import NFCTicketService from './NFCTicketService';
import TicketDeliveryService from './TicketDeliveryService';
import logger from '../utils/logger/LoggerService';

/**
 * SmartDeliveryService - Intelligently chooses best delivery method
 * 
 * Considers:
 * - Valet device (Android/iPhone)
 * - Customer device (if detectable)
 * - Available contact info
 * - Method compatibility
 */
class SmartDeliveryService {

  /**
   * Get smart delivery recommendations based on context
   * @param {Object} context - Delivery context
   * @returns {Array} Ordered list of recommended methods
   */
  static async getSmartRecommendations(context = {}) {
    const {
      customerPhone,
      valetDevice = Platform.OS, // 'android' or 'ios'
      customerDevice = null, // 'android', 'ios', or null if unknown
      locationBusy = false, // Is valet stand busy?
      customerPreference = null // Any known preference
    } = context;

    const recommendations = [];

    try {
      // Scenario 1: Android valet → Android customer (BEST)
      if (valetDevice === 'android' && customerDevice === 'android') {
        const nfcAvailable = await NFCTicketService.isAvailable();
        if (nfcAvailable) {
          recommendations.push({
            method: 'nfc',
            priority: 1,
            reason: 'Touch transfer - fastest for Android to Android',
            icon: 'radio',
            badge: 'FASTEST',
            instructions: 'Touch phones together'
          });
        }
      }

      // Scenario 2: Android valet → iPhone customer
      if (valetDevice === 'android' && customerDevice === 'ios') {
        recommendations.push({
          method: 'qr_code',
          priority: 1,
          reason: 'QR scan - best for Android to iPhone',
          icon: 'qr-code',
          badge: 'RECOMMENDED',
          instructions: 'Show QR code for customer to scan'
        });
      }

      // Scenario 3: iPhone valet → Any customer
      if (valetDevice === 'ios') {
        recommendations.push({
          method: 'qr_code',
          priority: 1,
          reason: 'QR scan - universal method',
          icon: 'qr-code',
          badge: 'BEST OPTION',
          instructions: 'Show QR code for customer to scan'
        });
      }

      // Scenario 4: Unknown customer device - use universal methods
      if (!customerDevice) {
        // If Android valet, try NFC first
        if (valetDevice === 'android') {
          const nfcAvailable = await NFCTicketService.isAvailable();
          if (nfcAvailable) {
            recommendations.push({
              method: 'nfc',
              priority: 1,
              reason: 'Touch transfer - try first (Android only)',
              icon: 'radio',
              badge: 'TRY FIRST',
              instructions: 'Touch phones together (Android customers only)'
            });
          }
        }

        // QR code as universal backup
        recommendations.push({
          method: 'qr_code',
          priority: 2,
          reason: 'QR scan - works for all smartphones',
          icon: 'qr-code',
          badge: 'UNIVERSAL',
          instructions: 'Show QR code for customer to scan'
        });
      }

      // SMS if phone number available
      if (customerPhone) {
        recommendations.push({
          method: 'sms',
          priority: locationBusy ? 1 : 3, // Higher priority when busy
          reason: locationBusy ? 'SMS - fastest when busy' : 'SMS - reliable backup',
          icon: 'chatbubble-ellipses',
          badge: locationBusy ? 'WHEN BUSY' : null,
          instructions: 'Send professional text message'
        });
      }

      // Always include manual methods
      recommendations.push(
        {
          method: 'share',
          priority: 4,
          reason: 'Share link - customer chooses app',
          icon: 'share',
          instructions: 'Let customer pick their preferred app'
        },
        {
          method: 'copy',
          priority: 5,
          reason: 'Copy link - manual backup',
          icon: 'copy',
          instructions: 'Copy and paste manually'
        }
      );

      // Sort by priority and return
      return recommendations.sort((a, b) => a.priority - b.priority);

    } catch (error) {
      logger.error('Smart delivery recommendations failed:', error);
      
      // Fallback to basic recommendations
      return [
        { method: 'qr_code', priority: 1, reason: 'Universal QR scan', icon: 'qr-code' },
        { method: 'sms', priority: 2, reason: 'SMS backup', icon: 'chatbubble-ellipses' },
        { method: 'copy', priority: 3, reason: 'Manual copy', icon: 'copy' }
      ];
    }
  }

  /**
   * Detect customer device type (if possible)
   * @param {string} userAgent - User agent string if available
   * @returns {string|null} 'android', 'ios', or null
   */
  static detectCustomerDevice(userAgent = null) {
    if (!userAgent) return null;

    const ua = userAgent.toLowerCase();
    
    if (ua.includes('iphone') || ua.includes('ipad') || ua.includes('ipod')) {
      return 'ios';
    }
    
    if (ua.includes('android')) {
      return 'android';
    }
    
    return null;
  }

  /**
   * Get delivery method compatibility matrix
   */
  static getCompatibilityMatrix() {
    return {
      'android_to_android': {
        best: 'nfc',
        alternatives: ['qr_code', 'sms', 'share'],
        note: 'Touch transfer works perfectly'
      },
      'android_to_ios': {
        best: 'qr_code',
        alternatives: ['sms', 'share'],
        note: 'NFC not supported by iOS'
      },
      'ios_to_android': {
        best: 'qr_code',
        alternatives: ['sms', 'share'],
        note: 'iPhone cannot send via NFC'
      },
      'ios_to_ios': {
        best: 'qr_code',
        alternatives: ['sms', 'airdrop', 'share'],
        note: 'AirDrop available between iPhones'
      },
      'unknown': {
        best: 'qr_code',
        alternatives: ['nfc', 'sms', 'share'],
        note: 'QR code works universally'
      }
    };
  }

  /**
   * Get user-friendly explanation for method choice
   */
  static getMethodExplanation(valetDevice, customerDevice, method) {
    const scenarios = {
      'android_android_nfc': 'Touch phones together - works perfectly between Android devices!',
      'android_ios_qr': 'QR code scan - iPhones can\'t receive NFC, but QR works great!',
      'ios_any_qr': 'QR code scan - universal method that works with any smartphone',
      'busy_sms': 'SMS - fastest when the valet stand is busy',
      'fallback_manual': 'Manual methods - reliable backup when automatic methods fail'
    };

    const key = `${valetDevice}_${customerDevice || 'any'}_${method}`;
    return scenarios[key] || scenarios[`fallback_${method}`] || 'Reliable delivery method';
  }

  /**
   * Provide smart guidance to valet
   */
  static getValetGuidance(context) {
    const { valetDevice, customerDevice, customerPhone } = context;

    if (valetDevice === 'android' && !customerDevice) {
      return {
        title: 'Smart Tip',
        message: 'Try "Touch Transfer" first - if customer has Android, it\'ll work instantly. If iPhone, you\'ll see other options.',
        icon: 'bulb'
      };
    }

    if (valetDevice === 'android' && customerDevice === 'ios') {
      return {
        title: 'iPhone Customer',
        message: 'QR code works best for iPhone customers - they can scan with their camera.',
        icon: 'phone-portrait'
      };
    }

    if (!customerPhone) {
      return {
        title: 'No Phone Number',
        message: 'QR code or share link work great without needing their phone number.',
        icon: 'qr-code'
      };
    }

    return null;
  }
}

export default SmartDeliveryService;
