import React, {useState, useEffect} from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  Switch,
  TouchableOpacity,
  Alert,
} from 'react-native';
// import Slider from '@react-native-community/slider'; // Temporarily disabled for build
import Icon from 'react-native-vector-icons/MaterialIcons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {supabase} from '../utils/supabase';
import UnifiedAuthService from '../services/UnifiedAuthService';
import logger from '../utils/logger/LoggerService.js';
import { useGameSounds } from '../hooks/useGameSounds';
import GameSoundService from '../services/GameSoundService';

const VEGAS_GOLD = '#AEA36D';

const SettingsScreen = ({navigation, currentUser}) => {
  // User role detection
  const [userRole, setUserRole] = useState('valet'); // valet, council, architect
  const [badges, setBadges] = useState([]);

  // Wisdom Settings
  const [wisdomEnabled, setWisdomEnabled] = useState(false);
  const [wisdomInterval, setWisdomInterval] = useState(45); // seconds
  const [wisdomStats, setWisdomStats] = useState({
    total: 0,
    goldStatus: 0,
    yourContributions: 0,
  });

  // Sound Effects Settings
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [soundVolume, setSoundVolume] = useState(0.7);
  const { playSuccessSound, getSoundSettings } = useGameSounds();

  useEffect(() => {
    detectUserRole();
    loadSettings();
    loadWisdomStats();
    loadSoundSettings();
  }, []);

  const detectUserRole = () => {
    // Get user from currentUser prop or UnifiedAuthService
    const user = currentUser || UnifiedAuthService.getCurrentUser();
    const userBadges = user?.badges || [];
    setBadges(userBadges);

    // Determine role hierarchy
    const isArchitect = userBadges.some(b => b.badge_type === 'architect' || b.badge_type === 'admin');
    const isCouncil = userBadges.some(b => b.badge_type === 'kot' || b.badge_type === 'council' || b.badge_type === 'manager');

    if (isArchitect) {
      setUserRole('architect');
    } else if (isCouncil) {
      setUserRole('council');
    } else {
      setUserRole('valet');
    }

    logger.debug('Settings user role:', {
      role: isArchitect ? 'architect' : isCouncil ? 'council' : 'valet',
      badges: userBadges.map(b => b.badge_type),
    });
  };

  const loadSettings = async () => {
    try {
      const enabled = await AsyncStorage.getItem('wisdom_tips_enabled');
      const interval = await AsyncStorage.getItem('wisdom_tips_interval');

      setWisdomEnabled(enabled === 'true');
      setWisdomInterval(interval ? parseInt(interval) : 45);
    } catch (error) {
      logger.error('Failed to load settings:', error);
    }
  };

  const loadWisdomStats = async () => {
    try {
      // Get total wisdom count
      const {count: totalCount, error: totalError} = await supabase
        .from('valet_wisdom')
        .select('*', {count: 'exact', head: true})
        .eq('distribution_status', 'active');

      if (totalError) {
        // Handle missing table gracefully
        if (totalError.message?.includes('relation') || totalError.message?.includes('table')) {
          logger.warn('valet_wisdom table not found, setting wisdom stats to 0');
          setWisdomStats({ total: 0, goldStatus: 0, yourContributions: 0 });
          return;
        }
        throw totalError;
      }

      // Get gold status count
      const {count: goldCount, error: goldError} = await supabase
        .from('valet_wisdom')
        .select('*', {count: 'exact', head: true})
        .eq('distribution_status', 'active')
        .eq('gold_status', true);

      if (goldError) throw goldError;

      // TODO: Get user's contributions (need user auth)
      // For now, set to 0
      const yourContributions = 0;

      setWisdomStats({
        total: totalCount || 0,
        goldStatus: goldCount || 0,
        yourContributions,
      });
    } catch (error) {
      logger.error('Failed to load wisdom stats:', error);
    }
  };

  const toggleWisdomTips = async value => {
    try {
      // Valet: personal preference only
      if (userRole === 'valet') {
        await AsyncStorage.setItem('wisdom_tips_enabled', value.toString());
        setWisdomEnabled(value);

        if (value) {
          Alert.alert(
            '✨ Wisdom Tips Enabled',
            `You'll receive wisdom tips every ${wisdomInterval} seconds on your home screen.`,
          );
        }
        return;
      }

      // Council: Request change (needs approval)
      if (userRole === 'council') {
        Alert.alert(
          '⚠️ Requires Architect Approval',
          'Changes to system-wide wisdom settings require Architect approval. Submit request?',
          [
            {text: 'Cancel', style: 'cancel'},
            {
              text: 'Submit Request',
              onPress: () => submitWisdomChangeRequest(value),
            },
          ],
        );
        return;
      }

      // Architect: Full control
      if (userRole === 'architect') {
        await AsyncStorage.setItem('wisdom_tips_enabled', value.toString());
        setWisdomEnabled(value);

        Alert.alert(
          '✅ System Setting Updated',
          `Wisdom tips ${value ? 'enabled' : 'disabled'} system-wide.`,
        );
      }
    } catch (error) {
      logger.error('Failed to save wisdom setting:', error);
    }
  };

  const submitWisdomChangeRequest = async newValue => {
    try {
      // TODO: Create approval request in database
      Alert.alert(
        '📨 Request Submitted',
        'Your change request has been sent to the Architect for approval.',
      );
      logger.debug('Wisdom change request submitted:', {
        requestedBy: userRole,
        newValue,
      });
    } catch (error) {
      logger.error('Failed to submit change request:', error);
    }
  };

  const updateWisdomInterval = async newInterval => {
    try {
      await AsyncStorage.setItem('wisdom_tips_interval', newInterval.toString());
      setWisdomInterval(newInterval);
    } catch (error) {
      logger.error('Failed to save wisdom interval:', error);
    }
  };

  const getWisdomRecommendation = () => {
    const {total, goldStatus} = wisdomStats;

    if (total === 0) {
      return '🎙️ No wisdom recorded yet. Use Wisdom Mode to capture your first tip!';
    }

    if (total < 10) {
      return '📚 Building wisdom library. Record more tips to improve distribution.';
    }

    if (goldStatus === 0) {
      return '⭐ No Gold Status wisdom yet. Try recording more detailed insights!';
    }

    const goldPercentage = (goldStatus / total) * 100;
    if (goldPercentage < 20) {
      return '💡 Good start! Aim for more Gold Status wisdom (currently ' + goldPercentage.toFixed(0) + '%)';
    }

    return '🌟 Excellent wisdom library! Keep sharing your expertise.';
  };

  // Sound Settings Functions
  const loadSoundSettings = async () => {
    try {
      const settings = getSoundSettings();
      setSoundEnabled(settings.isEnabled);
      setSoundVolume(settings.volume);
      logger.debug('🔊 Loaded sound settings:', settings);
    } catch (error) {
      logger.error('Error loading sound settings:', error);
    }
  };

  const toggleSoundEffects = async (enabled) => {
    try {
      setSoundEnabled(enabled);
      await GameSoundService.setEnabled(enabled);

      if (enabled) {
        // Play a test sound when enabling
        setTimeout(() => {
          playSuccessSound();
        }, 300);
      }

      logger.debug(`🔊 Sound effects ${enabled ? 'enabled' : 'disabled'}`);
    } catch (error) {
      logger.error('Error toggling sound effects:', error);
      Alert.alert('Error', 'Failed to update sound settings');
    }
  };

  const updateSoundVolume = async (volume) => {
    try {
      setSoundVolume(volume);
      await GameSoundService.setVolume(volume);

      // Play a test sound at the new volume
      setTimeout(() => {
        playSuccessSound();
      }, 100);

      logger.debug(`🔊 Sound volume set to ${volume}`);
    } catch (error) {
      logger.error('Error updating sound volume:', error);
    }
  };

  const intervalOptions = [
    {label: '30 seconds', value: 30},
    {label: '45 seconds', value: 45},
    {label: '1 minute', value: 60},
    {label: '2 minutes', value: 120},
    {label: '5 minutes', value: 300},
  ];

  return (
    <ScrollView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          style={styles.backButton}>
          <Icon name="arrow-back" size={24} color="#fff" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Settings</Text>
        <View style={styles.roleBadge}>
          <Icon
            name={
              userRole === 'architect'
                ? 'engineering'
                : userRole === 'council'
                ? 'people'
                : 'person'
            }
            size={16}
            color={VEGAS_GOLD}
          />
          <Text style={styles.roleText}>
            {userRole === 'architect'
              ? 'Architect'
              : userRole === 'council'
              ? 'Council'
              : 'Valet'}
          </Text>
        </View>
      </View>

      {/* Wisdom Tips Section */}
      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <Icon name="auto-awesome" size={24} color={VEGAS_GOLD} />
          <Text style={styles.sectionTitle}>Wisdom Tips</Text>
        </View>

        {/* Enable/Disable Toggle */}
        <View style={styles.settingRow}>
          <View style={styles.settingInfo}>
            <Text style={styles.settingLabel}>
              Show Random Tips
              {userRole !== 'valet' && (
                <Text style={styles.scopeBadge}>
                  {' '}
                  · {userRole === 'architect' ? 'System-Wide' : 'Request Change'}
                </Text>
              )}
            </Text>
            <Text style={styles.settingDescription}>
              {userRole === 'valet'
                ? 'Display wisdom tips on your home screen'
                : userRole === 'council'
                ? 'Council members can request system-wide changes (requires Architect approval)'
                : 'Control system-wide wisdom tip display for all users'}
            </Text>
          </View>
          <Switch
            value={wisdomEnabled}
            onValueChange={toggleWisdomTips}
            trackColor={{false: '#767577', true: VEGAS_GOLD}}
            thumbColor={wisdomEnabled ? '#fff' : '#f4f3f4'}
          />
        </View>

        {/* Interval Selection */}
        {wisdomEnabled && (
          <View style={styles.settingRow}>
            <View style={styles.settingInfo}>
              <Text style={styles.settingLabel}>Display Interval</Text>
              <Text style={styles.settingDescription}>
                How often to show new wisdom
              </Text>
            </View>
          </View>
        )}

        {wisdomEnabled && (
          <View style={styles.intervalOptions}>
            {intervalOptions.map(option => (
              <TouchableOpacity
                key={option.value}
                style={[
                  styles.intervalOption,
                  wisdomInterval === option.value &&
                    styles.intervalOptionSelected,
                ]}
                onPress={() => updateWisdomInterval(option.value)}>
                <Text
                  style={[
                    styles.intervalOptionText,
                    wisdomInterval === option.value &&
                      styles.intervalOptionTextSelected,
                  ]}>
                  {option.label}
                </Text>
                {wisdomInterval === option.value && (
                  <Icon name="check" size={20} color={VEGAS_GOLD} />
                )}
              </TouchableOpacity>
            ))}
          </View>
        )}

        {/* Wisdom Stats */}
        <View style={styles.statsContainer}>
          <Text style={styles.statsTitle}>Wisdom Library</Text>

          <View style={styles.statsGrid}>
            <View style={styles.statBox}>
              <Text style={styles.statNumber}>{wisdomStats.total}</Text>
              <Text style={styles.statLabel}>Total Tips</Text>
            </View>

            <View style={styles.statBox}>
              <Icon name="star" size={20} color={VEGAS_GOLD} />
              <Text style={styles.statNumber}>{wisdomStats.goldStatus}</Text>
              <Text style={styles.statLabel}>Gold Status</Text>
            </View>

            <View style={styles.statBox}>
              <Text style={styles.statNumber}>
                {wisdomStats.yourContributions}
              </Text>
              <Text style={styles.statLabel}>Your Tips</Text>
            </View>
          </View>

          {/* Recommendation */}
          <View style={styles.recommendationBox}>
            <Icon name="lightbulb" size={16} color={VEGAS_GOLD} />
            <Text style={styles.recommendationText}>
              {getWisdomRecommendation()}
            </Text>
          </View>
        </View>
      </View>

      {/* Sound Effects Settings */}
      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <Icon name="volume-up" size={24} color={VEGAS_GOLD} />
          <Text style={styles.sectionTitle}>Sound Effects</Text>
        </View>

        {/* Enable/Disable Sound Effects */}
        <View style={styles.settingRow}>
          <View style={styles.settingInfo}>
            <Text style={styles.settingLabel}>Game Sound Effects</Text>
            <Text style={styles.settingDescription}>
              Play satisfying sounds for vehicle status changes, XP gains, and achievements
            </Text>
          </View>
          <Switch
            value={soundEnabled}
            onValueChange={toggleSoundEffects}
            trackColor={{false: '#767577', true: VEGAS_GOLD}}
            thumbColor={soundEnabled ? '#fff' : '#f4f3f4'}
          />
        </View>

        {/* Volume Slider */}
        {soundEnabled && (
          <View style={styles.volumeContainer}>
            <View style={styles.volumeHeader}>
              <Icon name="volume-down" size={20} color="#999" />
              <Text style={styles.volumeLabel}>Volume</Text>
              <Icon name="volume-up" size={20} color="#999" />
            </View>

            <View style={styles.sliderContainer}>
              <TouchableOpacity
                onPress={() => updateSoundVolume(Math.max(0, soundVolume - 0.1))}
                style={styles.volumeButton}>
                <Icon name="remove" size={20} color={VEGAS_GOLD} />
              </TouchableOpacity>
              <View style={styles.volumeBar}>
                <View style={[styles.volumeFill, {width: `${soundVolume * 100}%`}]} />
              </View>
              <TouchableOpacity
                onPress={() => updateSoundVolume(Math.min(1, soundVolume + 0.1))}
                style={styles.volumeButton}>
                <Icon name="add" size={20} color={VEGAS_GOLD} />
              </TouchableOpacity>
              <Text style={styles.volumeValue}>
                {Math.round(soundVolume * 100)}%
              </Text>
            </View>
          </View>
        )}

        {/* Sound Effects Info */}
        <View style={styles.soundInfoBox}>
          <Icon name="info" size={16} color={VEGAS_GOLD} />
          <Text style={styles.soundInfoText}>
            Sound effects include: vehicle parking, retrieval, ready notifications, delivery celebrations, XP gains, and level ups
          </Text>
        </View>
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#111827',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 16,
    backgroundColor: '#1F2937',
    borderBottomWidth: 1,
    borderBottomColor: '#374151',
  },
  backButton: {
    marginRight: 16,
    padding: 4,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#fff',
    flex: 1,
  },
  roleBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(174, 163, 109, 0.15)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: VEGAS_GOLD,
  },
  roleText: {
    fontSize: 12,
    fontWeight: '600',
    color: VEGAS_GOLD,
    marginLeft: 4,
    textTransform: 'uppercase',
  },
  scopeBadge: {
    fontSize: 11,
    color: '#9CA3AF',
    fontStyle: 'italic',
  },
  section: {
    marginTop: 16,
    backgroundColor: '#1F2937',
    marginHorizontal: 16,
    borderRadius: 12,
    padding: 16,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#fff',
    marginLeft: 12,
  },
  settingRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#374151',
  },
  settingInfo: {
    flex: 1,
    marginRight: 16,
  },
  settingLabel: {
    fontSize: 16,
    color: '#fff',
    fontWeight: '500',
    marginBottom: 4,
  },
  settingDescription: {
    fontSize: 13,
    color: '#9CA3AF',
  },
  intervalOptions: {
    marginTop: 8,
    gap: 8,
  },
  intervalOption: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 12,
    backgroundColor: '#374151',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#4B5563',
  },
  intervalOptionSelected: {
    borderColor: VEGAS_GOLD,
    backgroundColor: 'rgba(174, 163, 109, 0.1)',
  },
  intervalOptionText: {
    fontSize: 15,
    color: '#D1D5DB',
  },
  intervalOptionTextSelected: {
    color: VEGAS_GOLD,
    fontWeight: '600',
  },
  statsContainer: {
    marginTop: 16,
    padding: 16,
    backgroundColor: '#374151',
    borderRadius: 8,
  },
  statsTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: VEGAS_GOLD,
    marginBottom: 12,
  },
  statsGrid: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginBottom: 16,
  },
  statBox: {
    alignItems: 'center',
  },
  statNumber: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#fff',
    marginTop: 4,
  },
  statLabel: {
    fontSize: 12,
    color: '#9CA3AF',
    marginTop: 4,
  },
  recommendationBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: 'rgba(174, 163, 109, 0.1)',
    padding: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: VEGAS_GOLD,
  },
  recommendationText: {
    fontSize: 13,
    color: '#D1D5DB',
    marginLeft: 8,
    flex: 1,
    lineHeight: 18,
  },
  placeholderBox: {
    padding: 20,
    alignItems: 'center',
  },
  placeholderText: {
    fontSize: 14,
    color: '#9CA3AF',
    fontStyle: 'italic',
  },

  // Sound Settings Styles
  volumeContainer: {
    marginTop: 16,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: '#374151',
  },
  volumeHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  volumeLabel: {
    fontSize: 16,
    color: '#fff',
    fontWeight: '500',
  },
  sliderContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  volumeButton: {
    padding: 8,
    backgroundColor: '#374151',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: VEGAS_GOLD,
  },
  volumeBar: {
    flex: 1,
    height: 8,
    backgroundColor: '#374151',
    borderRadius: 4,
    overflow: 'hidden',
  },
  volumeFill: {
    height: '100%',
    backgroundColor: VEGAS_GOLD,
  },
  volumeValue: {
    fontSize: 14,
    color: VEGAS_GOLD,
    fontWeight: '600',
    minWidth: 40,
    textAlign: 'center',
  },
  soundInfoBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: 'rgba(174, 163, 109, 0.1)',
    padding: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: VEGAS_GOLD,
    marginTop: 16,
  },
  soundInfoText: {
    fontSize: 13,
    color: '#D1D5DB',
    marginLeft: 8,
    flex: 1,
    lineHeight: 18,
  },
});

export default SettingsScreen;
