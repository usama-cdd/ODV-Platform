// 📂 Save this file into: /valet-pro/components/common/TicketQRCode.jsx

import React from 'react';
import {View, Text, StyleSheet, TouchableOpacity, Share} from 'react-native';
import QRCode from 'react-native-qrcode-svg';
import {Ionicons} from '../../utils/VectorIcons';
import {COLORS} from '../../constants/colors';
import logger from '../../utils/logger/LoggerService.js';

/**
 * TicketQRCode
 * Generates a QR code for a ticket that links to the guest return page
 * @param {Object} props
 * @param {string} props.ticketId - The ticket ID
 * @param {string} props.licensePlate - The license plate
 */
const TicketQRCode = ({ticketId, licensePlate}) => {
  // Generate the return URL for the QR code
  const returnUrl = `https://odv-platform.com/return/${ticketId}`;

  // Handle sharing the return link
  const handleShare = async () => {
    try {
      await Share.share({
        message: `Click this link to notify valet when you're returning to retrieve your vehicle (${licensePlate}): ${returnUrl}`,
        url: returnUrl,
        title: 'Valet Return Link',
      });
    } catch (error) {
      logger.error('Error sharing return link:', error);
    }
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Quick Return</Text>
      <Text style={styles.subtitle}>Scan when returning for your vehicle</Text>

      <View style={styles.qrContainer}>
        <QRCode
          value={returnUrl}
          size={180}
          color={COLORS.darkBg}
          backgroundColor="white"
          logo={require('../../assets/images/odv-icon.png')}
          logoSize={40}
          logoBackgroundColor="white"
        />
      </View>

      <TouchableOpacity style={styles.shareButton} onPress={handleShare}>
        <Ionicons name="share-outline" size={20} color={COLORS.darkBg} />
        <Text style={styles.shareButtonText}>Share Return Link</Text>
      </TouchableOpacity>

      <Text style={styles.infoText}>
        Scan this code or share the link when you're ready to retrieve your
        vehicle. This will notify the valet team to prepare your car.
      </Text>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: COLORS.cardBackground,
    borderRadius: 12,
    padding: 20,
    alignItems: 'center',
    marginVertical: 20,
  },
  title: {
    fontSize: 20,
    fontWeight: 'bold',
    color: COLORS.vegasGold,
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 14,
    color: COLORS.textSecondary,
    marginBottom: 20,
    textAlign: 'center',
  },
  qrContainer: {
    backgroundColor: 'white',
    padding: 15,
    borderRadius: 12,
    marginBottom: 20,
  },
  shareButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.vegasGold,
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 8,
    marginBottom: 16,
  },
  shareButtonText: {
    marginLeft: 8,
    color: COLORS.darkBg,
    fontWeight: 'bold',
  },
  infoText: {
    fontSize: 12,
    color: COLORS.textSecondary,
    textAlign: 'center',
    lineHeight: 18,
  },
});

export default TicketQRCode;
