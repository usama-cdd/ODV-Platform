import React, {useState, useEffect} from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  Alert,
  Animated,
} from 'react-native';
import LinearGradient from 'react-native-linear-gradient';
import {Ionicons} from '../../utils/VectorIcons';
import {COLORS} from '../../constants/colors';
import QuizQuestion from '../../components/parkology/QuizQuestion';

const QuizScreen = ({navigation, route}) => {
  const {lessonId, lesson} = route.params || {};
  const [currentQuestion, setCurrentQuestion] = useState(0);
  const [answers, setAnswers] = useState({});
  const [quizData, setQuizData] = useState(null);
  const [showResults, setShowResults] = useState(false);
  const [score, setScore] = useState(0);
  const [timeLeft, setTimeLeft] = useState(300); // 5 minutes
  const progressAnim = new Animated.Value(0);

  useEffect(() => {
    loadQuizData();
    startTimer();
  }, []);

  useEffect(() => {
    if (quizData) {
      const progress = ((currentQuestion + 1) / quizData.questions.length) * 100;
      Animated.timing(progressAnim, {
        toValue: progress,
        duration: 300,
        useNativeDriver: false,
      }).start();
    }
  }, [currentQuestion, quizData]);

  const loadQuizData = () => {
    // Mock quiz data - in real app, fetch from Supabase based on lesson
    const mockQuiz = {
      id: lessonId,
      title: `${lesson?.title || 'Lesson'} Quiz`,
      passingScore: 80,
      timeLimit: 300, // 5 minutes
      questions: [
        {
          id: 1,
          question: 'What are the three key elements of a perfect greeting?',
          options: [
            'Eye contact, smile, and acknowledgment',
            'Handshake, business card, and introduction',
            'Uniform, badge, and clipboard',
            'Speed, efficiency, and silence'
          ],
          correctAnswer: 0,
          explanation: 'A perfect greeting consists of eye contact with a genuine smile, a warm professional tone, and immediate acknowledgment of the guest\'s presence.',
        },
        {
          id: 2,
          question: 'When greeting a guest who appears to be in a hurry, you should:',
          options: [
            'Take your time to be thorough',
            'Acknowledge them quickly and efficiently',
            'Ignore them until they slow down',
            'Ask them to wait while you finish other tasks'
          ],
          correctAnswer: 1,
          explanation: 'When a guest is in a hurry, acknowledge them immediately and work efficiently while maintaining professionalism.',
        },
        {
          id: 3,
          question: 'The most important aspect of customer service is:',
          options: [
            'Following company procedures exactly',
            'Making the guest feel valued and welcome',
            'Processing requests as quickly as possible',
            'Maintaining a professional distance'
          ],
          correctAnswer: 1,
          explanation: 'While all aspects are important, making the guest feel valued and welcome is the foundation of excellent customer service.',
        },
      ],
    };
    setQuizData(mockQuiz);
  };

  const startTimer = () => {
    const timer = setInterval(() => {
      setTimeLeft(prev => {
        if (prev <= 1) {
          clearInterval(timer);
          handleSubmitQuiz();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
  };

  const handleAnswerSelect = (answer) => {
    const questionIndex = quizData.questions[currentQuestion].options.indexOf(answer);
    setAnswers(prev => ({
      ...prev,
      [currentQuestion]: questionIndex,
    }));
  };

  const handleNextQuestion = () => {
    if (currentQuestion < quizData.questions.length - 1) {
      setCurrentQuestion(prev => prev + 1);
    } else {
      handleSubmitQuiz();
    }
  };

  const handlePreviousQuestion = () => {
    if (currentQuestion > 0) {
      setCurrentQuestion(prev => prev - 1);
    }
  };

  const handleSubmitQuiz = () => {
    // Calculate score
    let correctAnswers = 0;
    quizData.questions.forEach((question, index) => {
      if (answers[index] === question.correctAnswer) {
        correctAnswers++;
      }
    });

    const finalScore = Math.round((correctAnswers / quizData.questions.length) * 100);
    setScore(finalScore);
    setShowResults(true);
  };

  const handleRetakeQuiz = () => {
    setCurrentQuestion(0);
    setAnswers({});
    setShowResults(false);
    setScore(0);
    setTimeLeft(300);
    startTimer();
  };

  const handleFinishQuiz = () => {
    if (score >= quizData.passingScore) {
      Alert.alert(
        'Congratulations!',
        `You passed the quiz with ${score}%! You've earned ${lesson?.xpReward || 20} XP.`,
        [
          {
            text: 'Continue Learning',
            onPress: () => navigation.navigate('ParkologyDashboard'),
          },
        ]
      );
    } else {
      Alert.alert(
        'Keep Learning',
        `You scored ${score}%. You need ${quizData.passingScore}% to pass. Review the lesson and try again!`,
        [
          {text: 'Review Lesson', onPress: () => navigation.goBack()},
          {text: 'Retake Quiz', onPress: handleRetakeQuiz},
        ]
      );
    }
  };

  if (!quizData) {
    return (
      <View style={styles.loadingContainer}>
        <Text style={styles.loadingText}>Loading quiz...</Text>
      </View>
    );
  }

  const formatTime = (seconds) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  if (showResults) {
    return (
      <ScrollView style={styles.container} contentContainerStyle={styles.contentContainer}>
        <LinearGradient
          colors={score >= quizData.passingScore
            ? ['rgba(46, 204, 113, 0.2)', 'transparent']
            : ['rgba(231, 76, 60, 0.2)', 'transparent']
          }
          style={styles.resultsHeader}>
          <Ionicons
            name={score >= quizData.passingScore ? "checkmark-circle" : "close-circle"}
            size={64}
            color={score >= quizData.passingScore ? '#2ECC71' : '#E74C3C'}
          />
          <Text style={styles.resultsTitle}>
            {score >= quizData.passingScore ? 'Quiz Passed!' : 'Quiz Failed'}
          </Text>
          <Text style={styles.scoreText}>Your Score: {score}%</Text>
          <Text style={styles.passingScoreText}>
            Passing Score: {quizData.passingScore}%
          </Text>
        </LinearGradient>

        {/* Question Review */}
        <View style={styles.reviewContainer}>
          <Text style={styles.reviewTitle}>Question Review</Text>
          {quizData.questions.map((question, index) => {
            const userAnswer = answers[index];
            const isCorrect = userAnswer === question.correctAnswer;

            return (
              <View key={question.id} style={styles.reviewQuestion}>
                <View style={styles.reviewQuestionHeader}>
                  <Text style={styles.reviewQuestionNumber}>Q{index + 1}</Text>
                  <Ionicons
                    name={isCorrect ? "checkmark-circle" : "close-circle"}
                    size={20}
                    color={isCorrect ? '#2ECC71' : '#E74C3C'}
                  />
                </View>
                <Text style={styles.reviewQuestionText}>{question.question}</Text>
                <Text style={styles.reviewAnswer}>
                  Your answer: {question.options[userAnswer] || 'No answer'}
                </Text>
                {!isCorrect && (
                  <Text style={styles.correctAnswer}>
                    Correct answer: {question.options[question.correctAnswer]}
                  </Text>
                )}
                <Text style={styles.explanation}>{question.explanation}</Text>
              </View>
            );
          })}
        </View>

        <TouchableOpacity style={styles.finishButton} onPress={handleFinishQuiz}>
          <LinearGradient
            colors={[COLORS.vegasGold, 'rgba(174, 163, 109, 0.8)']}
            style={styles.finishButtonGradient}>
            <Text style={styles.finishButtonText}>Continue</Text>
          </LinearGradient>
        </TouchableOpacity>
      </ScrollView>
    );
  }

  const currentQuestionData = quizData.questions[currentQuestion];
  const progress = ((currentQuestion + 1) / quizData.questions.length) * 100;

  return (
    <View style={styles.container}>
      {/* Header with Progress */}
      <LinearGradient
        colors={['rgba(174, 163, 109, 0.1)', 'transparent']}
        style={styles.header}>
        <View style={styles.headerTop}>
          <Text style={styles.quizTitle}>{quizData.title}</Text>
          <View style={styles.timerContainer}>
            <Ionicons name="time-outline" size={16} color={COLORS.vegasGold} />
            <Text style={styles.timerText}>{formatTime(timeLeft)}</Text>
          </View>
        </View>

        <View style={styles.progressContainer}>
          <View style={styles.progressBar}>
            <Animated.View
              style={[
                styles.progressFill,
                {
                  width: progressAnim.interpolate({
                    inputRange: [0, 100],
                    outputRange: ['0%', '100%'],
                  }),
                },
              ]}
            />
          </View>
          <Text style={styles.progressText}>
            {currentQuestion + 1} of {quizData.questions.length}
          </Text>
        </View>
      </LinearGradient>

      {/* Question */}
      <ScrollView style={styles.questionContainer} contentContainerStyle={styles.questionContent}>
        <QuizQuestion
          questionData={currentQuestionData}
          onAnswerSelect={handleAnswerSelect}
          style={styles.question}
        />
      </ScrollView>

      {/* Navigation */}
      <View style={styles.navigation}>
        <TouchableOpacity
          style={[styles.navButton, currentQuestion === 0 && styles.disabledButton]}
          onPress={handlePreviousQuestion}
          disabled={currentQuestion === 0}>
          <Text style={[styles.navButtonText, currentQuestion === 0 && styles.disabledText]}>
            Previous
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[
            styles.navButton,
            styles.nextButton,
            answers[currentQuestion] === undefined && styles.disabledButton,
          ]}
          onPress={handleNextQuestion}
          disabled={answers[currentQuestion] === undefined}>
          <LinearGradient
            colors={answers[currentQuestion] !== undefined
              ? [COLORS.vegasGold, 'rgba(174, 163, 109, 0.8)']
              : ['rgba(100, 100, 100, 0.5)', 'rgba(100, 100, 100, 0.3)']
            }
            style={styles.nextButtonGradient}>
            <Text style={styles.nextButtonText}>
              {currentQuestion === quizData.questions.length - 1 ? 'Submit' : 'Next'}
            </Text>
          </LinearGradient>
        </TouchableOpacity>
      </View>
    </View>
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
    paddingBottom: 16,
  },
  headerTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  quizTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: COLORS.vegasGold,
    flex: 1,
  },
  timerContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(174, 163, 109, 0.2)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    gap: 4,
  },
  timerText: {
    color: COLORS.vegasGold,
    fontSize: 14,
    fontWeight: '600',
  },
  progressContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  progressBar: {
    flex: 1,
    height: 6,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    borderRadius: 3,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: COLORS.vegasGold,
    borderRadius: 3,
  },
  progressText: {
    color: COLORS.textSecondary,
    fontSize: 12,
    minWidth: 60,
    textAlign: 'right',
  },
  questionContainer: {
    flex: 1,
  },
  questionContent: {
    padding: 16,
  },
  question: {
    marginBottom: 20,
  },
  navigation: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    padding: 16,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.1)',
  },
  navButton: {
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: 8,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
  },
  nextButton: {
    overflow: 'hidden',
    backgroundColor: 'transparent',
  },
  nextButtonGradient: {
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: 8,
  },
  disabledButton: {
    opacity: 0.5,
  },
  navButtonText: {
    color: COLORS.textPrimary,
    fontSize: 16,
    fontWeight: '600',
  },
  nextButtonText: {
    color: COLORS.darkBg,
    fontSize: 16,
    fontWeight: 'bold',
  },
  disabledText: {
    color: COLORS.textSecondary,
  },
  resultsHeader: {
    alignItems: 'center',
    padding: 32,
    borderRadius: 16,
    marginBottom: 24,
  },
  resultsTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: COLORS.vegasGold,
    marginTop: 16,
    marginBottom: 8,
  },
  scoreText: {
    fontSize: 32,
    fontWeight: 'bold',
    color: COLORS.textPrimary,
    marginBottom: 4,
  },
  passingScoreText: {
    fontSize: 14,
    color: COLORS.textSecondary,
  },
  reviewContainer: {
    marginBottom: 24,
  },
  reviewTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: COLORS.vegasGold,
    marginBottom: 16,
  },
  reviewQuestion: {
    backgroundColor: COLORS.cardBackground,
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
  },
  reviewQuestionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  reviewQuestionNumber: {
    fontSize: 14,
    fontWeight: 'bold',
    color: COLORS.vegasGold,
  },
  reviewQuestionText: {
    fontSize: 16,
    color: COLORS.textPrimary,
    marginBottom: 8,
    lineHeight: 22,
  },
  reviewAnswer: {
    fontSize: 14,
    color: COLORS.textSecondary,
    marginBottom: 4,
  },
  correctAnswer: {
    fontSize: 14,
    color: '#2ECC71',
    marginBottom: 8,
  },
  explanation: {
    fontSize: 13,
    color: COLORS.textSecondary,
    fontStyle: 'italic',
    lineHeight: 18,
  },
  finishButton: {
    borderRadius: 12,
    overflow: 'hidden',
  },
  finishButtonGradient: {
    padding: 16,
    alignItems: 'center',
  },
  finishButtonText: {
    color: COLORS.darkBg,
    fontSize: 18,
    fontWeight: 'bold',
  },
});

export default QuizScreen;
