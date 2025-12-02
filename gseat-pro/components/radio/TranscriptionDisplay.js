/**
 * Transcription Display Component
 * Shows audio transcription text with confidence indicators
 * Integrates with radio messages for enhanced accessibility
 */

import React, { useEffect, useState } from 'react';
import { View, Text, TouchableOpacity, ActivityIndicator } from 'react-native';
import { useAudioTranscription } from '../../hooks/useAudioTranscription';
import logger from '../../utils/logger/LoggerService.js';

const TranscriptionDisplay = ({ 
  message, 
  showConfidence = false,
  autoTranscribe = true,
  style = {},
  textStyle = {}
}) => {
  const {
    getTranscription,
    transcribeMessage,
    hasTranscription,
    isMessageTranscribing,
    getTranscriptionText,
    getConfidenceScore
  } = useAudioTranscription();

  const [transcription, setTranscription] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);

  const messageId = message?.id;
  const hasAudio = message?.audio_url && message.audio_url.trim() !== '';

  // Load existing transcription on mount
  useEffect(() => {
    if (!messageId || !hasAudio) return;

    const loadTranscription = async () => {
      try {
        const existing = await getTranscription(messageId);
        setTranscription(existing);
        
        // Auto-transcribe if enabled and no transcription exists
        if (!existing && autoTranscribe) {
          handleTranscribe();
        }
      } catch (err) {
        logger.error('Error loading transcription:', err);
        setError('Failed to load transcription');
      }
    };

    loadTranscription();
  }, [messageId, hasAudio]);

  // Handle manual transcription request
  const handleTranscribe = async () => {
    if (!message || !hasAudio || isMessageTranscribing(messageId)) {
      return;
    }

    try {
      setIsLoading(true);
      setError(null);

      const result = await transcribeMessage(
        message.id,
        message.audio_url,
        message.sender_id,
        message.channel_id
      );

      if (result) {
        setTranscription(result);
      } else {
        setError('Transcription failed');
      }
    } catch (err) {
      logger.error('Error transcribing message:', err);
      setError('Transcription failed');
    } finally {
      setIsLoading(false);
    }
  };

  // Don't render if no audio
  if (!hasAudio) {
    return null;
  }

  const isTranscribing = isMessageTranscribing(messageId);
  const transcriptionText = getTranscriptionText(messageId) || transcription?.transcription_text;
  const confidenceScore = getConfidenceScore(messageId) || transcription?.confidence_score || 0;

  // Get confidence color
  const getConfidenceColor = (score) => {
    if (score >= 0.8) return '#10B981'; // Green
    if (score >= 0.6) return '#F59E0B'; // Yellow
    return '#EF4444'; // Red
  };

  // Get confidence text
  const getConfidenceText = (score) => {
    if (score >= 0.8) return 'High';
    if (score >= 0.6) return 'Medium';
    return 'Low';
  };

  return (
    <View style={[{
      marginTop: 8,
      padding: 8,
      backgroundColor: '#F3F4F6',
      borderRadius: 8,
      borderLeftWidth: 3,
      borderLeftColor: transcriptionText ? '#10B981' : '#9CA3AF',
    }, style]}>
      {/* Loading State */}
      {(isLoading || isTranscribing) && (
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <ActivityIndicator size="small" color="#6B7280" />
          <Text style={{ 
            marginLeft: 8, 
            fontSize: 12, 
            color: '#6B7280',
            fontStyle: 'italic'
          }}>
            Transcribing audio...
          </Text>
        </View>
      )}

      {/* Error State */}
      {error && !isLoading && !isTranscribing && (
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <Text style={{ 
            fontSize: 12, 
            color: '#EF4444',
            fontStyle: 'italic',
            flex: 1
          }}>
            {error}
          </Text>
          <TouchableOpacity 
            onPress={handleTranscribe}
            style={{
              paddingHorizontal: 8,
              paddingVertical: 4,
              backgroundColor: '#3B82F6',
              borderRadius: 4,
            }}
          >
            <Text style={{ fontSize: 10, color: 'white', fontWeight: '600' }}>
              Retry
            </Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Transcription Text */}
      {transcriptionText && !isLoading && !isTranscribing && (
        <View>
          <Text style={[{
            fontSize: 13,
            color: '#374151',
            lineHeight: 18,
          }, textStyle]}>
            "{transcriptionText}"
          </Text>
          
          {/* Confidence Indicator */}
          {showConfidence && confidenceScore > 0 && (
            <View style={{ 
              flexDirection: 'row', 
              alignItems: 'center', 
              marginTop: 4,
              justifyContent: 'flex-end'
            }}>
              <View style={{
                flexDirection: 'row',
                alignItems: 'center',
                backgroundColor: 'white',
                paddingHorizontal: 6,
                paddingVertical: 2,
                borderRadius: 4,
                borderWidth: 1,
                borderColor: getConfidenceColor(confidenceScore),
              }}>
                <View style={{
                  width: 6,
                  height: 6,
                  borderRadius: 3,
                  backgroundColor: getConfidenceColor(confidenceScore),
                  marginRight: 4,
                }} />
                <Text style={{
                  fontSize: 10,
                  color: getConfidenceColor(confidenceScore),
                  fontWeight: '600',
                }}>
                  {getConfidenceText(confidenceScore)} ({Math.round(confidenceScore * 100)}%)
                </Text>
              </View>
            </View>
          )}
        </View>
      )}

      {/* No Transcription - Manual Trigger */}
      {!transcriptionText && !isLoading && !isTranscribing && !error && !autoTranscribe && (
        <TouchableOpacity 
          onPress={handleTranscribe}
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'center',
            paddingVertical: 8,
          }}
        >
          <Text style={{ 
            fontSize: 12, 
            color: '#3B82F6',
            fontWeight: '600'
          }}>
            📝 Transcribe Audio
          </Text>
        </TouchableOpacity>
      )}
    </View>
  );
};

export default TranscriptionDisplay;
