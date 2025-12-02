import React from 'react';
import {View, Text, TouchableOpacity, StyleSheet, Image} from 'react-native';
import {COLORS} from '../../constants/colors';
import {Ionicons} from '../../utils/VectorIcons';
import VehicleLogo from '../common/VehicleLogo';
import ValetColorService from '../../services/ValetColorService';

/**
 * SearchResultCard - Status-aware ticket card with quick actions
 *
 * Shows different actions based on ticket status:
 * - INTAKE: Mark Parked, Take Photo
 * - PARKED: Mark Ready, View Location
 * - REQUESTED: Mark Retrieved, Call Runner
 * - READY: Deliver, View Photo
 * - DELIVERED: Call Customer, Re-Park
 */
const SearchResultCard = ({ticket, onPress, onQuickAction}) => {
  const getStatusConfig = (status) => {
    const configs = {
      intake: {
        color: '#F59E0B', // Yellow/Amber
        icon: 'enter-outline',
        label: 'INTAKE',
        description: 'Just checked in',
      },
      waiting: {
        color: '#3B82F6', // Blue
        icon: 'car-outline',
        label: 'PARKED',
        description: 'Waiting in lot',
      },
      requested: {
        color: '#8B5CF6', // Purple
        icon: 'call-outline',
        label: 'REQUESTED',
        description: 'Runner called',
      },
      ready: {
        color: '#10B981', // Green
        icon: 'checkmark-circle-outline',
        label: 'READY',
        description: 'At stand',
      },
      delivered: {
        color: '#6B7280', // Gray
        icon: 'checkmark-done-outline',
        label: 'DELIVERED',
        description: getTimeSinceDelivery(ticket.delivered_at),
      },
    };

    return configs[status] || configs.waiting;
  };

  const getTimeSinceDelivery = (deliveredAt) => {
    if (!deliveredAt) return 'Completed';

    const now = new Date();
    const delivered = new Date(deliveredAt);
    const diffMs = now - delivered;
    const diffMins = Math.floor(diffMs / 60000);

    if (diffMins < 60) return `${diffMins}m ago`;
    const diffHours = Math.floor(diffMins / 60);
    if (diffHours < 24) return `${diffHours}h ago`;
    return 'Earlier today';
  };

  const getQuickActions = (status) => {
    const actions = {
      intake: [
        {icon: 'checkmark', label: 'Mark Parked', action: 'mark_parked'},
        {icon: 'camera', label: 'Take Photo', action: 'take_photo'},
      ],
      waiting: [
        {icon: 'flash', label: 'Mark Ready', action: 'mark_ready'},
        {icon: 'location', label: 'View Location', action: 'view_location'},
      ],
      requested: [
        {icon: 'car-sport', label: 'Retrieved', action: 'mark_retrieved'},
        {icon: 'call', label: 'Call Runner', action: 'call_runner'},
      ],
      ready: [
        {icon: 'hand-left', label: 'Deliver', action: 'deliver'},
        {icon: 'image', label: 'Photo', action: 'view_photo'},
      ],
      delivered: [
        {icon: 'call', label: 'Call', action: 'call_customer'},
        {icon: 'refresh', label: 'Re-Park', action: 're_park'},
      ],
    };

    return actions[status] || [];
  };

  const statusConfig = getStatusConfig(ticket.status);
  const quickActions = getQuickActions(ticket.status);

  // Extract make from vehicle string
  const vehicleMake = ticket.vehicle?.split(' ')[0] || '';

  // Get valet color if ticket is being actively worked on
  const valetColor = ticket.retrieving_by
    ? ValetColorService.getValetColor(ticket.retrieving_by)
    : null;

  // Determine if ticket is being actively worked on
  const isActivelyWorkedOn = ticket.status === 'retrieving' || ticket.retrieving_by;

  return (
    <TouchableOpacity
      style={[
        styles.card,
        isActivelyWorkedOn && {
          borderColor: valetColor,
          borderWidth: 3,
          shadowColor: valetColor,
          shadowOpacity: 0.5,
        },
      ]}
      onPress={onPress}
      activeOpacity={0.7}
    >
      {/* Status Badge */}
      <View style={[styles.statusBadge, {backgroundColor: statusConfig.color}]}>
        <Ionicons name={statusConfig.icon} size={14} color="#FFF" />
        <Text style={styles.statusLabel}>{statusConfig.label}</Text>
      </View>

      <View style={styles.cardContent}>
        {/* Left: Vehicle Logo */}
        {vehicleMake && (
          <VehicleLogo makeName={vehicleMake} size={48} />
        )}

        {/* Center: Ticket Info */}
        <View style={styles.ticketInfo}>
          <View style={styles.plateRow}>
            <Text style={styles.plateText}>📋 {ticket.license_plate}</Text>
            {ticket.hook_number && (
              <Text style={styles.hookText}>#{ticket.hook_number}</Text>
            )}
          </View>

          <Text style={styles.vehicleText}>{ticket.vehicle}</Text>

          <View style={styles.metaRow}>
            <Text style={styles.statusDescription}>{statusConfig.description}</Text>
            {ticket.customer_phone && (
              <Text style={styles.phoneText}>
                *{ticket.customer_phone.slice(-4)}
              </Text>
            )}
          </View>
        </View>
      </View>

      {/* Quick Actions */}
      {quickActions.length > 0 && (
        <View style={styles.quickActions}>
          {quickActions.map((action, index) => (
            <TouchableOpacity
              key={index}
              style={styles.actionButton}
              onPress={(e) => {
                e.stopPropagation();
                if (onQuickAction) {
                  onQuickAction(ticket, action.action);
                }
              }}
            >
              <Ionicons name={action.icon} size={16} color={COLORS.vegasGold} />
              <Text style={styles.actionLabel}>{action.label}</Text>
            </TouchableOpacity>
          ))}
        </View>
      )}
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: COLORS.cardBackground,
    borderRadius: 12,
    marginHorizontal: 15,
    marginVertical: 8,
    borderWidth: 1,
    borderColor: 'rgba(174, 163, 109, 0.4)',
    overflow: 'hidden',
    // Multi-layer elevated shadow
    shadowColor: '#000',
    shadowOffset: {width: 0, height: 4},
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 6,
    // Subtle background gradient effect (simulated with overlay)
    backgroundColor: '#2a2a2a',
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 6,
    gap: 6,
    // Gradient effect with shadows
    shadowColor: '#000',
    shadowOffset: {width: 0, height: 2},
    shadowOpacity: 0.4,
    shadowRadius: 4,
    elevation: 3,
  },
  statusLabel: {
    color: '#FFF',
    fontSize: 11,
    fontWeight: 'bold',
    letterSpacing: 0.5,
  },
  cardContent: {
    flexDirection: 'row',
    padding: 12,
    gap: 12,
    alignItems: 'center',
  },
  ticketInfo: {
    flex: 1,
    gap: 4,
  },
  plateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  plateText: {
    color: COLORS.vegasGold,
    fontSize: 16,
    fontWeight: 'bold',
    letterSpacing: 1,
  },
  hookText: {
    color: COLORS.textSecondary,
    fontSize: 14,
    fontWeight: '600',
    backgroundColor: 'rgba(174, 163, 109, 0.2)',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 4,
    // Subtle inner glow
    borderWidth: 1,
    borderColor: 'rgba(174, 163, 109, 0.4)',
    shadowColor: COLORS.vegasGold,
    shadowOffset: {width: 0, height: 0},
    shadowOpacity: 0.2,
    shadowRadius: 3,
    elevation: 2,
  },
  vehicleText: {
    color: COLORS.textPrimary,
    fontSize: 14,
    fontWeight: '500',
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  statusDescription: {
    color: COLORS.textSecondary,
    fontSize: 12,
    fontStyle: 'italic',
  },
  phoneText: {
    color: COLORS.textSecondary,
    fontSize: 12,
    fontWeight: '600',
  },
  quickActions: {
    flexDirection: 'row',
    borderTopWidth: 1,
    borderTopColor: 'rgba(174, 163, 109, 0.2)',
    paddingHorizontal: 12,
    paddingVertical: 8,
    gap: 8,
  },
  actionButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    paddingHorizontal: 8,
    backgroundColor: 'rgba(174, 163, 109, 0.15)',
    borderRadius: 6,
    gap: 4,
    // Elevated with gradient border effect
    borderWidth: 1,
    borderColor: 'rgba(174, 163, 109, 0.5)',
    shadowColor: COLORS.vegasGold,
    shadowOffset: {width: 0, height: 2},
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 3,
  },
  actionLabel: {
    color: COLORS.vegasGold,
    fontSize: 12,
    fontWeight: '600',
    textShadowColor: 'rgba(174, 163, 109, 0.3)',
    textShadowOffset: {width: 0, height: 1},
    textShadowRadius: 2,
  },
});

export default SearchResultCard;
