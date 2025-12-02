import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Alert,
  Share,
  Clipboard,
  Modal,
  Image,
} from 'react-native';
import { Ionicons } from '../../utils/VectorIcons';
import { COLORS } from '../../constants/colors';
import QRCode from 'react-native-qrcode-svg';
import TicketSMSService from '../../services/TicketSMSService';
import NFCTicketService from '../../services/NFCTicketService';
import AndroidSMSFallback from '../../services/AndroidSMSFallback';
import logger from '../../utils/logger/LoggerService';
import { Platform } from 'react-native';

/**
 * TicketDeliveryOptions - Multiple ways to deliver ticket link to customer
 * 
 * Options:
 * 1. SMS (Twilio) - Professional, reliable
 * 2. Native SMS - From valet's phone
 * 3. Email - Professional email delivery
 * 4. QR Code - Show/print for customer
 * 5. Share Link - Any app (WhatsApp, etc.)
 * 6. Copy Link - Manual delivery
 */
const TicketDeliveryOptions = ({
  ticket,
  customerPhone,
  valetName,
  valetId,
  locationId,
  onDeliveryComplete,
  visible,
  onClose,
  autoShowQR = false, // Auto-show QR code when modal opens
}) => {
  const [showQRCode, setShowQRCode] = useState(false);
  const [deliveryStatus, setDeliveryStatus] = useState({});
  const [isLoading, setIsLoading] = useState(false);
  const [nfcAvailable, setNfcAvailable] = useState(false);

  // Handle QR code close - mark delivery complete and close modal
  const handleQRClose = () => {
    setShowQRCode(false);
    onDeliveryComplete?.('qr');
    onClose?.();
  };

  // Generate ticket URL - Use ticket_number for customer-friendly display
  const ticketIdentifier = ticket.ticket_number || ticket.id; // Prefer ticket_number, fallback to ID
  const ticketUrl = `https://park.opendoorvalet.com/ticket/${ticketIdentifier}?source=manual&created=${Date.now()}`;

  // Display number for UI (use sequential number or short ID for readability)
  logger.debug('🎫 TicketDeliveryOptions received ticket:', {
    id: ticket.id,
    ticket_number: ticket.ticket_number,
    hasTicketNumber: 'ticket_number' in ticket,
    ticketKeys: Object.keys(ticket)
  });
  const ticketNumber = ticket.ticket_number || ticket.id?.substring(0, 8);

  // Check NFC availability on mount
  useEffect(() => {
    const checkNFC = async () => {
      const available = await NFCTicketService.isAvailable();
      setNfcAvailable(available);
    };
    checkNFC();
  }, []);

  // Listen for customer confirmation (via real-time subscription)
  useEffect(() => {
    if (!ticket?.id || !showQRCode) return;

    // Use existing supabase instance from utils
    const { supabase } = require('../../utils/supabase');

    logger.info('🔔 Setting up real-time listener for ticket:', ticket.id);

    // Subscribe to ticket updates
    const subscription = supabase
      .channel(`ticket-confirmation-${ticket.id}`)
      .on('postgres_changes', {
        event: 'UPDATE',
        schema: 'public',
        table: 'tickets',
        filter: `id=eq.${ticket.id}`
      }, (payload) => {
        logger.info('📡 Ticket update received:', payload.new);
        // If customer confirmed receipt, auto-close QR modal
        if (payload.new?.customer_confirmed_receipt && !ticket.customer_confirmed_receipt) {
          logger.info('✅ Customer confirmed receipt, closing QR modal');
          handleQRClose();
        }
      })
      .subscribe((status) => {
        logger.info('Subscription status:', status);
      });

    return () => {
      logger.info('🔇 Unsubscribing from ticket updates');
      subscription.unsubscribe();
    };
  }, [ticket?.id, ticket?.customer_confirmed_receipt, showQRCode]);

  // Auto-show QR code if requested (skip selection screen entirely)
  useEffect(() => {
    if (visible && autoShowQR) {
      logger.info('🎯 Auto-showing QR code (skip selection screen)');
      // Immediately show QR - no delay needed
      setShowQRCode(true);
      setDeliveryStatus(prev => ({ ...prev, qr_code: 'shown' }));
    }
  }, [visible, autoShowQR]);

  /**
   * Option 1: NFC Touch Transfer (Android only)
   */
  const shareViaNFC = async () => {
    setIsLoading(true);
    try {
      const result = await NFCTicketService.shareTicket(ticket, customerPhone);

      if (result.success) {
        setDeliveryStatus(prev => ({ ...prev, nfc: 'sent' }));
        Alert.alert('✅ NFC Transfer Complete!', 'Ticket link transferred via touch', [
          { text: 'OK', onPress: () => onDeliveryComplete?.('nfc') }
        ]);
      } else {
        throw new Error(result.error || 'NFC transfer failed');
      }

    } catch (error) {
      logger.error('NFC transfer failed:', error);

      if (error.message.includes('disabled')) {
        Alert.alert('NFC Disabled', 'Please enable NFC in Settings, or try another method', [
          { text: 'Enable NFC', onPress: () => NFCTicketService.promptEnableNFC() },
          { text: 'Use Other Method', style: 'cancel' }
        ]);
      } else {
        Alert.alert('NFC Failed', 'Touch transfer failed. Try QR code or share link instead.');
      }
    } finally {
      setIsLoading(false);
    }
  };

  /**
   * Option 2: Send SMS via Twilio (Professional)
   */
  const sendTwilioSMS = async () => {
    if (!customerPhone) {
      Alert.alert('No Phone Number', 'Customer phone number is required for SMS');
      return;
    }

    setIsLoading(true);
    try {
      await TicketSMSService.sendTicketSMS(ticket, customerPhone, locationId);
      
      setDeliveryStatus(prev => ({ ...prev, sms: 'sent' }));
      Alert.alert('SMS Sent!', 'Professional SMS sent via Twilio', [
        { text: 'OK', onPress: () => onDeliveryComplete?.('sms') }
      ]);
      
    } catch (error) {
      logger.error('Twilio SMS failed:', error);

      // Offer Android SMS fallback
      if (Platform.OS === 'android') {
        Alert.alert('SMS Failed', 'Professional SMS failed. Try sending from your phone instead?', [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Send from My Phone', onPress: () => sendAndroidSMS() },
          { text: 'Try Other Method', onPress: () => {} }
        ]);
      } else {
        Alert.alert('SMS Failed', 'Professional SMS failed. Try another method?', [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Try Other Method', onPress: () => {} }
        ]);
      }
    } finally {
      setIsLoading(false);
    }
  };

  /**
   * Android SMS Fallback
   */
  const sendAndroidSMS = async () => {
    if (!customerPhone) {
      Alert.alert('No Phone Number', 'Customer phone number is required for SMS');
      return;
    }

    setIsLoading(true);
    try {
      const result = await AndroidSMSFallback.sendTicketSMS(ticket, customerPhone, valetName);

      if (result.success) {
        setDeliveryStatus(prev => ({ ...prev, android_sms: 'sent' }));
        Alert.alert('✅ SMS Sent!', 'Ticket sent from your phone', [
          { text: 'OK', onPress: () => onDeliveryComplete?.('android_sms') }
        ]);
      } else if (result.cancelled) {
        Alert.alert('SMS Cancelled', 'You can try another delivery method');
      }

    } catch (error) {
      logger.error('Android SMS failed:', error);

      if (error.message.includes('permission')) {
        Alert.alert('Permission Required', 'SMS permission needed to send from your phone. Try QR code instead?');
      } else {
        Alert.alert('SMS Failed', 'Could not send from your phone. Try QR code or share link instead.');
      }
    } finally {
      setIsLoading(false);
    }
  };





  /**
   * Option 4: Show QR Code
   */
  const showQRCodeModal = () => {
    setShowQRCode(true);
    setDeliveryStatus(prev => ({ ...prev, qr_code: 'shown' }));
  };

  /**
   * Option 5: Share Link (WhatsApp, etc.)
   */
  const shareLink = async () => {
    try {
      const vehicle = `${ticket.vehicle_color || ''} ${ticket.vehicle_make || ''} ${ticket.vehicle_model || ''}`.trim();
      
      await Share.share({
        message: `🚗 Your ODV Valet Ticket #${ticketNumber}\n\n` +
                `Vehicle: ${vehicle}\n` +
                `View ticket & pay: ${ticketUrl}\n\n` +
                `Text READY when you're ready for your vehicle.`,
        url: ticketUrl,
        title: `Valet Ticket #${ticketNumber}`,
      });

      setDeliveryStatus(prev => ({ ...prev, share: 'shared' }));
      onDeliveryComplete?.('share');

    } catch (error) {
      logger.error('Share failed:', error);
    }
  };

  /**
   * Option 6: Copy Link
   */
  const copyLink = async () => {
    try {
      await Clipboard.setString(ticketUrl);
      setDeliveryStatus(prev => ({ ...prev, copy: 'copied' }));
      Alert.alert('Link Copied!', 'Ticket link copied to clipboard', [
        { text: 'OK', onPress: () => onDeliveryComplete?.('copy') }
      ]);
    } catch (error) {
      logger.error('Copy failed:', error);
      Alert.alert('Copy Failed', 'Could not copy link to clipboard');
    }
  };

  const getStatusIcon = (method) => {
    const status = deliveryStatus[method];
    if (status === 'sent' || status === 'shown' || status === 'shared' || status === 'copied') {
      return <Ionicons name="checkmark-circle" size={20} color={COLORS.success} />;
    }
    return null;
  };

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet">
      <View style={styles.container}>
        <View style={styles.header}>
          <Text style={styles.title}>Send Ticket to Customer</Text>
          <TouchableOpacity onPress={onClose} style={styles.closeButton}>
            <Ionicons name="close" size={24} color={COLORS.textPrimary} />
          </TouchableOpacity>
        </View>

        <View style={styles.ticketInfo}>
          <Text style={styles.ticketNumber}>Ticket #{ticketNumber}</Text>
          <Text style={styles.vehicleInfo}>
            {ticket.vehicle_color} {ticket.vehicle_make} {ticket.vehicle_model}
          </Text>
          <Text style={styles.licensePlate}>{ticket.license_plate}</Text>
        </View>

        <View style={styles.optionsContainer}>
          <Text style={styles.sectionTitle}>Choose Delivery Method:</Text>

          {/* NFC Touch Transfer (Android only) */}
          {nfcAvailable && Platform.OS === 'android' && (
            <TouchableOpacity
              style={styles.option}
              onPress={shareViaNFC}
              disabled={isLoading}
            >
              <View style={styles.optionLeft}>
                <Ionicons name="radio" size={24} color={COLORS.success} />
                <View style={styles.optionText}>
                  <Text style={styles.optionTitle}>Touch Transfer</Text>
                  <Text style={styles.optionSubtitle}>Touch phones together (NFC)</Text>
                </View>
              </View>
              <View style={styles.recommendedBadge}>
                <Text style={styles.recommendedText}>FASTEST</Text>
              </View>
              {getStatusIcon('nfc')}
            </TouchableOpacity>
          )}

          {/* SMS Option */}
          <TouchableOpacity
            style={[styles.option, !customerPhone && styles.optionDisabled]}
            onPress={sendTwilioSMS}
            disabled={!customerPhone || isLoading}
          >
            <View style={styles.optionLeft}>
              <Ionicons name="chatbubble-ellipses" size={24} color={COLORS.primary} />
              <View style={styles.optionText}>
                <Text style={styles.optionTitle}>Send SMS</Text>
                <Text style={styles.optionSubtitle}>Professional text message</Text>
              </View>
            </View>
            {getStatusIcon('sms')}
          </TouchableOpacity>



          {/* Manual Options */}
          <View style={styles.optionGroup}>
            <Text style={styles.groupTitle}>🔗 Manual Options</Text>
            
            <TouchableOpacity style={styles.option} onPress={showQRCodeModal}>
              <View style={styles.optionLeft}>
                <Ionicons name="qr-code" size={24} color={COLORS.warning} />
                <View style={styles.optionText}>
                  <Text style={styles.optionTitle}>Show QR Code</Text>
                  <Text style={styles.optionSubtitle}>Customer can scan</Text>
                </View>
              </View>
              {getStatusIcon('qr_code')}
            </TouchableOpacity>

            <TouchableOpacity style={styles.option} onPress={shareLink}>
              <View style={styles.optionLeft}>
                <Ionicons name="share" size={24} color={COLORS.info} />
                <View style={styles.optionText}>
                  <Text style={styles.optionTitle}>Share Link</Text>
                  <Text style={styles.optionSubtitle}>WhatsApp, AirDrop, etc.</Text>
                </View>
              </View>
              {getStatusIcon('share')}
            </TouchableOpacity>

            <TouchableOpacity style={styles.option} onPress={copyLink}>
              <View style={styles.optionLeft}>
                <Ionicons name="copy" size={24} color={COLORS.textSecondary} />
                <View style={styles.optionText}>
                  <Text style={styles.optionTitle}>Copy Link</Text>
                  <Text style={styles.optionSubtitle}>Manual delivery</Text>
                </View>
              </View>
              {getStatusIcon('copy')}
            </TouchableOpacity>
          </View>
        </View>

        {/* QR Code Modal */}
        <Modal
          visible={showQRCode}
          animationType="fade"
          transparent
          onRequestClose={handleQRClose}
        >
          <TouchableOpacity
            style={styles.qrModalOverlay}
            activeOpacity={1}
            onPress={handleQRClose}
          >
            <TouchableOpacity
              style={styles.qrModalContent}
              activeOpacity={1}
              onPress={(e) => e.stopPropagation()}
            >
              <View style={styles.qrHeader}>
                <Text style={styles.qrTitle}>Scan for Ticket</Text>
              </View>

              <View style={styles.qrCodeContainer}>
                <QRCode
                  value={ticketUrl}
                  size={200}
                  color={COLORS.darkBg}
                  backgroundColor="white"
                />
              </View>

              {/* Delivery Method Icons */}
              <View style={styles.deliveryIconsContainer}>
                {/* SMS */}
                <TouchableOpacity
                  style={styles.deliveryIconButton}
                  onPress={async () => {
                    if (!customerPhone) {
                      Alert.alert('Phone Required', 'Enter customer phone number to send SMS');
                      return;
                    }
                    try {
                      await TicketSMSService.sendTicketSMS(
                        customerPhone,
                        ticketUrl,
                        valetName,
                        ticket.ticket_number || ticket.id?.substring(0, 8)
                      );
                      Alert.alert('Success', 'SMS sent to customer');
                      handleQRClose();
                    } catch (error) {
                      logger.error('SMS send failed:', error);
                      Alert.alert('Error', 'Failed to send SMS');
                    }
                  }}
                >
                  <Ionicons name="chatbubble-ellipses" size={42} color={COLORS.vegasGold} />
                  <Text style={styles.deliveryIconLabel}>SMS</Text>
                </TouchableOpacity>

                {/* AirDrop (iOS) or Share (Android) */}
                <TouchableOpacity
                  style={styles.deliveryIconButton}
                  onPress={async () => {
                    try {
                      await Share.share({
                        message: `Your parking ticket is ready! View it here: ${ticketUrl}`,
                        title: 'Parking Ticket',
                      });
                      handleQRClose();
                    } catch (error) {
                      logger.error('Share failed:', error);
                    }
                  }}
                >
                  <Ionicons
                    name={Platform.OS === 'ios' ? 'airplane' : 'share-social'}
                    size={42}
                    color={COLORS.vegasGold}
                  />
                  <Text style={styles.deliveryIconLabel}>
                    {Platform.OS === 'ios' ? 'AirDrop' : 'Share'}
                  </Text>
                </TouchableOpacity>

                {/* NFC (Android only) */}
                {Platform.OS === 'android' && nfcAvailable && (
                  <TouchableOpacity
                    style={styles.deliveryIconButton}
                    onPress={async () => {
                      try {
                        await NFCTicketService.writeTicketToNFC(ticketUrl, ticket.ticket_number);
                        Alert.alert('Success', 'Hold phone near NFC tag to write');
                        handleQRClose();
                      } catch (error) {
                        logger.error('NFC write failed:', error);
                        Alert.alert('Error', 'Failed to write NFC');
                      }
                    }}
                  >
                    <Ionicons name="radio" size={42} color={COLORS.vegasGold} />
                    <Text style={styles.deliveryIconLabel}>NFC</Text>
                  </TouchableOpacity>
                )}
              </View>

              <TouchableOpacity
                onPress={handleQRClose}
                style={{marginTop: 20}}
              >
                <Image
                  source={require('../../assets/images/odv-logo.png')}
                  style={{width: 240, height: 240}}
                  resizeMode="contain"
                />
              </TouchableOpacity>
            </TouchableOpacity>
          </TouchableOpacity>
        </Modal>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  title: {
    fontSize: 20,
    fontWeight: 'bold',
    color: COLORS.textPrimary,
  },
  closeButton: {
    padding: 8,
  },
  ticketInfo: {
    padding: 20,
    backgroundColor: COLORS.cardBackground,
    margin: 16,
    borderRadius: 12,
  },
  ticketNumber: {
    fontSize: 18,
    fontWeight: 'bold',
    color: COLORS.primary,
    marginBottom: 4,
  },
  vehicleInfo: {
    fontSize: 16,
    color: COLORS.textPrimary,
    marginBottom: 2,
  },
  licensePlate: {
    fontSize: 14,
    color: COLORS.textSecondary,
  },
  optionsContainer: {
    flex: 1,
    padding: 16,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.textPrimary,
    marginBottom: 16,
  },
  optionGroup: {
    marginBottom: 20,
  },
  groupTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.textSecondary,
    marginBottom: 8,
  },
  option: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    backgroundColor: COLORS.cardBackground,
    borderRadius: 12,
    marginBottom: 8,
  },
  optionDisabled: {
    opacity: 0.5,
  },
  optionLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  optionText: {
    marginLeft: 12,
    flex: 1,
  },
  optionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  optionSubtitle: {
    fontSize: 14,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  recommendedBadge: {
    backgroundColor: COLORS.success,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 4,
    marginRight: 8,
  },
  recommendedText: {
    color: 'white',
    fontSize: 10,
    fontWeight: 'bold',
  },
  // QR Code Modal Styles
  qrModalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.8)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  qrModalContent: {
    backgroundColor: 'white',
    borderRadius: 20,
    padding: 30,
    alignItems: 'center',
    margin: 20,
  },
  qrHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    width: '100%',
    marginBottom: 20,
  },
  qrTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: COLORS.vegasGold, // Changed from textPrimary (white) to vegas gold
  },
  qrCloseX: {
    padding: 8,
  },
  qrCodeContainer: {
    padding: 20,
    backgroundColor: 'white',
    borderRadius: 12,
    marginBottom: 20,
  },
  deliveryIconsContainer: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
    width: '100%',
    paddingVertical: 20,
    gap: 20,
  },
  deliveryIconButton: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: 18,
    minWidth: 95,
    borderWidth: 2,
    borderColor: '#888',
    borderRadius: 12,
    backgroundColor: 'rgba(0, 0, 0, 0.05)',
  },
  deliveryIconLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.vegasGold, // Changed from textPrimary to vegas gold for visibility
    marginTop: 10,
  },
  qrConfirmButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.success, // Green for confirmation
    paddingHorizontal: 40,
    paddingVertical: 16,
    borderRadius: 12,
    marginTop: 10,
  },
  qrConfirmButtonText: {
    color: 'white',
    fontSize: 18,
    fontWeight: 'bold',
  },
});

export default TicketDeliveryOptions;
