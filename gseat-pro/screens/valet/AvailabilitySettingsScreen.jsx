import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Switch,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { COLORS } from '../../constants/colors';
import UnifiedAuthService from '../../services/UnifiedAuthService';
import { supabase } from '../../utils/supabase';
import logger from '../../utils/logger/LoggerService';

const AvailabilitySettingsScreen = ({ navigation }) => {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [currentUser, setCurrentUser] = useState(null);
  const [availability, setAvailability] = useState({
    // Weekly availability
    monday: { available: true, preferred: false },
    tuesday: { available: true, preferred: false },
    wednesday: { available: true, preferred: false },
    thursday: { available: true, preferred: false },
    friday: { available: true, preferred: true },
    saturday: { available: true, preferred: true },
    sunday: { available: false, preferred: false },
    
    // Shift preferences
    morning_shifts: true,
    afternoon_shifts: true,
    evening_shifts: true,
    overnight_shifts: false,
    
    // Notification preferences
    notify_new_assignments: true,
    notify_schedule_changes: true,
    notify_shift_reminders: true,
    notify_preferred_covalets: true,
    
    // Other preferences
    max_hours_per_week: 40,
    min_hours_between_shifts: 8,
    willing_to_cover_shifts: true,
    available_for_events: true,
  });

  useEffect(() => {
    loadAvailabilitySettings();
  }, []);

  const loadAvailabilitySettings = async () => {
    setLoading(true);
    try {
      const user = UnifiedAuthService.getCurrentUser();
      const valetId = user?.firebaseUser?.uid;
      setCurrentUser(user);

      if (!valetId) {
        Alert.alert('Error', 'Unable to identify current user');
        return;
      }

      // Load availability settings
      const { data: settings, error } = await supabase
        .from('valet_preferences')
        .select('availability_settings')
        .eq('valet_id', valetId)
        .single();

      if (error && error.code !== 'PGRST116') throw error;

      if (settings?.availability_settings) {
        setAvailability({ ...availability, ...settings.availability_settings });
      }
    } catch (error) {
      logger.error('Error loading availability settings:', error);
      Alert.alert('Error', 'Failed to load settings. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const saveAvailabilitySettings = async () => {
    setSaving(true);
    try {
      const valetId = currentUser?.firebaseUser?.uid;
      if (!valetId) return;

      const { error } = await supabase
        .from('valet_preferences')
        .upsert({
          valet_id: valetId,
          availability_settings: availability,
          updated_at: new Date().toISOString()
        });

      if (error) throw error;

      Alert.alert('Success', 'Availability settings saved successfully!');
    } catch (error) {
      logger.error('Error saving availability settings:', error);
      Alert.alert('Error', 'Failed to save settings. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const updateDayAvailability = (day, field, value) => {
    setAvailability(prev => ({
      ...prev,
      [day]: {
        ...prev[day],
        [field]: value
      }
    }));
  };

  const updateSetting = (key, value) => {
    setAvailability(prev => ({
      ...prev,
      [key]: value
    }));
  };

  const renderDayRow = (day, label) => {
    const dayData = availability[day];
    return (
      <View key={day} style={styles.dayRow}>
        <Text style={styles.dayLabel}>{label}</Text>
        <View style={styles.dayControls}>
          <View style={styles.switchContainer}>
            <Text style={styles.switchLabel}>Available</Text>
            <Switch
              value={dayData.available}
              onValueChange={(value) => updateDayAvailability(day, 'available', value)}
              trackColor={{ false: '#767577', true: COLORS.vegasGold }}
              thumbColor={dayData.available ? '#f4f3f4' : '#f4f3f4'}
            />
          </View>
          <View style={styles.switchContainer}>
            <Text style={styles.switchLabel}>Preferred</Text>
            <Switch
              value={dayData.preferred && dayData.available}
              onValueChange={(value) => updateDayAvailability(day, 'preferred', value)}
              disabled={!dayData.available}
              trackColor={{ false: '#767577', true: COLORS.vegasGold }}
              thumbColor={dayData.preferred ? '#f4f3f4' : '#f4f3f4'}
            />
          </View>
        </View>
      </View>
    );
  };

  const renderSettingRow = (key, label, description) => (
    <View key={key} style={styles.settingRow}>
      <View style={styles.settingInfo}>
        <Text style={styles.settingLabel}>{label}</Text>
        {description && <Text style={styles.settingDescription}>{description}</Text>}
      </View>
      <Switch
        value={availability[key]}
        onValueChange={(value) => updateSetting(key, value)}
        trackColor={{ false: '#767577', true: COLORS.vegasGold }}
        thumbColor={availability[key] ? '#f4f3f4' : '#f4f3f4'}
      />
    </View>
  );

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.loadingContainer}>
          <Text style={styles.loadingText}>Loading availability settings...</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <Icon name="arrow-back" size={24} color={COLORS.vegasGold} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>My Availability</Text>
        <TouchableOpacity onPress={saveAvailabilitySettings} disabled={saving}>
          <Text style={[styles.saveButton, saving && styles.saveButtonDisabled]}>
            {saving ? 'Saving...' : 'Save'}
          </Text>
        </TouchableOpacity>
      </View>

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {/* Weekly Availability */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Weekly Availability</Text>
          <Text style={styles.sectionDescription}>
            Set which days you're available and which you prefer to work
          </Text>
          
          {renderDayRow('monday', 'Monday')}
          {renderDayRow('tuesday', 'Tuesday')}
          {renderDayRow('wednesday', 'Wednesday')}
          {renderDayRow('thursday', 'Thursday')}
          {renderDayRow('friday', 'Friday')}
          {renderDayRow('saturday', 'Saturday')}
          {renderDayRow('sunday', 'Sunday')}
        </View>

        {/* Shift Preferences */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Shift Preferences</Text>
          <Text style={styles.sectionDescription}>
            Select which types of shifts you're willing to work
          </Text>
          
          {renderSettingRow('morning_shifts', 'Morning Shifts', '6 AM - 2 PM')}
          {renderSettingRow('afternoon_shifts', 'Afternoon Shifts', '2 PM - 10 PM')}
          {renderSettingRow('evening_shifts', 'Evening Shifts', '6 PM - 2 AM')}
          {renderSettingRow('overnight_shifts', 'Overnight Shifts', '10 PM - 6 AM')}
        </View>

        {/* Notification Preferences */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Notifications</Text>
          <Text style={styles.sectionDescription}>
            Choose what notifications you want to receive
          </Text>
          
          {renderSettingRow('notify_new_assignments', 'New Assignments', 'Get notified when assigned to new shifts')}
          {renderSettingRow('notify_schedule_changes', 'Schedule Changes', 'Get notified when your schedule changes')}
          {renderSettingRow('notify_shift_reminders', 'Shift Reminders', 'Get reminded before your shifts start')}
          {renderSettingRow('notify_preferred_covalets', 'Co-Valet Updates', 'Get notified when preferred co-valets are scheduled')}
        </View>

        {/* Other Preferences */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Other Preferences</Text>
          
          {renderSettingRow('willing_to_cover_shifts', 'Cover Shifts', 'Available to cover other valets\' shifts')}
          {renderSettingRow('available_for_events', 'Special Events', 'Available for special events and overtime')}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.darkBg,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#333',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: COLORS.vegasGold,
  },
  saveButton: {
    fontSize: 16,
    fontWeight: 'bold',
    color: COLORS.vegasGold,
  },
  saveButtonDisabled: {
    color: '#666',
  },
  content: {
    flex: 1,
    paddingHorizontal: 16,
  },
  section: {
    marginVertical: 16,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#fff',
    marginBottom: 4,
  },
  sectionDescription: {
    fontSize: 14,
    color: '#ccc',
    marginBottom: 16,
    lineHeight: 20,
  },
  dayRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#333',
  },
  dayLabel: {
    fontSize: 16,
    color: '#fff',
    flex: 1,
  },
  dayControls: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  switchContainer: {
    alignItems: 'center',
    marginLeft: 16,
  },
  switchLabel: {
    fontSize: 12,
    color: '#ccc',
    marginBottom: 4,
  },
  settingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#333',
  },
  settingInfo: {
    flex: 1,
    marginRight: 16,
  },
  settingLabel: {
    fontSize: 16,
    color: '#fff',
    marginBottom: 2,
  },
  settingDescription: {
    fontSize: 12,
    color: '#ccc',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    fontSize: 16,
    color: '#ccc',
  },
});

export default AvailabilitySettingsScreen;
