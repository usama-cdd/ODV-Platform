/**
 * Early Cashout Modal - DraftKings Style
 * Allows valets to instantly cash out approved assignments with tiered fees
 */

import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  Modal,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { Ionicons } from '../../utils/VectorIcons';
import { supabase } from '../../utils/supabase';
import logger from '../../utils/logger/LoggerService';

const COLORS = {
  background: '#F8F9FA',
  white: '#FFFFFF',
  black: '#000000',
  text: '#2C3E50',
  gray: '#7F8C8D',
  lightGray: '#ECF0F1',
  success: '#27AE60',
  error: '#E74C3C',
  warning: '#F39C12',
  vegasGold: '#D4AF37',
  instant: '#E74C3C',
  express: '#F39C12',
  priority: '#3498DB',
  scheduled: '#9B59B6',
};

const FONTS = {
  h1: { fontSize: 32, fontWeight: 'bold' },
  h2: { fontSize: 24, fontWeight: 'bold' },
  h3: { fontSize: 18, fontWeight: 'bold' },
  h4: { fontSize: 16, fontWeight: 'bold' },
  body2: { fontSize: 16 },
  body3: { fontSize: 14 },
  body4: { fontSize: 12 },
};

const SIZES = {
  base: 8,
  padding: 16,
  radius: 12,
};

// Fee tiers matching EarlyCashoutService
const CASHOUT_TIERS = {
  instant: {
    fee: 0.22,
    days: 0,
    label: '⚡ Instant Cash',
    description: 'Get paid right now',
    minAmount: 10,
    maxAmount: 5000,
    color: COLORS.instant,
  },
  express: {
    fee: 0.18,
    days: 3,
    label: '🚀 3-Day Express',
    description: 'Receive in 3 business days',
    minAmount: 25,
    maxAmount: 10000,
    color: COLORS.express,
  },
  priority: {
    fee: 0.14,
    days: 5,
    label: '⭐ 5-Day Priority',
    description: 'Receive in 5 business days',
    minAmount: 50,
    maxAmount: 15000,
    color: COLORS.priority,
  },
  scheduled: {
    fee: 0.08,
    days: 7,
    label: '📅 7-Day Scheduled',
    description: 'Receive in 7 business days',
    minAmount: 100,
    maxAmount: 25000,
    color: COLORS.scheduled,
  },
};

