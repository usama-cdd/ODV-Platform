/**
 * Sexy Cashout Buttons - DraftKings-style cashout options
 * Tiered fee structure with attractive visual design
 */

import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Animated,
  Dimensions,
  Alert,
} from 'react-native';
import { Ionicons, FontAwesome5 } from '../../utils/VectorIcons';
import { COLORS } from '../../constants/colors';
import LinearGradient from 'react-native-linear-gradient';

const { width: screenWidth } = Dimensions.get('window');

/**
 * DraftKings-style cashout speeds with tiered fees
 * Based on EarlyCashoutService configuration
 */
const CASHOUT_OPTIONS = {
  instant: {
    days: 0,
    fee: 0.22,
    label: 'Instant Cash',
    description: 'Get paid right now',
    icon: 'flash',
    gradient: ['#DC2626', '#D97706'], // Red to Gold
    minAmount: 10,
    maxAmount: 5000,
    popular: false,
    urgent: true
  },
  express: {
    days: 3,
    fee: 0.18,
    label: '3-Day Express',
    description: 'Receive in 3 business days',
    icon: 'rocket',
    gradient: ['#059669', '#D97706'], // Green to Gold - LUXURY!
    minAmount: 25,
    maxAmount: 10000,
    popular: true,
    urgent: false
  },
  priority: {
    days: 5,
    fee: 0.14,
    label: '5-Day Priority',
    description: 'Receive in 5 business days',
    icon: 'trending-up',
    gradient: ['#047857', '#059669'], // Dark Green to Green
    minAmount: 50,
    maxAmount: 20000,
    popular: false,
    urgent: false
  },
  scheduled: {
    days: 7,
    fee: 0.08,
    label: '7-Day Scheduled',
    description: 'Receive in 7 business days',
    icon: 'calendar',
    gradient: ['#B45309', '#D97706'], // Bronze to Gold
    minAmount: 100,
    maxAmount: 50000,
    popular: false,
    urgent: false
  },
  regular: {
    days: 12,
    fee: 0,
    label: 'NET 12',
    description: 'Regular payout schedule (no fee)',
    icon: 'checkmark-circle',
    gradient: ['#047857', '#10B981'], // Luxury Green gradient
    minAmount: 0,
    maxAmount: Infinity,
    popular: false,
    urgent: false,
    recommended: true
  }
};

