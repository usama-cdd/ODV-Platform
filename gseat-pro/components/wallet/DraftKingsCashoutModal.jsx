/**
 * DraftKings-Style Cashout Modal
 * Consistent branding with Vegas Gold (#AEA36D) and dark theme
 * Vertical list of cashout options like DraftKings bet slip
 */

import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  ScrollView,
  Alert,
} from 'react-native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { COLORS } from '../../constants/colors';

/**
 * Cashout options with consistent Vegas Gold branding
 */
const CASHOUT_OPTIONS = [
  {
    id: 'instant',
    days: 0,
    fee: 0.22,
    label: 'Instant Cash',
    description: 'Get paid right now',
    icon: 'flash',
    color: '#DC2626',
    urgent: true,
    minAmount: 10,
    maxAmount: 5000,
  },
  {
    id: 'express',
    days: 3,
    fee: 0.18,
    label: '3-Day Express',
    description: 'Receive in 3 business days',
    icon: 'rocket',
    color: '#AEA36D', // Vegas Gold
    popular: true,
    minAmount: 25,
    maxAmount: 10000,
  },
  {
    id: 'priority',
    days: 5,
    fee: 0.14,
    label: '5-Day Priority',
    description: 'Receive in 5 business days',
    icon: 'trending-up',
    color: '#6B7280',
    minAmount: 50,
    maxAmount: 20000,
  },
  {
    id: 'regular',
    days: 12,
    fee: 0,
    label: 'NET 12',
    description: 'Regular payout schedule (no fee)',
    icon: 'checkmark-circle',
    color: '#10B981',
    recommended: true,
    minAmount: 0,
    maxAmount: Infinity,
  }
];

