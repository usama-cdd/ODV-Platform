import React, {useState, useEffect} from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
} from 'react-native';
import {Ionicons} from '../../utils/VectorIcons';
import {COLORS} from '../../constants/colors';
import TicketRoleService from '../../services/TicketRoleService';

/**
 * TicketRoleTracker Component
 *
 * Displays and manages role tracking for ticket actions:
 * - Shows WHO performed each action
 * - Allows valets to claim actions (park, retrieve, deliver)
 * - Prevents duplicate actions
 * - Shows real-time status updates
 */
const TicketRoleTracker = ({ticket, onRoleUpdate, compact = false}) => {
  const [roles, setRoles] = useState({
    greeter: null,
    parker: null,
    retriever: null,
    deliverer: null,
  });
  const [loading, setLoading] = useState(false);
  const [actionLoading, setActionLoading] = useState(null);

  useEffect(() => {
    if (ticket) {
      loadRoles();
    }
  }, [ticket?.id, ticket?.status]);

  const loadRoles = () => {
    if (!ticket) {
      return;
    }

    // Extract roles from ticket data
    setRoles({
      greeter: ticket.greeter || null,
      parker: ticket.parker || null,
      retriever: ticket.retriever || null,
      deliverer: ticket.deliverer || null,
    });
  };

  const handleParkAction = async () => {
    if (!ticket.parking_location || !ticket.parking_details) {
      Alert.alert(
        'Parking Location Required',
        'Please set the parking location first.',
      );
      return;
    }

    setActionLoading('park');
    try {
      const result = await TicketRoleService.recordParker(
        ticket.id,
        ticket.parking_details,
      );

      if (result.success) {
        Alert.alert('Success', 'Vehicle marked as parked!');
        if (onRoleUpdate) {
          onRoleUpdate('parker', result.roleData);
        }
      } else {
        Alert.alert('Error', result.error || 'Failed to record parking');
      }
    } catch (error) {
      Alert.alert('Error', 'Failed to record parking action');
    } finally {
      setActionLoading(null);
    }
  };

  const handleRetrieveAction = async () => {
    setActionLoading('retrieve');
    try {
      // Check if can perform action
      const canRetrieve = await TicketRoleService.canPerformAction(
        ticket.id,
        'retrieve',
      );
      if (!canRetrieve.allowed) {
        Alert.alert('Cannot Retrieve', canRetrieve.reason);
        return;
      }

      const result = await TicketRoleService.recordRetriever(ticket.id);

      if (result.success) {
        Alert.alert('Success', 'You are now retrieving this vehicle!');
        if (onRoleUpdate) {
          onRoleUpdate('retriever', result.roleData);
        }
      } else {
        Alert.alert('Error', result.error || 'Failed to claim retrieval');
      }
    } catch (error) {
      Alert.alert('Error', 'Failed to record retrieval action');
    } finally {
      setActionLoading(null);
    }
  };

  const handleReadyAction = async () => {
    setActionLoading('ready');
    try {
      const result = await TicketRoleService.recordVehicleReady(ticket.id);

      if (result.success) {
        Alert.alert('Success', 'Vehicle marked as ready!');
        if (onRoleUpdate) {
          onRoleUpdate('ready', result.roleData);
        }
      } else {
        Alert.alert('Error', result.error || 'Failed to mark vehicle ready');
      }
    } catch (error) {
      Alert.alert('Error', 'Failed to mark vehicle ready');
    } finally {
      setActionLoading(null);
    }
  };

  const handleDeliverAction = async () => {
    setActionLoading('deliver');
    try {
      const result = await TicketRoleService.recordDeliverer(ticket.id);

      if (result.success) {
        Alert.alert('Success', 'Vehicle delivered to customer!');
        if (onRoleUpdate) {
          onRoleUpdate('deliverer', result.roleData);
        }
      } else {
        Alert.alert('Error', result.error || 'Failed to record delivery');
      }
    } catch (error) {
      Alert.alert('Error', 'Failed to record delivery action');
    } finally {
      setActionLoading(null);
    }
  };

  const renderRoleBadge = (role, roleData) => {
    const roleConfig = {
      greeter: {icon: 'person-add', color: COLORS.primary},
      parker: {icon: 'car', color: COLORS.success},
      retriever: {icon: 'key', color: COLORS.warning},
      deliverer: {icon: 'checkmark-circle', color: COLORS.info},
    };

    const config = roleConfig[role];

    if (!roleData) {
      return compact ? null : (
        <View style={[styles.roleBadge, styles.roleBadgeEmpty]}>
          <Ionicons name={config.icon} size={16} color={COLORS.textSecondary} />
          <Text style={styles.roleEmptyText}>Not assigned</Text>
        </View>
      );
    }

    return (
      <View style={[styles.roleBadge, {backgroundColor: config.color + '20'}]}>
        <Ionicons name={config.icon} size={16} color={config.color} />
        <Text style={[styles.roleName, {color: config.color}]}>
          {roleData.name || roleData.valetName}
        </Text>
      </View>
    );
  };

  const renderActionButton = (action, label, handler, status) => {
    const isLoading = actionLoading === action;
    const isDisabled = isLoading || (status && ticket.status !== status);

    return (
      <TouchableOpacity
        style={[styles.actionButton, isDisabled && styles.actionButtonDisabled]}
        onPress={handler}
        disabled={isDisabled}>
        {isLoading ? (
          <ActivityIndicator size="small" color={COLORS.vegasGold} />
        ) : (
          <Text
            style={[
              styles.actionButtonText,
              isDisabled && styles.actionButtonTextDisabled,
            ]}>
            {label}
          </Text>
        )}
      </TouchableOpacity>
    );
  };

  if (compact) {
    // Compact view for ticket list
    return (
      <View style={styles.compactContainer}>
        {roles.parker && renderRoleBadge('parker', roles.parker)}
        {roles.retriever && renderRoleBadge('retriever', roles.retriever)}
      </View>
    );
  }

  // Full view for ticket details
  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Role Tracking</Text>
      </View>

      {/* Role Status */}
      <View style={styles.rolesGrid}>
        <View style={styles.roleItem}>
          <Text style={styles.roleLabel}>Greeted by</Text>
          {renderRoleBadge('greeter', roles.greeter)}
        </View>

        <View style={styles.roleItem}>
          <Text style={styles.roleLabel}>Parked by</Text>
          {renderRoleBadge('parker', roles.parker)}
        </View>

        <View style={styles.roleItem}>
          <Text style={styles.roleLabel}>Retrieved by</Text>
          {renderRoleBadge('retriever', roles.retriever)}
        </View>

        <View style={styles.roleItem}>
          <Text style={styles.roleLabel}>Delivered by</Text>
          {renderRoleBadge('deliverer', roles.deliverer)}
        </View>
      </View>

      {/* Action Buttons based on ticket status */}
      <View style={styles.actions}>
        {ticket.status === 'created' &&
          !roles.parker &&
          renderActionButton('park', 'Mark as Parked', handleParkAction)}

        {(ticket.status === 'parked' || ticket.status === 'requested') &&
          !roles.retriever &&
          renderActionButton('retrieve', 'Pull Vehicle', handleRetrieveAction)}

        {ticket.status === 'pull' &&
          roles.retriever &&
          renderActionButton('ready', 'Mark as Ready', handleReadyAction)}

        {ticket.status === 'ready' &&
          !roles.deliverer &&
          renderActionButton(
            'deliver',
            'Mark as Delivered',
            handleDeliverAction,
          )}
      </View>

      {/* Current Status */}
      {ticket.status === 'pull' && roles.retriever && (
        <View style={styles.statusMessage}>
          <Ionicons name="time" size={16} color={COLORS.warning} />
          <Text style={styles.statusText}>
            {roles.retriever.name} is retrieving this vehicle
          </Text>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: COLORS.cardBg,
    borderRadius: 12,
    padding: 16,
    marginVertical: 8,
  },
  compactContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  header: {
    marginBottom: 16,
  },
  title: {
    fontSize: 18,
    fontFamily: 'Poppins-SemiBold',
    color: COLORS.text,
  },
  rolesGrid: {
    gap: 12,
  },
  roleItem: {
    marginBottom: 12,
  },
  roleLabel: {
    fontSize: 12,
    fontFamily: 'Poppins-Medium',
    color: COLORS.textSecondary,
    marginBottom: 4,
  },
  roleBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    alignSelf: 'flex-start',
  },
  roleBadgeEmpty: {
    backgroundColor: COLORS.inputBg,
  },
  roleName: {
    fontSize: 14,
    fontFamily: 'Poppins-Medium',
  },
  roleEmptyText: {
    fontSize: 14,
    fontFamily: 'Poppins-Regular',
    color: COLORS.textSecondary,
  },
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 16,
  },
  actionButton: {
    backgroundColor: COLORS.vegasGold,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 8,
    minWidth: 120,
    alignItems: 'center',
  },
  actionButtonDisabled: {
    backgroundColor: COLORS.inputBg,
  },
  actionButtonText: {
    fontSize: 14,
    fontFamily: 'Poppins-SemiBold',
    color: COLORS.background,
  },
  actionButtonTextDisabled: {
    color: COLORS.textSecondary,
  },
  statusMessage: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 16,
    padding: 12,
    backgroundColor: COLORS.warning + '20',
    borderRadius: 8,
  },
  statusText: {
    fontSize: 14,
    fontFamily: 'Poppins-Medium',
    color: COLORS.warning,
    flex: 1,
  },
});

export default TicketRoleTracker;
