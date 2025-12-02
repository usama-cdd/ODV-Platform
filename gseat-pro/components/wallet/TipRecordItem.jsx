// 📂 Save this file into: /valet-pro/components/wallet/TipRecordItem.jsx

import React from 'react';
import {View, Text, StyleSheet} from 'react-native';
import {COLORS} from '../../constants/colors';
import {Ionicons} from '../../utils/VectorIcons';
import logger from '../../utils/logger/LoggerService.js';

/**
 * TipRecordItem
 * Displays a tip record with amount, type, and date
 * @param {Object} props
 * @param {Object} props.tip - Tip record data
 */
const TipRecordItem = ({tip}) => {
  // Format date
  const formattedDate = tip.createdAt
    ? formatDate(tip.createdAt)
    : 'Unknown Date';

  // Safe amount conversion
  const amount = Number(tip.amount || tip.tipAmount) || 0;

  // Get icon based on tip type
  const getIcon = () => {
    const tipType = tip.type || tip.tipType || 'unknown';
    if (tipType === 'cash') {
      return (
        <Ionicons name="cash-outline" size={24} color={COLORS.vegasGold} />
      );
    } else if (tipType === 'card') {
      return (
        <Ionicons name="card-outline" size={24} color={COLORS.vegasGold} />
      );
    }
    return (
      <Ionicons name="wallet-outline" size={24} color={COLORS.vegasGold} />
    );
  };

  return (
    <View style={styles.container}>
      <View style={styles.iconContainer}>{getIcon()}</View>
      <View style={styles.detailsContainer}>
        <View style={styles.header}>
          <Text style={styles.amountText}>${amount.toFixed(2)}</Text>
          <View
            style={[
              styles.typeBadge,
              (tip.type || tip.tipType) === 'cash'
                ? styles.cashBadge
                : styles.cardBadge,
            ]}>
            <Text style={styles.typeText}>
              {(tip.type || tip.tipType || 'UNKNOWN').toUpperCase()}
            </Text>
          </View>
        </View>
        <View style={styles.footer}>
          <Text style={styles.dateText}>{formattedDate}</Text>
          {tip.ticketId && (
            <Text style={styles.ticketText}>Ticket: #{tip.ticketId}</Text>
          )}
        </View>
      </View>
    </View>
  );
};

/**
 * Format a date to a readable string
 * @param {Date} date - Date to format
 * @returns {string} - Formatted date string
 */
const formatDate = date => {
  if (!date) {
    return 'Unknown Date';
  }

  try {
    // Convert Firestore Timestamp to Date object if needed
    const dateObj = date.toDate ? date.toDate() : new Date(date);

    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);

    // Check if date is today
    if (dateObj >= today) {
      return `Today, ${dateObj.toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
      })}`;
    }

    // Check if date is yesterday
    if (dateObj >= yesterday) {
      return `Yesterday, ${dateObj.toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
      })}`;
    }

    // Otherwise, return full date
    return dateObj.toLocaleDateString([], {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch (error) {
    logger.error('Error formatting date:', error);
    return 'Unknown Date';
  }
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    backgroundColor: COLORS.cardBackground,
    padding: 12,
    borderRadius: 8,
    marginBottom: 10,
  },
  iconContainer: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(174, 163, 109, 0.15)',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  detailsContainer: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  amountText: {
    fontSize: 16,
    fontWeight: 'bold',
    color: COLORS.textPrimary,
  },
  typeBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 4,
  },
  cashBadge: {
    backgroundColor: 'rgba(46, 204, 113, 0.2)',
  },
  cardBadge: {
    backgroundColor: 'rgba(52, 152, 219, 0.2)',
  },
  typeText: {
    fontSize: 10,
    fontWeight: 'bold',
    color: COLORS.textPrimary,
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  dateText: {
    fontSize: 12,
    color: COLORS.textSecondary,
  },
  ticketText: {
    fontSize: 12,
    color: COLORS.textSecondary,
  },
});

export default TipRecordItem;
