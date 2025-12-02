import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Animated,
  PanGestureHandler,
  Dimensions,
  Alert,
} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { supabase } from '../../services/supabase';
import AudioService from '../../services/voice/AudioService';
import ReactNativeHapticFeedback from 'react-native-haptic-feedback';

/**
 * Radio Footer Integration Component
 * Provides seamless radio access from the footer tray with enhanced gestures
 */
const RadioFooterIntegration = ({ 
  navigation, 
  user, 
  currentLocation,
  style 
}) => {
  const [isExpanded, setIsExpanded] = useState(false);
  const [currentChannel, setCurrentChannel] = useState(null);
  const [isTransmitting, setIsTransmitting] = useState(false);
  const [quickChannels, setQuickChannels] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [channelActivity, setChannelActivity] = useState(false);
  
  const animValue = useRef(new Animated.Value(0)).current;
  const activityAnimation = useRef(new Animated.Value(0)).current;
  const screenHeight = Dimensions.get('window').height;
  
  const COLLAPSED_HEIGHT = 80;
  const EXPANDED_HEIGHT = 300;
  const FULL_SCREEN_THRESHOLD = -150;

  useEffect(() => {
    loadUserChannels();
    setupRealtimeSubscriptions();
    setupChannelActivityAnimation();
  }, [user]);

  const loadUserChannels = async () => {
    if (!user) return;

    try {
      // Load user's accessible channels
      const { data: channels } = await supabase
        .from('user_radio_channels')
        .select('*')
        .eq('user_id', user.id)
        .order('priority', { ascending: false });

      setQuickChannels(channels || []);
      
      // Set default channel based on current location
      if (channels && channels.length > 0) {
        const locationChannel = channels.find(ch => 
          ch.type === 'location' && ch.location_id === currentLocation?.id
        );
        setCurrentChannel(locationChannel || channels[0]);
      }

      // Load unread message count
      const { count } = await supabase
        .from('radio_messages')
        .select('*', { count: 'exact', head: true })
        .in('channel_id', channels.map(ch => ch.id))
        .gt('created_at', new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString());

      setUnreadCount(count || 0);

    } catch (error) {
      console.error('Error loading user channels:', error);
    }
  };

  const setupRealtimeSubscriptions = () => {
    if (!user) return;

    const subscription = supabase
      .channel('radio_footer_updates')
      .on('postgres_changes', {
        event: 'INSERT',
        schema: 'public',
        table: 'radio_messages'
      }, (payload) => {
        const message = payload.new;
        
        // Update unread count
        setUnreadCount(prev => prev + 1);
        
        // Show channel activity
        setChannelActivity(true);
        setTimeout(() => setChannelActivity(false), 3000);
        
        // Haptic feedback for new message
        ReactNativeHapticFeedback.trigger('impactLight');
      })
      .subscribe();

    return () => subscription.unsubscribe();
  };

  const setupChannelActivityAnimation = () => {
    const animation = Animated.loop(
      Animated.sequence([
        Animated.timing(activityAnimation, {
          toValue: 1,
          duration: 1000,
          useNativeDriver: true,
        }),
        Animated.timing(activityAnimation, {
          toValue: 0,
          duration: 1000,
          useNativeDriver: true,
        }),
      ])
    );

    if (channelActivity) {
      animation.start();
    } else {
      animation.stop();
      activityAnimation.setValue(0);
    }

    return () => animation.stop();
  };

  const handleGestureEvent = Animated.event(
    [{ nativeEvent: { translationY: animValue } }],
    { useNativeDriver: true }
  );

  const handleGestureEnd = (event) => {
    const { translationY, velocityY } = event.nativeEvent;
    
    if (translationY < FULL_SCREEN_THRESHOLD || velocityY < -1000) {
      // Navigate to full screen radio
      navigateToFullRadio();
    } else if (translationY < -50 || velocityY < -500) {
      // Expand the footer panel
      expandPanel();
    } else {
      // Collapse the panel
      collapsePanel();
    }
  };

  const expandPanel = () => {
    setIsExpanded(true);
    Animated.spring(animValue, {
      toValue: -EXPANDED_HEIGHT,
      useNativeDriver: true,
      tension: 100,
      friction: 8,
    }).start();
  };

  const collapsePanel = () => {
    setIsExpanded(false);
    Animated.spring(animValue, {
      toValue: 0,
      useNativeDriver: true,
      tension: 100,
      friction: 8,
    }).start();
  };

  const navigateToFullRadio = () => {
    // Reset animation
    animValue.setValue(0);
    setIsExpanded(false);
    
    // Navigate to full radio screen
    navigation.navigate('RealRapRadio', {
      initialChannel: currentChannel
    });
  };

  const handleQuickPTT = async () => {
    if (!currentChannel) {
      Alert.alert('No Channel', 'Please select a channel first');
      return;
    }

    try {
      setIsTransmitting(true);
      ReactNativeHapticFeedback.trigger('impactMedium');
      
      // Start quick recording (shorter duration for footer)
      await AudioService.startRecording({
        channel: currentChannel.id,
        quality: 'medium',
        maxDuration: 15000 // 15 seconds for quick messages
      });

      // Auto-stop after 15 seconds or when user releases
      setTimeout(async () => {
        if (isTransmitting) {
          await handlePTTEnd();
        }
      }, 15000);

    } catch (error) {
      console.error('Error starting quick PTT:', error);
      setIsTransmitting(false);
    }
  };

  const handlePTTEnd = async () => {
    try {
      setIsTransmitting(false);
      ReactNativeHapticFeedback.trigger('impactLight');
      
      const result = await AudioService.stopRecording();
      if (result.success) {
        await sendQuickMessage(result.filePath);
      }

    } catch (error) {
      console.error('Error ending PTT:', error);
    }
  };

  const sendQuickMessage = async (audioUri) => {
    try {
      const fileName = `quick_${Date.now()}.m4a`;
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

      await supabase
        .from('radio_messages')
        .insert([{
          channel_id: currentChannel.id,
          sender_id: user.id,
          type: 'voice',
          audio_url: publicUrl,
          duration: 0,
          created_at: new Date().toISOString()
        }]);

    } catch (error) {
      console.error('Error sending quick message:', error);
      Alert.alert('Error', 'Failed to send message');
    }
  };

  const renderChannelSelector = () => (
    <View style={styles.channelSelector}>
      <TouchableOpacity
        style={styles.channelButton}
        onPress={() => {
          // Show channel picker modal or navigate to channel list
          navigateToFullRadio();
        }}
      >
        <Icon 
          name={currentChannel?.icon || 'radio'} 
          size={16} 
          color="#AEA36D" 
        />
        <Text style={styles.channelText}>
          {currentChannel?.name || 'Select Channel'}
        </Text>
        <Icon name="expand-more" size={16} color="#AEA36D" />
      </TouchableOpacity>
      
      {channelActivity && (
        <Animated.View
          style={[
            styles.activityIndicator,
            {
              opacity: activityAnimation,
            }
          ]}
        >
          <Text style={styles.activityText}>LIVE</Text>
        </Animated.View>
      )}
    </View>
  );

  return (
    <PanGestureHandler
      onGestureEvent={handleGestureEvent}
      onHandlerStateChange={({ nativeEvent }) => {
        if (nativeEvent.state === 5) { // ENDED
          handleGestureEnd(nativeEvent);
        }
      }}
    >
      <Animated.View
        style={[
          styles.container,
          style,
          {
            transform: [{ translateY: animValue }],
          }
        ]}
      >
        {/* Drag Handle */}
        <View style={styles.dragHandle}>
          <View style={styles.handleBar} />
          <Text style={styles.dragHint}>
            {isExpanded ? 'Swipe up for full radio' : 'Drag up for radio'}
          </Text>
        </View>

        {/* Collapsed State - Quick Access */}
        <View style={styles.collapsedContent}>
          <View style={styles.radioInfo}>
            <Icon name="radio" size={24} color="#AEA36D" />
            <View style={styles.radioStatus}>
              <Text style={styles.radioTitle}>RealRap Radio</Text>
              <Text style={styles.radioSubtitle}>
                {currentChannel?.name || 'No channel selected'}
              </Text>
            </View>
            {unreadCount > 0 && (
              <View style={styles.unreadBadge}>
                <Text style={styles.unreadText}>{unreadCount}</Text>
              </View>
            )}
          </View>

          <TouchableOpacity
            style={[
              styles.quickPTTButton,
              isTransmitting && styles.quickPTTActive
            ]}
            onPressIn={handleQuickPTT}
            onPressOut={handlePTTEnd}
            disabled={!currentChannel}
          >
            <Icon 
              name={isTransmitting ? 'mic' : 'mic-none'} 
              size={20} 
              color="#FFF" 
            />
          </TouchableOpacity>
        </View>

        {/* Expanded State - Enhanced Controls */}
        {isExpanded && (
          <View style={styles.expandedContent}>
            {renderChannelSelector()}
            
            <View style={styles.quickActions}>
              <TouchableOpacity
                style={styles.actionButton}
                onPress={navigateToFullRadio}
              >
                <Icon name="fullscreen" size={20} color="#AEA36D" />
                <Text style={styles.actionText}>Full Radio</Text>
              </TouchableOpacity>
              
              <TouchableOpacity
                style={styles.actionButton}
                onPress={() => {
                  // Navigate to channel list
                  navigateToFullRadio();
                }}
              >
                <Icon name="list" size={20} color="#AEA36D" />
                <Text style={styles.actionText}>Channels</Text>
              </TouchableOpacity>
              
              <TouchableOpacity
                style={styles.actionButton}
                onPress={() => {
                  // Show recent messages
                  navigateToFullRadio();
                }}
              >
                <Icon name="history" size={20} color="#AEA36D" />
                <Text style={styles.actionText}>Recent</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.expandedPTTContainer}>
              <TouchableOpacity
                style={[
                  styles.expandedPTTButton,
                  isTransmitting && styles.expandedPTTActive
                ]}
                onPressIn={handleQuickPTT}
                onPressOut={handlePTTEnd}
                disabled={!currentChannel}
              >
                <Icon 
                  name={isTransmitting ? 'mic' : 'mic-none'} 
                  size={32} 
                  color="#FFF" 
                />
              </TouchableOpacity>
              <Text style={styles.pttLabel}>
                {isTransmitting ? 'Release to Send' : 'Hold to Talk'}
              </Text>
            </View>
          </View>
        )}
      </Animated.View>
    </PanGestureHandler>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#1A1A1A',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 16,
    elevation: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
  },
  dragHandle: {
    alignItems: 'center',
    marginBottom: 12,
  },
  handleBar: {
    width: 40,
    height: 4,
    backgroundColor: '#AEA36D',
    borderRadius: 2,
    marginBottom: 4,
  },
  dragHint: {
    color: '#666',
    fontSize: 10,
    textAlign: 'center',
  },
  collapsedContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  radioInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    gap: 12,
  },
  radioStatus: {
    flex: 1,
  },
  radioTitle: {
    color: '#FFF',
    fontSize: 16,
    fontWeight: '600',
  },
  radioSubtitle: {
    color: '#AEA36D',
    fontSize: 12,
  },
  unreadBadge: {
    backgroundColor: '#FF4444',
    borderRadius: 12,
    paddingHorizontal: 8,
    paddingVertical: 2,
    marginRight: 8,
  },
  unreadText: {
    color: '#FFF',
    fontSize: 12,
    fontWeight: 'bold',
  },
  quickPTTButton: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#4CAF50',
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
  },
  quickPTTActive: {
    backgroundColor: '#FF4444',
    transform: [{ scale: 1.1 }],
  },
  expandedContent: {
    marginTop: 16,
  },
  channelSelector: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  channelButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#2A2A2A',
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 20,
    gap: 6,
    flex: 1,
  },
  channelText: {
    color: '#AEA36D',
    fontSize: 14,
    flex: 1,
  },
  activityIndicator: {
    backgroundColor: '#FF4444',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 4,
    marginLeft: 8,
  },
  activityText: {
    color: '#FFF',
    fontSize: 10,
    fontWeight: 'bold',
  },
  quickActions: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginBottom: 16,
  },
  actionButton: {
    alignItems: 'center',
    padding: 8,
    gap: 4,
  },
  actionText: {
    color: '#AEA36D',
    fontSize: 10,
  },
  expandedPTTContainer: {
    alignItems: 'center',
    gap: 8,
  },
  expandedPTTButton: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: '#4CAF50',
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 6,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.3,
    shadowRadius: 6,
  },
  expandedPTTActive: {
    backgroundColor: '#FF4444',
    transform: [{ scale: 1.1 }],
  },
  pttLabel: {
    color: '#AEA36D',
    fontSize: 12,
    fontWeight: '500',
  },
});

export default RadioFooterIntegration;
