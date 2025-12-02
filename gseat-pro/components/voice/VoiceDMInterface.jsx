/**
 * Voice Direct Message Interface
 * 
 * Simple 1-on-1 voice messaging like WhatsApp voice notes
 * Perfect for testing with Ryan Grover on his Pixel
 */

import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  FlatList,
  Alert,
  StyleSheet,
  Dimensions,
  Animated
} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { supabase } from '../../services/supabaseService';
import AudioService from '../../services/voice/AudioService';
import logger from '../../services/LoggerService';

const { width } = Dimensions.get('window');

const VoiceDMInterface = ({ dmChannelId, currentUserId, otherUserName }) => {
  const [messages, setMessages] = useState([]);
  const [isRecording, setIsRecording] = useState(false);
  const [playingMessageId, setPlayingMessageId] = useState(null);
  const [loading, setLoading] = useState(true);
  
  const recordingAnimation = useRef(new Animated.Value(1)).current;
  const flatListRef = useRef(null);

  useEffect(() => {
    loadVoiceMessages();
    setupRealtimeSubscription();
    
    // Set the channel for AudioService
    AudioService.setChannel(dmChannelId);
    
    return () => {
      // Cleanup
      AudioService.stopRecording();
      AudioService.stopPlayback();
    };
  }, [dmChannelId]);

  /**
   * Load existing voice messages
   */
  const loadVoiceMessages = async () => {
    try {
      const { data, error } = await supabase
        .from('voice_transmissions')
        .select(`
          id,
          user_id,
          user_name,
          audio_url,
          transcription,
          duration,
          created_at,
          metadata
        `)
        .eq('channel_id', dmChannelId)
        .order('created_at', { ascending: true });

      if (error) {
        logger.error('Failed to load voice messages:', error);
        return;
      }

      setMessages(data || []);
      setLoading(false);
      
      // Scroll to bottom
      setTimeout(() => {
        flatListRef.current?.scrollToEnd({ animated: true });
      }, 100);

    } catch (error) {
      logger.error('Error loading voice messages:', error);
      setLoading(false);
    }
  };

  /**
   * Setup real-time subscription for new messages
   */
  const setupRealtimeSubscription = () => {
    const subscription = supabase
      .channel(`voice_dm_${dmChannelId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'voice_transmissions',
          filter: `channel_id=eq.${dmChannelId}`
        },
        (payload) => {
          logger.info('📱 New voice message received:', payload.new);
          
          // Add new message to list
          setMessages(prev => [...prev, payload.new]);
          
          // Scroll to bottom
          setTimeout(() => {
            flatListRef.current?.scrollToEnd({ animated: true });
          }, 100);
          
          // Auto-play if from other user
          if (payload.new.user_id !== currentUserId && payload.new.audio_url) {
            setTimeout(() => {
              playVoiceMessage(payload.new);
            }, 500);
          }
        }
      )
      .subscribe();

    return () => subscription.unsubscribe();
  };

  /**
   * Start recording voice message
   */
  const startRecording = async () => {
    try {
      const started = await AudioService.startRecording();
      if (started) {
        setIsRecording(true);
        startRecordingAnimation();
        logger.info('🎤 Recording started');
      } else {
        Alert.alert('Recording Error', 'Could not start recording. Check microphone permissions.');
      }
    } catch (error) {
      logger.error('Failed to start recording:', error);
      Alert.alert('Recording Error', 'Failed to start recording');
    }
  };

  /**
   * Stop recording and send voice message
   */
  const stopRecording = async () => {
    try {
      setIsRecording(false);
      stopRecordingAnimation();
      
      const transmission = await AudioService.stopRecording();
      if (transmission) {
        logger.info('✅ Voice message sent:', transmission.id);
        // Message will appear via real-time subscription
      } else {
        Alert.alert('Send Error', 'Failed to send voice message');
      }
    } catch (error) {
      logger.error('Failed to stop recording:', error);
      Alert.alert('Send Error', 'Failed to send voice message');
    }
  };

  /**
   * Play voice message
   */
  const playVoiceMessage = async (message) => {
    if (!message.audio_url) {
      Alert.alert('No Audio', 'This message has no audio');
      return;
    }

    if (playingMessageId === message.id) {
      // Stop current playback
      await AudioService.stopPlayback();
      setPlayingMessageId(null);
      return;
    }

    try {
      setPlayingMessageId(message.id);
      await AudioService.playAudio(message.audio_url);
      setPlayingMessageId(null);
    } catch (error) {
      logger.error('Failed to play audio:', error);
      setPlayingMessageId(null);
      Alert.alert('Playback Error', 'Could not play this voice message');
    }
  };

  /**
   * Recording animation
   */
  const startRecordingAnimation = () => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(recordingAnimation, {
          toValue: 1.2,
          duration: 500,
          useNativeDriver: true,
        }),
        Animated.timing(recordingAnimation, {
          toValue: 1,
          duration: 500,
          useNativeDriver: true,
        }),
      ])
    ).start();
  };

  const stopRecordingAnimation = () => {
    recordingAnimation.stopAnimation();
    recordingAnimation.setValue(1);
  };

  /**
   * Format message timestamp
   */
  const formatTime = (timestamp) => {
    const date = new Date(timestamp);
    return date.toLocaleTimeString('en-US', {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true
    });
  };

  /**
   * Format duration
   */
  const formatDuration = (seconds) => {
    if (!seconds) return '0:00';
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  /**
   * Render voice message bubble
   */
  const renderMessage = ({ item }) => {
    const isFromMe = item.user_id === currentUserId;
    const isPlaying = playingMessageId === item.id;

    return (
      <View style={[
        styles.messageBubble,
        isFromMe ? styles.myMessage : styles.otherMessage
      ]}>
        <View style={styles.messageHeader}>
          <Text style={[
            styles.senderName,
            { color: isFromMe ? '#fff' : '#333' }
          ]}>
            {isFromMe ? 'You' : item.user_name}
          </Text>
          <Text style={[
            styles.timestamp,
            { color: isFromMe ? '#fff' : '#666' }
          ]}>
            {formatTime(item.created_at)}
          </Text>
        </View>

        <TouchableOpacity
          style={styles.audioPlayer}
          onPress={() => playVoiceMessage(item)}
        >
          <Icon
            name={isPlaying ? 'pause' : 'play-arrow'}
            size={24}
            color={isFromMe ? '#fff' : '#007AFF'}
          />
          <View style={styles.audioInfo}>
            <Text style={[
              styles.duration,
              { color: isFromMe ? '#fff' : '#333' }
            ]}>
              {formatDuration(item.duration)}
            </Text>
            {item.transcription && (
              <Text style={[
                styles.transcription,
                { color: isFromMe ? '#fff' : '#666' }
              ]}>
                "{item.transcription}"
              </Text>
            )}
          </View>
        </TouchableOpacity>
      </View>
    );
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <Text style={styles.loadingText}>Loading voice messages...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Voice Messages</Text>
        <Text style={styles.headerSubtitle}>{otherUserName}</Text>
      </View>

      {/* Messages List */}
      <FlatList
        ref={flatListRef}
        data={messages}
        keyExtractor={(item) => item.id}
        renderItem={renderMessage}
        style={styles.messagesList}
        contentContainerStyle={styles.messagesContent}
        showsVerticalScrollIndicator={false}
      />

      {/* Recording Interface */}
      <View style={styles.recordingContainer}>
        {isRecording && (
          <View style={styles.recordingIndicator}>
            <View style={styles.recordingDot} />
            <Text style={styles.recordingText}>Recording...</Text>
          </View>
        )}

        <Animated.View style={[
          styles.pttButton,
          { transform: [{ scale: recordingAnimation }] }
        ]}>
          <TouchableOpacity
            style={[
              styles.pttButtonInner,
              isRecording && styles.pttButtonRecording
            ]}
            onPressIn={startRecording}
            onPressOut={stopRecording}
            activeOpacity={0.8}
          >
            <Icon
              name="mic"
              size={32}
              color={isRecording ? '#fff' : '#007AFF'}
            />
          </TouchableOpacity>
        </Animated.View>

        <Text style={styles.pttInstructions}>
          Hold to record voice message
        </Text>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  header: {
    backgroundColor: '#007AFF',
    padding: 16,
    paddingTop: 50,
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#fff',
  },
  headerSubtitle: {
    fontSize: 14,
    color: '#fff',
    opacity: 0.8,
    marginTop: 4,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    fontSize: 16,
    color: '#666',
  },
  messagesList: {
    flex: 1,
  },
  messagesContent: {
    padding: 16,
  },
  messageBubble: {
    marginVertical: 8,
    padding: 12,
    borderRadius: 16,
    maxWidth: width * 0.8,
  },
  myMessage: {
    backgroundColor: '#007AFF',
    alignSelf: 'flex-end',
  },
  otherMessage: {
    backgroundColor: '#fff',
    alignSelf: 'flex-start',
    borderWidth: 1,
    borderColor: '#e0e0e0',
  },
  messageHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  senderName: {
    fontSize: 12,
    fontWeight: 'bold',
  },
  timestamp: {
    fontSize: 10,
  },
  audioPlayer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  audioInfo: {
    marginLeft: 12,
    flex: 1,
  },
  duration: {
    fontSize: 14,
    fontWeight: 'bold',
  },
  transcription: {
    fontSize: 12,
    fontStyle: 'italic',
    marginTop: 4,
  },
  recordingContainer: {
    padding: 20,
    alignItems: 'center',
    backgroundColor: '#fff',
    borderTopWidth: 1,
    borderTopColor: '#e0e0e0',
  },
  recordingIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  recordingDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#ff3b30',
    marginRight: 8,
  },
  recordingText: {
    fontSize: 14,
    color: '#ff3b30',
    fontWeight: 'bold',
  },
  pttButton: {
    marginBottom: 12,
  },
  pttButtonInner: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: '#f0f0f0',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 3,
    borderColor: '#007AFF',
  },
  pttButtonRecording: {
    backgroundColor: '#ff3b30',
    borderColor: '#ff3b30',
  },
  pttInstructions: {
    fontSize: 12,
    color: '#666',
    textAlign: 'center',
  },
});

export default VoiceDMInterface;
