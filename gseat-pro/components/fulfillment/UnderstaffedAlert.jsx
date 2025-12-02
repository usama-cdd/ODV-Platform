/**
 * Understaffed Alert Component
 * Shows warning when service has fewer assignments than required
 *
 * Usage:
 * <UnderstaffedAlert
 *   serviceType="breakfast"
 *   required={2}
 *   assigned={1}
 *   needCount={1}
 *   onFindValets={() => {}}
 *   onDismiss={() => {}}
 * />
 */

import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '../../utils/VectorIcons';
import { COLORS } from '../../constants/colors';

const UnderstaffedAlert = ({
  serviceType = 'service',
  required = 2,
  assigned = 0,
  needCount = 2,
  assignedValets = [],
  onFindValets = () => {},
  onMarkUnavailable = () => {},
  onDismiss = () => {},
  compact = false,
}) => {
  const serviceEmoji = {
    breakfast: '🌅',
    lunch: '🍽️',
    dinner: '🌙',
    'late_night': '🌃',
  }[serviceType] || '🎫';

  if (compact) {
    return (
      <TouchableOpacity
        style={styles.compactContainer}
        activeOpacity={0.7}
        onPress={onFindValets}
      >
        <Ionicons name="alert-circle" size={18} color="#F39C12" />
        <View style={styles.compactContent}>
          <Text style={styles.compactText}>
            Need {needCount} more {needCount === 1 ? 'valet' : 'valets'}
          </Text>
        </View>
        <Ionicons name="chevron-forward" size={18} color="#F39C12" />
      </TouchableOpacity>
    );
  }

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.headerRow}>
        <View style={styles.titleContainer}>
          <Ionicons
            name="alert-circle"
            size={24}
            color="#F39C12"
            style={styles.alertIcon}
          />
          <View>
            <Text style={styles.title}>
              ⚠️ UNDERSTAFFED - {serviceType.toUpperCase()} SERVICE
            </Text>
            <Text style={styles.subtitle}>
              Need {needCount} more {needCount === 1 ? 'valet' : 'valets'} ({assigned}/{required} assigned)
            </Text>
          </View>
        </View>
        <TouchableOpacity onPress={onDismiss}>
          <Ionicons name="close-circle" size={24} color="#CCC" />
        </TouchableOpacity>
      </View>

      {/* Assigned Valets List */}
      {assignedValets && assignedValets.length > 0 && (
        <View style={styles.assignedList}>
          <Text style={styles.sectionTitle}>Currently Assigned</Text>
          {assignedValets.map((valet, index) => (
            <View key={index} style={styles.valetItem}>
              <Ionicons
                name="person-circle"
                size={20}
                color={COLORS.vegasGold}
              />
              <View style={styles.valetInfo}>
                <Text style={styles.valetName}>{valet.name || 'Valet'}</Text>
                <Text style={styles.valetStatus}>
                  {valet.status === 'checked_in' ? '✓ Checked In' : 'Assigned'}
                </Text>
              </View>
              <View style={styles.valetBadge}>
                <Text style={styles.valetBadgeText}>
                  {valet.status === 'checked_in' ? '✓' : '→'}
                </Text>
              </View>
            </View>
          ))}
        </View>
      )}

      {/* Open Slots Info */}
      <View style={styles.openSlotsBox}>
        <Text style={styles.openSlotsLabel}>Open Slots</Text>
        <View style={styles.slotIndicators}>
          {Array.from({ length: needCount }).map((_, index) => (
            <View key={index} style={styles.slotEmpty}>
              <Ionicons name="add-circle-outline" size={20} color="#F39C12" />
            </View>
          ))}
        </View>
      </View>

      {/* Action Buttons */}
      <View style={styles.buttonsRow}>
        <TouchableOpacity
          style={[styles.button, styles.primaryButton]}
          onPress={onFindValets}
          activeOpacity={0.7}
        >
          <Ionicons name="search" size={18} color="#FFF" />
          <Text style={styles.primaryButtonText}>FIND VALETS</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.button, styles.secondaryButton]}
          onPress={onMarkUnavailable}
          activeOpacity={0.7}
        >
          <Ionicons name="close" size={18} color={COLORS.vegasGold} />
          <Text style={styles.secondaryButtonText}>MARK UNAVAILABLE</Text>
        </TouchableOpacity>
      </View>

      {/* Help Text */}
      <View style={styles.helpBox}>
        <Ionicons name="information-circle-outline" size={16} color="#3498DB" />
        <Text style={styles.helpText}>
          You can manually assign valets or auto-find available contractors
        </Text>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#FFFBF0',
    borderRadius: 12,
    padding: 16,
    marginVertical: 8,
    borderLeftWidth: 4,
    borderLeftColor: '#F39C12',
    borderTopWidth: 1,
    borderTopColor: '#F39C12',
    shadowColor: '#F39C12',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 4,
    elevation: 4,
  },

  compactContainer: {
    backgroundColor: '#FFFBF0',
    borderRadius: 8,
    paddingVertical: 12,
    paddingHorizontal: 12,
    marginVertical: 4,
    flexDirection: 'row',
    alignItems: 'center',
    borderLeftWidth: 3,
    borderLeftColor: '#F39C12',
  },

  compactContent: {
    flex: 1,
    marginLeft: 8,
  },

  compactText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#F39C12',
  },

  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 16,
  },

  titleContainer: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'flex-start',
  },

  alertIcon: {
    marginRight: 12,
    marginTop: 2,
  },

  title: {
    fontSize: 14,
    fontWeight: '700',
    color: '#F39C12',
    marginBottom: 4,
  },

  subtitle: {
    fontSize: 12,
    color: '#666',
    marginTop: 2,
  },

  assignedList: {
    marginBottom: 16,
  },

  sectionTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: '#666',
    textTransform: 'uppercase',
    marginBottom: 8,
    letterSpacing: 0.5,
  },

  valetItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 8,
    backgroundColor: '#FFFFFF',
    borderRadius: 8,
    marginBottom: 6,
    borderLeftWidth: 3,
    borderLeftColor: COLORS.vegasGold,
  },

  valetInfo: {
    flex: 1,
    marginLeft: 12,
  },

  valetName: {
    fontSize: 13,
    fontWeight: '600',
    color: '#333',
  },

  valetStatus: {
    fontSize: 11,
    color: '#999',
    marginTop: 2,
  },

  valetBadge: {
    backgroundColor: COLORS.vegasGold,
    borderRadius: 6,
    width: 28,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },

  valetBadgeText: {
    color: '#FFF',
    fontSize: 14,
    fontWeight: '700',
  },

  openSlotsBox: {
    backgroundColor: '#FFFFFF',
    borderRadius: 8,
    padding: 12,
    marginBottom: 16,
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: '#F39C12',
  },

  openSlotsLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#666',
    textTransform: 'uppercase',
    marginBottom: 8,
  },

  slotIndicators: {
    flexDirection: 'row',
    gap: 8,
  },

  slotEmpty: {
    flex: 1,
    height: 40,
    borderRadius: 8,
    backgroundColor: '#FFF9F0',
    borderWidth: 2,
    borderColor: '#F39C12',
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
  },

  buttonsRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 12,
  },

  button: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },

  primaryButton: {
    backgroundColor: '#F39C12',
  },

  primaryButtonText: {
    color: '#FFF',
    fontSize: 13,
    fontWeight: '700',
  },

  secondaryButton: {
    backgroundColor: '#FFF',
    borderWidth: 2,
    borderColor: COLORS.vegasGold,
  },

  secondaryButtonText: {
    color: COLORS.vegasGold,
    fontSize: 13,
    fontWeight: '700',
  },

  helpBox: {
    backgroundColor: '#E8F4F8',
    borderRadius: 8,
    paddingVertical: 10,
    paddingHorizontal: 10,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
  },

  helpText: {
    fontSize: 11,
    color: '#0055AA',
    fontWeight: '500',
    flex: 1,
  },
});

export default UnderstaffedAlert;
