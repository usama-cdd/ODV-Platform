/**
 * Service Coverage Badge Component
 * Compact widget showing service fulfillment status
 *
 * Usage:
 * <ServiceCoverageBadge
 *   required={2}
 *   assigned={2}
 *   checkedIn={2}
 *   serviceType="breakfast"
 * />
 *
 * Display: "🎫 Breakfast Service [2/2] 100%"
 */

import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { COLORS } from '../../constants/colors';
// Note: ServiceCoverageBadge doesn't use VectorIcons, so no import needed

const ServiceCoverageBadge = ({
  required = 1,
  assigned = 0,
  checkedIn = 0,
  serviceType = 'service',
  compact = false,
  showProgressBar = true,
}) => {
  // Calculate coverage percentage
  const coverage = required > 0 ? Math.round((assigned / required) * 100) : 0;
  const isFullyStaffed = coverage >= 100;
  const isUnderstaffed = coverage < 100;

  // Determine color based on coverage
  const getCoverageColor = () => {
    if (coverage >= 100) return '#27AE60'; // Green - fully staffed
    if (coverage >= 50) return '#F39C12'; // Amber - partial staffing
    return '#E74C3C'; // Red - critical
  };

  const statusEmoji = {
    breakfast: '🌅',
    lunch: '🍽️',
    dinner: '🌙',
    'late_night': '🌃',
  }[serviceType] || '🎫';

  const coverageColor = getCoverageColor();

  if (compact) {
    return (
      <View style={styles.compactContainer}>
        <Text style={styles.compactText}>
          {statusEmoji} {serviceType.charAt(0).toUpperCase() + serviceType.slice(1)}{' '}
          <Text style={{ color: coverageColor, fontWeight: 'bold' }}>
            [{assigned}/{required}] {coverage}%
          </Text>
        </Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Header Row */}
      <View style={styles.headerRow}>
        <Text style={styles.serviceLabel}>
          {statusEmoji} {serviceType.charAt(0).toUpperCase() + serviceType.slice(1)} Service
        </Text>
        <Text style={[styles.coverageText, { color: coverageColor }]}>
          [{assigned}/{required}] {coverage}%
        </Text>
      </View>

      {/* Progress Bar */}
      {showProgressBar && (
        <View style={styles.progressContainer}>
          <View style={styles.progressBackground}>
            <View
              style={[
                styles.progressFill,
                {
                  width: `${Math.min(coverage, 100)}%`,
                  backgroundColor: coverageColor,
                },
              ]}
            />
          </View>
          {isUnderstaffed && (
            <Text style={styles.warningText}>⚠️ Need {required - assigned} more {required - assigned === 1 ? 'valet' : 'valets'}</Text>
          )}
          {isFullyStaffed && (
            <Text style={styles.successText}>✓ Ready to Go!</Text>
          )}
        </View>
      )}

      {/* Stats Row */}
      <View style={styles.statsRow}>
        <View style={styles.stat}>
          <Text style={styles.statLabel}>Assigned</Text>
          <Text style={styles.statValue}>{assigned}</Text>
        </View>
        <View style={styles.stat}>
          <Text style={styles.statLabel}>Checked In</Text>
          <Text style={styles.statValue}>{checkedIn}</Text>
        </View>
        <View style={styles.stat}>
          <Text style={styles.statLabel}>Required</Text>
          <Text style={styles.statValue}>{required}</Text>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 12,
    marginVertical: 8,
    borderLeftWidth: 4,
    borderLeftColor: COLORS.vegasGold,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },

  compactContainer: {
    backgroundColor: '#F5F5F5',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 6,
    marginVertical: 4,
  },

  compactText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#333',
  },

  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },

  serviceLabel: {
    fontSize: 14,
    fontWeight: '700',
    color: '#1A1A1A',
  },

  coverageText: {
    fontSize: 13,
    fontWeight: '700',
  },

  progressContainer: {
    marginVertical: 8,
  },

  progressBackground: {
    height: 8,
    backgroundColor: '#E0E0E0',
    borderRadius: 4,
    overflow: 'hidden',
    marginBottom: 4,
  },

  progressFill: {
    height: '100%',
    borderRadius: 4,
  },

  warningText: {
    fontSize: 12,
    color: '#F39C12',
    fontWeight: '600',
    marginTop: 4,
  },

  successText: {
    fontSize: 12,
    color: '#27AE60',
    fontWeight: '600',
    marginTop: 4,
  },

  statsRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#F0F0F0',
  },

  stat: {
    alignItems: 'center',
  },

  statLabel: {
    fontSize: 11,
    color: '#666',
    fontWeight: '500',
    marginBottom: 2,
  },

  statValue: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.vegasGold,
  },
});

export default ServiceCoverageBadge;
