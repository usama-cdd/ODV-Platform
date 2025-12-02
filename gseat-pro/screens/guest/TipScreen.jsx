// 📂 Save this file into: /valet-pro/screens/guest/TipScreen.jsx

import React, {useState, useEffect} from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  ScrollView,
  Image,
  Linking,
} from 'react-native';
import {COLORS} from '../../constants/colors';
import {Ionicons} from '../../utils/VectorIcons';
import * as FirebaseService from '../../services/FirebaseService';
import WalletService from '../../services/WalletService';
import XpService from '../../services/XpService';
import BadgeService from '../../services/BadgeService';
import logger from '../../utils/logger/LoggerService.js';

/**
 * TipScreen
 * Screen for guests to leave tips after vehicle delivery
 * @param {Object} props
 * @param {Object} props.route - Route object with ticketId parameter
 * @param {Object} props.navigation - Navigation object
 */
const TipScreen = ({route, navigation}) => {
  const {ticketId} = route.params || {};
  const [loading, setLoading] = useState(true);
  const [processingTip, setProcessingTip] = useState(false);
  const [ticket, setTicket] = useState(null);
  const [valetInfo, setValetInfo] = useState(null);
  const [error, setError] = useState(null);
  const [tipAmount, setTipAmount] = useState(null);
  const [showSquarePayment, setShowSquarePayment] = useState(false);
  const [tipPooling, setTipPooling] = useState(false);
  const [hasDirectTipBadge, setHasDirectTipBadge] = useState(false);

  // Predefined tip amounts
  const tipOptions = [5, 10, 15, 20, 25];

  // Load ticket and valet data
  useEffect(() => {
    const loadData = async () => {
      try {
        setLoading(true);
        setError(null);

        if (!ticketId) {
          setError('No ticket information provided');
          return;
        }

        // Get ticket data
        const ticketData = await FirebaseService.getTicketById(ticketId);
        if (!ticketData) {
          setError('Ticket not found');
          return;
        }
        setTicket(ticketData);

        // Get assignment data to check if tip pooling is enabled
        if (ticketData.assignmentId) {
          const assignmentData = await FirebaseService.getAssignmentById(
            ticketData.assignmentId,
          );
          if (assignmentData) {
            setTipPooling(assignmentData.tipPooling || false);
          }
        }

        // Get valet information if available
        if (ticketData.valetId) {
          const valetData = await FirebaseService.getValetById(
            ticketData.valetId,
          );
          if (valetData) {
            setValetInfo(valetData);

            // Check if valet has direct tip badge
            const badges = await BadgeService.getValetBadges(
              ticketData.valetId,
            );
            setHasDirectTipBadge(
              badges.some(badge => badge.id === 'direct_tipping'),
            );
          }
        }
      } catch (err) {
        logger.error('Error loading tip screen data:', err);
        setError('Failed to load tip information. Please try again.');
      } finally {
        setLoading(false);
      }
    };

    loadData();
  }, [ticketId]);

  // Handle card tip selection
  const handleTipSelect = amount => {
    setTipAmount(amount);
    // In a real implementation, we would initialize Square SDK here
    setShowSquarePayment(true);
  };

  // Handle Square payment completion
  const handleSquarePaymentComplete = async paymentResult => {
    try {
      setProcessingTip(true);

      // In a real implementation, we would process the Square payment result
      // For now, we'll simulate a successful payment

      // Record the tip in the wallet service
      if (ticket && ticket.valetId) {
        await WalletService.recordTip({
          amount: tipAmount,
          type: 'card',
          ticketId: ticket.id,
          valetId: ticket.valetId,
          paymentId: 'square-' + Date.now(), // In real implementation, use Square payment ID
          assignmentId: ticket.assignmentId,
        });

        // Award XP for receiving a tip
        await XpService.awardTipReceivedXp(ticket.id, ticket.valetId);

        // Update ticket with tip information
        await FirebaseService.updateTicketTip(ticket.id, {
          tipAmount,
          tipType: 'card',
          tipTimestamp: new Date(),
        });
      }

      // Show success message
      Alert.alert(
        'Thank You!',
        `Your $${tipAmount.toFixed(2)} tip has been processed successfully.`,
        [
          {
            text: 'OK',
            onPress: () => navigation.navigate('TipThankYou', {tipAmount}),
          },
        ],
      );
    } catch (err) {
      logger.error('Error processing tip:', err);
      
      // Handle specific error cases with user-friendly messages
      let errorMessage = 'Failed to process tip. Please try again.';
      
      if (err.message && err.message.includes('temporary demo ticket')) {
        errorMessage = 'This is a demo ticket. Tips can only be processed for real tickets.';
      } else if (err.message && err.message.includes('uuid')) {
        errorMessage = 'This ticket cannot be updated. Please use a valid ticket.';
      } else if (err.message) {
        errorMessage = err.message;
      }
      
      Alert.alert('Error', errorMessage);
    } finally {
      setProcessingTip(false);
      setShowSquarePayment(false);
    }
  };

  // Handle direct tip option (Venmo, Cash App)
  const handleDirectTip = platform => {
    if (!valetInfo || !valetInfo.directTipHandles) {
      Alert.alert(
        'Error',
        `No ${platform} information available for this valet.`,
      );
      return;
    }

    const handle = valetInfo.directTipHandles[platform.toLowerCase()];
    if (!handle) {
      Alert.alert(
        'Error',
        `No ${platform} information available for this valet.`,
      );
      return;
    }

    // Record the direct tip attempt (without amount since we can't track it)
    WalletService.recordDirectTipAttempt({
      platform,
      ticketId: ticket.id,
      valetId: ticket.valetId,
      timestamp: new Date(),
    });

    // Open the appropriate app
    let url;
    if (platform === 'Venmo') {
      url = `venmo://paycharge?txn=pay&recipients=${handle}&amount=${tipAmount}&note=Valet%20Tip`;
    } else if (platform === 'CashApp') {
      url = `cashapp://cash.app/$${handle}/${tipAmount}`;
    }

    if (url) {
      Linking.canOpenURL(url)
        .then(supported => {
          if (supported) {
            return Linking.openURL(url);
          } else {
            // Fallback to website if app is not installed
            if (platform === 'Venmo') {
              return Linking.openURL(`https://venmo.com/${handle}`);
            } else if (platform === 'CashApp') {
              return Linking.openURL(`https://cash.app/$${handle}`);
            }
          }
        })
        .catch(err => {
          logger.error('Error opening direct tip app:', err);
          Alert.alert(
            'Error',
            `Could not open ${platform}. Please try another method.`,
          );
        });
    }
  };

  // Render loading state
  if (loading) {
    return (
      <View style={styles.container}>
        <ActivityIndicator size="large" color={COLORS.vegasGold} />
        <Text style={styles.loadingText}>Loading tip options...</Text>
      </View>
    );
  }

  // Render error state
  if (error) {
    return (
      <View style={styles.container}>
        <Ionicons
          name="alert-circle-outline"
          size={60}
          color={COLORS.vegasGold}
        />
        <Text style={styles.errorText}>{error}</Text>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => navigation.goBack()}>
          <Text style={styles.backButtonText}>Go Back</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.contentContainer}>
      <View style={styles.header}>
        <Text style={styles.title}>Thank Your Valet</Text>
        <TouchableOpacity
          style={styles.closeButton}
          onPress={() => navigation.navigate('TipThankYou', {skipped: true})}>
          <Ionicons name="close" size={24} color={COLORS.textSecondary} />
        </TouchableOpacity>
      </View>

      {/* Valet Info */}
      {valetInfo && (
        <View style={styles.valetInfoContainer}>
          {valetInfo.profileImage ? (
            <Image
              source={{uri: valetInfo.profileImage}}
              style={styles.valetImage}
            />
          ) : (
            <View style={styles.valetImagePlaceholder}>
              <Ionicons name="person" size={40} color={COLORS.vegasGold} />
            </View>
          )}
          <Text style={styles.valetName}>{valetInfo.name || 'Your Valet'}</Text>
        </View>
      )}

      {/* Trust Banner */}
      <View style={styles.trustBanner}>
        <Ionicons
          name="shield-checkmark-outline"
          size={20}
          color={COLORS.vegasGold}
        />
        <Text style={styles.trustText}>
          {tipPooling
            ? 'Tips at this location are pooled among the valet team.'
            : '100% of your tip goes directly to your valet.'}
        </Text>
      </View>

      {/* Square Payment Section */}
      {!showSquarePayment ? (
        <View style={styles.tipOptionsContainer}>
          <Text style={styles.sectionTitle}>Select Tip Amount</Text>
          <View style={styles.tipButtonsContainer}>
            {tipOptions.map(amount => (
              <TouchableOpacity
                key={amount}
                style={styles.tipButton}
                onPress={() => handleTipSelect(amount)}
                disabled={processingTip}>
                <Text style={styles.tipButtonText}>${amount}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>
      ) : (
        <View style={styles.squarePaymentContainer}>
          <Text style={styles.sectionTitle}>Card Payment</Text>
          {/* In a real implementation, we would render the Square SDK payment form here */}
          <View style={styles.mockSquarePayment}>
            <Text style={styles.mockPaymentText}>
              Square Payment Form for ${tipAmount.toFixed(2)}
            </Text>
            {processingTip ? (
              <ActivityIndicator size="small" color={COLORS.vegasGold} />
            ) : (
              <TouchableOpacity
                style={styles.mockPayButton}
                onPress={() => handleSquarePaymentComplete({success: true})}>
                <Text style={styles.mockPayButtonText}>Process Payment</Text>
              </TouchableOpacity>
            )}
          </View>
          <TouchableOpacity
            style={styles.cancelButton}
            onPress={() => setShowSquarePayment(false)}
            disabled={processingTip}>
            <Text style={styles.cancelButtonText}>Cancel</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Direct Tip Options (if badge is unlocked) */}
      {hasDirectTipBadge && !showSquarePayment && (
        <View style={styles.directTipContainer}>
          <Text style={styles.sectionTitle}>Or Tip Directly With</Text>
          <View style={styles.directTipButtons}>
            <TouchableOpacity
              style={[styles.directTipButton, styles.venmoButton]}
              onPress={() => handleDirectTip('Venmo')}>
              <Ionicons name="logo-venmo" size={24} color="#FFFFFF" />
              <Text style={styles.directTipButtonText}>Venmo</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.directTipButton, styles.cashAppButton]}
              onPress={() => handleDirectTip('CashApp')}>
              <Ionicons name="cash-outline" size={24} color="#FFFFFF" />
              <Text style={styles.directTipButtonText}>Cash App</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      {/* Skip Option */}
      {!showSquarePayment && (
        <TouchableOpacity
          style={styles.skipButton}
          onPress={() => navigation.navigate('TipThankYou', {skipped: true})}>
          <Text style={styles.skipButtonText}>Skip</Text>
        </TouchableOpacity>
      )}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.darkBg,
  },
  contentContainer: {
    padding: 20,
    paddingBottom: 40,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    color: COLORS.vegasGold,
  },
  closeButton: {
    padding: 8,
  },
  loadingText: {
    marginTop: 16,
    fontSize: 16,
    color: COLORS.textSecondary,
    textAlign: 'center',
  },
  errorText: {
    marginTop: 16,
    fontSize: 16,
    color: COLORS.textSecondary,
    textAlign: 'center',
    marginBottom: 20,
  },
  backButton: {
    backgroundColor: COLORS.vegasGold,
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: 8,
    marginTop: 20,
  },
  backButtonText: {
    color: COLORS.darkBg,
    fontWeight: 'bold',
    fontSize: 16,
  },
  valetInfoContainer: {
    alignItems: 'center',
    marginBottom: 20,
  },
  valetImage: {
    width: 80,
    height: 80,
    borderRadius: 40,
    marginBottom: 10,
  },
  valetImagePlaceholder: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: 'rgba(174, 163, 109, 0.2)',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 10,
  },
  valetName: {
    fontSize: 18,
    fontWeight: 'bold',
    color: COLORS.textPrimary,
  },
  trustBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(174, 163, 109, 0.1)',
    borderRadius: 8,
    padding: 12,
    marginBottom: 24,
  },
  trustText: {
    color: COLORS.textPrimary,
    marginLeft: 8,
    flex: 1,
  },
  tipOptionsContainer: {
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 18,
    color: COLORS.textPrimary,
    marginBottom: 16,
  },
  tipButtonsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  tipButton: {
    width: '48%',
    backgroundColor: COLORS.vegasGold,
    borderRadius: 8,
    padding: 16,
    alignItems: 'center',
    marginBottom: 12,
  },
  tipButtonText: {
    color: COLORS.darkBg,
    fontSize: 20,
    fontWeight: 'bold',
  },
  squarePaymentContainer: {
    marginBottom: 24,
  },
  mockSquarePayment: {
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    borderRadius: 8,
    padding: 20,
    alignItems: 'center',
    marginBottom: 16,
  },
  mockPaymentText: {
    color: COLORS.textPrimary,
    marginBottom: 16,
  },
  mockPayButton: {
    backgroundColor: '#00A1E0', // Square's blue color
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: 8,
  },
  mockPayButtonText: {
    color: '#FFFFFF',
    fontWeight: 'bold',
  },
  cancelButton: {
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  cancelButtonText: {
    color: COLORS.textSecondary,
    fontWeight: 'bold',
  },
  directTipContainer: {
    marginBottom: 24,
  },
  directTipButtons: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  directTipButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    width: '48%',
    paddingVertical: 12,
    borderRadius: 8,
  },
  venmoButton: {
    backgroundColor: '#3D95CE', // Venmo blue
  },
  cashAppButton: {
    backgroundColor: '#00D632', // Cash App green
  },
  directTipButtonText: {
    color: '#FFFFFF',
    fontWeight: 'bold',
    marginLeft: 8,
  },
  skipButton: {
    paddingVertical: 16,
    alignItems: 'center',
  },
  skipButtonText: {
    color: COLORS.textSecondary,
    fontSize: 16,
  },
});

export default TipScreen;