const DraftKingsCashoutModal = ({ 
  visible, 
  onClose, 
  assignments = [], 
  onCashoutSelect 
}) => {
  const [selectedOption, setSelectedOption] = useState(null);

  const totalAmount = assignments.reduce((sum, assignment) => 
    sum + (assignment.total_payout || 0), 0
  );

  const calculateCashoutDetails = (option) => {
    if (totalAmount < option.minAmount) {
      return {
        ...option,
        available: false,
        reason: `Minimum amount required: $${option.minAmount}`,
        grossAmount: 0,
        feeAmount: 0,
        netAmount: 0
      };
    }

    if (totalAmount > option.maxAmount) {
      return {
        ...option,
        available: false,
        reason: `Maximum amount exceeded: $${option.maxAmount}`,
        grossAmount: 0,
        feeAmount: 0,
        netAmount: 0
      };
    }

    const feeAmount = totalAmount * option.fee;
    const netAmount = totalAmount - feeAmount;

    return {
      ...option,
      available: true,
      grossAmount: totalAmount,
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

  const handleOptionPress = (option) => {
    const details = calculateCashoutDetails(option);
    
    if (!details.available) {
      Alert.alert('Cashout Unavailable', details.reason);
      return;
    }

    setSelectedOption(option.id);
    
    Alert.alert(
      'Confirm Cashout',
      `Cash out $${details.netAmount.toFixed(2)} (after $${details.feeAmount.toFixed(2)} fee) via ${details.label}?\n\nEstimated arrival: ${details.estimatedArrival}`,
      [
        { text: 'Cancel', style: 'cancel' },
        { 
          text: 'Confirm', 
          onPress: () => {
            onCashoutSelect(option.id, details, assignments);
            onClose();
          }
        }
      ]
    );
  };

  const renderCashoutOption = (option) => {
    const details = calculateCashoutDetails(option);
    const isSelected = selectedOption === option.id;

    return (
      <TouchableOpacity
        key={option.id}
        style={[
          styles.optionCard,
          !details.available && styles.disabledOption,
          isSelected && styles.selectedOption
        ]}
        onPress={() => handleOptionPress(option)}
        disabled={!details.available}
        activeOpacity={0.7}
      >
        {/* Option Header */}
        <View style={styles.optionHeader}>
          <View style={styles.optionLeft}>
            <View style={[styles.iconContainer, { backgroundColor: `${option.color}20` }]}>
              <Ionicons name={option.icon} size={24} color={option.color} />
            </View>
            <View style={styles.optionInfo}>
              <Text style={styles.optionTitle}>{option.label}</Text>
              <Text style={styles.optionDescription}>{option.description}</Text>
            </View>
          </View>

          {/* Badges */}
          <View style={styles.badgeContainer}>
            {option.popular && (
              <View style={[styles.badge, { backgroundColor: '#AEA36D' }]}>
                <Text style={styles.badgeText}>POPULAR</Text>
              </View>
            )}
            {option.recommended && (
              <View style={[styles.badge, { backgroundColor: '#10B981' }]}>
                <Text style={styles.badgeText}>RECOMMENDED</Text>
              </View>
            )}
            {option.urgent && (
              <View style={[styles.badge, { backgroundColor: '#DC2626' }]}>
                <Text style={styles.badgeText}>URGENT</Text>
              </View>
            )}
          </View>
        </View>

        {/* Option Details */}
        {details.available ? (
          <View style={styles.optionDetails}>
            <View style={styles.detailRow}>
              <Text style={styles.detailLabel}>You receive:</Text>
              <Text style={styles.netAmount}>${details.netAmount.toFixed(2)}</Text>
            </View>
            
            {details.feeAmount > 0 && (
              <View style={styles.detailRow}>
                <Text style={styles.detailLabel}>Fee ({(option.fee * 100).toFixed(0)}%):</Text>
                <Text style={styles.feeAmount}>-${details.feeAmount.toFixed(2)}</Text>
              </View>
            )}
            
            <View style={styles.detailRow}>
              <Text style={styles.detailLabel}>Arrives:</Text>
              <Text style={styles.arrivalDate}>{details.estimatedArrival}</Text>
            </View>
          </View>
        ) : (
          <View style={styles.unavailableContainer}>
            <Text style={styles.unavailableText}>{details.reason}</Text>
          </View>
        )}
      </TouchableOpacity>
    );
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      <View style={styles.modalContainer}>
        {/* Header */}
        <View style={styles.modalHeader}>
          <TouchableOpacity onPress={onClose} style={styles.closeButton}>
            <Ionicons name="close" size={24} color="#AEA36D" />
          </TouchableOpacity>
          <Text style={styles.modalTitle}>Cash Out Options</Text>
          <View style={styles.placeholder} />
        </View>

        {/* Summary */}
        <View style={styles.summarySection}>
          <Text style={styles.summaryTitle}>
            {assignments.length} assignment{assignments.length !== 1 ? 's' : ''} selected
          </Text>
          <Text style={styles.summaryAmount}>${totalAmount.toFixed(2)} total</Text>
        </View>

        {/* Cashout Options */}
        <ScrollView style={styles.optionsContainer} showsVerticalScrollIndicator={false}>
          {CASHOUT_OPTIONS.map(renderCashoutOption)}
        </ScrollView>

        {/* Footer */}
        <View style={styles.modalFooter}>
          <Text style={styles.footerText}>
            Fees help us process payments faster. NET 12 is always free!
          </Text>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  modalContainer: {
    flex: 1,
    backgroundColor: '#000000',
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#374151',
  },
  closeButton: {
    padding: 4,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  placeholder: {
    width: 32,
  },
  summarySection: {
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#374151',
  },
  summaryTitle: {
    fontSize: 16,
    color: '#9CA3AF',
    marginBottom: 4,
  },
  summaryAmount: {
    fontSize: 24,
    fontWeight: '700',
    color: '#AEA36D',
  },
  optionsContainer: {
    flex: 1,
    padding: 20,
  },
  optionCard: {
    backgroundColor: '#1F2937',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#374151',
  },
  selectedOption: {
    borderColor: '#AEA36D',
  },
  disabledOption: {
    opacity: 0.5,
  },
  optionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  optionLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  iconContainer: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  optionInfo: {
    flex: 1,
  },
  optionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  optionDescription: {
    fontSize: 14,
    color: '#9CA3AF',
    marginTop: 2,
  },
  badgeContainer: {
    alignItems: 'flex-end',
  },
  badge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    marginBottom: 4,
  },
  badgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#000',
  },
  optionDetails: {
    borderTopWidth: 1,
    borderTopColor: '#374151',
    paddingTop: 12,
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  detailLabel: {
    fontSize: 14,
    color: '#9CA3AF',
  },
  netAmount: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  feeAmount: {
    fontSize: 14,
    color: '#9CA3AF',
  },
  arrivalDate: {
    fontSize: 14,
    fontWeight: '500',
    color: '#AEA36D',
  },
  unavailableContainer: {
    borderTopWidth: 1,
    borderTopColor: '#374151',
    paddingTop: 12,
  },
  unavailableText: {
    fontSize: 14,
    color: '#9CA3AF',
    textAlign: 'center',
    fontStyle: 'italic',
  },
  modalFooter: {
    padding: 20,
    borderTopWidth: 1,
    borderTopColor: '#374151',
  },
  footerText: {
    fontSize: 12,
    color: '#9CA3AF',
    textAlign: 'center',
  },
});

export default DraftKingsCashoutModal;