const EarlyCashoutModal = ({ visible, onClose, valetId }) => {
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState(false);
  const [pendingEarnings, setPendingEarnings] = useState(0);
  const [approvedAssignments, setApprovedAssignments] = useState([]);
  const [selectedTier, setSelectedTier] = useState(null);

  useEffect(() => {
    if (visible && valetId) {
      loadPendingEarnings();
    }
  }, [visible, valetId]);

  const loadPendingEarnings = async () => {
    try {
      setLoading(true);

      // Get approved assignments without payouts
      const { data: assignments, error } = await supabase
        .from('assignments')
        .select('*')
        .eq('valet_id', valetId)
        .eq('status', 'approved')
        .is('payout_id', null);

      if (error) throw error;

      const total = assignments?.reduce((sum, a) => sum + (parseFloat(a.valet_earnings) || 0), 0) || 0;

      setPendingEarnings(total);
      setApprovedAssignments(assignments || []);
    } catch (error) {
      logger.error('Error loading pending earnings:', error);
      Alert.alert('Error', 'Failed to load pending earnings');
    } finally {
      setLoading(false);
    }
  };

  const formatCurrency = (amount) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
    }).format(amount || 0);
  };

  const calculateNetAmount = (tierKey) => {
    const tier = CASHOUT_TIERS[tierKey];
    const feeAmount = pendingEarnings * tier.fee;
    return pendingEarnings - feeAmount;
  };

  const calculateFeeAmount = (tierKey) => {
    const tier = CASHOUT_TIERS[tierKey];
    return pendingEarnings * tier.fee;
  };

  const isTierAvailable = (tierKey) => {
    const tier = CASHOUT_TIERS[tierKey];
    return pendingEarnings >= tier.minAmount && pendingEarnings <= tier.maxAmount;
  };

  const calculateWeekNumber = (date) => {
    const d = new Date(date);
    const yearStart = new Date(d.getFullYear(), 0, 1);
    const diff = d - yearStart;
    const oneWeek = 7 * 24 * 60 * 60 * 1000;
    return Math.ceil(diff / oneWeek);
  };

  const processCashout = async (tierKey) => {
    if (approvedAssignments.length === 0) {
      Alert.alert('No Assignments', 'You have no approved assignments to cash out.');
      return;
    }

    const tier = CASHOUT_TIERS[tierKey];
    const netAmount = calculateNetAmount(tierKey);
    const feeAmount = calculateFeeAmount(tierKey);

    Alert.alert(
      'Confirm Cash Out',
      `You'll receive ${formatCurrency(netAmount)} after a ${formatCurrency(feeAmount)} (${Math.round(tier.fee * 100)}%) fee.\n\nThis will arrive ${tier.days === 0 ? 'instantly' : `in ${tier.days} business days`}.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Confirm',
          onPress: () => submitCashoutRequest(tierKey, netAmount, feeAmount),
        },
      ]
    );
  };

  const submitCashoutRequest = async (tierKey, netAmount, feeAmount) => {
    try {
      setProcessing(true);

      // Calculate week attribution from most recent assignment
      const mostRecentAssignment = approvedAssignments.reduce((latest, current) => {
        return new Date(current.service_date || current.created_at) > new Date(latest.service_date || latest.created_at)
          ? current
          : latest;
      }, approvedAssignments[0]);

      const serviceDate = new Date(mostRecentAssignment.service_date || mostRecentAssignment.created_at);
      const weekNumber = calculateWeekNumber(serviceDate);
      const year = serviceDate.getFullYear();

      // Create cashout request
      const { data: cashoutRequest, error: cashoutError } = await supabase
        .from('cashout_requests')
        .insert({
          valet_id: valetId,
          amount: netAmount,
          original_amount: pendingEarnings,
          fee_amount: feeAmount,
          speed: tierKey,
          status: 'pending',
          week_number: weekNumber,
          year: year,
          assignment_ids: approvedAssignments.map(a => a.id),
          requested_at: new Date().toISOString(),
        })
        .select()
        .single();

      if (cashoutError) throw cashoutError;

      // Create payout record
      const { error: payoutError } = await supabase
        .from('payouts')
        .insert({
          valet_id: valetId,
          gross_amount: pendingEarnings,
          net_amount: netAmount,
          fee_amount: feeAmount,
          assignments_count: approvedAssignments.length,
          status: 'processing',
          early_cashout: true,
          early_cashout_fee: feeAmount,
          cashout_request_id: cashoutRequest.id,
          period_start: approvedAssignments[0].service_date || approvedAssignments[0].created_at,
          period_end: mostRecentAssignment.service_date || mostRecentAssignment.created_at,
          processed_at: new Date().toISOString(),
        });

      if (payoutError) throw payoutError;

      // Update assignments with payout reference
      const { error: updateError } = await supabase
        .from('assignments')
        .update({ payout_id: cashoutRequest.id })
        .in('id', approvedAssignments.map(a => a.id));

      if (updateError) throw updateError;

      Alert.alert(
        'Cash Out Requested!',
        `Your ${CASHOUT_TIERS[tierKey].label} request for ${formatCurrency(netAmount)} has been submitted.\n\n${
          tierKey === 'instant'
            ? 'Funds should arrive within minutes!'
            : `Funds will arrive in ${CASHOUT_TIERS[tierKey].days} business days.`
        }`,
        [
          {
            text: 'OK',
            onPress: () => {
              onClose();
              // TODO: Navigate to wallet or show success screen
            },
          },
        ]
      );
    } catch (error) {
      logger.error('Error processing cashout:', error);
      Alert.alert('Error', 'Failed to process cashout. Please try again.');
    } finally {
      setProcessing(false);
    }
  };

  const renderTierCard = (tierKey) => {
    const tier = CASHOUT_TIERS[tierKey];
    const isAvailable = isTierAvailable(tierKey);
    const netAmount = calculateNetAmount(tierKey);
    const feeAmount = calculateFeeAmount(tierKey);

    return (
      <TouchableOpacity
        key={tierKey}
        style={[
          styles.tierCard,
          !isAvailable && styles.tierCardDisabled,
          selectedTier === tierKey && styles.tierCardSelected,
        ]}
        onPress={() => isAvailable && setSelectedTier(tierKey)}
        disabled={!isAvailable}
      >
        <View style={styles.tierHeader}>
          <Text style={[styles.tierLabel, { color: isAvailable ? tier.color : COLORS.gray }]}>
            {tier.label}
          </Text>
          {!isAvailable && (
            <Text style={styles.unavailableText}>
              Min ${tier.minAmount}
            </Text>
          )}
        </View>

        <Text style={styles.tierDescription}>{tier.description}</Text>

        {isAvailable ? (
          <>
            <Text style={styles.netAmount}>{formatCurrency(netAmount)}</Text>
            <Text style={styles.feeText}>
              Fee: {formatCurrency(feeAmount)} ({Math.round(tier.fee * 100)}%)
            </Text>
          </>
        ) : (
          <Text style={styles.disabledText}>Not available for this amount</Text>
        )}
      </TouchableOpacity>
    );
  };

  if (loading) {
    return (
      <Modal visible={visible} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <ActivityIndicator size="large" color={COLORS.vegasGold} />
            <Text style={styles.loadingText}>Loading your earnings...</Text>
          </View>
        </View>
      </Modal>
    );
  }

  return (
    <Modal visible={visible} transparent animationType="slide">
      <View style={styles.modalOverlay}>
        <View style={styles.modalContent}>
          {/* Header */}
          <View style={styles.header}>
            <Text style={styles.headerTitle}>Early Cash Out</Text>
            <TouchableOpacity onPress={onClose} disabled={processing}>
              <Ionicons name="close" size={28} color={COLORS.text} />
            </TouchableOpacity>
          </View>

          <ScrollView showsVerticalScrollIndicator={false}>
            {/* Available Balance */}
            <View style={styles.balanceSection}>
              <Text style={styles.balanceLabel}>Available to Cash Out</Text>
              <Text style={styles.balanceAmount}>{formatCurrency(pendingEarnings)}</Text>
              <Text style={styles.assignmentsCount}>
                {approvedAssignments.length} approved assignment{approvedAssignments.length !== 1 ? 's' : ''}
              </Text>
            </View>

            {/* No Earnings Message */}
            {pendingEarnings === 0 && (
              <View style={styles.noEarningsSection}>
                <Ionicons name="information-circle" size={48} color={COLORS.gray} />
                <Text style={styles.noEarningsTitle}>No Earnings Available</Text>
                <Text style={styles.noEarningsText}>
                  You don't have any approved assignments ready for cashout.
                </Text>
                <Text style={styles.noEarningsHint}>
                  Complete assignments and wait for approval to cash out early!
                </Text>
              </View>
            )}

            {/* Cashout Tiers */}
            {pendingEarnings > 0 && (
              <View style={styles.tiersSection}>
                <Text style={styles.tiersTitle}>Choose Your Speed</Text>
                {Object.keys(CASHOUT_TIERS).map(renderTierCard)}
              </View>
            )}

            {/* Cash Out Button */}
            {selectedTier && (
              <TouchableOpacity
                style={[styles.cashOutButton, processing && styles.cashOutButtonDisabled]}
                onPress={() => processCashout(selectedTier)}
                disabled={processing}
              >
                {processing ? (
                  <ActivityIndicator color={COLORS.white} />
                ) : (
                  <Text style={styles.cashOutButtonText}>
                    Cash Out {formatCurrency(calculateNetAmount(selectedTier))}
                  </Text>
                )}
              </TouchableOpacity>
            )}

            {/* Disclaimer */}
            {pendingEarnings > 0 && (
              <View style={styles.disclaimer}>
                <Ionicons name="information-circle-outline" size={16} color={COLORS.gray} />
                <Text style={styles.disclaimerText}>
                  Early cashouts are processed immediately and cannot be reversed. Standard NET 12 payouts have no fees.
                </Text>
              </View>
            )}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: COLORS.white,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: '90%',
    paddingBottom: 24,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: SIZES.padding,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.lightGray,
  },
  headerTitle: {
    ...FONTS.h2,
    color: COLORS.text,
  },
  loadingText: {
    ...FONTS.body2,
    color: COLORS.text,
    marginTop: SIZES.padding,
  },

  // Balance Section
  balanceSection: {
    alignItems: 'center',
    padding: SIZES.padding * 2,
    backgroundColor: COLORS.background,
    margin: SIZES.padding,
    borderRadius: SIZES.radius,
  },
  balanceLabel: {
    ...FONTS.body3,
    color: COLORS.gray,
    marginBottom: SIZES.base,
  },
  balanceAmount: {
    ...FONTS.h1,
    color: COLORS.vegasGold,
    fontWeight: 'bold',
  },
  assignmentsCount: {
    ...FONTS.body4,
    color: COLORS.gray,
    marginTop: SIZES.base,
  },

  // No Earnings
  noEarningsSection: {
    alignItems: 'center',
    padding: SIZES.padding * 2,
    margin: SIZES.padding,
  },
  noEarningsTitle: {
    ...FONTS.h3,
    color: COLORS.text,
    marginTop: SIZES.padding,
    marginBottom: SIZES.base,
  },
  noEarningsText: {
    ...FONTS.body2,
    color: COLORS.gray,
    textAlign: 'center',
    marginBottom: SIZES.base,
  },
  noEarningsHint: {
    ...FONTS.body3,
    color: COLORS.gray,
    textAlign: 'center',
    fontStyle: 'italic',
  },

  // Tiers Section
  tiersSection: {
    padding: SIZES.padding,
  },
  tiersTitle: {
    ...FONTS.h3,
    color: COLORS.text,
    marginBottom: SIZES.padding,
  },
  tierCard: {
    backgroundColor: COLORS.white,
    borderRadius: SIZES.radius,
    padding: SIZES.padding,
    marginBottom: SIZES.base,
    borderWidth: 2,
    borderColor: COLORS.lightGray,
  },
  tierCardDisabled: {
    opacity: 0.5,
    backgroundColor: COLORS.background,
  },
  tierCardSelected: {
    borderColor: COLORS.vegasGold,
    backgroundColor: COLORS.vegasGold + '10',
  },
  tierHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: SIZES.base / 2,
  },
  tierLabel: {
    ...FONTS.h4,
    fontWeight: 'bold',
  },
  unavailableText: {
    ...FONTS.body4,
    color: COLORS.gray,
  },
  tierDescription: {
    ...FONTS.body3,
    color: COLORS.gray,
    marginBottom: SIZES.padding,
  },
  netAmount: {
    ...FONTS.h2,
    color: COLORS.text,
    fontWeight: 'bold',
  },
  feeText: {
    ...FONTS.body3,
    color: COLORS.gray,
    marginTop: SIZES.base / 2,
  },
  disabledText: {
    ...FONTS.body3,
    color: COLORS.gray,
    fontStyle: 'italic',
  },

  // Cash Out Button
  cashOutButton: {
    backgroundColor: COLORS.vegasGold,
    borderRadius: SIZES.radius,
    padding: SIZES.padding,
    margin: SIZES.padding,
    alignItems: 'center',
  },
  cashOutButtonDisabled: {
    opacity: 0.6,
  },
  cashOutButtonText: {
    ...FONTS.h4,
    color: COLORS.white,
    fontWeight: 'bold',
  },

  // Disclaimer
  disclaimer: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    padding: SIZES.padding,
    backgroundColor: COLORS.background,
    margin: SIZES.padding,
    borderRadius: SIZES.radius,
  },
  disclaimerText: {
    ...FONTS.body4,
    color: COLORS.gray,
    marginLeft: SIZES.base,
    flex: 1,
  },
});

export default EarlyCashoutModal;
