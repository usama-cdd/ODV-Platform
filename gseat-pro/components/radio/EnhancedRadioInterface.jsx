import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  FlatList,
  Animated,
  Dimensions,
  Alert,
  Vibration,
} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialIcons';
import LinearGradient from 'react-native-linear-gradient';
import { supabase } from '../../services/supabase';
import AudioService from '../../services/voice/AudioService';
import ReactNativeHapticFeedback from 'react-native-haptic-feedback';

/**
 * Enhanced Radio Interface Component
 * Provides advanced radio functionality with visual enhancements
 */
const EnhancedRadioInterface = ({ 
  currentChannel, 
  onChannelChange, 
  user,
  style 
}) => {
  const [isTransmitting, setIsTransmitting] = useState(false);
  const [audioLevel, setAudioLevel] = useState(0);
  const [channelActivity, setChannelActivity] = useState({});
  const [quickChannels, setQuickChannels] = useState([]);
  const [emergencyMode, setEmergencyMode] = useState(false);
  
  const transmissionAnimation = useRef(new Animated.Value(0)).current;
  const audioLevelAnimation = useRef(new Animated.Value(0)).current;
  const emergencyAnimation = useRef(new Animated.Value(0)).current;
  
  const screenWidth = Dimensions.get('window').width;

  useEffect(() => {
    loadQuickChannels();
    setupAudioLevelMonitoring();
    setupChannelActivityMonitoring();
  }, []);

  const loadQuickChannels = async () => {
    try {
      const { data } = await supabase
        .from('user_radio_channels')
        .select('*')
        .eq('user_id', user?.id)
        .eq('is_favorite', true)
        .order('priority', { ascending: false })
        .limit(4);
      
      setQuickChannels(data || []);
    } catch (error) {
      console.error('Error loading quick channels:', error);
    }
  };

  const setupAudioLevelMonitoring = () => {
    // Monitor audio input levels during transmission
    const interval = setInterval(() => {
      if (isTransmitting) {
        // Simulate audio level monitoring (replace with actual implementation)
        const level = Math.random() * 100;
        setAudioLevel(level);
        
        Animated.timing(audioLevelAnimation, {
          toValue: level / 100,
          duration: 100,
          useNativeDriver: false,
        }).start();
      }
    }, 100);

    return () => clearInterval(interval);
  };

  const setupChannelActivityMonitoring = () => {
    // Monitor channel activity for visual indicators
    const subscription = supabase
      .channel('radio_activity')
      .on('postgres_changes', {
        event: 'INSERT',
        schema: 'public',
        table: 'radio_messages'
      }, (payload) => {
        const message = payload.new;
        setChannelActivity(prev => ({
          ...prev,
          [message.channel_id]: {
            lastActivity: new Date(),
            isActive: true
          }
        }));

        // Clear activity indicator after 3 seconds
        setTimeout(() => {
          setChannelActivity(prev => ({
            ...prev,
            [message.channel_id]: {
              ...prev[message.channel_id],
              isActive: false
            }
          }));
        }, 3000);
      })
      .subscribe();

    return () => subscription.unsubscribe();
  };

  const handlePTTStart = useCallback(async () => {
    try {
      ReactNativeHapticFeedback.trigger('impactMedium');
      setIsTransmitting(true);
      
      // Start transmission animation
      Animated.loop(
        Animated.sequence([
          Animated.timing(transmissionAnimation, {
            toValue: 1,
            duration: 1000,
            useNativeDriver: true,
          }),
          Animated.timing(transmissionAnimation, {
            toValue: 0,
            duration: 1000,
            useNativeDriver: true,
          }),
        ])
      ).start();

      // Start audio recording
      await AudioService.startRecording({
        channel: currentChannel?.id,
        quality: 'high',
        maxDuration: emergencyMode ? 60000 : 30000
      });

    } catch (error) {
      console.error('Error starting transmission:', error);
      Alert.alert('Error', 'Failed to start transmission');
      setIsTransmitting(false);
    }
  }, [currentChannel, emergencyMode]);

  const handlePTTEnd = useCallback(async () => {
    try {
      setIsTransmitting(false);
      transmissionAnimation.stopAnimation();
      transmissionAnimation.setValue(0);
      
      ReactNativeHapticFeedback.trigger('impactLight');
      
      // Stop audio recording and send
      const result = await AudioService.stopRecording();
      if (result.success) {
        await sendVoiceMessage(result.filePath);
      }

    } catch (error) {
      console.error('Error ending transmission:', error);
      Alert.alert('Error', 'Failed to end transmission');
    }
  }, []);

  const sendVoiceMessage = async (audioUri) => {
    try {
      // Upload audio file
      const fileName = `transmission_${Date.now()}.m4a`;
      const { data: uploadData, error: uploadError } = await supabase.storage
        .from('radio-audio')
        .upload(fileName, {
          uri: audioUri,
          type: 'audio/m4a',
          name: fileName,
        });

      if (uploadError) throw uploadError;

      const { data: { publicUrl } } = supabase.storage
        .from('radio-audio')
        .getPublicUrl(fileName);

      // Save message to database
      const { error } = await supabase
        .from('radio_messages')
        .insert([{
          channel_id: currentChannel?.id,
          sender_id: user?.id,
          type: 'voice',
          audio_url: publicUrl,
          duration: 0, // Calculate actual duration
          is_emergency: emergencyMode,
          created_at: new Date().toISOString()
        }]);

      if (error) throw error;

    } catch (error) {
      console.error('Error sending voice message:', error);
      Alert.alert('Error', 'Failed to send voice message');
    }
  };

  const toggleEmergencyMode = () => {
    setEmergencyMode(!emergencyMode);
    
    if (!emergencyMode) {
      // Entering emergency mode
      Animated.loop(
        Animated.sequence([
          Animated.timing(emergencyAnimation, {
            toValue: 1,
            duration: 500,
            useNativeDriver: true,
          }),
          Animated.timing(emergencyAnimation, {
            toValue: 0,
            duration: 500,
            useNativeDriver: true,
          }),
        ])
      ).start();
      
      Vibration.vibrate([0, 200, 100, 200]);
    } else {
      // Exiting emergency mode
      emergencyAnimation.stopAnimation();
      emergencyAnimation.setValue(0);
    }
  };

  const renderQuickChannelButton = ({ item, index }) => {
    const isActive = currentChannel?.id === item.id;
    const hasActivity = channelActivity[item.id]?.isActive;
    
    return (
      <TouchableOpacity
        style={[
          styles.quickChannelButton,
          isActive && styles.activeQuickChannel,
          hasActivity && styles.activityIndicator
        ]}
        onPress={() => onChannelChange(item)}
      >
        <Icon 
          name={item.icon || 'radio'} 
          size={20} 
          color={isActive ? '#FFF' : '#AEA36D'} 
        />
        <Text style={[
          styles.quickChannelText,
          isActive && styles.activeQuickChannelText
        ]}>
          {item.name}
        </Text>
        {hasActivity && (
          <View style={styles.activityDot} />
        )}
      </TouchableOpacity>
    );
  };

  return (
    <View style={[styles.container, style]}>
      {/* Emergency Mode Indicator */}
      {emergencyMode && (
        <Animated.View 
          style={[
            styles.emergencyBanner,
            {
              opacity: emergencyAnimation,
            }
          ]}
        >
          <Icon name="warning" size={20} color="#FFF" />
          <Text style={styles.emergencyText}>EMERGENCY MODE ACTIVE</Text>
        </Animated.View>
      )}

      {/* Quick Channel Selector */}
      <View style={styles.quickChannelsContainer}>
        <FlatList
          data={quickChannels}
          renderItem={renderQuickChannelButton}
          keyExtractor={(item) => item.id}
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.quickChannelsList}
        />
      </View>

      {/* Current Channel Display */}
      <View style={styles.currentChannelContainer}>
        <View style={styles.channelInfo}>
          <Icon 
            name={currentChannel?.icon || 'radio'} 
            size={24} 
            color="#AEA36D" 
          />
          <Text style={styles.channelName}>
            {currentChannel?.name || 'Select Channel'}
          </Text>
          {channelActivity[currentChannel?.id]?.isActive && (
            <View style={styles.liveIndicator}>
              <Text style={styles.liveText}>LIVE</Text>
            </View>
          )}
        </View>
        
        <TouchableOpacity
          style={styles.emergencyToggle}
          onPress={toggleEmergencyMode}
        >
          <Icon 
            name="warning" 
            size={20} 
            color={emergencyMode ? '#FF4444' : '#666'} 
          />
        </TouchableOpacity>
      </View>

      {/* Audio Level Indicator */}
      {isTransmitting && (
        <View style={styles.audioLevelContainer}>
          <Text style={styles.audioLevelLabel}>Audio Level</Text>
          <View style={styles.audioLevelBar}>
            <Animated.View
              style={[
                styles.audioLevelFill,
                {
                  width: audioLevelAnimation.interpolate({
                    inputRange: [0, 1],
                    outputRange: ['0%', '100%'],
                  }),
                }
              ]}
            />
          </View>
        </View>
      )}

      {/* Enhanced PTT Button */}
      <View style={styles.pttContainer}>
        <Animated.View
          style={[
            styles.pttButtonWrapper,
            {
              transform: [{
                scale: transmissionAnimation.interpolate({
                  inputRange: [0, 1],
                  outputRange: [1, 1.1],
                })
              }]
            }
          ]}
        >
          <TouchableOpacity
            style={[
              styles.pttButton,
              isTransmitting && styles.pttButtonActive,
              emergencyMode && styles.pttButtonEmergency
            ]}
            onPressIn={handlePTTStart}
            onPressOut={handlePTTEnd}
            activeOpacity={0.8}
          >
            <LinearGradient
              colors={
                emergencyMode 
                  ? ['#FF4444', '#CC0000']
                  : isTransmitting 
                    ? ['#FF6B35', '#F7931E']
                    : ['#4CAF50', '#45a049']
              }
              style={styles.pttGradient}
            >
              <Icon 
                name={isTransmitting ? 'mic' : 'mic-none'} 
                size={40} 
                color="#FFF" 
              />
            </LinearGradient>
          </TouchableOpacity>
        </Animated.View>
        
        <Text style={styles.pttText}>
          {isTransmitting 
            ? 'Release to Send' 
            : emergencyMode 
              ? 'Emergency PTT'
              : 'Hold to Talk'
          }
        </Text>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#1A1A1A',
    padding: 16,
  },
  emergencyBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FF4444',
    padding: 8,
    borderRadius: 8,
    marginBottom: 16,
    gap: 8,
  },
  emergencyText: {
    color: '#FFF',
    fontWeight: 'bold',
    fontSize: 14,
  },
  quickChannelsContainer: {
    marginBottom: 20,
  },
  quickChannelsList: {
    paddingHorizontal: 8,
  },
  quickChannelButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#2A2A2A',
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 20,
    marginHorizontal: 4,
    gap: 6,
    position: 'relative',
  },
  activeQuickChannel: {
    backgroundColor: '#AEA36D',
  },
  activityIndicator: {
    borderWidth: 2,
    borderColor: '#4CAF50',
  },
  quickChannelText: {
    color: '#AEA36D',
    fontSize: 12,
    fontWeight: '500',
  },
  activeQuickChannelText: {
    color: '#FFF',
  },
  activityDot: {
    position: 'absolute',
    top: -2,
    right: -2,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#4CAF50',
  },
  currentChannelContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#2A2A2A',
    padding: 16,
    borderRadius: 12,
    marginBottom: 20,
  },
  channelInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  channelName: {
    color: '#FFF',
    fontSize: 16,
    fontWeight: '600',
  },
  liveIndicator: {
    backgroundColor: '#FF4444',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 4,
  },
  liveText: {
    color: '#FFF',
    fontSize: 10,
    fontWeight: 'bold',
  },
  emergencyToggle: {
    padding: 8,
  },
  audioLevelContainer: {
    marginBottom: 20,
  },
  audioLevelLabel: {
    color: '#AEA36D',
    fontSize: 12,
    marginBottom: 8,
  },
  audioLevelBar: {
    height: 4,
    backgroundColor: '#2A2A2A',
    borderRadius: 2,
    overflow: 'hidden',
  },
  audioLevelFill: {
    height: '100%',
    backgroundColor: '#4CAF50',
  },
  pttContainer: {
    alignItems: 'center',
    flex: 1,
    justifyContent: 'center',
  },
  pttButtonWrapper: {
    marginBottom: 16,
  },
  pttButton: {
    width: 120,
    height: 120,
    borderRadius: 60,
    overflow: 'hidden',
    elevation: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
  },
  pttButtonActive: {
    elevation: 12,
    shadowOpacity: 0.5,
  },
  pttButtonEmergency: {
    borderWidth: 3,
    borderColor: '#FF4444',
  },
  pttGradient: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pttText: {
    color: '#AEA36D',
    fontSize: 14,
    fontWeight: '600',
    textAlign: 'center',
  },
});

export default EnhancedRadioInterface;
