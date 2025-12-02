// 📂 Save this file into: /valet-pro/components/wallet/WalletSummary.jsx

import React from 'react';
import {View, Text, StyleSheet} from 'react-native';
import {COLORS} from '../../constants/colors';
import {FontAwesome5} from '../../utils/VectorIcons';
import { calculateWalletSummary, calculateNetPay } from '../../services/walletCalculations';

/**
 * WalletSummary
 * Displays a summary of the user's wallet including XP and earnings
 * @param {Object} props
 * @param {Object} props.wallet - Wallet data
 */
const WalletSummary = ({wallet, payoutData}) => {
  // Calculate progress to next level
  const currentXp = wallet?.totalXp || 0;
  const currentLevel = wallet?.level || 1;
  const xpForNextLevel = currentLevel * 100;
  const xpInCurrentLevel = currentXp - (currentLevel - 1) * 100;
  const progressPercentage = Math.min((xpInCurrentLevel / 100) * 100, 100);

  // Use shared logic for wallet calculations if payout data is available
  const summary = payoutData ? calculateWalletSummary(payoutData) : null;
  
  // Fall back to wallet data if no payout data
  const cashTips = summary?.totalTips || Number(wallet?.cashTips) || 0;
  const cardTips = Number(wallet?.cardTips) || 0;
  const totalTips = summary?.totalTips || (cashTips + cardTips);
  const netEarnings = summary?.netAvailable || Number(wallet?.netEarnings) || 0;

  return (
    <View style={styles.container}>
      <View style={styles.levelSection}>
        <View style={styles.levelHeader}>
          <FontAwesome5 name="star" size={20} color={COLORS.vegasGold} />
          <Text style={styles.levelText}>Level {currentLevel}</Text>
        </View>
        <View style={styles.xpContainer}>
          <Text style={styles.xpText}>{currentXp} XP</Text>
          <View style={styles.progressBarContainer}>
            <View
              style={[styles.progressBar, {width: `${progressPercentage}%`}]}
            />
          </View>
          <Text style={styles.nextLevelText}>
            {xpInCurrentLevel} / 100 XP to Level {currentLevel + 1}
          </Text>
        </View>
      </View>

      <View style={styles.earningsSection}>
        <Text style={styles.sectionTitle}>Earnings Summary</Text>
        <View style={styles.earningsRow}>
          <View style={styles.earningsItem}>
            <Text style={styles.earningsLabel}>Cash Tips</Text>
            <Text style={styles.earningsValue}>${cashTips.toFixed(2)}</Text>
          </View>
          <View style={styles.earningsItem}>
            <Text style={styles.earningsLabel}>Card Tips</Text>
            <Text style={styles.earningsValue}>${cardTips.toFixed(2)}</Text>
          </View>
        </View>
        <View style={styles.totalRow}>
          <Text style={styles.totalLabel}>Total Tips</Text>
          <Text style={styles.totalValue}>${totalTips.toFixed(2)}</Text>
        </View>
        {netEarnings > 0 && (
          <View style={styles.totalRow}>
            <Text style={styles.totalLabel}>Net Earnings</Text>
            <Text style={[styles.totalValue, styles.netEarnings]}>
              ${netEarnings.toFixed(2)}
            </Text>
          </View>
        )}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: COLORS.cardBackground,
    borderRadius: 12,
    padding: 16,
    marginBottom: 20,
    shadowColor: '#000',
    shadowOffset: {width: 0, height: 2},
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },
  levelSection: {
    marginBottom: 16,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.1)',
  },
  levelHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  levelText: {
    fontSize: 18,
    fontWeight: 'bold',
    color: COLORS.vegasGold,
    marginLeft: 8,
  },
  xpContainer: {
    marginTop: 4,
  },
  xpText: {
    fontSize: 14,
    color: COLORS.textPrimary,
    marginBottom: 6,
  },
  progressBarContainer: {
    height: 8,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    borderRadius: 4,
    overflow: 'hidden',
    marginBottom: 6,
  },
  progressBar: {
    height: '100%',
    backgroundColor: COLORS.vegasGold,
    borderRadius: 4,
  },
  nextLevelText: {
    fontSize: 12,
    color: COLORS.textSecondary,
    textAlign: 'right',
  },
  earningsSection: {
    marginTop: 4,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: COLORS.textPrimary,
    marginBottom: 12,
  },
  earningsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  earningsItem: {
    flex: 1,
  },
  earningsLabel: {
    fontSize: 14,
    color: COLORS.textSecondary,
    marginBottom: 4,
  },
  earningsValue: {
    fontSize: 18,
    fontWeight: 'bold',
    color: COLORS.textPrimary,
  },
  totalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.1)',
  },
  totalLabel: {
    fontSize: 16,
    fontWeight: 'bold',
    color: COLORS.textPrimary,
  },
  totalValue: {
    fontSize: 20,
    fontWeight: 'bold',
    color: COLORS.vegasGold,
  },
  netEarnings: {
    fontSize: 22,
    color: '#4CAF50', // Green for net earnings
  },
});

export default WalletSummary;
