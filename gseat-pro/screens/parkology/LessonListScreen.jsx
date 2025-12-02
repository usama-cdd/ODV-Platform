// 📂 screens/parkology/LessonListScreen.jsx
// Complete list of all Parkology lessons

import React, {useState, useEffect} from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  Dimensions,
} from 'react-native';
import LinearGradient from 'react-native-linear-gradient';
import {Ionicons, FontAwesome5} from '../../utils/VectorIcons';
import {COLORS} from '../../constants/colors';
import supabaseService from '../../services/supabase/SupabaseService';
import logger from '../../utils/logger/LoggerService.js';

const {width: screenWidth} = Dimensions.get('window');

const LessonListScreen = ({navigation}) => {
  const [loading, setLoading] = useState(true);
  const [lessons, setLessons] = useState([]);
  const [selectedTrack, setSelectedTrack] = useState('All');
  const [userLevel, setUserLevel] = useState(1); // TODO: Get from WalletService

  const tracks = ['All', 'Customer Service', 'Operations', 'Safety', 'Leadership'];

  useEffect(() => {
    loadLessons();
  }, []);

  const loadLessons = async () => {
    try {
      setLoading(true);

      // Fetch lessons from Supabase
      const {data: lessonsData, error: lessonsError} = await supabaseService.supabase
        .from('lesson_content')
        .select('*')
        .eq('content_type', 'lesson')
        .eq('published', true)
        .order('order_index', {ascending: true});

      if (lessonsError) {
        logger.error('Error fetching lessons:', lessonsError);
        setLessons(getMockLessons());
      } else if (lessonsData && lessonsData.length > 0) {
        const processedLessons = lessonsData.map(lesson => ({
          id: lesson.id,
          title: lesson.title || 'Untitled Lesson',
          description: lesson.description || '',
          track: lesson.category || 'General',
          xpReward: lesson.xp_reward || 10,
          duration: lesson.duration || '10 min',
          requiredLevel: lesson.level_required || 1,
          locked: (lesson.level_required || 1) > userLevel,
          icon: lesson.icon || 'book-outline',
          difficulty: lesson.difficulty || 'beginner',
        }));
        setLessons(processedLessons);
      } else {
        setLessons(getMockLessons());
      }
    } catch (error) {
      logger.error('Error loading lessons:', error);
      setLessons(getMockLessons());
    } finally {
      setLoading(false);
    }
  };

  const getMockLessons = () => {
    return [
      {
        id: '1',
        title: 'The Art of the Greeting',
        description: 'Learn how to make a great first impression with guests',
        track: 'Customer Service',
        xpReward: 20,
        duration: '15 min',
        requiredLevel: 1,
        locked: false,
        icon: 'hand-left-outline',
        difficulty: 'beginner',
      },
      {
        id: '2',
        title: 'Vehicle Identification Basics',
        description: 'Master the fundamentals of identifying vehicle makes and models',
        track: 'Operations',
        xpReward: 25,
        duration: '20 min',
        requiredLevel: 1,
        locked: false,
        icon: 'car-outline',
        difficulty: 'beginner',
      },
      {
        id: '3',
        title: 'Safe Parking Techniques',
        description: 'Learn proper techniques for safely parking various vehicle types',
        track: 'Safety',
        xpReward: 30,
        duration: '25 min',
        requiredLevel: 2,
        locked: userLevel < 2,
        icon: 'shield-checkmark-outline',
        difficulty: 'beginner',
      },
      {
        id: '4',
        title: 'Handling Difficult Situations',
        description: 'Navigate challenging guest interactions with professionalism',
        track: 'Customer Service',
        xpReward: 35,
        duration: '30 min',
        requiredLevel: 3,
        locked: userLevel < 3,
        icon: 'chatbubbles-outline',
        difficulty: 'intermediate',
      },
      {
        id: '5',
        title: 'Advanced Driving Skills',
        description: 'Develop expertise in handling high-performance and luxury vehicles',
        track: 'Operations',
        xpReward: 40,
        duration: '35 min',
        requiredLevel: 4,
        locked: userLevel < 4,
        icon: 'speedometer-outline',
        difficulty: 'advanced',
      },
      {
        id: '6',
        title: 'Emergency Response Protocols',
        description: 'Prepare for and respond to emergency situations effectively',
        track: 'Safety',
        xpReward: 45,
        duration: '30 min',
        requiredLevel: 5,
        locked: userLevel < 5,
        icon: 'warning-outline',
        difficulty: 'intermediate',
      },
      {
        id: '7',
        title: 'Team Leadership Fundamentals',
        description: 'Learn the basics of leading and motivating your valet team',
        track: 'Leadership',
        xpReward: 50,
        duration: '40 min',
        requiredLevel: 6,
        locked: userLevel < 6,
        icon: 'people-outline',
        difficulty: 'advanced',
      },
      {
        id: '8',
        title: 'Luxury Vehicle Care',
        description: 'Master the proper handling of exotic and luxury vehicles',
        track: 'Operations',
        xpReward: 55,
        duration: '45 min',
        requiredLevel: 7,
        locked: userLevel < 7,
        icon: 'star-outline',
        difficulty: 'advanced',
      },
    ];
  };

  const handleLessonPress = (lesson) => {
    if (lesson.locked) {
      Alert.alert(
        'Lesson Locked',
        `This lesson requires Level ${lesson.requiredLevel} to unlock.`,
        [{text: 'OK'}]
      );
      return;
    }

    navigation.navigate('LessonScreen', {lessonId: lesson.id, lesson});
  };

  const filteredLessons = selectedTrack === 'All'
    ? lessons
    : lessons.filter(lesson => lesson.track === selectedTrack);

  const getDifficultyColor = (difficulty) => {
    switch (difficulty) {
      case 'beginner':
        return '#4CAF50';
      case 'intermediate':
        return '#FF9800';
      case 'advanced':
        return '#F44336';
      default:
        return COLORS.vegasGold;
    }
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={COLORS.vegasGold} />
        <Text style={styles.loadingText}>Loading lessons...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Header */}
      <LinearGradient
        colors={['rgba(174, 163, 109, 0.2)', 'transparent']}
        style={styles.header}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => navigation.goBack()}>
          <Ionicons name="arrow-back" size={24} color={COLORS.vegasGold} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>School of Parkology</Text>
        <Text style={styles.headerSubtitle}>Complete lessons to earn XP and unlock new skills</Text>
      </LinearGradient>

      {/* Track Filter */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.trackFilterContainer}
        contentContainerStyle={styles.trackFilterContent}>
        {tracks.map(track => (
          <TouchableOpacity
            key={track}
            style={[
              styles.trackButton,
              selectedTrack === track && styles.trackButtonActive,
            ]}
            onPress={() => setSelectedTrack(track)}>
            <Text
              style={[
                styles.trackButtonText,
                selectedTrack === track && styles.trackButtonTextActive,
              ]}>
              {track}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {/* Lessons List */}
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}>
        {filteredLessons.length > 0 ? (
          filteredLessons.map((lesson, index) => (
            <TouchableOpacity
              key={lesson.id}
              style={[
                styles.lessonCard,
                lesson.locked && styles.lessonCardLocked,
              ]}
              onPress={() => handleLessonPress(lesson)}
              activeOpacity={lesson.locked ? 1 : 0.7}>
              <LinearGradient
                colors={
                  lesson.locked
                    ? ['rgba(100, 100, 100, 0.1)', 'rgba(80, 80, 80, 0.05)']
                    : ['rgba(174, 163, 109, 0.15)', 'rgba(174, 163, 109, 0.05)']
                }
                style={styles.lessonCardGradient}>
                {/* Lesson Number Badge */}
                <View style={styles.lessonNumberBadge}>
                  <Text style={styles.lessonNumberText}>{index + 1}</Text>
                </View>

                {/* Lock Icon */}
                {lesson.locked && (
                  <View style={styles.lockBadge}>
                    <Ionicons name="lock-closed" size={16} color={COLORS.textSecondary} />
                  </View>
                )}

                {/* Lesson Content */}
                <View style={styles.lessonContent}>
                  <View style={styles.lessonHeader}>
                    <Ionicons
                      name={lesson.icon}
                      size={24}
                      color={lesson.locked ? COLORS.textSecondary : COLORS.vegasGold}
                    />
                    <View style={styles.lessonTitleContainer}>
                      <Text
                        style={[
                          styles.lessonTitle,
                          lesson.locked && styles.lessonTitleLocked,
                        ]}>
                        {lesson.title}
                      </Text>
                      <Text
                        style={[
                          styles.lessonTrack,
                          lesson.locked && styles.lessonTrackLocked,
                        ]}>
                        {lesson.track}
                      </Text>
                    </View>
                  </View>

                  <Text
                    style={[
                      styles.lessonDescription,
                      lesson.locked && styles.lessonDescriptionLocked,
                    ]}>
                    {lesson.description}
                  </Text>

                  {/* Lesson Meta Info */}
                  <View style={styles.lessonMeta}>
                    <View style={styles.metaItem}>
                      <Ionicons
                        name="time-outline"
                        size={14}
                        color={lesson.locked ? COLORS.textSecondary : COLORS.vegasGold}
                      />
                      <Text
                        style={[
                          styles.metaText,
                          lesson.locked && styles.metaTextLocked,
                        ]}>
                        {lesson.duration}
                      </Text>
                    </View>

                    <View style={styles.metaItem}>
                      <Ionicons
                        name="star"
                        size={14}
                        color={lesson.locked ? COLORS.textSecondary : COLORS.vegasGold}
                      />
                      <Text
                        style={[
                          styles.metaText,
                          lesson.locked && styles.metaTextLocked,
                        ]}>
                        {lesson.xpReward} XP
                      </Text>
                    </View>

                    <View
                      style={[
                        styles.difficultyBadge,
                        {backgroundColor: `${getDifficultyColor(lesson.difficulty)}20`},
                      ]}>
                      <Text
                        style={[
                          styles.difficultyText,
                          {color: lesson.locked ? COLORS.textSecondary : getDifficultyColor(lesson.difficulty)},
                        ]}>
                        {lesson.difficulty}
                      </Text>
                    </View>

                    {lesson.locked && (
                      <View style={styles.requiredLevelBadge}>
                        <Ionicons
                          name="shield-outline"
                          size={12}
                          color={COLORS.textSecondary}
                        />
                        <Text style={styles.requiredLevelText}>
                          Level {lesson.requiredLevel}
                        </Text>
                      </View>
                    )}
                  </View>
                </View>

                {/* Start Button */}
                {!lesson.locked && (
                  <View style={styles.startButtonContainer}>
                    <Ionicons
                      name="play-circle"
                      size={28}
                      color={COLORS.vegasGold}
                    />
                  </View>
                )}
              </LinearGradient>
            </TouchableOpacity>
          ))
        ) : (
          <View style={styles.emptyContainer}>
            <Ionicons
              name="school-outline"
              size={64}
              color={COLORS.textSecondary}
            />
            <Text style={styles.emptyText}>No lessons available in this track</Text>
            <Text style={styles.emptySubtext}>Check back later for new content</Text>
          </View>
        )}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.darkBg,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: COLORS.darkBg,
  },
  loadingText: {
    color: COLORS.textSecondary,
    fontSize: 16,
    marginTop: 12,
  },
  header: {
    padding: 20,
    paddingTop: 60,
  },
  backButton: {
    marginBottom: 16,
  },
  headerTitle: {
    fontSize: 28,
    fontWeight: 'bold',
    color: COLORS.vegasGold,
    marginBottom: 8,
  },
  headerSubtitle: {
    fontSize: 16,
    color: COLORS.textSecondary,
    lineHeight: 22,
  },
  trackFilterContainer: {
    maxHeight: 60,
  },
  trackFilterContent: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 8,
  },
  trackButton: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: 'rgba(174, 163, 109, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(174, 163, 109, 0.2)',
    marginRight: 8,
  },
  trackButtonActive: {
    backgroundColor: COLORS.vegasGold,
  },
  trackButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  trackButtonTextActive: {
    color: COLORS.darkBg,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 40,
  },
  lessonCard: {
    marginBottom: 16,
    borderRadius: 16,
    overflow: 'hidden',
    elevation: 3,
    shadowColor: '#000',
    shadowOffset: {width: 0, height: 2},
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
  },
  lessonCardLocked: {
    opacity: 0.6,
  },
  lessonCardGradient: {
    padding: 16,
    minHeight: 140,
  },
  lessonNumberBadge: {
    position: 'absolute',
    top: 12,
    right: 12,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(174, 163, 109, 0.2)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  lessonNumberText: {
    fontSize: 14,
    fontWeight: 'bold',
    color: COLORS.vegasGold,
  },
  lockBadge: {
    position: 'absolute',
    top: 12,
    right: 52,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(100, 100, 100, 0.3)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  lessonContent: {
    flex: 1,
  },
  lessonHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 12,
    gap: 12,
  },
  lessonTitleContainer: {
    flex: 1,
  },
  lessonTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: COLORS.textPrimary,
    marginBottom: 4,
  },
  lessonTitleLocked: {
    color: COLORS.textSecondary,
  },
  lessonTrack: {
    fontSize: 12,
    color: COLORS.vegasGold,
    fontWeight: '600',
  },
  lessonTrackLocked: {
    color: COLORS.textSecondary,
  },
  lessonDescription: {
    fontSize: 14,
    color: COLORS.textSecondary,
    lineHeight: 20,
    marginBottom: 12,
  },
  lessonDescriptionLocked: {
    color: COLORS.textSecondary,
    opacity: 0.7,
  },
  lessonMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flexWrap: 'wrap',
  },
  metaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  metaText: {
    fontSize: 12,
    color: COLORS.vegasGold,
    fontWeight: '600',
  },
  metaTextLocked: {
    color: COLORS.textSecondary,
  },
  difficultyBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  difficultyText: {
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
  },
  requiredLevelBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    backgroundColor: 'rgba(100, 100, 100, 0.3)',
  },
  requiredLevelText: {
    fontSize: 11,
    color: COLORS.textSecondary,
    fontWeight: '600',
  },
  startButtonContainer: {
    position: 'absolute',
    bottom: 16,
    right: 16,
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingTop: 80,
  },
  emptyText: {
    fontSize: 18,
    fontWeight: '600',
    color: COLORS.textSecondary,
    marginTop: 16,
    textAlign: 'center',
  },
  emptySubtext: {
    fontSize: 14,
    color: COLORS.textSecondary,
    marginTop: 8,
    textAlign: 'center',
  },
});

export default LessonListScreen;

