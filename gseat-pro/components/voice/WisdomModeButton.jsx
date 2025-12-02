import React, {useState, useRef, useEffect} from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Animated,
  Dimensions,
  Alert,
} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialIcons';
import AudioService from '../../services/voice/AudioService';
import WisdomCaptureService from '../../services/voice/WisdomCaptureService';
import {logVoiceIntent} from '../../services/voice/voiceLoggerService';
import logger from '../../utils/logger/LoggerService.js';

const {width} = Dimensions.get('window');

const WisdomModeButton = ({onWisdomCaptured}) => {
  const [isRecording, setIsRecording] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [recordingTime, setRecordingTime] = useState(0);
  const [showTranscription, setShowTranscription] = useState(false);
  const [currentTranscription, setCurrentTranscription] = useState('');

  const pulseAnim = useRef(new Animated.Value(1)).current;
  const goldShimmer = useRef(new Animated.Value(0)).current;
  const recordingInterval = useRef(null);
  const transcriptionInterval = useRef(null);

  useEffect(() => {
    // Start gold shimmer animation
    Animated.loop(
      Animated.sequence([
        Animated.timing(goldShimmer, {
          toValue: 1,
          duration: 2000,
          useNativeDriver: true,
        }),
        Animated.timing(goldShimmer, {
          toValue: 0,
          duration: 2000,
          useNativeDriver: true,
        }),
      ]),
    ).start();
  }, []);

  const startRecording = async () => {
    try {
      setIsRecording(true);
      setRecordingTime(0);
      setShowTranscription(true);
      setCurrentTranscription('');

      // Start recording in wisdom mode
      const recordingStarted = await AudioService.startRecording(
        'wisdom-mode',
        false,
      );
      if (!recordingStarted) {
        Alert.alert('Recording Error', 'Failed to start wisdom recording');
        setIsRecording(false);
        return;
      }

      // Start pulse animation
      Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, {
            toValue: 1.3,
            duration: 800,
            useNativeDriver: true,
          }),
          Animated.timing(pulseAnim, {
            toValue: 1,
            duration: 800,
            useNativeDriver: true,
          }),
        ]),
      ).start();

      // Start recording timer
      recordingInterval.current = setInterval(() => {
        setRecordingTime(prev => prev + 1);
      }, 1000);

      // Start real-time transcription simulation
      transcriptionInterval.current = setInterval(() => {
        // In real implementation, this would be live transcription
        setCurrentTranscription(
          prev => prev + (prev.length < 100 ? ' capturing wisdom...' : ''),
        );
      }, 2000);

      logger.debug('🎙️ Wisdom recording started');
    } catch (error) {
      logger.error('❌ Error starting wisdom recording:', error);
      Alert.alert('Error', 'Failed to start wisdom recording');
      setIsRecording(false);
    }
  };

  const stopRecording = async () => {
    try {
      setIsRecording(false);
      setIsProcessing(true);

      // Stop animations and timers
      pulseAnim.stopAnimation();
      pulseAnim.setValue(1);

      if (recordingInterval.current) {
        clearInterval(recordingInterval.current);
      }
      if (transcriptionInterval.current) {
        clearInterval(transcriptionInterval.current);
      }

      // Stop recording
      const recordingData = await AudioService.stopRecording();
      if (!recordingData) {
        Alert.alert('Error', 'Failed to capture wisdom recording');
        setIsProcessing(false);
        return;
      }

      // Process through Wisdom Capture Service
      const wisdomResult = await WisdomCaptureService.processWisdomRecording(
        recordingData,
      );

      // Log the wisdom capture
      await logVoiceIntent({
        transcription: wisdomResult.transcription || 'Wisdom captured',
        parsedIntent: 'wisdom_capture',
        fulfilled: wisdomResult.success,
        confidence: 1.0, // Master wisdom always has high confidence
        extractedEntities: {
          category: wisdomResult.category,
          masterLevel: true,
          goldStatus: wisdomResult.goldStatus,
        },
      });

      // Show success and categorization
      Alert.alert(
        '✨ Wisdom Captured!',
        `Category: ${wisdomResult.category}\nGold Status: ${
          wisdomResult.goldStatus ? 'YES' : 'NO'
        }\n\n"${wisdomResult.transcription?.substring(0, 100)}..."`,
        [
          {
            text: 'Perfect!',
            onPress: () => {
              if (onWisdomCaptured) {
                onWisdomCaptured(wisdomResult);
              }
            },
          },
        ],
      );

      setShowTranscription(false);
      setCurrentTranscription('');
    } catch (error) {
      logger.error('❌ Error processing wisdom:', error);
      Alert.alert('Error', 'Failed to process wisdom recording');
    } finally {
      setIsProcessing(false);
    }
  };

  const formatTime = seconds => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const goldShimmerStyle = {
    opacity: goldShimmer.interpolate({
      inputRange: [0, 1],
      outputRange: [0.7, 1],
    }),
    transform: [
      {
        scale: goldShimmer.interpolate({
          inputRange: [0, 1],
          outputRange: [1, 1.05],
        }),
      },
    ],
  };

  return (
    <View style={styles.container}>
      {/* Recording Timer */}
      {isRecording && (
        <View style={styles.recordingInfo}>
          <Text style={styles.recordingTime}>
            🎙️ {formatTime(recordingTime)}
          </Text>
          <Text style={styles.recordingLabel}>Capturing Master Wisdom</Text>
        </View>
      )}

      {/* Real-time Transcription */}
      {showTranscription && (
        <View style={styles.transcriptionContainer}>
          <Text style={styles.transcriptionLabel}>Live Transcription:</Text>
          <Text style={styles.transcriptionText}>
            {currentTranscription || 'Listening for wisdom...'}
          </Text>
        </View>
      )}

      {/* Wisdom Mode Button */}
      <Animated.View style={[styles.buttonContainer, goldShimmerStyle]}>
        <TouchableOpacity
          style={[
            styles.wisdomButton,
            isRecording && styles.wisdomButtonRecording,
            isProcessing && styles.wisdomButtonProcessing,
          ]}
          onPressIn={startRecording}
          onPressOut={stopRecording}
          disabled={isProcessing}>
          <Animated.View
            style={[styles.buttonContent, {transform: [{scale: pulseAnim}]}]}>
            <Icon
              name={
                isRecording
                  ? 'mic'
                  : isProcessing
                  ? 'hourglass-empty'
                  : 'auto-awesome'
              }
              size={32}
              color="#000"
            />
            <Text style={styles.buttonText}>
              {isRecording
                ? 'Recording...'
                : isProcessing
                ? 'Processing...'
                : 'Wisdom Mode'}
            </Text>
          </Animated.View>
        </TouchableOpacity>
      </Animated.View>

      {/* Gold Status Indicator */}
      <View style={styles.goldStatusContainer}>
        <Icon name="star" size={16} color="#AEA36D" />
        <Text style={styles.goldStatusText}>Gold Status Active</Text>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 20,
  },
  recordingInfo: {
    alignItems: 'center',
    marginBottom: 16,
    backgroundColor: 'rgba(174, 163, 109, 0.1)',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
  },
  recordingTime: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#AEA36D',
  },
  recordingLabel: {
    fontSize: 12,
    color: '#666',
    marginTop: 2,
  },
  transcriptionContainer: {
    width: width * 0.9,
    maxWidth: 350,
    backgroundColor: 'rgba(0, 0, 0, 0.8)',
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
    borderWidth: 2,
    borderColor: '#AEA36D',
  },
  transcriptionLabel: {
    fontSize: 12,
    color: '#AEA36D',
    fontWeight: '600',
    marginBottom: 8,
  },
  transcriptionText: {
    fontSize: 14,
    color: '#fff',
    lineHeight: 20,
    minHeight: 40,
  },
  buttonContainer: {
    marginBottom: 12,
  },
  wisdomButton: {
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: '#AEA36D',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#AEA36D',
    shadowOffset: {width: 0, height: 4},
    shadowOpacity: 0.6,
    shadowRadius: 12,
    elevation: 8,
  },
  wisdomButtonRecording: {
    backgroundColor: '#FFD700', // Brighter gold when recording
    shadowColor: '#FFD700',
    shadowOpacity: 0.8,
  },
  wisdomButtonProcessing: {
    backgroundColor: '#FFA500', // Orange when processing
  },
  buttonContent: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonText: {
    color: '#000',
    fontSize: 12,
    fontWeight: '600',
    marginTop: 4,
    textAlign: 'center',
  },
  goldStatusContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(174, 163, 109, 0.1)',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#AEA36D',
  },
  goldStatusText: {
    color: '#AEA36D',
    fontSize: 10,
    fontWeight: '600',
    marginLeft: 4,
  },
});

export default WisdomModeButton;
