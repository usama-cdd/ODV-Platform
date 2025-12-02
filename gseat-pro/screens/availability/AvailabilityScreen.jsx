import React, {useState, useEffect} from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
  Switch,
} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {Ionicons} from '../../utils/VectorIcons';
import {Calendar} from 'react-native-calendars';
import {format, addDays, startOfWeek, endOfWeek} from 'date-fns';
import {db} from '../../services/firebase';
import {
  supabase,
  collection,
  doc,
  getDoc,
  getDocs,
  addDoc,
  updateDoc,
  deleteDoc,
  onSnapshot,
} from '../../utils/supabase';
import {useAuth} from '../../contexts/AuthContext';
import {colors} from '../../theme/colors';
import logger from '../../utils/logger/LoggerService.js';

const AvailabilityScreen = ({navigation}) => {
  const {user} = useAuth();
  const [availability, setAvailability] = useState({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [selectedDate, setSelectedDate] = useState(null);
  const [defaultAvailability, setDefaultAvailability] = useState({
    monday: {available: true, startTime: '06:00', endTime: '23:00'},
    tuesday: {available: true, startTime: '06:00', endTime: '23:00'},
    wednesday: {available: true, startTime: '06:00', endTime: '23:00'},
    thursday: {available: true, startTime: '06:00', endTime: '23:00'},
    friday: {available: true, startTime: '06:00', endTime: '23:00'},
    saturday: {available: true, startTime: '06:00', endTime: '23:00'},
    sunday: {available: true, startTime: '06:00', endTime: '23:00'},
  });
  const [locationTracking, setLocationTracking] = useState(true);

  useEffect(() => {
    if (!user) {
      return;
    }

    // Load availability data
    const unsubscribe = onSnapshot(
      supabase
        .from('valet-availability')
        .select('*')
        .eq('id', user.uid)
        .single(),
      doc => {
        if (doc.data !== null) {
          const data = doc.data;
          setAvailability(data.dates || {});
          setDefaultAvailability(data.defaultSchedule || defaultAvailability);
          setLocationTracking(data.locationTracking !== false);
        }
        setLoading(false);
      },
      error => {
        logger.error('Error loading availability:', error);
        setLoading(false);
      },
    );

    return () => unsubscribe();
  }, [user]);

  const getMarkedDates = () => {
    const marked = {};

    // Mark dates based on availability
    Object.keys(availability).forEach(date => {
      const dayAvail = availability[date];
      if (dayAvail.available === false) {
        marked[date] = {
          selected: true,
          selectedColor: colors.error,
          selectedTextColor: 'white',
        };
      } else if (dayAvail.available === true && dayAvail.custom) {
        marked[date] = {
          selected: true,
          selectedColor: colors.success,
          selectedTextColor: 'white',
        };
      }
    });

    // Highlight selected date
    if (selectedDate) {
      marked[selectedDate] = {
        ...marked[selectedDate],
        marked: true,
        dotColor: colors.primary,
      };
    }

    return marked;
  };

  const handleDayPress = day => {
    setSelectedDate(day.dateString);
  };

  const toggleDateAvailability = async () => {
    if (!selectedDate) {
      return;
    }

    setSaving(true);
    try {
      const currentAvail = availability[selectedDate];
      const newAvail = {
        ...availability,
        [selectedDate]: {
          available: !(currentAvail?.available !== false),
          custom: true,
          updatedAt: new Date().toISOString(),
        },
      };

      await await supabase
        .from('valet-availability')
        .select('*')
        .eq('id'.update(user.uid).select().single().single(), {
          [`dates.${selectedDate}`]: newAvail[selectedDate],
          lastUpdated: new Date().toISOString(),
        });

      setAvailability(newAvail);
      Alert.alert('Success', 'Availability updated');
    } catch (error) {
      logger.error('Error updating availability:', error);
      Alert.alert('Error', 'Failed to update availability');
    } finally {
      setSaving(false);
    }
  };

  const updateDefaultSchedule = async (day, field, value) => {
    try {
      const newDefaults = {
        ...defaultAvailability,
        [day]: {
          ...defaultAvailability[day],
          [field]: value,
        },
      };

      await await supabase
        .from('valet-availability')
        .select('*')
        .eq('id'.update(user.uid).select().single().single(), {
          defaultSchedule: newDefaults,
          lastUpdated: new Date().toISOString(),
        });

      setDefaultAvailability(newDefaults);
    } catch (error) {
      logger.error('Error updating default schedule:', error);
      Alert.alert('Error', 'Failed to update schedule');
    }
  };

  const toggleLocationTracking = async value => {
    try {
      await await supabase
        .from('valet-availability')
        .select('*')
        .eq('id'.update(user.uid).select().single().single(), {
          locationTracking: value,
          lastUpdated: new Date().toISOString(),
        });
      setLocationTracking(value);

      Alert.alert(
        value ? 'Location Tracking Enabled' : 'Location Tracking Disabled',
        value
          ? 'Your location will be tracked during scheduled shifts and when marked available.'
          : 'Location tracking is paused. Remember to enable it before your shifts.',
      );
    } catch (error) {
      logger.error('Error updating location tracking:', error);
      Alert.alert('Error', 'Failed to update location settings');
    }
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      </SafeAreaView>
    );
  }

  const selectedDateAvail = selectedDate ? availability[selectedDate] : null;
  const isSelectedDateAvailable = selectedDateAvail?.available !== false;

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <Ionicons name="arrow-back" size={24} color="white" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>My Availability</Text>
        <View style={{width: 24}} />
      </View>

      <ScrollView style={styles.content}>
        {/* Location Tracking Toggle */}
        <View style={styles.trackingSection}>
          <View style={styles.trackingHeader}>
            <Ionicons name="location" size={24} color={colors.primary} />
            <Text style={styles.trackingTitle}>Location Services</Text>
          </View>
          <View style={styles.trackingRow}>
            <Text style={styles.trackingText}>
              Track location during shifts
            </Text>
            <Switch
              value={locationTracking}
              onValueChange={toggleLocationTracking}
              trackColor={{false: '#767577', true: colors.primary}}
              thumbColor={locationTracking ? '#f4f3f4' : '#f4f3f4'}
            />
          </View>
          <Text style={styles.trackingHint}>
            Required when available or on scheduled shifts
          </Text>
        </View>

        {/* Calendar */}
        <View style={styles.calendarSection}>
          <Text style={styles.sectionTitle}>Select Dates</Text>
          <Calendar
            markedDates={getMarkedDates()}
            onDayPress={handleDayPress}
            theme={{
              backgroundColor: colors.background,
              calendarBackground: colors.surface,
              textSectionTitleColor: colors.textSecondary,
              selectedDayBackgroundColor: colors.primary,
              selectedDayTextColor: 'black',
              todayTextColor: colors.primary,
              dayTextColor: colors.text,
              textDisabledColor: colors.textSecondary,
              monthTextColor: colors.text,
              arrowColor: colors.primary,
            }}
          />
        </View>

        {/* Selected Date Actions */}
        {selectedDate && (
          <View style={styles.selectedDateSection}>
            <Text style={styles.selectedDateTitle}>
              {format(new Date(selectedDate), 'EEEE, MMMM d, yyyy')}
            </Text>
            <TouchableOpacity
              style={[
                styles.availabilityButton,
                {
                  backgroundColor: isSelectedDateAvailable
                    ? colors.error
                    : colors.success,
                },
              ]}
              onPress={toggleDateAvailability}
              disabled={saving}>
              <Text style={styles.availabilityButtonText}>
                {saving
                  ? 'Updating...'
                  : isSelectedDateAvailable
                  ? 'Mark Unavailable'
                  : 'Mark Available'}
              </Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Default Schedule */}
        <View style={styles.defaultScheduleSection}>
          <Text style={styles.sectionTitle}>Default Weekly Schedule</Text>
          <Text style={styles.sectionHint}>
            These are your regular hours. Override specific dates above.
          </Text>

          {Object.keys(defaultAvailability).map(day => (
            <View key={day} style={styles.dayRow}>
              <Text style={styles.dayName}>
                {day.charAt(0).toUpperCase() + day.slice(1)}
              </Text>
              <Switch
                value={defaultAvailability[day].available}
                onValueChange={value =>
                  updateDefaultSchedule(day, 'available', value)
                }
                trackColor={{false: '#767577', true: colors.primary}}
                thumbColor={
                  defaultAvailability[day].available ? '#f4f3f4' : '#f4f3f4'
                }
                style={styles.daySwitch}
              />
              {defaultAvailability[day].available && (
                <Text style={styles.dayTimes}>
                  {defaultAvailability[day].startTime} -{' '}
                  {defaultAvailability[day].endTime}
                </Text>
              )}
            </View>
          ))}
        </View>

        {/* Legend */}
        <View style={styles.legend}>
          <Text style={styles.legendTitle}>Legend</Text>
          <View style={styles.legendItem}>
            <View style={[styles.legendDot, {backgroundColor: colors.error}]} />
            <Text style={styles.legendText}>Unavailable</Text>
          </View>
          <View style={styles.legendItem}>
            <View
              style={[styles.legendDot, {backgroundColor: colors.success}]}
            />
            <Text style={styles.legendText}>Custom Availability</Text>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 16,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: colors.text,
  },
  content: {
    flex: 1,
  },
  trackingSection: {
    backgroundColor: colors.surface,
    padding: 16,
    marginBottom: 16,
  },
  trackingHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  trackingTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.text,
    marginLeft: 8,
  },
  trackingRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 8,
  },
  trackingText: {
    fontSize: 14,
    color: colors.text,
  },
  trackingHint: {
    fontSize: 12,
    color: colors.textSecondary,
    marginTop: 4,
  },
  calendarSection: {
    backgroundColor: colors.surface,
    padding: 16,
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.text,
    marginBottom: 12,
  },
  sectionHint: {
    fontSize: 12,
    color: colors.textSecondary,
    marginBottom: 12,
  },
  selectedDateSection: {
    backgroundColor: colors.surface,
    padding: 16,
    marginBottom: 16,
  },
  selectedDateTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.text,
    marginBottom: 12,
  },
  availabilityButton: {
    padding: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  availabilityButtonText: {
    color: 'white',
    fontWeight: '600',
  },
  defaultScheduleSection: {
    backgroundColor: colors.surface,
    padding: 16,
    marginBottom: 16,
  },
  dayRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  dayName: {
    flex: 1,
    fontSize: 14,
    color: colors.text,
  },
  daySwitch: {
    marginHorizontal: 12,
  },
  dayTimes: {
    fontSize: 12,
    color: colors.textSecondary,
  },
  legend: {
    backgroundColor: colors.surface,
    padding: 16,
    marginBottom: 32,
  },
  legendTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.text,
    marginBottom: 8,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
  },
  legendDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    marginRight: 8,
  },
  legendText: {
    fontSize: 12,
    color: colors.textSecondary,
  },
});

export default AvailabilityScreen;
