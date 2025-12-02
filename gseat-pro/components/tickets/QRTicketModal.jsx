/**
 * QRTicketModal - Show QR code immediately after photo is taken
 *
 * ⚡ OPTIMIZATION: Display QR while AI photo analysis happens in background
 * - Photo taken → Ticket created → QR shown (5-10 seconds)
 * - Valet can show guest QR immediately while photo AI processes (19.1s)
 * - Then delivery method selector appears after photo analysis complete
 */

import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Modal,
  ActivityIndicator,
  Share,
  ScrollView,
  Alert,
  Platform,
} from 'react-native';
import QRCode from 'react-native-qrcode-svg';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import { COLORS } from '../../constants/colors';
import logger from '../../utils/logger/LoggerService';

const QRTicketModal = ({
  visible = false,
  ticketId,
  ticketNumber,
  qrValue, // URL or data to encode in QR
  customerPhone,
  vehicleInfo,
  locationName,
  onPhotoAnalysisComplete, // Called when AI finishes analyzing photo
  onClose,
  onDeliveryMethodSelect, // Called when user selects delivery method
  photoProcessingStatus = 'processing', // 'processing', 'complete', 'error'
  photoAnalysisError = null,
}) => {
  const [qrSize] = useState(240);
  const [showDeliverySelector, setShowDeliverySelector] = useState(false);
  const [selectedDeliveryMethod, setSelectedDeliveryMethod] = useState(null);

  // 🎉 Show delivery method selector immediately (not waiting for photo analysis)
  // Valet can offer SMS/NFC/AirDrop while photo analyzes in background
  useEffect(() => {
    if (visible && qrValue) {
      // Show delivery options immediately after QR is generated
      setTimeout(() => {
        setShowDeliverySelector(true);
      }, 100);
    }
  }, [visible, qrValue]);

  // Watch for photo analysis completion (separate from delivery options)
  useEffect(() => {
    if (visible && photoProcessingStatus === 'complete') {
      onPhotoAnalysisComplete?.();
    }
  }, [visible, photoProcessingStatus, onPhotoAnalysisComplete]);

  const handleShareQR = async () => {
    try {
      const message = `🅿️ Valet Ticket #${ticketNumber}\n\nVehicle: ${vehicleInfo || 'N/A'}\nLocation: ${locationName || 'N/A'}\n\nScan QR code above to check your vehicle status!`;

      await Share.share({
        message,
        title: `Ticket #${ticketNumber}`,
        url: qrValue, // iOS only
      });
    } catch (error) {
      logger.error('Error sharing QR:', error);
      Alert.alert('Share failed', 'Could not share QR code');
    }
  };

  const handleDeliveryMethodSelect = (method) => {
    setSelectedDeliveryMethod(method);
    onDeliveryMethodSelect?.(method);

    // Close modal after selection
    setTimeout(() => {
      onClose?.();
    }, 500);
  };

  const deliveryMethods = [
    {
      id: 'qr_only',
      name: 'Guest Scans QR',
      icon: 'qrcode-scan',
      description: 'Guest uses their phone',
      color: '#aea36d', // Vegas Gold
    },
    {
      id: 'sms',
      name: 'Send via SMS',
      icon: 'message-text',
      description: 'Text ticket link',
      color: '#4A90E2',
    },
    {
      id: 'nfc',
      name: 'NFC Tap',
      icon: 'nfc',
      description: 'Tap to guest\'s phone',
      color: '#FF6B6B',
    },
    {
      id: 'airdrop',
      name: 'AirDrop',
      icon: 'apple-ios',
      description: 'iOS device nearby',
      color: '#555',
      platform: 'ios',
    },
  ];

  // Filter AirDrop for iOS only
  const availableMethods = deliveryMethods.filter(
    method => !method.platform || Platform.OS === method.platform
  );

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <View style={styles.container}>
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity onPress={onClose} style={styles.closeButton}>
            <Icon name="close" size={24} color={COLORS.vegasGold} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Ticket QR Code</Text>
          <View style={styles.spacer} />
        </View>

        {/* Main content */}
        <ScrollView
          style={styles.content}
          contentContainerStyle={styles.contentContainer}
          showsVerticalScrollIndicator={false}
        >
          {/* Ticket Number */}
          <View style={styles.ticketNumberBox}>
            <Text style={styles.ticketLabel}>Ticket #</Text>
            <Text style={styles.ticketNumber}>{ticketNumber || 'Processing...'}</Text>
          </View>

          {/* QR Code */}
          <View style={styles.qrContainer}>
            {qrValue ? (
              <View style={styles.qrBox}>
                <QRCode
                  value={qrValue}
                  size={qrSize}
                  backgroundColor="#fff"
                  color="#000"
                  quietZone={10}
                />
              </View>
            ) : (
              <View style={[styles.qrBox, styles.qrPlaceholder]}>
                <ActivityIndicator size="large" color={COLORS.vegasGold} />
                <Text style={styles.generatingText}>Generating QR Code...</Text>
              </View>
            )}
          </View>

          {/* Vehicle Info */}
          {vehicleInfo && vehicleInfo !== 'Analyzing...' && (
            <View style={styles.infoBox}>
              <Icon name="car" size={16} color={COLORS.vegasGold} />
              <Text style={styles.infoText}>{vehicleInfo}</Text>
            </View>
          )}

          {/* Location Info */}
          {locationName && (
            <View style={styles.infoBox}>
              <Icon name="map-marker" size={16} color={COLORS.vegasGold} />
              <Text style={styles.infoText}>{locationName}</Text>
            </View>
          )}

          {/* Anonymous Indicator */}
          {!customerPhone && (
            <View style={styles.anonymousBox}>
              <Icon name="incognito" size={16} color={COLORS.vegasGold} />
              <Text style={styles.anonymousText}>Anonymous Ticket - Guest can stay private</Text>
            </View>
          )}

          {/* Photo Analysis Status */}
          <View style={styles.statusSection}>
            {photoProcessingStatus === 'processing' && (
              <View style={styles.statusItem}>
                <ActivityIndicator size="small" color={COLORS.vegasGold} />
                <Text style={styles.statusText}>Analyzing vehicle photo...</Text>
              </View>
            )}
            {photoProcessingStatus === 'complete' && (
              <View style={styles.statusItem}>
                <Icon name="check-circle" size={20} color="#4CAF50" />
                <Text style={styles.statusText}>Photo analysis complete!</Text>
              </View>
            )}
            {photoProcessingStatus === 'error' && (
              <View style={styles.statusItem}>
                <Icon name="alert-circle" size={20} color="#FF6B6B" />
                <Text style={styles.statusText}>
                  {photoAnalysisError || 'Photo analysis failed'}
                </Text>
              </View>
            )}
          </View>

          {/* Share button (always available) */}
          <TouchableOpacity
            style={styles.shareButton}
            onPress={handleShareQR}
            disabled={!qrValue}
          >
            <Icon name="share-variant" size={20} color={COLORS.darkBg} />
            <Text style={styles.shareButtonText}>Share QR Code</Text>
          </TouchableOpacity>

          {/* Delivery Method Selector - appears after photo analysis complete */}
          {showDeliverySelector && (
            <View style={styles.deliverySection}>
              <Text style={styles.deliveryTitle}>How should guest receive ticket?</Text>

              <View style={styles.methodsGrid}>
                {availableMethods.map((method) => {
                  const isSelected = selectedDeliveryMethod === method.id;

                  return (
                    <TouchableOpacity
                      key={method.id}
                      style={[
                        styles.methodCard,
                        isSelected && styles.methodCardSelected,
                        isSelected && { borderColor: method.color },
                      ]}
                      onPress={() => handleDeliveryMethodSelect(method.id)}
                    >
                      <Icon
                        name={method.icon}
                        size={28}
                        color={isSelected ? method.color : '#999'}
                      />
                      <Text style={[
                        styles.methodName,
                        isSelected && { color: '#000' },
                      ]}>
                        {method.name}
                      </Text>
                      <Text style={styles.methodDescription}>
                        {method.description}
                      </Text>
                      {isSelected && (
                        <View style={[styles.selectedCheckmark, { backgroundColor: method.color }]}>
                          <Icon name="check" size={16} color="#fff" />
                        </View>
                      )}
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>
          )}

          {/* Instructions */}
          <View style={styles.instructionsBox}>
            <Icon name="lightbulb-outline" size={16} color={COLORS.vegasGold} />
            <Text style={styles.instructionsText}>
              {showDeliverySelector
                ? 'Offer guest their choice: Scan QR, text, NFC tap, or AirDrop'
                : `Guest scans QR code to see their vehicle status (Ticket #${ticketNumber})`}
            </Text>
          </View>
        </ScrollView>

        {/* Footer action button */}
        <View style={styles.footer}>
          <TouchableOpacity
            style={styles.continueButton}
            onPress={onClose}
          >
            <Text style={styles.continueButtonText}>
              {selectedDeliveryMethod ? 'Done' : 'Continue'}
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
    paddingTop: 12,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: COLORS.textPrimary,
  },
  closeButton: {
    padding: 8,
  },
  spacer: {
    width: 40,
  },
  content: {
    flex: 1,
  },
  contentContainer: {
    padding: 20,
    paddingBottom: 30,
  },
  ticketNumberBox: {
    backgroundColor: '#f5f5f5',
    borderRadius: 12,
    paddingVertical: 16,
    paddingHorizontal: 20,
    marginBottom: 24,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.vegasGold,
  },
  ticketLabel: {
    fontSize: 12,
    color: '#999',
    fontWeight: '600',
    marginBottom: 4,
  },
  ticketNumber: {
    fontSize: 32,
    fontWeight: 'bold',
    color: COLORS.vegasGold,
  },
  qrContainer: {
    alignItems: 'center',
    marginBottom: 24,
  },
  qrBox: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 3,
  },
  qrPlaceholder: {
    width: 280,
    height: 280,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f9f9f9',
    borderWidth: 2,
    borderColor: '#e0e0e0',
    borderStyle: 'dashed',
  },
  generatingText: {
    marginTop: 12,
    color: '#999',
    fontSize: 14,
  },
  infoBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f9f9f9',
    borderRadius: 8,
    padding: 12,
    marginBottom: 8,
    gap: 12,
  },
  infoText: {
    flex: 1,
    fontSize: 14,
    color: COLORS.textPrimary,
  },
  anonymousBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(174, 163, 109, 0.15)',
    borderRadius: 8,
    borderLeftWidth: 3,
    borderLeftColor: COLORS.vegasGold,
    padding: 12,
    marginBottom: 8,
    gap: 10,
  },
  anonymousText: {
    flex: 1,
    fontSize: 13,
    color: COLORS.vegasGold,
    fontWeight: '500',
  },
  statusSection: {
    marginVertical: 16,
  },
  statusItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  statusText: {
    fontSize: 14,
    color: COLORS.textPrimary,
    fontWeight: '500',
  },
  shareButton: {
    backgroundColor: COLORS.vegasGold,
    borderRadius: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    marginBottom: 16,
    gap: 8,
  },
  shareButtonText: {
    color: COLORS.darkBg,
    fontWeight: 'bold',
    fontSize: 14,
  },
  deliverySection: {
    marginTop: 20,
    paddingTop: 20,
    borderTopWidth: 1,
    borderTopColor: '#e0e0e0',
  },
  deliveryTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: COLORS.textPrimary,
    marginBottom: 14,
  },
  methodsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  methodCard: {
    flex: 1,
    minWidth: '47%',
    backgroundColor: '#f9f9f9',
    borderRadius: 12,
    padding: 12,
    borderWidth: 2,
    borderColor: '#e0e0e0',
    alignItems: 'center',
    position: 'relative',
  },
  methodCardSelected: {
    backgroundColor: '#fff',
    borderWidth: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  methodName: {
    fontSize: 12,
    fontWeight: '600',
    color: '#666',
    marginTop: 6,
    textAlign: 'center',
  },
  methodDescription: {
    fontSize: 10,
    color: '#999',
    marginTop: 2,
    textAlign: 'center',
  },
  selectedCheckmark: {
    position: 'absolute',
    top: -8,
    right: -8,
    width: 24,
    height: 24,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  instructionsBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: 'rgba(174, 163, 109, 0.1)',
    borderLeftWidth: 3,
    borderLeftColor: COLORS.vegasGold,
    padding: 12,
    borderRadius: 8,
    gap: 10,
    marginTop: 16,
  },
  instructionsText: {
    flex: 1,
    fontSize: 12,
    color: COLORS.textPrimary,
    lineHeight: 16,
  },
  footer: {
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderTopWidth: 1,
    borderTopColor: '#e0e0e0',
    backgroundColor: '#fff',
  },
  continueButton: {
    backgroundColor: COLORS.vegasGold,
    borderRadius: 8,
    paddingVertical: 12,
    alignItems: 'center',
  },
  continueButtonText: {
    color: COLORS.darkBg,
    fontWeight: 'bold',
    fontSize: 16,
  },
});

export default QRTicketModal;
