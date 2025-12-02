/**
 * Service Status Bar Component
 * Shows current service status and transitions
 *
 * Usage:
 * <ServiceStatusBar
 *   status="staffed"
 *   required={2}
 *   assigned={2}
 *   checkedIn={1}
 *   serviceType="breakfast"
 * />
 *
 * Status flow: draft → scheduled → understaffed|staffed → in_progress → completed
 */

import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Ionicons } from '../../utils/VectorIcons';
import { COLORS } from '../../constants/colors';

const ServiceStatusBar = ({
  status = 'scheduled',
  required = 1,
  assigned = 0,
  checkedIn = 0,
  serviceType = 'service',
}) => {
  // Status configuration
  const statusConfig = {
    draft: {
      label: 'Draft',
      icon: 'document-outline',
      color: '#999',
      description: 'Service being planned',
    },
    scheduled: {
      label: 'Scheduled',
      icon: 'calendar-outline',
      color: '#3498DB',
      description: 'Staffing requirements set',
    },
    understaffed: {
      label: 'Understaffed',
      icon: 'alert-circle',
      color: '#F39C12',
      description: `Need ${required - assigned} more ${required - assigned === 1 ? 'valet' : 'valets'}`,
    },
    staffed: {
      label: 'Staffed',
      icon: 'checkmark-circle',
      color: '#27AE60',
      description: 'All positions filled',
    },
    in_progress: {
      label: 'In Progress',
      icon: 'play-circle',
      color: COLORS.vegasGold,
      description: `${checkedIn}/${required} checked in`,
    },
    completed: {
      label: 'Completed',
      icon: 'checkmark-done-circle',
      color: '#27AE60',
      description: 'Service finished',
    },
    ready_to_invoice: {
      label: 'Ready to Invoice',
      icon: 'document-text-outline',
      color: '#3498DB',
      description: 'Awaiting invoice generation',
    },
    invoiced: {
      label: 'Invoiced',
      icon: 'receipt-outline',
      color: '#9B59B6',
      description: 'Invoice sent',
    },
    paid: {
      label: 'Paid',
      icon: 'checkmark-circle',
      color: '#27AE60',
      description: 'Payment received',
    },
  };

  const config = statusConfig[status] || statusConfig.scheduled;

  // Define status flow order
  const statusFlow = [
    'draft',
    'scheduled',
    'understaffed',
    'staffed',
    'in_progress',
    'completed',
    'ready_to_invoice',
    'invoiced',
    'paid',
  ];

  const getStatusColor = (checkStatus) => {
    if (checkStatus === status) return config.color;
    const statusIndex = statusFlow.indexOf(checkStatus);
    const currentIndex = statusFlow.indexOf(status);
    return statusIndex < currentIndex ? '#27AE60' : '#DDD';
  };

  return (
    <View style={styles.container}>
      {/* Header with current status */}
      <View style={styles.headerRow}>
        <View style={styles.statusBadge}>
          <Ionicons
            name={config.icon}
            size={20}
            color={config.color}
            style={styles.statusIcon}
          />
          <View>
            <Text style={[styles.statusLabel, { color: config.color }]}>
              {config.label}
            </Text>
            <Text style={styles.statusDescription}>
              {config.description}
            </Text>
          </View>
        </View>
      </View>

      {/* Stats Grid */}
      <View style={styles.statsGrid}>
        <View style={styles.statBox}>
          <Text style={styles.statTitle}>Required</Text>
          <Text style={styles.statNumber}>{required}</Text>
        </View>
        <View style={styles.statBox}>
          <Text style={styles.statTitle}>Assigned</Text>
          <Text style={[
            styles.statNumber,
            { color: assigned >= required ? '#27AE60' : '#F39C12' }
          ]}>
            {assigned}
          </Text>
        </View>
        <View style={styles.statBox}>
          <Text style={styles.statTitle}>Checked In</Text>
          <Text style={[
            styles.statNumber,
            { color: checkedIn > 0 ? COLORS.vegasGold : '#CCC' }
          ]}>
            {checkedIn}
          </Text>
        </View>
      </View>

      {/* Status Flow Indicator */}
      <View style={styles.flowContainer}>
        <View style={styles.flowRow}>
          {statusFlow.slice(0, 5).map((s, index) => (
            <React.Fragment key={s}>
              <View
                style={[
                  styles.flowBadge,
                  {
                    backgroundColor: getStatusColor(s),
                    borderColor: s === status ? config.color : '#DDD',
                  },
                ]}
              >
                <Text style={[
                  styles.flowLabel,
                  { color: s === status ? '#FFF' : '#AAA' }
                ]}>
                  {s.charAt(0).toUpperCase()}
                </Text>
              </View>
              {index < 4 && (
                <View style={[
                  styles.flowArrow,
                  {
                    backgroundColor: statusFlow.indexOf(status) > index ? '#27AE60' : '#DDD'
                  }
                ]} />
              )}
            </React.Fragment>
          ))}
        </View>
        <View style={styles.flowLabels}>
          <Text style={styles.flowLabelSmall}>Draft</Text>
          <Text style={styles.flowLabelSmall}>Scheduled</Text>
          <Text style={styles.flowLabelSmall}>Assigned</Text>
          <Text style={styles.flowLabelSmall}>Active</Text>
          <Text style={styles.flowLabelSmall}>Done</Text>
        </View>
      </View>

      {/* Status message */}
      <View style={styles.messageBox}>
        {status === 'understaffed' && (
          <Text style={styles.messageText}>
            ⚠️ Need {required - assigned} more {required - assigned === 1 ? 'valet' : 'valets'} to meet contract
          </Text>
        )}
        {status === 'staffed' && (
          <Text style={styles.messageText}>
            ✓ All required valets assigned. Ready for service!
          </Text>
        )}
        {status === 'in_progress' && (
          <Text style={styles.messageText}>
            Service is live. {checkedIn}/{required} valets checked in.
          </Text>
        )}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 16,
    marginVertical: 8,
    borderTopWidth: 4,
    borderTopColor: COLORS.vegasGold,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },

  headerRow: {
    marginBottom: 16,
  },

  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
  },

  statusIcon: {
    marginRight: 12,
  },

  statusLabel: {
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 2,
  },

  statusDescription: {
    fontSize: 12,
    color: '#666',
    marginTop: 2,
  },

  statsGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 16,
  },

  statBox: {
    flex: 1,
    backgroundColor: '#F8F8F8',
    borderRadius: 8,
    padding: 10,
    alignItems: 'center',
    marginHorizontal: 4,
    borderLeftWidth: 3,
    borderLeftColor: COLORS.vegasGold,
  },

  statTitle: {
    fontSize: 11,
    color: '#999',
    fontWeight: '600',
    textTransform: 'uppercase',
    marginBottom: 4,
  },

  statNumber: {
    fontSize: 18,
    fontWeight: '700',
    color: '#333',
  },

  flowContainer: {
    marginVertical: 12,
  },

  flowRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },

  flowBadge: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
  },

  flowLabel: {
    fontSize: 13,
    fontWeight: '700',
  },

  flowArrow: {
    width: 20,
    height: 2,
    marginHorizontal: 4,
  },

  flowLabels: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },

  flowLabelSmall: {
    fontSize: 9,
    color: '#999',
    width: 32,
    textAlign: 'center',
  },

  messageBox: {
    backgroundColor: '#F0F8FF',
    borderRadius: 8,
    padding: 10,
    borderLeftWidth: 3,
    borderLeftColor: COLORS.vegasGold,
    marginTop: 12,
  },

  messageText: {
    fontSize: 13,
    color: '#333',
    fontWeight: '500',
  },
});

export default ServiceStatusBar;
