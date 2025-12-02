import React, {useEffect} from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  Switch,
  Platform,
} from 'react-native';
import {COLORS} from '../constants/colors';
import {Ionicons} from '../utils/VectorIcons';
import {useLocationContext} from '../contexts/LocationContext';
import GeofenceStatusCard from '../components/geofencing/GeofenceStatusCard';

/**
 * CheckInScreen - Manage automatic check-in/out for assignments
 */
const CheckInScreen = ({navigation}) => {
  const {
    userAssignments,
    isGeofencingActive,
    requestLocationPermission,
    currentLocationCoords,
  } = useLocationContext();

  const [locationEnabled, setLocationEnabled] = React.useState(false);

  useEffect(() => {
    checkLocationPermission();
  }, []);

  const checkLocationPermission = async () => {
    const hasPermission = await requestLocationPermission();
    setLocationEnabled(hasPermission);
  };

  const toggleLocationTracking = async value => {
    if (value) {
      const hasPermission = await requestLocationPermission();
      if (!hasPermission) {
        Alert.alert(
          'Location Permission Required',
          'Please enable location permissions in your device settings to use automatic check-in/out.',
          [
            {text: 'Cancel', style: 'cancel'},
            {
              text: 'Open Settings',
              onPress: () => {
                // Open app settings
                if (Platform.OS === 'ios') {
                  Linking.openURL('app-settings:');
                } else {
                  Linking.openSettings();
                }
              },
            },
          ],
        );
        return;
      }
    }
    setLocationEnabled(value);
  };

  // Group assignments by date
  const groupAssignmentsByDate = () => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    const groups = {
      today: [],
      upcoming: [],
      past: [],
    };

    userAssignments.forEach(assignment => {
      const startTime = assignment.startTime?.toDate() || new Date();
      startTime.setHours(0, 0, 0, 0);

      if (startTime.getTime() === today.getTime()) {
        groups.today.push(assignment);
      } else if (startTime > today) {
        groups.upcoming.push(assignment);
      } else {
        groups.past.push(assignment);
      }
    });

    return groups;
  };

  const assignmentGroups = groupAssignmentsByDate();

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <Ionicons name="arrow-back" size={24} color={COLORS.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Check In/Out</Text>
        <View style={{width: 24}} />
      </View>

      {/* Location Toggle */}
      <View style={styles.locationToggle}>
        <View style={styles.toggleContent}>
          <Ionicons
            name={locationEnabled ? 'location' : 'location-outline'}
            size={24}
            color={locationEnabled ? COLORS.vegasGold : COLORS.textSecondary}
          />
          <View style={styles.toggleText}>
            <Text style={styles.toggleTitle}>Automatic Check-In</Text>
            <Text style={styles.toggleSubtitle}>
              {locationEnabled
                ? 'Life360-style automatic detection'
                : 'Enable location for auto check-in'}
            </Text>
          </View>
        </View>
        <Switch
          value={locationEnabled && isGeofencingActive}
          onValueChange={toggleLocationTracking}
          trackColor={{false: COLORS.border, true: COLORS.vegasGold}}
          thumbColor="#fff"
        />
      </View>

      {/* Current Location */}
      {currentLocationCoords && (
        <View style={styles.currentLocation}>
          <Ionicons name="navigate" size={16} color={COLORS.vegasGold} />
          <Text style={styles.currentLocationText}>
            Current location: {currentLocationCoords.latitude.toFixed(4)},{' '}
            {currentLocationCoords.longitude.toFixed(4)}
          </Text>
        </View>
      )}

      <ScrollView
        style={styles.scrollView}
        showsVerticalScrollIndicator={false}>
        {/* Today's Assignments */}
        {assignmentGroups.today.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Today's Assignments</Text>
            {assignmentGroups.today.map(assignment => (
              <GeofenceStatusCard key={assignment.id} assignment={assignment} />
            ))}
          </View>
        )}

        {/* Upcoming Assignments */}
        {assignmentGroups.upcoming.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Upcoming</Text>
            {assignmentGroups.upcoming.map(assignment => (
              <GeofenceStatusCard key={assignment.id} assignment={assignment} />
            ))}
          </View>
        )}

        {/* No Assignments */}
        {userAssignments.length === 0 && (
          <View style={styles.emptyState}>
            <Ionicons
              name="calendar-outline"
              size={64}
              color={COLORS.textSecondary}
            />
            <Text style={styles.emptyTitle}>No Assignments</Text>
            <Text style={styles.emptySubtitle}>
              You don't have any assignments scheduled
            </Text>
          </View>
        )}
      </ScrollView>

      {/* How it Works */}
      <TouchableOpacity
        style={styles.helpButton}
        onPress={() => {
          Alert.alert(
            'How Auto Check-In Works',
            'Just like Life360, GSEAT Pro automatically detects when you arrive at or leave an assignment location.\n\n' +
              '• Check-in: Within 50m of location\n' +
              '• Check-out: Beyond 150m from location\n' +
              '• Works in background\n' +
              '• Saves time and ensures accuracy\n\n' +
              'You can always manually check in/out if needed.',
            [{text: 'Got it!'}],
          );
        }}>
        <Ionicons
          name="help-circle-outline"
          size={20}
          color={COLORS.vegasGold}
        />
        <Text style={styles.helpText}>How it works</Text>
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  headerTitle: {
    fontSize: 20,
    fontFamily: 'Poppins-SemiBold',
    color: COLORS.text,
  },
  locationToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: COLORS.cardBg,
    margin: 16,
    padding: 16,
    borderRadius: 12,
  },
  toggleContent: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  toggleText: {
    marginLeft: 12,
    flex: 1,
  },
  toggleTitle: {
    fontSize: 16,
    fontFamily: 'Poppins-Medium',
    color: COLORS.text,
  },
  toggleSubtitle: {
    fontSize: 12,
    fontFamily: 'Poppins-Regular',
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  currentLocation: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingBottom: 8,
  },
  currentLocationText: {
    marginLeft: 8,
    fontSize: 12,
    color: COLORS.textSecondary,
    fontFamily: 'Poppins-Regular',
  },
  scrollView: {
    flex: 1,
  },
  section: {
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 18,
    fontFamily: 'Poppins-SemiBold',
    color: COLORS.text,
    marginLeft: 16,
    marginBottom: 8,
  },
  emptyState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 100,
  },
  emptyTitle: {
    fontSize: 20,
    fontFamily: 'Poppins-SemiBold',
    color: COLORS.text,
    marginTop: 16,
  },
  emptySubtitle: {
    fontSize: 14,
    fontFamily: 'Poppins-Regular',
    color: COLORS.textSecondary,
    marginTop: 8,
  },
  helpButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  helpText: {
    marginLeft: 8,
    fontSize: 14,
    fontFamily: 'Poppins-Medium',
    color: COLORS.vegasGold,
  },
});

export default CheckInScreen;
