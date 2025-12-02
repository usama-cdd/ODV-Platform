// Migrated from Firebase to pure Supabase
// 📂 Save this file into: /valet-pro/screens/parkology/ParkologyDashboard.jsx

import React, {useState, useEffect, useRef} from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  FlatList,
  ActivityIndicator,
  Alert,
  RefreshControl,
  Animated,
  Dimensions,
  Platform,
} from 'react-native';
import LinearGradient from 'react-native-linear-gradient';
import {COLORS} from '../../constants/colors';
import {Ionicons, FontAwesome5} from '../../utils/VectorIcons';
import BadgeItem from '../../components/common/BadgeItem';
import LevelProgressBar from '../../components/common/LevelProgressBar';
import WalletService from '../../services/WalletService';
import BadgeService from '../../services/BadgeService';
import XpService from '../../services/XpService';
import supabaseService from '../../services/supabase/SupabaseService';
import logger from '../../utils/logger/LoggerService.js';

const {width: screenWidth} = Dimensions.get('window');

/**
 * ParkologyDashboard
 * Dashboard for the School of Parkology Training Center
 */
const ParkologyDashboard = ({navigation}) => {
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [walletData, setWalletData] = useState(null);
  const [badges, setBadges] = useState([]);
  const [lessons, setLessons] = useState([]);
  const [challenges, setChallenges] = useState([]);
  const [achievements, setAchievements] = useState([]);
  const [error, setError] = useState(null);
  const [selectedTrack, setSelectedTrack] = useState('All');
  const [currentQuote, setCurrentQuote] = useState(null);
  const [streakData, setStreakData] = useState({current: 0, best: 0});
  const [wisdomQuotes, setWisdomQuotes] = useState([]);

  // Animation refs
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(50)).current;
  const scaleAnim = useRef(new Animated.Value(0.9)).current;

  // Load dashboard data
  useEffect(() => {
    loadDashboardData();
    startEntranceAnimation();
  }, []);

  // Entrance animation
  const startEntranceAnimation = () => {
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 800,
        useNativeDriver: true,
      }),
      Animated.timing(slideAnim, {
        toValue: 0,
        duration: 600,
        useNativeDriver: true,
      }),
      Animated.timing(scaleAnim, {
        toValue: 1,
        duration: 500,
        useNativeDriver: true,
      }),
    ]).start();
  };

  // Load dashboard data from services
  const loadDashboardData = async () => {
    try {
      setLoading(true);
      setError(null);

      // Add timeout to prevent hanging
      const timeout = new Promise((_, reject) =>
        setTimeout(() => reject(new Error('Loading timeout')), 10000),
      );

      // Get wallet data for XP and level with timeout
      try {
        const wallet = await Promise.race([
          WalletService.getWalletData(),
          timeout,
        ]);
        setWalletData(wallet);
      } catch (walletError) {
        logger.error('Error loading wallet data:', walletError);
        // Set fallback wallet data
        setWalletData({
          totalXp: 0,
          level: 1,
          currentLevelXp: 0,
          nextLevelXp: 100,
        });
      }

      // Get badges with timeout
      try {
        const badgeData = await Promise.race([
          BadgeService.getValetBadges(),
          timeout,
        ]);
        setBadges(badgeData);
      } catch (badgeError) {
        logger.error('Error loading badges:', badgeError);
        setBadges([]);
      }

      // Get lessons from Supabase lesson_content table
      try {
        const {data: lessonsData, error: lessonsError} = await Promise.race([
          supabaseService.supabase
            .from('lesson_content')
            .select('*')
            .eq('published', true)
            .eq('content_type', 'lesson')
            .order('lesson_number')
            .limit(50),
          timeout,
        ]);

        if (lessonsError) {
          throw lessonsError;
        }

        const processedLessons = lessonsData?.map(lesson => ({
          id: lesson.id,
          title: lesson.title,
          description: lesson.description || lesson.content?.substring(0, 100) + '...' || 'No description',
          track: mapCategoryToTrack(lesson.category),
          xpReward: lesson.xp_reward || 50,
          duration: lesson.estimated_duration ? `${lesson.estimated_duration} min` : '15 min',
          requiredLevel: lesson.required_level || 1,
          locked: (lesson.required_level || 1) > (walletData?.level || 1),
          completed: false, // TODO: Get from valet_lesson_progress table
        })) || [];

        setLessons(processedLessons.length > 0 ? processedLessons : getMockLessons());
      } catch (lessonError) {
        logger.error('Error fetching lessons from Supabase:', lessonError);
        // Fallback to mock data if Supabase fetch fails
        setLessons(getMockLessons());
      }

      // Get challenges (mock data for now)
      setChallenges(getMockChallenges());

      // Get achievements (mock data for now)
      setAchievements(getMockAchievements());

      // Get streak data
      try {
        const streakInfo = await getStreakData();
        setStreakData(streakInfo);
      } catch (streakError) {
        logger.error('Error loading streak data:', streakError);
        setStreakData({current: 0, best: 0});
      }

      // Get wisdom quotes from database
      try {
        const {data: quotesData, error: quotesError} = await Promise.race([
          supabaseService.supabase
            .from('lesson_content')
            .select('id, title, content, description')
            .eq('content_type', 'wisdom')
            .eq('source', 'book_of_valet')
            .eq('published', true),
          timeout,
        ]);

        if (quotesError) {
          logger.error('Error fetching wisdom quotes:', quotesError);
          setWisdomQuotes(getFallbackQuotes());
        } else if (quotesData && quotesData.length > 0) {
          const processedQuotes = quotesData.map(q => ({
            id: q.id,
            text: q.content || q.description || q.title,
          }));
          setWisdomQuotes(processedQuotes);
          setCurrentQuote(processedQuotes[Math.floor(Math.random() * processedQuotes.length)]);
        } else {
          setWisdomQuotes(getFallbackQuotes());
          setCurrentQuote(getFallbackQuotes()[0]);
        }
      } catch (quoteError) {
        logger.error('Error loading wisdom quotes:', quoteError);
        setWisdomQuotes(getFallbackQuotes());
        setCurrentQuote(getFallbackQuotes()[0]);
      }

      // Get streak data
      try {
        const streakInfo = await getStreakData();
        setStreakData(streakInfo);
      } catch (streakError) {
        logger.error('Error loading streak data:', streakError);
        setStreakData({current: 0, best: 0});
      }
    } catch (err) {
      logger.error('Error loading dashboard data:', err);
      setError('Failed to load dashboard data. Please try again.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  // Handle refresh
  const handleRefresh = () => {
    setRefreshing(true);
    loadDashboardData();
  };

  // Handle badge press
  const handleBadgePress = badge => {
    Alert.alert(badge.name, badge.description || 'No description available', [
      {text: 'OK'},
    ]);
  };

  // Handle lesson press
  const handleLessonPress = lesson => {
    if (lesson.locked) {
      Alert.alert(
        'Lesson Locked',
        `This lesson requires Level ${lesson.requiredLevel} to unlock.`,
        [{text: 'OK'}],
      );
      return;
    }

    // Show confirmation to start lesson
    Alert.alert(
      'Start Lesson',
      `Are you ready to start "${lesson.title}"? You'll earn ${lesson.xpReward} XP upon completion.`,
      [
        {text: 'Cancel', style: 'cancel'},
        {
          text: 'Start Lesson',
          onPress: () => {
            // Navigate to lesson screen
            navigation.navigate('LessonDetail', {
              lessonId: lesson.id,
              onComplete: () => handleLessonComplete(lesson),
            });
          },
        },
      ],
    );
  };

  // Handle lesson completion with celebration animation
  const handleLessonComplete = async lesson => {
    try {
      // Grant XP for completing the lesson
      await XpService.grantXp(
        lesson.xpReward,
        `Completed lesson: ${lesson.title}`,
      );

      // Update streak data
      const newStreakData = await updateStreakData();
      setStreakData(newStreakData);

      // Check if a badge should be granted
      if (lesson.badgeId) {
        await BadgeService.grantBadge(lesson.badgeId);

        // Show animated badge celebration
        showBadgeCelebration(lesson.badgeName || 'New Badge');
      } else {
        // Show XP earned celebration
        showXpCelebration(lesson.xpReward);
      }

      // Refresh dashboard data
      loadDashboardData();
    } catch (error) {
      logger.error('Error handling lesson completion:', error);
      Alert.alert('Error', 'There was a problem updating your progress.');
    }
  };

  // Show badge celebration animation
  const showBadgeCelebration = (badgeName) => {
    Alert.alert(
      '🎉 Badge Earned!',
      `Congratulations! You've earned the "${badgeName}" badge!`,
      [{text: 'Awesome!', style: 'default'}],
      {cancelable: false}
    );
  };

  // Show XP celebration
  const showXpCelebration = (xpAmount) => {
    Alert.alert(
      '⭐ Lesson Completed!',
      `Great job! You've earned ${xpAmount} XP!`,
      [{text: 'Continue Learning!', style: 'default'}],
    );
  };

  // Handle challenge press
  const handleChallengePress = challenge => {
    // Navigate to challenge screen
    navigation.navigate('ChallengeDetail', {challengeId: challenge.id});
  };

  // Handle achievement press
  const handleAchievementPress = achievement => {
    Alert.alert(
      achievement.name,
      achievement.description || 'No description available',
      [{text: 'OK'}],
    );
  };

  // Render loading state
  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={COLORS.vegasGold} />
        <Text style={styles.loadingText}>Loading Parkology Dashboard...</Text>
        <TouchableOpacity
          style={styles.skipLoadingButton}
          onPress={() => {
            logger.debug('🔄 User manually skipped Parkology loading');
            setLoading(false);
            // Set fallback data
            setWalletData({
              totalXp: 0,
              level: 1,
              currentLevelXp: 0,
              nextLevelXp: 100,
            });
            setBadges([]);
            setLessons(getMockLessons());
            setChallenges(getMockChallenges());
            setAchievements(getMockAchievements());
          }}>
          <Text style={styles.skipLoadingText}>Skip & Continue</Text>
        </TouchableOpacity>
      </View>
    );
  }

  // Render error state
  if (error) {
    return (
      <View style={styles.errorContainer}>
        <Ionicons
          name="alert-circle-outline"
          size={48}
          color={COLORS.vegasGold}
        />
        <Text style={styles.errorText}>{error}</Text>
        <TouchableOpacity
          style={styles.retryButton}
          onPress={loadDashboardData}>
          <Text style={styles.retryButtonText}>Retry</Text>
        </TouchableOpacity>
      </View>
    );
  }

  // Get filtered lessons based on selected track
  const filteredLessons = lessons
    .filter(lesson => selectedTrack === 'All' || lesson.track === selectedTrack)
    .slice(0, selectedTrack === 'All' ? 3 : 6);

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.contentContainer}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={handleRefresh}
          colors={[COLORS.vegasGold]}
          tintColor={COLORS.vegasGold}
        />
      }>
      {/* Animated Header with Gradient */}
      <Animated.View
        style={[
          styles.header,
          {
            opacity: fadeAnim,
            transform: [{translateY: slideAnim}]
          }
        ]}>
        <LinearGradient
          colors={['rgba(174, 163, 109, 0.1)', 'transparent']}
          style={styles.headerGradient}>
          <Text style={styles.title}>School of Parkology</Text>
          <Text style={styles.subtitle}>Training Center</Text>

          {/* Streak Counter */}
          <Animated.View style={[styles.streakContainer, {transform: [{scale: scaleAnim}]}]}>
            <View style={styles.streakBadge}>
              <Ionicons name="flame" size={20} color={COLORS.vegasGold} />
              <Text style={styles.streakText}>{streakData.current} day streak</Text>
            </View>
            {streakData.best > streakData.current && (
              <Text style={styles.bestStreakText}>Best: {streakData.best} days</Text>
            )}
          </Animated.View>
        </LinearGradient>
      </Animated.View>

      {/* Motivational Quote */}
      {currentQuote && (
        <View style={styles.quoteContainer}>
          <Text style={styles.quoteText}>"{currentQuote.text}"</Text>
          <Text style={styles.quoteAuthor}>- The Book of Valet</Text>
        </View>
      )}

      {/* XP Level Progress */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Your Progress</Text>
        {walletData && (
          <LevelProgressBar
            currentXp={walletData.totalXp || 0}
            currentLevel={walletData.level || 1}
            showDetails={true}
          />
        )}
      </View>

      {/* Unlocked Badges */}
      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Unlocked Badges</Text>
          <TouchableOpacity
            style={styles.viewAllButton}
            onPress={() => navigation.navigate('BadgeExplorer')}>
            <Text style={styles.viewAllText}>View All</Text>
          </TouchableOpacity>
        </View>

        {badges.length > 0 ? (
          <View style={styles.badgesContainer}>
            {badges.slice(0, 4).map(badge => (
              <BadgeItem
                key={badge.id}
                badge={badge}
                onPress={handleBadgePress}
              />
            ))}
          </View>
        ) : (
          <View style={styles.emptyContainer}>
            <Text style={styles.emptyText}>No badges unlocked yet</Text>
          </View>
        )}
      </View>

      {/* Lessons by Track */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Lessons by Track</Text>

        {/* Track Selector */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.trackSelectorContainer}>
          {[
            'All',
            'Hospitality',
            'Parking Technique',
            'Damage Prevention',
            'Guest Interaction',
          ].map(track => (
            <TouchableOpacity
              key={track}
              style={[
                styles.trackButton,
                selectedTrack === track && styles.selectedTrackButton,
              ]}
              onPress={() => setSelectedTrack(track)}>
              <Text
                style={[
                  styles.trackButtonText,
                  selectedTrack === track && styles.selectedTrackText,
                ]}>
                {track}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        {/* Filtered Lessons */}
        {filteredLessons.length > 0 ? (
          filteredLessons.map(lesson => (
            <TouchableOpacity
              key={lesson.id}
              style={[styles.lessonCard, lesson.locked && styles.lockedCard]}
              onPress={() => handleLessonPress(lesson)}>
              <View
                style={[
                  styles.lessonTrackBadge,
                  {backgroundColor: getTrackColor(lesson.track)},
                ]}>
                <Text style={styles.lessonTrackText}>{lesson.track}</Text>
              </View>

              <View style={styles.lessonContent}>
                <Text style={styles.lessonTitle}>{lesson.title}</Text>
                <Text style={styles.lessonDescription}>
                  {lesson.description}
                </Text>

                <View style={styles.lessonFooter}>
                  <View style={styles.lessonXpContainer}>
                    <Ionicons name="star" size={14} color={COLORS.vegasGold} />
                    <Text style={styles.lessonXpText}>
                      {lesson.xpReward} XP
                    </Text>
                  </View>

                  {lesson.locked ? (
                    <View style={styles.lockedContainer}>
                      <Ionicons
                        name="lock-closed"
                        size={14}
                        color={COLORS.textSecondary}
                      />
                      <Text style={styles.lockedText}>
                        Level {lesson.requiredLevel}
                      </Text>
                    </View>
                  ) : (
                    <View style={styles.durationContainer}>
                      <Ionicons
                        name="time-outline"
                        size={14}
                        color={COLORS.textSecondary}
                      />
                      <Text style={styles.durationText}>{lesson.duration}</Text>
                    </View>
                  )}
                </View>
              </View>
            </TouchableOpacity>
          ))
        ) : (
          <View style={styles.emptyContainer}>
            <Text style={styles.emptyText}>
              No lessons available for this track
            </Text>
          </View>
        )}

        <TouchableOpacity
          style={styles.viewAllLessonsButton}
          onPress={() => navigation.navigate('LessonList')}>
          <Text style={styles.viewAllLessonsText}>View All Lessons</Text>
        </TouchableOpacity>
      </View>

      {/* Active Challenges */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Active Challenges</Text>

        {challenges.length > 0 ? (
          challenges.map(challenge => (
            <TouchableOpacity
              key={challenge.id}
              style={styles.challengeCard}
              onPress={() => handleChallengePress(challenge)}>
              <View style={styles.challengeHeader}>
                <View style={styles.challengeTitleContainer}>
                  <FontAwesome5
                    name={challenge.icon}
                    size={18}
                    color={COLORS.vegasGold}
                  />
                  <Text style={styles.challengeTitle}>{challenge.name}</Text>
                </View>
                <View style={styles.challengeRewardContainer}>
                  <Ionicons name="star" size={14} color={COLORS.vegasGold} />
                  <Text style={styles.challengeRewardText}>
                    {challenge.xpReward} XP
                  </Text>
                </View>
              </View>

              <Text style={styles.challengeDescription}>
                {challenge.description}
              </Text>

              <View style={styles.challengeProgressContainer}>
                <View style={styles.challengeProgressBar}>
                  <View
                    style={[
                      styles.challengeProgress,
                      {
                        width: `${
                          (challenge.progress / challenge.target) * 100
                        }%`,
                      },
                    ]}
                  />
                </View>
                <Text style={styles.challengeProgressText}>
                  {challenge.progress} / {challenge.target} {challenge.unit}
                </Text>
              </View>
            </TouchableOpacity>
          ))
        ) : (
          <View style={styles.emptyContainer}>
            <Text style={styles.emptyText}>No active challenges</Text>
          </View>
        )}
      </View>

      {/* Achievements */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Recent Achievements</Text>

        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          {achievements.length > 0 ? (
            achievements.map(achievement => (
              <TouchableOpacity
                key={achievement.id}
                style={styles.achievementCard}
                onPress={() => handleAchievementPress(achievement)}>
                <View style={styles.achievementIconContainer}>
                  <FontAwesome5
                    name={achievement.icon}
                    size={24}
                    color={
                      achievement.unlocked
                        ? COLORS.vegasGold
                        : COLORS.textSecondary
                    }
                  />
                </View>
                <Text
                  style={[
                    styles.achievementName,
                    !achievement.unlocked && styles.achievementLocked,
                  ]}>
                  {achievement.name}
                </Text>
                {!achievement.unlocked && (
                  <View style={styles.achievementLockContainer}>
                    <Ionicons
                      name="lock-closed"
                      size={12}
                      color={COLORS.textSecondary}
                    />
                  </View>
                )}
              </TouchableOpacity>
            ))
          ) : (
            <View style={styles.emptyContainer}>
              <Text style={styles.emptyText}>No achievements yet</Text>
            </View>
          )}
        </ScrollView>
      </View>
    </ScrollView>
  );
};

// Helper function to map database categories to UI tracks
const mapCategoryToTrack = category => {
  const categoryMap = {
    'parkology-fundamentals': 'Hospitality',
    'safety-certified': 'Damage Prevention',
    'gold-docs': 'Parking Technique',
    'fundamentals': 'Hospitality',
    'operations': 'Parking Technique',
    'communication': 'Guest Interaction',
    'safety': 'Damage Prevention',
    'vehicle-handling': 'Parking Technique',
  };
  return categoryMap[category] || 'Hospitality';
};

// Helper function to get track color
const getTrackColor = track => {
  const trackColors = {
    Hospitality: '#E74C3C',
    'Parking Technique': '#3498DB',
    'Damage Prevention': '#F39C12',
    'Guest Interaction': '#27AE60',
  };
  return trackColors[track] || COLORS.vegasGold;
};

// Helper function to get streak data
const getStreakData = async () => {
  try {
    // TODO: Implement real streak tracking with Supabase
    // For now, return mock data
    return {
      current: Math.floor(Math.random() * 15) + 1,
      best: Math.floor(Math.random() * 30) + 15,
    };
  } catch (error) {
    logger.error('Error getting streak data:', error);
    return {current: 0, best: 0};
  }
};

// Helper function to update streak data
const updateStreakData = async () => {
  try {
    // TODO: Implement real streak update logic
    // For now, increment current streak
    return {
      current: Math.floor(Math.random() * 15) + 1,
      best: Math.floor(Math.random() * 30) + 15,
    };
  } catch (error) {
    logger.error('Error updating streak data:', error);
    return {current: 0, best: 0};
  }
};

// Fallback quotes if database fetch fails
// These are stored in the database as lesson_content where content_type = 'wisdom'
const getFallbackQuotes = () => [
  {text: 'The perfect valet is invisible until needed, then indispensable.'},
  {text: "A vehicle is not just metal and wheels, but a guest's chariot of trust."},
  {text: 'The three pillars: Courtesy, Efficiency, and Attention to Detail.'},
  {text: 'The guest remembers not what you said, but how you made them feel.'},
  {text: 'Excellence is not an act, but a habit formed through consistent practice.'},
  {text: 'The true measure of a valet is how they handle pressure with grace.'},
  {text: 'Anticipate needs before they arise; that is the mark of a master valet.'},
  {text: 'Treat every vehicle as if it were your own, but drive it better.'},
  {text: 'The path to valet wisdom begins with humility and ends with excellence.'},
  {text: 'In the dance of keys and cars, timing is everything.'},
  {text: 'Speed through stillness - the fastest valet moves with calm precision.'},
  {text: 'Sacred trust - every key handed to you carries the weight of someone\'s day.'},
  {text: 'Flow state - when parking becomes meditation, excellence becomes effortless.'},
  {text: 'Teamwork symphony - the lot flows when every valet plays their part.'},
  {text: 'The guest mirror - they reflect the energy you project.'},
  {text: 'The last impression matters as much as the first.'},
  {text: 'The space between cars, between moments - that\'s where mastery lives.'},
  {text: 'Anticipation over reaction - the master parkologist sees three cars ahead.'},
];

// Mock data for lessons
const getMockLessons = () => [
  {
    id: '1',
    title: 'The Art of the Greeting',
    description: 'Learn how to make a great first impression with guests.',
    track: 'Hospitality',
    xpReward: 20,
    duration: '15 min',
    locked: false,
    requiredLevel: 1,
    completed: false,
  },
  {
    id: '2',
    title: 'Perfect Parallel Parking',
    description:
      'Master the technique of efficient parallel parking in tight spaces.',
    track: 'Parking Technique',
    xpReward: 30,
    duration: '25 min',
    locked: false,
    requiredLevel: 1,
    completed: false,
  },
  {
    id: '3',
    title: 'Vehicle Inspection Mastery',
    description: 'Learn to identify and document pre-existing damage.',
    track: 'Damage Prevention',
    xpReward: 25,
    duration: '20 min',
    locked: true,
    requiredLevel: 2,
    completed: false,
  },
  {
    id: '4',
    title: 'Handling Difficult Situations',
    description: 'Strategies for managing challenging guest interactions.',
    track: 'Guest Interaction',
    xpReward: 35,
    duration: '30 min',
    locked: true,
    requiredLevel: 3,
    completed: false,
  },
];

// Mock data for challenges
const getMockChallenges = () => [
  {
    id: '1',
    name: 'Parking Perfectionist',
    description: 'Park 50 vehicles without any reported issues.',
    icon: 'car',
    xpReward: 100,
    progress: 32,
    target: 50,
    unit: 'vehicles',
    expiresAt: new Date('2025-05-15'),
  },
  {
    id: '2',
    name: 'Speed Demon',
    description: 'Retrieve 20 vehicles in under 3 minutes each.',
    icon: 'tachometer-alt',
    xpReward: 75,
    progress: 8,
    target: 20,
    unit: 'retrievals',
    expiresAt: new Date('2025-05-10'),
  },
];

// Mock data for achievements
const getMockAchievements = () => [
  {
    id: '1',
    name: 'First Pull',
    description: 'Successfully parked your first vehicle.',
    icon: 'trophy',
    unlocked: true,
    unlockedAt: new Date('2025-04-15'),
  },
  {
    id: '2',
    name: 'Shift Warrior',
    description: 'Completed 10 consecutive shifts without any issues.',
    icon: 'shield-alt',
    unlocked: true,
    unlockedAt: new Date('2025-04-20'),
  },
  {
    id: '3',
    name: 'Rookie of the Month',
    description:
      'Earned the highest customer satisfaction rating in your first month.',
    icon: 'award',
    unlocked: false,
  },
  {
    id: '4',
    name: 'Parking Prodigy',
    description: 'Parked 100 vehicles without a single complaint.',
    icon: 'star',
    unlocked: false,
  },
  {
    id: '5',
    name: 'Tip Champion',
    description: 'Received tips from 50 different customers.',
    icon: 'money-bill-wave',
    unlocked: false,
  },
];

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.darkBg,
  },
  contentContainer: {
    padding: 16,
    paddingBottom: 40,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    marginTop: 12,
    fontSize: 14,
    color: COLORS.textSecondary,
  },
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  errorText: {
    marginTop: 12,
    fontSize: 14,
    color: COLORS.textSecondary,
    textAlign: 'center',
    marginBottom: 20,
  },
  retryButton: {
    backgroundColor: COLORS.vegasGold,
    paddingVertical: 10,
    paddingHorizontal: 20,
    borderRadius: 8,
  },
  retryButtonText: {
    color: COLORS.darkBg,
    fontWeight: 'bold',
  },
  header: {
    alignItems: 'center',
    marginBottom: 24,
    borderRadius: 16,
    overflow: 'hidden',
  },
  headerGradient: {
    padding: 24,
    alignItems: 'center',
    width: '100%',
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    color: COLORS.vegasGold,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 16,
    color: COLORS.textSecondary,
    marginTop: 4,
    textAlign: 'center',
  },
  streakContainer: {
    marginTop: 16,
    alignItems: 'center',
  },
  streakBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(174, 163, 109, 0.15)',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(174, 163, 109, 0.3)',
  },
  streakText: {
    color: COLORS.vegasGold,
    fontSize: 14,
    fontWeight: '600',
    marginLeft: 6,
  },
  bestStreakText: {
    color: COLORS.textSecondary,
    fontSize: 12,
    marginTop: 4,
  },
  quoteContainer: {
    backgroundColor: 'rgba(174, 163, 109, 0.1)',
    borderLeftWidth: 3,
    borderLeftColor: COLORS.vegasGold,
    padding: 16,
    marginBottom: 24,
    borderRadius: 8,
  },
  quoteText: {
    fontSize: 15,
    fontStyle: 'italic',
    color: COLORS.textPrimary,
    lineHeight: 22,
    marginBottom: 8,
  },
  quoteAuthor: {
    fontSize: 12,
    color: COLORS.vegasGold,
    fontWeight: '600',
    textAlign: 'right',
  },
  section: {
    marginBottom: 24,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  trackSelectorContainer: {
    flexDirection: 'row',
    marginBottom: 16,
  },
  trackButton: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    marginRight: 8,
    borderRadius: 20,
    backgroundColor: 'rgba(174, 163, 109, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(174, 163, 109, 0.3)',
  },
  selectedTrackButton: {
    backgroundColor: COLORS.vegasGold,
    borderColor: COLORS.vegasGold,
  },
  trackButtonText: {
    fontSize: 13,
    color: COLORS.textSecondary,
    fontWeight: '500',
  },
  selectedTrackText: {
    color: COLORS.darkBg,
    fontWeight: '700',
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: COLORS.vegasGold,
    marginBottom: 16,
  },
  viewAllButton: {
    padding: 4,
  },
  viewAllText: {
    color: COLORS.textSecondary,
    fontSize: 14,
  },
  badgesContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  emptyContainer: {
    padding: 20,
    backgroundColor: COLORS.cardBackground,
    borderRadius: 8,
    alignItems: 'center',
  },
  emptyText: {
    color: COLORS.textSecondary,
    fontSize: 14,
  },
  lessonCard: {
    backgroundColor: COLORS.cardBackground,
    borderRadius: 12,
    marginBottom: 12,
    overflow: 'hidden',
  },
  lockedCard: {
    opacity: 0.7,
  },
  lessonTrackBadge: {
    position: 'absolute',
    top: 12,
    right: 12,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 4,
  },
  lessonTrackText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: 'bold',
  },
  lessonContent: {
    padding: 16,
  },
  lessonTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: COLORS.textPrimary,
    marginBottom: 8,
    marginRight: 80, // Make room for the track badge
  },
  lessonDescription: {
    fontSize: 14,
    color: COLORS.textSecondary,
    marginBottom: 12,
  },
  lessonFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  lessonXpContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  lessonXpText: {
    color: COLORS.vegasGold,
    fontSize: 12,
    fontWeight: 'bold',
    marginLeft: 4,
  },
  durationContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  durationText: {
    color: COLORS.textSecondary,
    fontSize: 12,
    marginLeft: 4,
  },
  lockedContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  lockedText: {
    color: COLORS.textSecondary,
    fontSize: 12,
    marginLeft: 4,
  },
  viewAllLessonsButton: {
    backgroundColor: COLORS.vegasGold,
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: 'center',
    marginTop: 8,
  },
  viewAllLessonsText: {
    color: COLORS.darkBg,
    fontWeight: 'bold',
    fontSize: 14,
  },
  challengeCard: {
    backgroundColor: COLORS.cardBackground,
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
  },
  challengeHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  challengeTitleContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  challengeTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: COLORS.textPrimary,
    marginLeft: 8,
  },
  challengeRewardContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(174, 163, 109, 0.1)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 4,
  },
  challengeRewardText: {
    color: COLORS.vegasGold,
    fontSize: 12,
    fontWeight: 'bold',
    marginLeft: 4,
  },
  challengeDescription: {
    fontSize: 14,
    color: COLORS.textSecondary,
    marginBottom: 12,
  },
  challengeProgressContainer: {
    marginTop: 8,
  },
  challengeProgressBar: {
    height: 8,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    borderRadius: 4,
    overflow: 'hidden',
    marginBottom: 4,
  },
  challengeProgress: {
    height: '100%',
    backgroundColor: COLORS.vegasGold,
    borderRadius: 4,
  },
  challengeProgressText: {
    color: COLORS.textSecondary,
    fontSize: 12,
    textAlign: 'right',
  },
  achievementCard: {
    backgroundColor: COLORS.cardBackground,
    borderRadius: 12,
    padding: 16,
    marginRight: 12,
    width: 100,
    alignItems: 'center',
    position: 'relative',
  },
  achievementIconContainer: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: 'rgba(174, 163, 109, 0.15)',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8,
  },
  achievementName: {
    fontSize: 12,
    fontWeight: 'bold',
    color: COLORS.textPrimary,
    textAlign: 'center',
  },
  achievementLocked: {
    color: COLORS.textSecondary,
  },
  achievementLockContainer: {
    position: 'absolute',
    top: 8,
    right: 8,
  },
  skipLoadingButton: {
    backgroundColor: 'rgba(174, 163, 109, 0.2)',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: COLORS.vegasGold,
    marginTop: 20,
  },
  skipLoadingText: {
    color: COLORS.vegasGold,
    fontSize: 16,
    fontWeight: '600',
    textAlign: 'center',
  },
});

export default ParkologyDashboard;
