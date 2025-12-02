import React from 'react';
import {
  View,
  SafeAreaView,
  StyleSheet,
  StatusBar,
  Text,
  TouchableOpacity,
  Image,
  Alert,
} from 'react-native';
import VoiceFooterTrayScreen from '../screens/voice/VoiceFooterTrayScreen';
import {Appbar, Icon} from 'react-native-paper';
import { auth } from '../services/auth/authAdapter';
import { supabase } from '../../utils/supabase';
import {useNavigation, CommonActions} from '@react-navigation/native';
import {useState, useEffect} from 'react';
import HeaderDropdownMenu from './common/HeaderDropdownMenu';
import EnhancedTabHeader from './common/EnhancedTabHeader';
import WeekDataService from '../services/WeekDataService';
import logger from '../utils/logger/LoggerService.js';

/**
 * AppLayout wraps the main navigator with a persistent footer tray and bottom navigation.
 */
const AppLayout = ({children}) => {
  const navigation = useNavigation();
  const [userData, setUserData] = useState({
    name: 'N/A',
    level: 'N/A',
    exp: 'N/A',
    photoURL: null,
  });

  // Enhanced header state
  const [activeTab, setActiveTab] = useState('assignments');
  const [weekData, setWeekData] = useState({
    projectedEarnings: 450,
    projectedHours: 32,
    actualEarnings: 380,
    actualHours: 28,
  });

  useEffect(() => {
    const checkAuthAndFetchUserData = async () => {
      if (typeof auth === 'undefined' || !auth) {
        logger.debug('Auth not available');
        setUserData({
          name: 'Not logged in',
          level: 'N/A',
          exp: 'N/A',
          photoURL: null,
        });
        return;
      }
      const user = auth.currentUser;
      if (!user) {
        logger.debug('User not authenticated');
        setUserData({
          name: 'Not logged in',
          level: 'N/A',
          exp: 'N/A',
          photoURL: null,
        });
        return;
      }

      try {
        const { data: valetData, error } = await supabase
          .from('valets')
          .select('id, first_name, last_name, level, total_xp')
          .eq('auth_user_id', user.uid)
          .single();

        if (error) {
          logger.error('Error fetching user data:', error);
        }

        if (valetData) {
          setUserData({
            name: `${valetData.first_name || ''} ${valetData.last_name || ''}`.trim() || 'N/A',
            level: valetData.level || 'N/A',
            exp: valetData.total_xp || 'N/A',
            photoURL: user.photoURL || null,
          });
        } else {
          logger.debug('No valet data found for this auth user');
          setUserData({
            name: user.displayName || 'N/A',
            email: user.email || 'N/A',
            photoURL: user.photoURL || null,
            level: 'N/A',
            exp: 'N/A',
          });
        }
      } catch (error) {
        logger.error('Error fetching valet data:', error);
      }
    };

    checkAuthAndFetchUserData();

    // Load initial week data
    const loadInitialWeekData = async () => {
      try {
        const user = auth.currentUser;
        if (user) {
          const initialWeekData = await WeekDataService.getWeekData(0, user.uid);
          setWeekData(initialWeekData);
        }
      } catch (error) {
        logger.error('Error loading initial week data:', error);
      }
    };

    loadInitialWeekData();
  }, [navigation]);

  // Enhanced header handlers
  const handleTabChange = (tabKey) => {
    setActiveTab(tabKey);
    // Navigate based on tab
    switch (tabKey) {
      case 'assignments':
        navigation.navigate('Assignments');
        break;
      case 'tickets':
        navigation.navigate('Tickets');
        break;
      case 'earnings':
        navigation.navigate('Earnings');
        break;
      case 'profile':
        navigation.navigate('Profile');
        break;
      default:
        break;
    }
  };

  const handleWeekChange = async (weekOffset) => {
    try {
      // Get current user ID (you might need to adjust this based on your auth system)
      const user = auth.currentUser;
      if (user) {
        const newWeekData = await WeekDataService.getWeekData(weekOffset, user.uid);
        setWeekData(newWeekData);
        logger.info(`Week changed to offset: ${weekOffset}`, newWeekData);
      }
    } catch (error) {
      logger.error('Error loading week data:', error);
    }
  };

  const handleCreatePress = () => {
    // Navigate to create assignment screen
    navigation.navigate('QuickCreateAssignment');
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#000" />

      {/* Enhanced Tab Header */}
      <EnhancedTabHeader
        activeTab={activeTab}
        onTabChange={handleTabChange}
        userData={userData}
        weekData={weekData}
        onWeekChange={handleWeekChange}
        onCreatePress={handleCreatePress}
      />

      {/* Main Navigator Content */}
      <View style={styles.content}>{children}</View>

      {/* Voice Footer Tray */}
      <VoiceFooterTrayScreen />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000',
  },
  content: {
    flex: 1,
  },
  profileImage: {
    width: 40,
    height: 40,
    borderRadius: 20,
  },
});

export default AppLayout;
