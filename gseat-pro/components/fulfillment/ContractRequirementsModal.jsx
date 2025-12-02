/**
 * Contract Requirements Modal
 * Allows setting/adjusting the number of required valets for a service
 *
 * Usage:
 * <ContractRequirementsModal
 *   visible={true}
 *   serviceType="breakfast"
 *   currentRequired={2}
 *   currentAssigned={1}
 *   onSave={(requiredCount) => {}}
 *   onCancel={() => {}}
 * />
 */

import React, { useState } from 'react';
import {
  View,
  Text,
  Modal,
  TouchableOpacity,
  StyleSheet,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '../../utils/VectorIcons';
import { COLORS } from '../../constants/colors';

const ContractRequirementsModal = ({
  visible = false,
  serviceType = 'service',
  currentRequired = 1,
  currentAssigned = 0,
  isCurrentValetAssigned = false, // 🆕 Detect if current valet is in assignments
  onSave = () => {},
  onCancel = () => {},
  loading = false,
}) => {
  const [requiredCount, setRequiredCount] = useState(currentRequired);

  const serviceEmoji = {
    breakfast: '🌅',
    lunch: '🍽️',
    dinner: '🌙',
    'late_night': '🌃',
  }[serviceType] || '🎫';

  const handleIncrement = () => {
    setRequiredCount(prev => prev + 1);
  };

  const handleDecrement = () => {
    if (requiredCount > 1) {
      setRequiredCount(prev => prev - 1);
    } else {
      Alert.alert(
        'Minimum Required',
        'You must require at least 1 valet for a service.'
      );
    }
  };

  const handleSave = () => {
    console.log('🔘 Save button pressed!', { requiredCount, currentAssigned, currentRequired });

    if (requiredCount < currentAssigned) {
      console.log('⚠️ Showing confirmation alert (reducing requirements)');
      Alert.alert(
        'Reducing Requirements',
        `You currently have ${currentAssigned} assigned valets. Reducing to ${requiredCount} may create staffing issues.\n\nContinue?`,
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Confirm', onPress: () => {
            console.log('✅ User confirmed reduction - calling onSave');
            onSave(requiredCount);
          }},
        ]
      );
    } else {
      console.log('✅ No confirmation needed - calling onSave directly');
      onSave(requiredCount);
    }
  };

  const needToAssign = requiredCount - currentAssigned;
  const staffingStatus = requiredCount <= currentAssigned ? 'staffed' : 'understaffed';

  // 🆕 If current valet is assigned and this meets the requirement, show success
  const isCurrentValet = isCurrentValetAssigned;
  const canAutoFulfill = isCurrentValet && requiredCount === 1;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onCancel}
    >
      {/* Overlay */}
      <TouchableOpacity
        style={styles.overlay}
        activeOpacity={1}
        onPress={onCancel}
      />

      {/* Modal Content */}
      <View style={styles.container}>
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity onPress={onCancel} disabled={loading}>
            <Ionicons name="chevron-down" size={28} color={COLORS.text} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Set Service Requirements</Text>
          <View style={{ width: 28 }} />
        </View>

        {/* Service Info */}
        <View style={styles.serviceInfo}>
          <Text style={styles.serviceLabel}>
            {serviceEmoji} {serviceType.charAt(0).toUpperCase() + serviceType.slice(1)} Service
          </Text>
          <Text style={styles.locationSubtitle}>Contract Fulfillment Setup</Text>
        </View>

        {/* Content */}
        <View style={styles.content}>
          {/* Current Status Box */}
          <View style={styles.statusBox}>
            <View style={styles.statusRow}>
              <View style={styles.statusItem}>
                <Text style={styles.statusLabel}>Currently Assigned</Text>
                <Text style={styles.statusValue}>{currentAssigned}</Text>
              </View>
              <View style={styles.statusItem}>
                <Text style={styles.statusLabel}>New Requirement</Text>
                <Text style={[
                  styles.statusValue,
                  { color: staffingStatus === 'staffed' ? '#27AE60' : '#F39C12' }
                ]}>
                  {requiredCount}
                </Text>
              </View>
            </View>

            {/* Coverage Indicator */}
            <View style={styles.coverageBox}>
              <View style={styles.coverageBar}>
                <View
                  style={[
                    styles.coverageFill,
                    {
                      width: `${Math.min((currentAssigned / requiredCount) * 100, 100)}%`,
                      backgroundColor: staffingStatus === 'staffed' ? '#27AE60' : '#F39C12',
                    },
                  ]}
                />
              </View>
              <Text style={styles.coverageText}>
                {staffingStatus === 'staffed' ? '✓ Fully Staffed' : `Need ${needToAssign} more`}
              </Text>
            </View>
          </View>

          {/* Number Selector */}
          <View style={styles.selectorContainer}>
            <Text style={styles.selectorLabel}>How many valets do you need?</Text>

            <View style={styles.numberSelector}>
              <TouchableOpacity
                style={[styles.selectorButton, styles.minusButton]}
                onPress={handleDecrement}
                disabled={loading || requiredCount === 1}
                activeOpacity={0.7}
              >
                <Ionicons
                  name="remove-circle-outline"
                  size={32}
                  color={loading || requiredCount === 1 ? '#CCC' : COLORS.vegasGold}
                />
              </TouchableOpacity>

              <View style={styles.numberDisplay}>
                <Text style={styles.numberValue}>{requiredCount}</Text>
                <Text style={styles.numberLabel}>valets</Text>
              </View>

              <TouchableOpacity
                style={[styles.selectorButton, styles.plusButton]}
                onPress={handleIncrement}
                disabled={loading}
                activeOpacity={0.7}
              >
                <Ionicons
                  name="add-circle-outline"
                  size={32}
                  color={loading ? '#CCC' : COLORS.vegasGold}
                />
              </TouchableOpacity>
            </View>
          </View>

          {/* Info Cards */}
          <View style={styles.infoCards}>
            {needToAssign > 0 && (
              <View style={styles.warningCard}>
                <Ionicons name="alert-circle" size={18} color="#F39C12" />
                <Text style={styles.warningText}>
                  You need to assign {needToAssign} more {needToAssign === 1 ? 'valet' : 'valets'}
                </Text>
              </View>
            )}

            {staffingStatus === 'staffed' && (
              <View style={styles.successCard}>
                <Ionicons name="checkmark-circle" size={18} color="#27AE60" />
                <Text style={styles.successText}>
                  {canAutoFulfill
                    ? '✓ You are assigned - Requirement fulfilled!'
                    : 'You have enough valets assigned!'}
                </Text>
              </View>
            )}

            <View style={styles.infoCard}>
              <Ionicons name="information-circle-outline" size={18} color="#3498DB" />
              <Text style={styles.infoText}>
                The system will create open assignment slots for uncovered positions
              </Text>
            </View>
          </View>
        </View>

        {/* Action Buttons */}
        <View style={styles.footer}>
          <TouchableOpacity
            style={[styles.button, styles.cancelButton]}
            onPress={onCancel}
            disabled={loading}
            activeOpacity={0.7}
          >
            <Text style={styles.cancelButtonText}>CANCEL</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.button,
              styles.saveButton,
              (loading || requiredCount === currentRequired) && styles.saveButtonDisabled
            ]}
            onPress={() => {
              console.log('🔘🔘🔘 BUTTON PHYSICALLY PRESSED 🔘🔘🔘');
              handleSave();
            }}
            disabled={loading || requiredCount === currentRequired}
            activeOpacity={0.7}
          >
            {loading ? (
              <ActivityIndicator size="small" color={COLORS.darkBg} />
            ) : (
              <Text style={[
                styles.saveButtonText,
                requiredCount === currentRequired && styles.saveButtonDisabledText
              ]}>
                SAVE REQUIREMENTS
              </Text>
            )}
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
  },

  container: {
    backgroundColor: COLORS.background,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: '85%',
    paddingBottom: 20,
  },

  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },

  headerTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.text,
    textAlign: 'center',
    flex: 1,
  },

  serviceInfo: {
    paddingVertical: 14,
    paddingHorizontal: 16,
    backgroundColor: 'rgba(174, 163, 109, 0.1)',
  },

  serviceLabel: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.text,
    marginBottom: 2,
  },

  locationSubtitle: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginTop: 2,
  },

  content: {
    paddingHorizontal: 16,
    paddingVertical: 20,
  },

  statusBox: {
    backgroundColor: 'rgba(174, 163, 109, 0.1)',
    borderRadius: 12,
    padding: 14,
    marginBottom: 20,
    borderLeftWidth: 4,
    borderLeftColor: COLORS.vegasGold,
  },

  statusRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 12,
  },

  statusItem: {
    flex: 1,
  },

  statusLabel: {
    fontSize: 11,
    color: COLORS.textSecondary,
    fontWeight: '600',
    textTransform: 'uppercase',
    marginBottom: 4,
  },

  statusValue: {
    fontSize: 22,
    fontWeight: '700',
    color: COLORS.vegasGold,
  },

  coverageBox: {
    marginTop: 12,
  },

  coverageBar: {
    height: 6,
    backgroundColor: COLORS.border,
    borderRadius: 3,
    overflow: 'hidden',
    marginBottom: 6,
  },

  coverageFill: {
    height: '100%',
    borderRadius: 3,
  },

  coverageText: {
    fontSize: 11,
    color: COLORS.textSecondary,
    fontWeight: '600',
  },

  selectorContainer: {
    marginBottom: 20,
  },

  selectorLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.text,
    marginBottom: 16,
    textAlign: 'center',
  },

  numberSelector: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },

  selectorButton: {
    paddingHorizontal: 8,
    paddingVertical: 8,
  },

  minusButton: {
    opacity: 1,
  },

  plusButton: {
    opacity: 1,
  },

  numberDisplay: {
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 100,
  },

  numberValue: {
    fontSize: 48,
    fontWeight: '700',
    color: COLORS.vegasGold,
    lineHeight: 52,
  },

  numberLabel: {
    fontSize: 12,
    color: COLORS.textSecondary,
    fontWeight: '500',
    marginTop: 4,
  },

  infoCards: {
    gap: 10,
  },

  warningCard: {
    backgroundColor: 'rgba(243, 156, 18, 0.15)',
    borderRadius: 8,
    paddingVertical: 10,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderLeftWidth: 3,
    borderLeftColor: '#F39C12',
  },

  warningText: {
    fontSize: 12,
    color: '#F39C12',
    fontWeight: '500',
    flex: 1,
  },

  successCard: {
    backgroundColor: 'rgba(39, 174, 96, 0.15)',
    borderRadius: 8,
    paddingVertical: 10,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderLeftWidth: 3,
    borderLeftColor: '#27AE60',
  },

  successText: {
    fontSize: 12,
    color: '#27AE60',
    fontWeight: '500',
    flex: 1,
  },

  infoCard: {
    backgroundColor: 'rgba(52, 152, 219, 0.15)',
    borderRadius: 8,
    paddingVertical: 10,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },

  infoText: {
    fontSize: 12,
    color: '#3498DB',
    fontWeight: '500',
    flex: 1,
  },

  footer: {
    flexDirection: 'row',
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    backgroundColor: COLORS.cardBackground,
  },

  button: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },

  cancelButton: {
    backgroundColor: COLORS.cardBackground,
    borderWidth: 1,
    borderColor: COLORS.border,
  },

  cancelButtonText: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.text,
  },

  saveButton: {
    backgroundColor: COLORS.vegasGold,
  },

  saveButtonDisabled: {
    backgroundColor: COLORS.textSecondary,
    opacity: 0.5,
  },

  saveButtonText: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.darkBg,
  },

  saveButtonDisabledText: {
    color: 'rgba(0, 0, 0, 0.5)',
  },
});

export default ContractRequirementsModal;
