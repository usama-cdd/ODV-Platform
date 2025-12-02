import React, {useEffect, useMemo, useState} from 'react';
import {View, Text, StyleSheet, TouchableOpacity, Alert} from 'react-native';
import RNLocation from 'react-native-location';
import {useNavigation} from '@react-navigation/native';
import {Ionicons} from '../../utils/VectorIcons';
import {supabase} from '../../utils/supabase';
import {useAuth} from '../../contexts/AuthContext';
import {useService} from '../../contexts/ServiceContext';
import {colors} from '../../theme/colors';
import logger from '../../utils/logger/LoggerService.js';

const LOCATION_TIMEOUT_MS = 15000;

const QuickActionsWidget = () => {
  const navigation = useNavigation();
  const {user} = useAuth();
  const {currentAssignments, activeService} = useService();
  const [nextAssignment, setNextAssignment] = useState(null);
  const [isCheckedIn, setIsCheckedIn] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const today = new Date().toISOString().split('T')[0];
    const todaysAssignments = currentAssignments.filter(
      assignment => assignment.date === today && assignment.valetId === user?.uid,
    );

    if (todaysAssignments.length === 0) {
      setNextAssignment(null);
      setIsCheckedIn(false);
      return;
    }

    const sortedAssignments = [...todaysAssignments].sort((a, b) =>
      a.startTime.localeCompare(b.startTime),
    );

    const now = new Date();
    const currentTime = `${now.getHours().toString().padStart(2, '0')}:${now
      .getMinutes()
      .toString()
      .padStart(2, '0')}`;

    const upcoming = sortedAssignments.find(assignment => assignment.startTime > currentTime);
    setNextAssignment(upcoming || sortedAssignments[0]);

    const active = sortedAssignments.find(
      assignment => assignment.startTime <= currentTime && assignment.endTime >= currentTime,
    );
    setIsCheckedIn(Boolean(active?.checkedIn));
  }, [currentAssignments, user]);

  const requestLocationPermission = async () => {
    try {
      RNLocation.configure({
        desiredAccuracy: {
          ios: 'best',
          android: 'balancedPowerAccuracy',
        },
        distanceFilter: 5,
        interval: 10000,
        fastestInterval: 5000,
      });

      const granted = await RNLocation.requestPermission({
        ios: 'whenInUse',
        android: {
          detail: 'fine',
        },
      });

      return granted;
    } catch (error) {
      logger.error('Location permission error', error);
      return false;
    }
  };

  const handleQuickCheckIn = async () => {
    if (!nextAssignment) {
      Alert.alert('No Assignment', 'You have no assignments scheduled for today.');
      return;
    }

    setLoading(true);

    try {
      const hasPermission = await requestLocationPermission();
      if (!hasPermission) {
        Alert.alert('Location Required', 'Please enable location services to check in.');
        return;
      }

      const location = await RNLocation.getLatestLocation({timeout: LOCATION_TIMEOUT_MS});
      if (!location) {
        throw new Error('Unable to determine current location');
      }

      const {error: updateError} = await supabase
        .from('assignments')
        .update({
          checkedIn: true,
          checkInTime: new Date().toISOString(),
          checkInLocation: {
            latitude: location.latitude,
            longitude: location.longitude,
          },
        })
        .eq('id', nextAssignment.id);

      if (updateError) {
        throw updateError;
      }

      const {error: journalError} = await supabase.from('service-journal').insert({
        type: 'check_in',
        message: `${user?.displayName || 'Valet'} checked in`,
        valetId: user?.uid ?? null,
        clientId: nextAssignment.clientId,
        locationId: nextAssignment.locationId,
        assignmentId: nextAssignment.id,
        timestamp: new Date().toISOString(),
      });

      if (journalError) {
        throw journalError;
      }

      setIsCheckedIn(true);
      Alert.alert('Success', 'You have successfully checked in!');
    } catch (error) {
      logger.error('Check-in error', error);
      Alert.alert('Error', 'Failed to check in. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const quickActions = useMemo(
    () => [
      {
        id: 'check-in',
        label: isCheckedIn ? 'Checked In' : 'Quick Check-In',
        icon: 'checkmark-circle',
        color: isCheckedIn ? colors.success : colors.primary,
        onPress: handleQuickCheckIn,
        disabled: isCheckedIn || !nextAssignment,
        badge: nextAssignment && !isCheckedIn ? '!' : null,
      },
      {
        id: 'create-ticket',
        label: 'Create Ticket',
        icon: 'car',
        color: colors.primary,
        onPress: () => navigation.navigate('CreateTicket'),
        disabled: !activeService,
      },
      {
        id: 'open-shifts',
        label: 'Open Shifts',
        icon: 'swap-horizontal',
        color: colors.warning,
        onPress: () => navigation.navigate('OpenShifts'),
      },
      {
        id: 'sos',
        label: 'SOS',
        icon: 'alert-circle',
        color: colors.error,
        onPress: () => {
          Alert.alert('Emergency Support', 'Do you need immediate assistance?', [
            {text: 'Cancel', style: 'cancel'},
            {
              text: 'Call Supervisor',
              onPress: () => {
                Alert.alert('Calling', 'Connecting to supervisor...');
              },
            },
          ]);
        },
      },
    ], [
      activeService,
      handleQuickCheckIn,
      isCheckedIn,
      navigation,
      nextAssignment,
    ],
  );

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Quick Actions</Text>

      {nextAssignment && (
        <View style={styles.nextAssignmentCard}>
          <Text style={styles.nextAssignmentLabel}>Next Assignment</Text>
          <Text style={styles.nextAssignmentTime}>
            {nextAssignment.startTime} - {nextAssignment.endTime}
          </Text>
          <Text style={styles.nextAssignmentClient}>{nextAssignment.clientName}</Text>
        </View>
      )}

      <View style={styles.actionsGrid}>
        {quickActions.map(action => (
          <TouchableOpacity
            key={action.id}
            style={[
              styles.actionButton,
              {borderColor: action.color},
              action.disabled && styles.actionButtonDisabled,
            ]}
            onPress={action.onPress}
            disabled={action.disabled || loading}>
            <View style={styles.actionContent}>
              <Ionicons
                name={action.icon}
                size={32}
                color={action.disabled ? colors.textSecondary : action.color}
              />
              {action.badge && (
                <View style={[styles.badge, {backgroundColor: action.color}]}>
                  <Text style={styles.badgeText}>{action.badge}</Text>
                </View>
              )}
            </View>
            <Text
              style={[
                styles.actionLabel,
                action.disabled && styles.actionLabelDisabled,
              ]}>
              {action.label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {activeService && (
        <View style={styles.serviceStatus}>
          <View style={styles.serviceIndicator} />
          <Text style={styles.serviceText}>
            Active Service: {activeService.serviceType || 'In Progress'}
          </Text>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: colors.surface,
    borderRadius: 12,
    padding: 16,
    marginHorizontal: 16,
    marginVertical: 8,
  },
  title: {
    fontSize: 18,
    fontWeight: 'bold',
    color: colors.text,
    marginBottom: 12,
  },
  nextAssignmentCard: {
    backgroundColor: colors.background,
    borderRadius: 8,
    padding: 12,
    marginBottom: 16,
    borderLeftWidth: 4,
    borderLeftColor: colors.primary,
  },
  nextAssignmentLabel: {
    fontSize: 12,
    color: colors.textSecondary,
    marginBottom: 4,
  },
  nextAssignmentTime: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.text,
  },
  nextAssignmentClient: {
    fontSize: 14,
    color: colors.textSecondary,
    marginTop: 2,
  },
  actionsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 10,
  },
  actionButton: {
    width: '48%',
    backgroundColor: colors.background,
    borderRadius: 8,
    padding: 16,
    alignItems: 'center',
    borderWidth: 1,
  },
  actionButtonDisabled: {
    opacity: 0.5,
  },
  actionContent: {
    position: 'relative',
  },
  badge: {
    position: 'absolute',
    top: -4,
    right: -4,
    width: 20,
    height: 20,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: {
    color: 'white',
    fontSize: 12,
    fontWeight: 'bold',
  },
  actionLabel: {
    marginTop: 8,
    fontSize: 14,
    color: colors.text,
    textAlign: 'center',
  },
  actionLabelDisabled: {
    color: colors.textSecondary,
  },
  serviceStatus: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 16,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  serviceIndicator: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.success,
    marginRight: 8,
  },
  serviceText: {
    fontSize: 14,
    color: colors.text,
  },
});

export default QuickActionsWidget;
