// 📂 Save this file into: /valet-pro/screens/gseater/GuestReturnScreen.jsx

import React, {useState, useEffect} from 'react';
import {
  View,
  StyleSheet,
  ActivityIndicator,
  Text,
  Image,
  SafeAreaView,
  StatusBar,
} from 'react-native';
import {COLORS} from '../../constants/colors';
import GuestReturnTrigger from '../../components/common/GuestReturnTrigger';
import FirebaseService from '../../services/FirebaseService';
import logger from '../../utils/logger/LoggerService.js';

/**
 * GuestReturnScreen
 * Landing page for QR code scans to request vehicle return
 * @param {Object} props
 * @param {Object} props.route - Route params from React Navigation
 * @param {Object} props.navigation - Navigation object from React Navigation
 */
const GuestReturnScreen = ({route, navigation}) => {
  const {ticketId} = route.params || {};
  const [loading, setLoading] = useState(true);
  const [ticket, setTicket] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    const fetchTicket = async () => {
      if (!ticketId) {
        setError('Invalid ticket link. Please contact valet service.');
        setLoading(false);
        return;
      }

      try {
        // Get ticket data from Firestore
        const ticketRef = await FirebaseService.firestore
          .collection('tickets')
          .doc(ticketId)
          .get();

        if (!ticketRef.exists) {
          setError('Ticket not found. Please contact valet service.');
          setLoading(false);
          return;
        }

        const ticketData = {
          id: ticketRef.id,
          ...ticketRef.data,
        };

        // Check if ticket is already completed
        if (ticketData.status === 'delivered') {
          setError('This ticket has already been completed.');
          setLoading(false);
          return;
        }

        setTicket(ticketData);
      } catch (err) {
        logger.error('Error fetching ticket:', err);
        setError('Failed to load ticket information. Please try again.');
      } finally {
        setLoading(false);
      }
    };

    fetchTicket();
  }, [ticketId]);

  const handleReturnNotify = updatedTicket => {
    // Update the local ticket state
    setTicket(updatedTicket);
  };

  // Extract customer name from ticket if available
  const customerName = ticket?.customerName || null;

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="light-content" backgroundColor={COLORS.darkBg} />
      <View style={styles.container}>
        {loading ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color={COLORS.vegasGold} />
            <Text style={styles.loadingText}>Loading your ticket...</Text>
          </View>
        ) : error ? (
          <View style={styles.errorContainer}>
            <Text style={styles.errorTitle}>Oops!</Text>
            <Text style={styles.errorMessage}>{error}</Text>
          </View>
        ) : (
          <>
            <View style={styles.logoContainer}>
              <Image
                source={require('../../assets/images/odv-logo.png')}
                style={styles.logo}
                resizeMode="contain"
              />
            </View>
            <GuestReturnTrigger
              ticketId={ticketId}
              onReturnNotify={handleReturnNotify}
              isQrMode={true}
              customerName={customerName}
            />
            <View style={styles.ticketInfoContainer}>
              <Text style={styles.ticketInfoTitle}>Ticket Information</Text>
              <View style={styles.ticketInfoRow}>
                <Text style={styles.ticketInfoLabel}>Vehicle:</Text>
                <Text style={styles.ticketInfoValue}>
                  {ticket.vehicle || 'Not specified'}
                </Text>
              </View>
              <View style={styles.ticketInfoRow}>
                <Text style={styles.ticketInfoLabel}>License Plate:</Text>
                <Text style={styles.ticketInfoValue}>
                  {ticket.licensePlate || 'Not specified'}
                </Text>
              </View>
              <View style={styles.ticketInfoRow}>
                <Text style={styles.ticketInfoLabel}>Status:</Text>
                <Text
                  style={[
                    styles.ticketInfoValue,
                    styles.statusText,
                    ticket.status === 'requested' && styles.requestedStatus,
                  ]}>
                  {ticket.status?.toUpperCase() || 'UNKNOWN'}
                </Text>
              </View>
            </View>
          </>
        )}
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: COLORS.darkBg,
  },
  container: {
    flex: 1,
    backgroundColor: COLORS.darkBg,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    color: COLORS.textSecondary,
    marginTop: 16,
    fontSize: 16,
  },
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  errorTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: COLORS.vegasGold,
    marginBottom: 12,
  },
  errorMessage: {
    fontSize: 16,
    color: COLORS.textSecondary,
    textAlign: 'center',
    lineHeight: 24,
  },
  logoContainer: {
    alignItems: 'center',
    marginTop: 40,
    marginBottom: 20,
  },
  logo: {
    width: 180,
    height: 60,
  },
  ticketInfoContainer: {
    backgroundColor: COLORS.cardBackground,
    margin: 20,
    borderRadius: 12,
    padding: 16,
  },
  ticketInfoTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: COLORS.vegasGold,
    marginBottom: 12,
    textAlign: 'center',
  },
  ticketInfoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8,
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.1)',
  },
  ticketInfoLabel: {
    fontSize: 14,
    color: COLORS.textSecondary,
  },
  ticketInfoValue: {
    fontSize: 14,
    color: COLORS.textPrimary,
    fontWeight: '600',
  },
  statusText: {
    color: COLORS.vegasGold,
  },
  requestedStatus: {
    color: '#E74C3C',
  },
});

export default GuestReturnScreen;