const SexyCashoutButtons = ({ 
  availableAmount = 0, 
  assignments = [], 
  onCashoutSelect,
  disabled = false 
}) => {
  const [selectedOption, setSelectedOption] = useState(null);
  const [animatedValues] = useState(
    Object.keys(CASHOUT_OPTIONS).reduce((acc, key) => {
      acc[key] = new Animated.Value(1);
      return acc;
    }, {})
  );

  const calculateCashoutDetails = (optionKey) => {
    const option = CASHOUT_OPTIONS[optionKey];
    
    if (availableAmount < option.minAmount) {
      return {
        ...option,
        available: false,
        reason: `Minimum amount required: $${option.minAmount}`,
        grossAmount: 0,
        feeAmount: 0,
        netAmount: 0
      };
    }

    if (availableAmount > option.maxAmount) {
      return {
        ...option,
        available: false,
        reason: `Maximum amount exceeded: $${option.maxAmount}`,
        grossAmount: 0,
        feeAmount: 0,
        netAmount: 0
      };
    }

    const feeAmount = availableAmount * option.fee;
    const netAmount = availableAmount - feeAmount;

    return {
      ...option,
      available: true,
      grossAmount: availableAmount,
      feeAmount: feeAmount,
      netAmount: netAmount,
      estimatedArrival: calculateArrivalDate(option.days)
    };
  };

  const calculateArrivalDate = (days) => {
    const date = new Date();
    date.setDate(date.getDate() + days);
    return date.toLocaleDateString('en-US', { 
      weekday: 'short', 
      month: 'short', 
      day: 'numeric' 
    });
  };

  const handleOptionPress = (optionKey) => {
    const details = calculateCashoutDetails(optionKey);
    
    if (!details.available) {
      Alert.alert('Cashout Unavailable', details.reason);
      return;
    }

    // Animate button press
    Animated.sequence([
      Animated.timing(animatedValues[optionKey], {
        toValue: 0.95,
        duration: 100,
        useNativeDriver: true,
      }),
      Animated.timing(animatedValues[optionKey], {
        toValue: 1,
        duration: 100,
        useNativeDriver: true,
      }),
    ]).start();

    setSelectedOption(optionKey);
    
    // Show confirmation
    Alert.alert(
      'Confirm Cashout',
      `Cash out $${details.netAmount.toFixed(2)} (after $${details.feeAmount.toFixed(2)} fee) via ${details.label}?\n\nEstimated arrival: ${details.estimatedArrival}`,
      [
        { text: 'Cancel', style: 'cancel' },
        { 
          text: 'Confirm', 
          onPress: () => onCashoutSelect(optionKey, details, assignments)
        }
      ]
    );
  };

  const renderCashoutOption = (optionKey) => {
    const details = calculateCashoutDetails(optionKey);
    const animatedStyle = {
      transform: [{ scale: animatedValues[optionKey] }]
    };

    return (
      <Animated.View key={optionKey} style={[animatedStyle]}>
        <TouchableOpacity
          style={[
            styles.optionContainer,
            !details.available && styles.disabledOption,
            selectedOption === optionKey && styles.selectedOption
          ]}
          onPress={() => handleOptionPress(optionKey)}
          disabled={disabled || !details.available}
          activeOpacity={0.8}
        >
          <LinearGradient
            colors={details.available ? details.gradient : ['#6B7280', '#9CA3AF']}
            style={styles.optionGradient}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
          >
            {/* Badges */}
            <View style={styles.badgeContainer}>
              {details.popular && (
                <View style={styles.popularBadge}>
                  <Text style={styles.badgeText}>POPULAR</Text>
                </View>
              )}
              {details.recommended && (
                <View style={styles.recommendedBadge}>
                  <Text style={styles.badgeText}>RECOMMENDED</Text>
                </View>
              )}
              {details.urgent && (
                <View style={styles.urgentBadge}>
                  <Text style={styles.badgeText}>URGENT</Text>
                </View>
              )}
            </View>

            {/* Main Content */}
            <View style={styles.optionContent}>
              <View style={styles.optionHeader}>
                <Ionicons 
                  name={details.icon} 
                  size={24} 
                  color="#FFF" 
                />
                <View style={styles.optionTitleContainer}>
                  <Text style={styles.optionTitle}>{details.label}</Text>
                  <Text style={styles.optionDescription}>{details.description}</Text>
                </View>
              </View>

              {details.available ? (
                <View style={styles.optionDetails}>
                  <View style={styles.amountRow}>
                    <Text style={styles.amountLabel}>You receive:</Text>
                    <Text style={styles.netAmount}>${details.netAmount.toFixed(2)}</Text>
                  </View>
                  
                  {details.feeAmount > 0 && (
                    <View style={styles.feeRow}>
                      <Text style={styles.feeLabel}>Fee ({(details.fee * 100).toFixed(0)}%):</Text>
                      <Text style={styles.feeAmount}>-${details.feeAmount.toFixed(2)}</Text>
                    </View>
                  )}
                  
                  <View style={styles.arrivalRow}>
                    <Text style={styles.arrivalLabel}>Arrives:</Text>
                    <Text style={styles.arrivalDate}>{details.estimatedArrival}</Text>
                  </View>
                </View>
              ) : (
                <View style={styles.unavailableContainer}>
                  <Text style={styles.unavailableText}>{details.reason}</Text>
                </View>
              )}
            </View>

            {/* Action Arrow */}
            {details.available && (
              <View style={styles.actionArrow}>
                <Ionicons name="chevron-forward" size={20} color="#FFF" />
              </View>
            )}
          </LinearGradient>
        </TouchableOpacity>
      </Animated.View>
    );
  };

  if (availableAmount <= 0) {
    return (
      <View style={styles.emptyContainer}>
        <FontAwesome5 name="piggy-bank" size={48} color={COLORS.textSecondary} />
        <Text style={styles.emptyTitle}>No Funds Available</Text>
        <Text style={styles.emptySubtitle}>Complete assignments to unlock cashout options</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Section Header */}
      <View style={styles.sectionHeader}>
        <View style={styles.headerLeft}>
          <FontAwesome5 name="money-bill-wave" size={20} color={COLORS.vegasGold} />
          <Text style={styles.sectionTitle}>Cash Out Options</Text>
        </View>
        <View style={styles.availableAmount}>
          <Text style={styles.availableText}>${availableAmount.toFixed(2)} available</Text>
        </View>
      </View>

      {/* Cashout Options */}
      <View style={styles.optionsContainer}>
        {Object.keys(CASHOUT_OPTIONS).map(renderCashoutOption)}
      </View>

      {/* Disclaimer */}
      <View style={styles.disclaimer}>
        <Ionicons name="information-circle" size={16} color={COLORS.textSecondary} />
        <Text style={styles.disclaimerText}>
          Fees help us process payments faster. NET 12 is always free!
        </Text>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginVertical: 20,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    marginBottom: 16,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: COLORS.text,
    marginLeft: 8,
  },
  availableAmount: {
    backgroundColor: COLORS.vegasGold,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
  },
  availableText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#000',
  },
  optionsContainer: {
    paddingHorizontal: 20,
  },
  optionContainer: {
    marginBottom: 12,
    borderRadius: 16,
    overflow: 'hidden',
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  disabledOption: {
    opacity: 0.6,
  },
  selectedOption: {
    borderWidth: 2,
    borderColor: COLORS.vegasGold,
  },
  optionGradient: {
    padding: 16,
    minHeight: 100,
  },
  badgeContainer: {
    flexDirection: 'row',
    marginBottom: 8,
  },
  popularBadge: {
    backgroundColor: '#D97706', // Luxury Gold
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 10,
    marginRight: 8,
    elevation: 3,
    shadowColor: '#D97706',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 3,
  },
  recommendedBadge: {
    backgroundColor: '#047857', // Luxury Green
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 10,
    marginRight: 8,
    elevation: 3,
    shadowColor: '#047857',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 3,
  },
  urgentBadge: {
    backgroundColor: '#DC2626', // Luxury Red
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 10,
    marginRight: 8,
    elevation: 3,
    shadowColor: '#DC2626',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 3,
  },
  badgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#FFF',
  },
  optionContent: {
    flex: 1,
  },
  optionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  optionTitleContainer: {
    marginLeft: 12,
    flex: 1,
  },
  optionTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#FFF',
  },
  optionDescription: {
    fontSize: 14,
    color: '#FFF',
    opacity: 0.9,
    marginTop: 2,
  },
  optionDetails: {
    marginTop: 8,
  },
  amountRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  amountLabel: {
    fontSize: 14,
    color: '#FFF',
    opacity: 0.9,
  },
  netAmount: {
    fontSize: 16,
    fontWeight: '700',
    color: '#FFF',
  },
  feeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  feeLabel: {
    fontSize: 12,
    color: '#FFF',
    opacity: 0.8,
  },
  feeAmount: {
    fontSize: 12,
    color: '#FFF',
    opacity: 0.8,
  },
  arrivalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  arrivalLabel: {
    fontSize: 12,
    color: '#FFF',
    opacity: 0.8,
  },
  arrivalDate: {
    fontSize: 12,
    fontWeight: '600',
    color: '#FFF',
  },
  unavailableContainer: {
    marginTop: 8,
  },
  unavailableText: {
    fontSize: 14,
    color: '#FFF',
    opacity: 0.8,
    textAlign: 'center',
  },
  actionArrow: {
    position: 'absolute',
    right: 16,
    top: '50%',
    marginTop: -10,
  },
  disclaimer: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    marginTop: 16,
  },
  disclaimerText: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginLeft: 6,
    flex: 1,
  },
  emptyContainer: {
    alignItems: 'center',
    paddingVertical: 40,
    paddingHorizontal: 20,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: COLORS.text,
    marginTop: 12,
  },
  emptySubtitle: {
    fontSize: 14,
    color: COLORS.textSecondary,
    marginTop: 4,
    textAlign: 'center',
  },
});

export default SexyCashoutButtons;
