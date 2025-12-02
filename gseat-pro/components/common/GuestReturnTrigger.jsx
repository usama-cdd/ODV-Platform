// 📂 Save this file into: /valet-pro/components/common/GuestReturnTrigger.jsx

import React, {useState, useEffect} from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
} from 'react-native';
import {Ionicons} from '../../utils/VectorIcons';
import {COLORS} from '../../constants/colors';
import FirebaseService from '../../services/FirebaseService';
import logger from '../../utils/logger/LoggerService.js';

/**
 * GuestReturnTrigger
 * Lets customer notify valet they are returning (via QR code link or app screen)
 * @param {Object} props
 * @param {string} props.ticketId - The ticket ID to mark as returning
 * @param {Function} props.onReturnNotify - Callback when guest signals return
 * @param {boolean} props.isQrMode - Whether this is being rendered in QR code landing page
 * @param {string} props.customerName - Optional customer name to display
 */
const GuestReturnTrigger = ({
  ticketId,
  onReturnNotify,
  isQrMode = false,
  customerName = null,
}) => {
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState(null);

  // Reset success state after 5 seconds
  useEffect(() => {
    let timer;
    if (success) {
      timer = setTimeout(() => {
        setSuccess(false);
      }, 5000);
    }
    return () => clearTimeout(timer);
  }, [success]);

  const handleReturnPress = async () => {
    if (!ticketId) {
      setError('No ticket ID provided');
      return;
    }

    if (loading || success) {
      return;
    }

    try {
      setLoading(true);
      setError(null);

      // Call Firebase to mark guest as returning
      const updatedTicket = await FirebaseService.markGuestReturning(ticketId);

      // Set success state
      setSuccess(true);

      // Call the callback if provided
      if (onReturnNotify) {
        onReturnNotify(updatedTicket);
      }
    } catch (err) {
      logger.error('Error marking guest as returning:', err);
      setError(err.message || 'Failed to notify valet team');

      if (!isQrMode) {
        Alert.alert('Error', err.message || 'Failed to notify valet team');
      }
    } finally {
      setLoading(false);
    }
  };

  const greeting = customerName
    ? `Welcome back, ${customerName.split(' ')[0]}!`
    : 'Returning to Retrieve Your Car?';

  return (
    <View style={[styles.container, isQrMode && styles.qrContainer]}>
      <Text style={styles.heading}>{greeting}</Text>
      <Text style={styles.subtext}>
        {success
          ? 'Your valet team has been notified. Your car will be ready shortly!'
          : 'Tap below to alert the valet team and prepare your vehicle.'}
      </Text>

      {error && <Text style={styles.errorText}>{error}</Text>}

      <TouchableOpacity
        style={[
          styles.notifyButton,
          success && styles.successButton,
          loading && styles.disabledButton,
        ]}
        onPress={handleReturnPress}
        disabled={loading || success}>
        {loading ? (
          <ActivityIndicator size="small" color={COLORS.darkBg} />
        ) : success ? (
          <>
            <Ionicons name="checkmark-circle" size={24} color={COLORS.darkBg} />
            <Text style={styles.notifyButtonText}>Notification Sent!</Text>
          </>
        ) : (
          <>
            <Ionicons
              name="car-sport-outline"
              size={24}
              color={COLORS.darkBg}
            />
            <Text style={styles.notifyButtonText}>I'm Returning</Text>
          </>
        )}
      </TouchableOpacity>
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
  qrContainer: {
    marginVertical: 0,
    flex: 1,
    justifyContent: 'center',
    borderRadius: 0,
    padding: 30,
  },
  heading: {
    fontSize: 22,
    fontWeight: 'bold',
    color: COLORS.vegasGold,
    marginBottom: 12,
    textAlign: 'center',
  },
  subtext: {
    fontSize: 16,
    color: COLORS.textSecondary,
    textAlign: 'center',
    marginBottom: 30,
    lineHeight: 22,
  },
  errorText: {
    color: '#E74C3C',
    fontSize: 14,
    textAlign: 'center',
    marginBottom: 15,
  },
  notifyButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.vegasGold,
    paddingVertical: 16,
    paddingHorizontal: 32,
    borderRadius: 12,
    minWidth: 220,
    elevation: 3,
    shadowColor: '#000',
    shadowOffset: {width: 0, height: 2},
    shadowOpacity: 0.2,
    shadowRadius: 4,
  },
  successButton: {
    backgroundColor: '#4CAF50',
  },
  disabledButton: {
    opacity: 0.7,
  },
  notifyButtonText: {
    marginLeft: 8,
    color: COLORS.darkBg,
    fontWeight: 'bold',
    fontSize: 16,
  },
});

export default GuestReturnTrigger;
