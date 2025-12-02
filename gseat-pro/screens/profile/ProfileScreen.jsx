import React, {useState, useEffect} from 'react';
import {
  View,
  Text,
  StyleSheet,
  Image,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
  Switch,
  ScrollView,
  Modal,
} from 'react-native';
import { supabase } from '../../src/config/supabase';
import {GoogleSignin} from '@react-native-google-signin/google-signin';
import {useNavigation} from '@react-navigation/native';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import CalendarSyncService from '../../services/CalendarSyncService';
import logger from '../../utils/logger/LoggerService.js';
import {useAuth} from '../../contexts/AuthContext';
import UnifiedAuthService from '../../services/UnifiedAuthService';

const ProfileScreen = () => {
  const navigation = useNavigation();
  const {user, userProfile, signOut} = useAuth();
  const [userData, setUserData] = useState({
    name: 'N/A',
    email: 'N/A',
    photoURL: null,
  });
  const [loading, setLoading] = useState(true);
  const [calendarSyncEnabled, setCalendarSyncEnabled] = useState(false);
  const [calendarSyncLoading, setCalendarSyncLoading] = useState(false);
  const [calendarModalVisible, setCalendarModalVisible] = useState(false);
  const [calendarSyncStatus, setCalendarSyncStatus] = useState({});

  useEffect(() => {
    const fetchUserData = async () => {
      const currentUser = UnifiedAuthService.getCurrentUser();
      if (!currentUser || !currentUser.firebaseUser) {
        navigation.navigate('Login');
        return;
      }
      const authUser = currentUser.firebaseUser;

      try {
        setLoading(true);
        const userRef = supabase
          .from('users')
          .select('*')
          .eq('id', authUser.id)
          .single();
        const userSnap = await userRef;
        if (userSnap.data !== null) {
          const data = userSnap.data;
          setUserData({
            name: data.displayName || authUser.user_metadata?.full_name || authUser.email || 'N/A',
            email: data.email || authUser.email || 'N/A',
            photoURL: data.photoURL || authUser.user_metadata?.avatar_url || null,
          });
        } else {
          setUserData({
            name: authUser.user_metadata?.full_name || authUser.email || 'N/A',
            email: authUser.email || 'N/A',
            photoURL: authUser.user_metadata?.avatar_url || null,
          });
          logger.debug('No user data found in database, using auth data');
        }

        // Initialize calendar sync service and load preferences
        await CalendarSyncService.initialize();
        const calendarPrefs = await CalendarSyncService.getSyncPreferences();
        const syncStatus = CalendarSyncService.getSyncStatus();

        setCalendarSyncEnabled(calendarPrefs.enabled);
        setCalendarSyncStatus(syncStatus);
      } catch (error) {
        logger.error('Error fetching user data:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchUserData();
  }, [navigation]);

  const handleLogout = async () => {
    try {
      logger.debug('Starting logout from ProfileScreen...');
      
      // Sign out from Unified Auth (handles Supabase signout)
      await signOut();
      
      // Also sign out from Google if signed in
      try {
        const isGoogleSignedIn = await GoogleSignin.isSignedIn();
        if (isGoogleSignedIn) {
          await GoogleSignin.signOut();
          logger.debug('Signed out from Google');
        }
      } catch (googleError) {
        logger.warn('Google sign out error (non-critical):', googleError);
      }
      
      logger.debug('Logout successful, navigating to Login screen');
      navigation.replace('Login');
    } catch (error) {
      logger.error('Error during logout:', error);
      Alert.alert('Logout Error', 'Failed to log out. Please try again.');
    }
  };

  const confirmLogout = () => {
    Alert.alert('Logout', 'Are you sure you want to log out?', [
      {text: 'Cancel', style: 'cancel'},
      {text: 'Logout', onPress: handleLogout, style: 'destructive'},
    ]);
  };

  const handleCalendarSyncToggle = async enabled => {
    try {
      setCalendarSyncLoading(true);

      if (enabled && !calendarSyncStatus.authenticated) {
        // Start OAuth2 flow for Google Calendar
        const oauthResult = await CalendarSyncService.startOAuth2Flow();

        if (oauthResult.success) {
          Alert.alert(
            'Calendar Setup',
            'Please complete the Google Calendar authorization in your browser. Return to the app when finished.',
            [{text: 'OK'}],
          );
        } else {
          Alert.alert(
            'Setup Error',
            'Failed to start calendar setup. Please try again.',
            [{text: 'OK'}],
          );
          return;
        }
      } else {
        // Just toggle the sync preference
        await CalendarSyncService.updateSyncPreferences({enabled});
        setCalendarSyncEnabled(enabled);

        const message = enabled
          ? 'Calendar sync enabled! Future assignments will be added to your calendar.'
          : 'Calendar sync disabled. No new assignments will be added to your calendar.';

        Alert.alert('Calendar Sync', message, [{text: 'OK'}]);
      }
    } catch (error) {
      logger.error('Error toggling calendar sync:', error);
      Alert.alert('Error', 'Failed to update calendar sync settings.');
    } finally {
      setCalendarSyncLoading(false);
    }
  };

  const handleCalendarManagement = () => {
    setCalendarModalVisible(true);
  };

  const handleExportIcal = async () => {
    // This would integrate with assignment data to export upcoming shifts
    Alert.alert(
      'Export Calendar',
      'This feature will export your upcoming assignments as an iCal file you can import into any calendar app.',
      [
        {text: 'Cancel', style: 'cancel'},
        {
          text: 'Export',
          onPress: () => {
            logger.debug('iCal export requested');
            Alert.alert(
              'Coming Soon',
              'iCal export will be available in the next update.',
            );
          },
        },
      ],
    );
  };

  if (loading) {
    return (
      <View style={styles.container}>
        <ActivityIndicator size="large" color="#AEA36D" />
        <Text style={styles.loadingText}>Loading profile...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        {userData.photoURL ? (
          <Image
            source={{uri: userData.photoURL}}
            style={styles.profileImage}
          />
        ) : (
          <View style={styles.profileImagePlaceholder}>
            <Text style={styles.placeholderText}>
              {userData.name.charAt(0).toUpperCase()}
            </Text>
          </View>
        )}
        <Text style={styles.name}>{userData.name}</Text>
        <Text style={styles.email}>{userData.email}</Text>
      </View>
      <View style={styles.detailsContainer}>
        <Text style={styles.sectionTitle}>Profile Details</Text>
        <View style={styles.detailItem}>
          <Text style={styles.detailLabel}>Level:</Text>
          <Text style={styles.detailValue}>N/A</Text>
        </View>
        <View style={styles.detailItem}>
          <Text style={styles.detailLabel}>Experience:</Text>
          <Text style={styles.detailValue}>N/A</Text>
        </View>
      </View>

      {/* Work History Button */}
      <TouchableOpacity
        style={styles.historyButton}
        onPress={() => navigation.navigate('AssignmentHistory')}>
        <Icon name="history" size={20} color="#000000" style={styles.buttonIcon} />
        <Text style={styles.historyButtonText}>View Work History</Text>
      </TouchableOpacity>

      <TouchableOpacity style={styles.logoutButton} onPress={confirmLogout}>
        <Text style={styles.logoutButtonText}>Logout</Text>
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#121212',
    padding: 20,
    alignItems: 'center',
  },
  header: {
    alignItems: 'center',
    marginTop: 40,
    marginBottom: 30,
  },
  profileImage: {
    width: 120,
    height: 120,
    borderRadius: 60,
    marginBottom: 15,
    borderWidth: 3,
    borderColor: '#AEA36D',
  },
  profileImagePlaceholder: {
    width: 120,
    height: 120,
    borderRadius: 60,
    marginBottom: 15,
    backgroundColor: '#333',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 3,
    borderColor: '#AEA36D',
  },
  placeholderText: {
    color: '#AEA36D',
    fontSize: 40,
    fontWeight: 'bold',
  },
  name: {
    color: '#FFFFFF',
    fontSize: 24,
    fontWeight: 'bold',
    marginBottom: 5,
  },
  email: {
    color: '#A0A0A0',
    fontSize: 16,
  },
  detailsContainer: {
    width: '100%',
    backgroundColor: '#1E1E1E',
    borderRadius: 10,
    padding: 20,
    marginBottom: 30,
  },
  sectionTitle: {
    color: '#AEA36D',
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 15,
  },
  detailItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  detailLabel: {
    color: '#A0A0A0',
    fontSize: 16,
  },
  detailValue: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '500',
  },
  historyButton: {
    backgroundColor: '#AEA36D',
    paddingVertical: 15,
    paddingHorizontal: 40,
    borderRadius: 5,
    alignItems: 'center',
    width: '80%',
    flexDirection: 'row',
    justifyContent: 'center',
    marginBottom: 15,
  },
  historyButtonText: {
    color: '#000000',
    fontSize: 16,
    fontWeight: 'bold',
  },
  buttonIcon: {
    marginRight: 8,
  },
  logoutButton: {
    backgroundColor: '#AEA36D',
    paddingVertical: 15,
    paddingHorizontal: 40,
    borderRadius: 5,
    alignItems: 'center',
    width: '80%',
  },
  logoutButtonText: {
    color: '#000000',
    fontSize: 16,
    fontWeight: 'bold',
  },
  loadingText: {
    color: '#FFFFFF',
    marginTop: 10,
    fontSize: 16,
  },
});

export default ProfileScreen;
