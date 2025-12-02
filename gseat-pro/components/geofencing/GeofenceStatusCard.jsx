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
import {useLocationContext} from '../../contexts/LocationContext';

/**
 * GeofenceStatusCard - Shows automatic check-in/out status for an assignment
 */
const GeofenceStatusCard = ({assignment}) => {
  const {
    isGeofencingActive,
    activeCheckIns,
    getCheckInStatus,
    getDistanceToAssignment,
    manualCheckIn,
    manualCheckOut,
    currentLocationCoords,
  } = useLocationContext();

  const [distance, setDistance] = useState(null);
  const [loading, setLoading] = useState(false);
  const [checkInStatus, setCheckInStatus] = useState(null);

  // Update distance and check-in status
  useEffect(() => {
    const updateStatus = async () => {
      if (assignment?.id) {
        // Get current check-in status
        const status = getCheckInStatus(assignment.id);
        setCheckInStatus(status);

        // Get distance to assignment
        if (isGeofencingActive) {
          const dist = await getDistanceToAssignment(assignment.id);
          setDistance(dist);
        }
      }
    };

    updateStatus();

    // Update every 10 seconds if geofencing is active
    const interval = isGeofencingActive
      ? setInterval(updateStatus, 10000)
      : null;

    return () => {
      if (interval) {
        clearInterval(interval);
      }
    };
  }, [assignment, isGeofencingActive, currentLocationCoords, activeCheckIns]);

  // Handle manual check-in
  const handleManualCheckIn = async () => {
    setLoading(true);
    try {
      await manualCheckIn(assignment.id);
      Alert.alert('Success', 'Checked in successfully');
    } catch (error) {
      Alert.alert('Error', 'Failed to check in: ' + error.message);
    } finally {
      setLoading(false);
    }
  };

  // Handle manual check-out
  const handleManualCheckOut = async () => {
    setLoading(true);
    try {
      await manualCheckOut(assignment.id);
      Alert.alert('Success', 'Checked out successfully');
    } catch (error) {
      Alert.alert('Error', 'Failed to check out: ' + error.message);
    } finally {
      setLoading(false);
    }
  };

  // Format distance display
  const formatDistance = meters => {
    if (!meters) {
      return 'Unknown';
    }
    if (meters < 1000) {
      return `${Math.round(meters)}m`;
    }
    return `${(meters / 1000).toFixed(1)}km`;
  };

  // Format duration
  const formatDuration = checkInTime => {
    if (!checkInTime) {
      return '';
    }
    const duration = Date.now() - checkInTime.getTime();
    const minutes = Math.floor(duration / 60000);
    const hours = Math.floor(minutes / 60);

    if (hours > 0) {
      return `${hours}h ${minutes % 60}m`;
    }
    return `${minutes}m`;
  };

  // Determine status color and icon
  const getStatusInfo = () => {
    if (checkInStatus) {
      return {
        color: COLORS.success,
);
icon: 'checkmark-circle',
        text: 'Checked In',
        subtext: `for ${formatDuration(checkInStatus.checkInTime)}`,
      };
    }

    if (!isGeofencingActive) {
      return {
        color: COLORS.textSecondary,
        icon: 'location-outline',
        text: 'Location Tracking Off',
        subtext: 'Enable location for auto check-in',
      };
    }

    if (distance !== null && distance <= 50) {
      return {
        color: COLORS.vegasGold,
        icon: 'location',
        text: 'At Location',
        subtext: 'Auto check-in available',
      };
    }

    if (distance !== null && distance <= 100) {
      return {
        color: COLORS.warning,
        icon: 'navigate',
        text: 'Approaching',
        subtext: formatDistance(distance) + ' away',
      };
    }

    return {
      color: COLORS.textSecondary,
      icon: 'navigate-outline',
      text: 'Away',
      subtext: distance
        ? formatDistance(distance) + ' away'
        : 'Location unknown',
    };
  };

  const statusInfo = getStatusInfo();

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <View style={styles.titleRow}>
          <Ionicons name={statusInfo.icon} size={24} color={statusInfo.color} />
          <Text style={[styles.title, {color: statusInfo.color}]}>
            {statusInfo.text}
          </Text>
        </View>
        <Text style={styles.subtitle}>{statusInfo.subtext}</Text>
      </View>

      {/* Assignment Info */}
      <View style={styles.assignmentInfo}>
        <View style={styles.infoRow}>
          <Ionicons name="business" size={16} color={COLORS.textSecondary} />
          <Text style={styles.infoText}>
            {assignment.clientName || 'Unknown Client'}
          </Text>
        </View>
        <View style={styles.infoRow}>
          <Ionicons name="location" size={16} color={COLORS.textSecondary} />
          <Text style={styles.infoText}>
            {assignment.location?.name || 'Unknown Location'}
          </Text>
        </View>
      </View>

      {/* Manual Actions */}
      <View style={styles.actions}>
        {!checkInStatus ? (
          <TouchableOpacity
            style={[styles.actionButton, styles.checkInButton]}
            onPress={handleManualCheckIn}
            disabled={loading}>
            {loading ? (
              <ActivityIndicator size="small" color="#fff" />
            ) : (
              <>
                <Ionicons name="log-in" size={20} color="#fff" />
                <Text style={styles.actionButtonText}>Manual Check In</Text>
              </>
            )}
          </TouchableOpacity>
        ) : (
          <TouchableOpacity
            style={[styles.actionButton, styles.checkOutButton]}
            onPress={handleManualCheckOut}
            disabled={loading}>
            {loading ? (
              <ActivityIndicator size="small" color="#fff" />
            ) : (
              <>
                <Ionicons name="log-out" size={20} color="#fff" />
                <Text style={styles.actionButtonText}>Check Out</Text>
              </>
            )}
          </TouchableOpacity>
        )}
      </View>

      {/* Auto Check-in Status */}
      <View style={styles.footer}>
        <Ionicons
          name={isGeofencingActive ? 'radio-button-on' : 'radio-button-off'}
          size={16}
          color={isGeofencingActive ? COLORS.success : COLORS.textSecondary}
        />
        <Text style={styles.footerText}>
          {isGeofencingActive
            ? 'Auto check-in enabled'
            : 'Auto check-in disabled'}
        </Text>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: COLORS.cardBg,
    borderRadius: 12,
    padding: 16,
    margin: 10,
    shadowColor: '#000',
    shadowOffset: {width: 0, height: 2},
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  header: {
    marginBottom: 12,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
  },
  title: {
    fontSize: 18,
    fontFamily: 'Poppins-SemiBold',
    marginLeft: 8,
  },
  subtitle: {
    fontSize: 14,
    color: COLORS.textSecondary,
    fontFamily: 'Poppins-Regular',
    marginLeft: 32,
  },
  assignmentInfo: {
    backgroundColor: COLORS.inputBg,
    borderRadius: 8,
    padding: 12,
    marginBottom: 12,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: 4,
  },
  infoText: {
    marginLeft: 8,
    fontSize: 14,
    color: COLORS.text,
    fontFamily: 'Poppins-Regular',
  },
  actions: {
    marginBottom: 12,
  },
  actionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 12,
    borderRadius: 8,
  },
  checkInButton: {
    backgroundColor: COLORS.primary,
  },
  checkOutButton: {
    backgroundColor: COLORS.error,
  },
  actionButtonText: {
    color: '#fff',
    fontSize: 16,
    fontFamily: 'Poppins-Medium',
    marginLeft: 8,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    paddingTop: 12,
  },
  footerText: {
    marginLeft: 8,
    fontSize: 12,
    color: COLORS.textSecondary,
    fontFamily: 'Poppins-Regular',
  },
});

export default GeofenceStatusCard;
