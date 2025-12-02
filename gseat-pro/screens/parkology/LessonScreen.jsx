import React, {useState, useEffect} from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  Dimensions,
  Alert,
} from 'react-native';
import LinearGradient from 'react-native-linear-gradient';
import {Ionicons} from '../../utils/VectorIcons';
import {COLORS} from '../../constants/colors';
import ProgressTracker from '../../components/parkology/ProgressTracker';

const {width: screenWidth} = Dimensions.get('window');

const LessonScreen = ({navigation, route}) => {
  const {lessonId, lesson} = route.params || {};
  const [currentSection, setCurrentSection] = useState(0);
  const [completedSections, setCompletedSections] = useState(new Set());
  const [lessonData, setLessonData] = useState(null);

  useEffect(() => {
    loadLessonData();
  }, [lessonId]);

  const loadLessonData = () => {
    // Mock lesson data - in real app, fetch from Supabase
    const mockLesson = {
      id: lessonId,
      title: lesson?.title || 'The Art of the Greeting',
      description: lesson?.description || 'Learn how to make a great first impression with guests.',
      xpReward: lesson?.xpReward || 20,
      duration: lesson?.duration || '15 min',
      sections: [
        {
          id: 1,
          title: 'Introduction',
          type: 'text',
          content: 'Welcome to the School of Parkology! In this lesson, you\'ll learn the fundamental principles of greeting guests with professionalism and warmth.',
        },
        {
          id: 2,
          title: 'The Perfect Greeting',
          type: 'text',
          content: 'A perfect greeting consists of three elements:\n\n1. Eye contact and a genuine smile\n2. A warm, professional tone\n3. Immediate acknowledgment of the guest\'s presence\n\nRemember: You never get a second chance to make a first impression.',
        },
        {
          id: 3,
          title: 'Common Scenarios',
          type: 'text',
          content: 'Here are some common greeting scenarios you\'ll encounter:\n\n• Guest arriving for the first time\n• Returning guest\n• Guest in a hurry\n• Guest with special needs\n\nEach scenario requires a slightly different approach while maintaining the core principles.',
        },
        {
          id: 4,
          title: 'Practice Exercise',
          type: 'interactive',
          content: 'Now let\'s practice! Imagine a guest approaches you looking stressed and in a hurry. What would be your ideal greeting?',
        },
      ],
    };
    setLessonData(mockLesson);
  };

  const handleSectionComplete = (sectionIndex) => {
    const newCompleted = new Set(completedSections);
    newCompleted.add(sectionIndex);
    setCompletedSections(newCompleted);

    if (sectionIndex < lessonData.sections.length - 1) {
      setCurrentSection(sectionIndex + 1);
    }
  };

  const handleStartQuiz = () => {
    if (completedSections.size < lessonData.sections.length) {
      Alert.alert(
        'Complete All Sections',
        'Please complete all lesson sections before taking the quiz.',
        [{text: 'OK'}]
      );
      return;
    }

    navigation.navigate('QuizScreen', {lessonId, lesson: lessonData});
  };

  if (!lessonData) {
    return (
      <View style={styles.loadingContainer}>
        <Text style={styles.loadingText}>Loading lesson...</Text>
      </View>
    );
  }

  const progress = (completedSections.size / lessonData.sections.length) * 100;

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.contentContainer}>
      {/* Header */}
      <LinearGradient
        colors={['rgba(174, 163, 109, 0.1)', 'transparent']}
        style={styles.header}>
        <Text style={styles.title}>{lessonData.title}</Text>
        <Text style={styles.description}>{lessonData.description}</Text>

        <View style={styles.metaInfo}>
          <View style={styles.metaItem}>
            <Ionicons name="time-outline" size={16} color={COLORS.vegasGold} />
            <Text style={styles.metaText}>{lessonData.duration}</Text>
          </View>
          <View style={styles.metaItem}>
            <Ionicons name="star" size={16} color={COLORS.vegasGold} />
            <Text style={styles.metaText}>{lessonData.xpReward} XP</Text>
          </View>
        </View>
      </LinearGradient>

      {/* Progress Tracker */}
      <ProgressTracker
        currentXp={completedSections.size}
        requiredXp={lessonData.sections.length}
        style={styles.progressTracker}
      />

      {/* Lesson Sections */}
      {lessonData.sections.map((section, index) => (
        <View key={section.id} style={styles.sectionContainer}>
          <TouchableOpacity
            style={[
              styles.sectionHeader,
              currentSection === index && styles.activeSectionHeader,
              completedSections.has(index) && styles.completedSectionHeader,
            ]}
            onPress={() => setCurrentSection(index)}>
            <View style={styles.sectionTitleContainer}>
              <View style={[
                styles.sectionNumber,
                completedSections.has(index) && styles.completedSectionNumber,
              ]}>
                {completedSections.has(index) ? (
                  <Ionicons name="checkmark" size={16} color={COLORS.darkBg} />
                ) : (
                  <Text style={styles.sectionNumberText}>{index + 1}</Text>
                )}
              </View>
              <Text style={[
                styles.sectionTitle,
                currentSection === index && styles.activeSectionTitle,
              ]}>
                {section.title}
              </Text>
            </View>
            <Ionicons
              name={currentSection === index ? "chevron-up" : "chevron-down"}
              size={20}
              color={COLORS.textSecondary}
            />
          </TouchableOpacity>

          {currentSection === index && (
            <View style={styles.sectionContent}>
              <Text style={styles.contentText}>{section.content}</Text>

              {!completedSections.has(index) && (
                <TouchableOpacity
                  style={styles.completeButton}
                  onPress={() => handleSectionComplete(index)}>
                  <Text style={styles.completeButtonText}>Mark as Complete</Text>
                </TouchableOpacity>
              )}
            </View>
          )}
        </View>
      ))}

      {/* Quiz Button */}
      <TouchableOpacity
        style={[
          styles.quizButton,
          completedSections.size < lessonData.sections.length && styles.disabledButton,
        ]}
        onPress={handleStartQuiz}>
        <LinearGradient
          colors={completedSections.size >= lessonData.sections.length
            ? [COLORS.vegasGold, 'rgba(174, 163, 109, 0.8)']
            : ['rgba(100, 100, 100, 0.5)', 'rgba(100, 100, 100, 0.3)']
          }
          style={styles.quizButtonGradient}>
          <Ionicons name="play-circle" size={24} color={COLORS.darkBg} />
          <Text style={styles.quizButtonText}>Start Quiz</Text>
        </LinearGradient>
      </TouchableOpacity>
    </ScrollView>
  );
};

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
    backgroundColor: COLORS.darkBg,
  },
  loadingText: {
    color: COLORS.textSecondary,
    fontSize: 16,
  },
  header: {
    padding: 20,
    borderRadius: 16,
    marginBottom: 20,
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    color: COLORS.vegasGold,
    marginBottom: 8,
  },
  description: {
    fontSize: 16,
    color: COLORS.textSecondary,
    lineHeight: 22,
    marginBottom: 16,
  },
  metaInfo: {
    flexDirection: 'row',
    gap: 20,
  },
  metaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  metaText: {
    color: COLORS.vegasGold,
    fontSize: 14,
    fontWeight: '600',
  },
  progressTracker: {
    marginBottom: 20,
  },
  sectionContainer: {
    backgroundColor: COLORS.cardBackground,
    borderRadius: 12,
    marginBottom: 12,
    overflow: 'hidden',
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.1)',
  },
  activeSectionHeader: {
    backgroundColor: 'rgba(174, 163, 109, 0.1)',
  },
  completedSectionHeader: {
    backgroundColor: 'rgba(174, 163, 109, 0.05)',
  },
  sectionTitleContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  sectionNumber: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: 'rgba(174, 163, 109, 0.2)',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  completedSectionNumber: {
    backgroundColor: COLORS.vegasGold,
  },
  sectionNumberText: {
    color: COLORS.vegasGold,
    fontSize: 14,
    fontWeight: 'bold',
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.textPrimary,
    flex: 1,
  },
  activeSectionTitle: {
    color: COLORS.vegasGold,
  },
  sectionContent: {
    padding: 16,
  },
  contentText: {
    fontSize: 15,
    color: COLORS.textPrimary,
    lineHeight: 22,
    marginBottom: 16,
  },
  completeButton: {
    backgroundColor: 'rgba(174, 163, 109, 0.2)',
    borderRadius: 8,
    padding: 12,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(174, 163, 109, 0.3)',
  },
  completeButtonText: {
    color: COLORS.vegasGold,
    fontSize: 14,
    fontWeight: '600',
  },
  quizButton: {
    marginTop: 20,
    borderRadius: 12,
    overflow: 'hidden',
  },
  disabledButton: {
    opacity: 0.6,
  },
  quizButtonGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
    gap: 8,
  },
  quizButtonText: {
    color: COLORS.darkBg,
    fontSize: 18,
    fontWeight: 'bold',
  },
});

export default LessonScreen;
