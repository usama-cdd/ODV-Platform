/**
 * CustomerCheckoutScreen
 *
 * Customer-facing checkout screen with location-aware pricing.
 * Handles:
 * - Subsidized pricing (Brando's $5 vs standard $25)
 * - QR code generation for Square Online Checkout
 * - Apple Pay / Google Pay / Card payments
 * - Revenue split tracking (automatic on payment)
 *
 * @module gseat-pro/screens/checkout/CustomerCheckoutScreen
 * @created November 3, 2025
 */

import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  SafeAreaView,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  Share,
  Linking
} from 'react-native';
import QRCode from 'react-native-qrcode-svg';
import { Ionicons } from '../../utils/VectorIcons';
import { COLORS } from '../../constants/colors';
import { supabase } from '../../utils/supabase';
import logger from '../../utils/logger/LoggerService';

// Import BricksOS services
import PaymentRevenueService from '../../../bricksOS/finance/logic/PaymentRevenueService';

/**
 * Square configuration
 * TODO: Move to env/config
 */
const SQUARE_ACCESS_TOKEN = process.env.SQUARE_ACCESS_TOKEN || '';
const SQUARE_LOCATION_ID = process.env.SQUARE_LOCATION_ID || '';

const CustomerCheckoutScreen = ({ route, navigation }) => {
  const { ticket: initialTicket } = route.params || {};

  const [ticket, setTicket] = useState(initialTicket);
  const [pricing, setPricing] = useState(null);
  const [paymentLink, setPaymentLink] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [paymentStatus, setPaymentStatus] = useState('pending'); // pending, processing, completed

  // Initialize payment service
  const paymentService = new PaymentRevenueService(supabase);

  useEffect(() => {
    loadPricingAndPaymentLink();
  }, [ticket?.id]);

  /**
   * Load pricing and generate payment link
   */
  const loadPricingAndPaymentLink = async () => {
    try {
      setLoading(true);
      setError(null);

      if (!ticket?.id) {
        setError('No ticket provided');
        setLoading(false);
        return;
      }

      logger.info(`💰 Loading pricing for ticket ${ticket.ticket_number}...`);

      // 1. Get location-aware pricing
      const pricingData = await paymentService.getCustomerPricing(ticket);
      setPricing(pricingData);

      logger.info(`✅ Pricing loaded:`, pricingData);

      // 2. Generate Square payment link
      const linkData = await paymentService.generatePaymentLink(
        ticket,
        SQUARE_ACCESS_TOKEN,
        SQUARE_LOCATION_ID
      );

      setPaymentLink(linkData);

      logger.info(`✅ Payment link generated: ${linkData.payment_link_url}`);
    } catch (err) {
      logger.error('❌ Failed to load pricing/payment link:', err);
      setError(err.message || 'Failed to load checkout information');
      Alert.alert(
        'Error',
        'Unable to load checkout information. Please try again.',
        [{ text: 'OK' }]
      );
    } finally {
      setLoading(false);
    }
  };

  /**
   * Handle "Send via Text" button
   */
  const handleSendViaText = async () => {
    if (!paymentLink?.payment_link_url) {
      Alert.alert('Error', 'Payment link not available');
      return;
    }

    if (!ticket.customer_phone) {
      Alert.alert(
        'No Phone Number',
        'Customer phone number not available. Please add it to the ticket.',
        [{ text: 'OK' }]
      );
      return;
    }

    try {
      // Format phone number for SMS
      const phoneNumber = ticket.customer_phone.replace(/\D/g, '');
      const message = `Your valet parking ticket is ready for payment: ${paymentLink.payment_link_url}`;

      // Open SMS app
      const smsUrl = Platform.OS === 'ios'
        ? `sms:${phoneNumber}&body=${encodeURIComponent(message)}`
        : `sms:${phoneNumber}?body=${encodeURIComponent(message)}`;

      const canOpen = await Linking.canOpenURL(smsUrl);
      if (canOpen) {
        await Linking.openURL(smsUrl);
      } else {
        // Fallback: Share
        await Share.share({
          message: message
        });
      }
    } catch (err) {
      logger.error('Error sending SMS:', err);
      Alert.alert('Error', 'Failed to send text message');
    }
  };

  /**
   * Handle "Share Link" button
   */
  const handleShareLink = async () => {
    if (!paymentLink?.payment_link_url) {
      Alert.alert('Error', 'Payment link not available');
      return;
    }

    try {
      await Share.share({
        title: `Valet Parking Payment - Ticket ${ticket.ticket_number}`,
        message: `Pay for your valet parking: ${paymentLink.payment_link_url}`,
        url: paymentLink.payment_link_url
      });
    } catch (err) {
      logger.error('Error sharing link:', err);
    }
  };

  /**
   * Handle "Open in Browser" button
   */
  const handleOpenInBrowser = async () => {
    if (!paymentLink?.payment_link_url) {
      Alert.alert('Error', 'Payment link not available');
      return;
    }

    try {
      const canOpen = await Linking.canOpenURL(paymentLink.payment_link_url);
      if (canOpen) {
        await Linking.openURL(paymentLink.payment_link_url);
      } else {
        Alert.alert('Error', 'Unable to open payment link');
      }
    } catch (err) {
      logger.error('Error opening browser:', err);
      Alert.alert('Error', 'Failed to open payment link');
    }
  };

  /**
   * Check payment status (for manual refresh)
   */
  const checkPaymentStatus = async () => {
    try {
      // Fetch latest ticket status
      const { data: latestTicket, error } = await supabase
        .from('tickets')
        .select('*')
        .eq('id', ticket.id)
        .single();

      if (error) throw error;

      if (latestTicket.status === 'paid') {
        setPaymentStatus('completed');
        Alert.alert(
          'Payment Received!',
          'Thank you for your payment. Your ticket has been marked as paid.',
          [{
            text: 'Done',
            onPress: () => navigation.goBack()
          }]
        );
      }

      setTicket(latestTicket);
    } catch (err) {
      logger.error('Error checking payment status:', err);
    }
  };

  // Loading state
  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={COLORS.VEGAS_GOLD} />
          <Text style={styles.loadingText}>Loading checkout...</Text>
        </View>
      </SafeAreaView>
    );
  }

  // Error state
  if (error) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.errorContainer}>
          <Ionicons name="alert-circle-outline" size={60} color={COLORS.ERROR} />
          <Text style={styles.errorText}>{error}</Text>
          <TouchableOpacity style={styles.retryButton} onPress={loadPricingAndPaymentLink}>
            <Text style={styles.retryButtonText}>Retry</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  // Already paid
  if (ticket?.status === 'paid') {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.successContainer}>
          <Ionicons name="checkmark-circle" size={80} color={COLORS.SUCCESS} />
          <Text style={styles.successTitle}>Payment Received</Text>
          <Text style={styles.successMessage}>
            This ticket has already been paid. Thank you!
          </Text>
          <TouchableOpacity
            style={styles.doneButton}
            onPress={() => navigation.goBack()}
          >
            <Text style={styles.doneButtonText}>Done</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.scrollContent}>
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => navigation.goBack()}
          >
            <Ionicons name="arrow-back" size={24} color={COLORS.TEXT_PRIMARY} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Customer Checkout</Text>
          <View style={{ width: 24 }} />
        </View>

        {/* Ticket Info */}
        <View style={styles.ticketCard}>
          <Text style={styles.ticketNumber}>Ticket #{ticket.ticket_number}</Text>
          <Text style={styles.ticketLocation}>{ticket.location?.name || 'Location'}</Text>
        </View>

        {/* Pricing Display */}
        <View style={styles.pricingCard}>
          <Text style={styles.amountLabel}>Total Due:</Text>
          <Text style={styles.amount}>${pricing.customer_pays.toFixed(2)}</Text>

          {/* Subsidized Badge */}
          {pricing.pricing_model === 'subsidized' && (
            <View style={styles.subsidyBadge}>
              <Ionicons name="star" size={16} color={COLORS.VEGAS_GOLD} />
              <Text style={styles.subsidyText}>
                Subsidized by {pricing.client_name}
              </Text>
            </View>
          )}

          {/* Market Rate Display (if subsidized) */}
          {pricing.pricing_model === 'subsidized' && (
            <View style={styles.marketRateContainer}>
              <Text style={styles.marketRateLabel}>Market rate:</Text>
              <Text style={styles.marketRateStrikethrough}>
                ${pricing.market_rate.toFixed(2)}
              </Text>
              <Text style={styles.savingsText}>
                (You save ${pricing.subsidy_amount.toFixed(2)})
              </Text>
            </View>
          )}
        </View>

        {/* QR Code */}
        <View style={styles.qrContainer}>
          <Text style={styles.qrInstructions}>
            Ask customer to scan with phone camera
          </Text>

          <View style={styles.qrCodeWrapper}>
            {paymentLink?.payment_link_url ? (
              <QRCode
                value={paymentLink.payment_link_url}
                size={280}
                backgroundColor="white"
                color="#000"
              />
            ) : (
              <View style={styles.qrPlaceholder}>
                <ActivityIndicator size="large" color={COLORS.VEGAS_GOLD} />
              </View>
            )}
          </View>

          {/* Payment Methods */}
          <View style={styles.paymentMethods}>
            <View style={styles.paymentMethodBadge}>
              <Ionicons name="logo-apple" size={20} color={COLORS.TEXT_PRIMARY} />
              <Text style={styles.paymentMethodText}>Apple Pay</Text>
            </View>
            <View style={styles.paymentMethodBadge}>
              <Ionicons name="logo-google" size={20} color={COLORS.TEXT_PRIMARY} />
              <Text style={styles.paymentMethodText}>Google Pay</Text>
            </View>
            <View style={styles.paymentMethodBadge}>
              <Ionicons name="card-outline" size={20} color={COLORS.TEXT_PRIMARY} />
              <Text style={styles.paymentMethodText}>Card</Text>
            </View>
          </View>
        </View>

        {/* Action Buttons */}
        <View style={styles.actionsContainer}>
          <TouchableOpacity
            style={styles.primaryButton}
            onPress={handleSendViaText}
          >
            <Ionicons name="chatbox-outline" size={20} color="white" />
            <Text style={styles.primaryButtonText}>Send via Text</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.secondaryButton}
            onPress={handleShareLink}
          >
            <Ionicons name="share-outline" size={20} color={COLORS.VEGAS_GOLD} />
            <Text style={styles.secondaryButtonText}>Share Link</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.secondaryButton}
            onPress={handleOpenInBrowser}
          >
            <Ionicons name="open-outline" size={20} color={COLORS.VEGAS_GOLD} />
            <Text style={styles.secondaryButtonText}>Open in Browser</Text>
          </TouchableOpacity>
        </View>

        {/* Refresh Status Button */}
        <TouchableOpacity
          style={styles.refreshButton}
          onPress={checkPaymentStatus}
        >
          <Ionicons name="refresh-outline" size={18} color={COLORS.TEXT_SECONDARY} />
          <Text style={styles.refreshButtonText}>Check Payment Status</Text>
        </TouchableOpacity>

        {/* Dev Info (only in development) */}
        {__DEV__ && (
          <View style={styles.devInfo}>
            <Text style={styles.devLabel}>🔧 Dev Info</Text>
            <Text style={styles.devText}>Model: {pricing.pricing_model}</Text>
            <Text style={styles.devText}>
              Customer pays: ${pricing.customer_pays.toFixed(2)}
            </Text>
            {pricing.pricing_model === 'subsidized' && (
              <Text style={styles.devText}>
                Subsidy: ${pricing.subsidy_amount.toFixed(2)} (invoiced weekly)
              </Text>
            )}
            <Text style={styles.devText}>
              City share: 12.5% (if curbside/Bangs Deck)
            </Text>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.BACKGROUND
  },
  scrollContent: {
    padding: 20
  },

  // Header
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 20
  },
  backButton: {
    padding: 8
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '600',
    color: COLORS.TEXT_PRIMARY
  },

  // Ticket Card
  ticketCard: {
    backgroundColor: 'white',
    borderRadius: 12,
    padding: 20,
    marginBottom: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3
  },
  ticketNumber: {
    fontSize: 24,
    fontWeight: '700',
    color: COLORS.TEXT_PRIMARY,
    marginBottom: 8
  },
  ticketLocation: {
    fontSize: 16,
    color: COLORS.TEXT_SECONDARY
  },

  // Pricing Card
  pricingCard: {
    backgroundColor: COLORS.VEGAS_GOLD + '15',
    borderWidth: 2,
    borderColor: COLORS.VEGAS_GOLD,
    borderRadius: 16,
    padding: 24,
    alignItems: 'center',
    marginBottom: 30
  },
  amountLabel: {
    fontSize: 16,
    color: COLORS.TEXT_SECONDARY,
    marginBottom: 8
  },
  amount: {
    fontSize: 48,
    fontWeight: '700',
    color: COLORS.TEXT_PRIMARY,
    marginBottom: 16
  },
  subsidyBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.VEGAS_GOLD,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    marginBottom: 12
  },
  subsidyText: {
    fontSize: 14,
    fontWeight: '600',
    color: 'white',
    marginLeft: 6
  },
  marketRateContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8
  },
  marketRateLabel: {
    fontSize: 14,
    color: COLORS.TEXT_SECONDARY
  },
  marketRateStrikethrough: {
    fontSize: 16,
    color: COLORS.TEXT_SECONDARY,
    textDecorationLine: 'line-through'
  },
  savingsText: {
    fontSize: 14,
    color: COLORS.SUCCESS,
    fontWeight: '600'
  },

  // QR Code
  qrContainer: {
    alignItems: 'center',
    marginBottom: 30
  },
  qrInstructions: {
    fontSize: 16,
    color: COLORS.TEXT_SECONDARY,
    marginBottom: 20,
    textAlign: 'center'
  },
  qrCodeWrapper: {
    backgroundColor: 'white',
    padding: 20,
    borderRadius: 16,
    marginBottom: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3
  },
  qrPlaceholder: {
    width: 280,
    height: 280,
    justifyContent: 'center',
    alignItems: 'center'
  },
  paymentMethods: {
    flexDirection: 'row',
    gap: 12
  },
  paymentMethodBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'white',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    gap: 6
  },
  paymentMethodText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.TEXT_PRIMARY
  },

  // Action Buttons
  actionsContainer: {
    gap: 12,
    marginBottom: 20
  },
  primaryButton: {
    flexDirection: 'row',
    backgroundColor: COLORS.VEGAS_GOLD,
    paddingVertical: 16,
    paddingHorizontal: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8
  },
  primaryButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: 'white'
  },
  secondaryButton: {
    flexDirection: 'row',
    backgroundColor: 'white',
    borderWidth: 2,
    borderColor: COLORS.VEGAS_GOLD,
    paddingVertical: 16,
    paddingHorizontal: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8
  },
  secondaryButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.VEGAS_GOLD
  },

  // Refresh Button
  refreshButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    gap: 8
  },
  refreshButtonText: {
    fontSize: 14,
    color: COLORS.TEXT_SECONDARY
  },

  // Dev Info
  devInfo: {
    marginTop: 20,
    padding: 16,
    backgroundColor: '#f0f0f0',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#ddd'
  },
  devLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.TEXT_PRIMARY,
    marginBottom: 8
  },
  devText: {
    fontSize: 12,
    color: COLORS.TEXT_SECONDARY,
    marginBottom: 4
  },

  // Loading State
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center'
  },
  loadingText: {
    marginTop: 16,
    fontSize: 16,
    color: COLORS.TEXT_SECONDARY
  },

  // Error State
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20
  },
  errorText: {
    fontSize: 16,
    color: COLORS.ERROR,
    textAlign: 'center',
    marginVertical: 20
  },
  retryButton: {
    backgroundColor: COLORS.VEGAS_GOLD,
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: 8
  },
  retryButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: 'white'
  },

  // Success State
  successContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20
  },
  successTitle: {
    fontSize: 24,
    fontWeight: '700',
    color: COLORS.SUCCESS,
    marginTop: 20,
    marginBottom: 12
  },
  successMessage: {
    fontSize: 16,
    color: COLORS.TEXT_SECONDARY,
    textAlign: 'center',
    marginBottom: 30
  },
  doneButton: {
    backgroundColor: COLORS.VEGAS_GOLD,
    paddingVertical: 14,
    paddingHorizontal: 32,
    borderRadius: 8
  },
  doneButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: 'white'
  }
});

export default CustomerCheckoutScreen;
