import React, {useState, useEffect, useRef} from 'react';
import {View, Text, StyleSheet, Animated, Dimensions} from 'react-native';
import PTTButton from './PTTButton';
import VoiceMeter from './VoiceMeter';
import AudioService from '../../services/voice/AudioService';
import {handleVoiceCommand} from '../../services/voice/voiceBrainService';
import logger from '../../utils/logger/LoggerService.js';

const VoiceInterface = ({
  isExpanded = false,
  onExpand,
  channelId = 'general',
  channelName = 'General',
}) => {
  const [isRecording, setIsRecording] = useState(false);
  const [transcription, setTranscription] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(false);

  const handlePressIn = async () => {
    setIsRecording(true);
    setTranscription('');
    setError(null);
    setSuccess(false);

    try {
      // Start recording with AI mode for voice-ai channel
      const isAIMode = channelId === 'voice-ai';
      const started = await AudioService.startRecording(channelId, isAIMode);

      if (!started) {
        throw new Error('Failed to start recording - check microphone permissions');
      }
    } catch (error) {
      logger.error('Failed to start recording:', error);
      setIsRecording(false);
      setError(error.message || 'Failed to start recording');

      // Clear error after 3 seconds
      setTimeout(() => setError(null), 3000);
    }
  };

  const handleRelease = async () => {
    if (!isRecording) {
      return;
    }

    setIsRecording(false);
    setIsProcessing(true);
    setError(null);

    try {
      const recordingData = await AudioService.stopRecording();

      if (!recordingData) {
        throw new Error('No recording data received');
      }

      // Process audio for intent or transcription
      if (channelId === 'voice-ai') {
        const result = await AudioService.processAudioForIntent(
          recordingData,
        );

        if (result && result.transcription) {
          try {
            const reply = await handleVoiceCommand(result.transcription);
            setTranscription(reply);
            setSuccess(true);

            // Clear success indicator after 2 seconds
            setTimeout(() => setSuccess(false), 2000);
          } catch (error) {
            logger.error('Voice AI error:', error);
            setError('Failed to process voice command');
            setTranscription(
              'Sorry, there was an issue processing your request.',
            );
          }
        } else {
          // Check if this was a "no speech detected" case (normal behavior)
          if (result && result.error && (result.error.code === '7' || result.error.code === 7)) {
            // Don't show error for "no speech detected" - just show a gentle message
            setTranscription('No speech detected. Try speaking louder or closer to the microphone.');
            // Clear message after 2 seconds
            setTimeout(() => setTranscription(''), 2000);
          } else {
            // Show error for actual speech recognition problems
            setError('Could not understand speech');
            setTranscription('Sorry, I could not understand your speech.');
          }
        }
      } else {
        // For radio channels, just show successful transmission
        setSuccess(true);
        setTranscription('Transmission sent successfully');

        // Clear after 2 seconds
        setTimeout(() => {
          setSuccess(false);
          setTranscription('');
        }, 2000);
      }
    } catch (error) {
      logger.error('Error processing recording:', error);
      setError(error.message || 'Error processing audio');
      setTranscription('Error processing audio');
    } finally {
      setIsProcessing(false);

      // Clear error after 3 seconds
      if (error) {
        setTimeout(() => setError(null), 3000);
      }
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.interfaceContainer}>
        {isExpanded && (
          <Text style={styles.channelName}>
            {channelId === 'voice-ai' ? 'Voice AI' : channelName}
          </Text>
        )}

        <View style={styles.meterContainer}>
          <VoiceMeter isActive={isRecording} />
        </View>

        {/* Error indicator */}
        {error && (
          <View style={[styles.transcriptionContainer, styles.errorContainer]}>
            <Text style={[styles.transcriptionText, styles.errorText]}>
              ⚠️ {error}
            </Text>
          </View>
        )}

        {/* Success indicator */}
        {success && !error && (
          <View style={[styles.transcriptionContainer, styles.successContainer]}>
            <Text style={[styles.transcriptionText, styles.successText]}>
              ✓ {transcription || 'Success!'}
            </Text>
          </View>
        )}

        {/* Recording/Processing/Transcription display */}
        {(isRecording || (transcription && !success && !error)) && (
          <View style={styles.transcriptionContainer}>
            <Text style={styles.transcriptionText}>
              {isRecording
                ? '🎤 Listening...'
                : isProcessing
                ? '⏳ Processing...'
                : transcription}
            </Text>
          </View>
        )}

        <PTTButton
          onPressIn={handlePressIn}
          onPressOut={handleRelease}
          onLongPress={onExpand}
          listening={isRecording}
          processing={isProcessing}
          channelName={channelName}
        />
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    width: '100%',
  },
  interfaceContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: 10,
  },
  meterContainer: {
    height: 30,
    justifyContent: 'center',
    alignItems: 'center',
  },
  transcriptionContainer: {
    marginVertical: 10,
    padding: 10,
    backgroundColor: 'rgba(0, 0, 0, 0.3)',
    borderRadius: 8,
    maxWidth: '80%',
    borderWidth: 1,
    borderColor: 'transparent',
  },
  transcriptionText: {
    color: '#FFFFFF',
    textAlign: 'center',
    fontSize: 14,
  },
  errorContainer: {
    backgroundColor: 'rgba(220, 38, 38, 0.15)',
    borderColor: 'rgba(220, 38, 38, 0.5)',
  },
  errorText: {
    color: '#FCA5A5',
  },
  successContainer: {
    backgroundColor: 'rgba(34, 197, 94, 0.15)',
    borderColor: 'rgba(34, 197, 94, 0.5)',
  },
  successText: {
    color: '#86EFAC',
  },
  channelName: {
    color: '#AEA36D',
    fontSize: 14,
    fontWeight: 'bold',
    marginBottom: 5,
  },
});

export default VoiceInterface;
