// 📂 Save this file into: /valet-pro/components/wallet/PayoutItem.jsx

import React from 'react';
import {View, Text, StyleSheet, TouchableOpacity} from 'react-native';
import {COLORS} from '../../constants/colors';
import {Ionicons} from '../../utils/VectorIcons';
import logger from '../../utils/logger/LoggerService.js';

/**
 * PayoutItem
 * Displays a weekly payout item with earnings breakdown
 * @param {Object} props
 * @param {Object} props.payout - Payout data
 * @param {Function} props.onPress - Optional callback when payout is pressed
 */
const PayoutItem = ({payout, onPress}) => {
  // Format week string from dates if available
  const weekString =
    payout.displayWeek ||
    payout.week ||
    formatWeekString(
      payout.weekStart || payout.weekStartDate,
      payout.weekEnd || payout.weekEndDate,
    );

  // Calculate total tips with safe number conversion
  const cashTips = Number(payout.cashTips) || 0;
  const cardTips = Number(payout.cardTips) || 0;
  const totalTips = cashTips + cardTips;
  const netAmount = Number(payout.netAmount || payout.amount) || 0;

  const handlePress = () => {
    if (onPress) {
      onPress(payout);
    }
  };

  return (
    <TouchableOpacity
      style={styles.container}
      onPress={handlePress}
      disabled={!onPress}>
      <View style={styles.header}>
        <Text style={styles.weekText}>{weekString}</Text>
        <Ionicons
          name="chevron-forward"
          size={20}
          color={COLORS.textSecondary}
        />
      </View>

      <Text style={styles.amountText}>${netAmount.toFixed(2)}</Text>

      <View style={styles.tipsContainer}>
        <View style={styles.tipItem}>
          <Text style={styles.tipLabel}>Cash Tips</Text>
          <Text style={styles.tipValue}>${cashTips.toFixed(2)}</Text>
        </View>
        <View style={styles.tipItem}>
          <Text style={styles.tipLabel}>Card Tips</Text>
          <Text style={styles.tipValue}>${cardTips.toFixed(2)}</Text>
        </View>
        <View style={styles.tipItem}>
          <Text style={styles.tipLabel}>Total Tips</Text>
          <Text style={[styles.tipValue, styles.totalTips]}>
            ${totalTips.toFixed(2)}
          </Text>
        </View>
      </View>
    </TouchableOpacity>
  );
};

/**
 * Format a week string from start and end dates
 * @param {Date} startDate - Week start date
 * @param {Date} endDate - Week end date
 * @returns {string} - Formatted week string
 */
const formatWeekString = (startDate, endDate) => {
  if (!startDate || !endDate) {
    return 'Unknown Week';
  }

  try {
    // Convert Firestore Timestamps to Date objects if needed
    const start = startDate.toDate ? startDate.toDate() : new Date(startDate);
    const end = endDate.toDate ? endDate.toDate() : new Date(endDate);

    const startMonth = start.toLocaleString('default', {month: 'short'});
    const endMonth = end.toLocaleString('default', {month: 'short'});
    const startDay = start.getDate();
    const endDay = end.getDate();

    if (startMonth === endMonth) {
      return `${startMonth} ${startDay} - ${endDay}`;
    } else {
      return `${startMonth} ${startDay} - ${endMonth} ${endDay}`;
    }
  } catch (error) {
    logger.error('Error formatting week string:', error);
    return 'Unknown Week';
  }
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: COLORS.cardBackground,
    padding: 16,
    borderRadius: 12,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: {width: 0, height: 2},
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  weekText: {
    fontSize: 16,
    fontWeight: 'bold',
    color: COLORS.textPrimary,
  },
  amountText: {
    fontSize: 22,
    fontWeight: 'bold',
    color: COLORS.vegasGold,
    marginBottom: 12,
  },
  tipsContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.1)',
    paddingTop: 12,
  },
  tipItem: {
    flex: 1,
  },
  tipLabel: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginBottom: 4,
  },
  tipValue: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  totalTips: {
    color: COLORS.vegasGold,
  },
});

export default PayoutItem;
