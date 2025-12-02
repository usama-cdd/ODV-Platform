import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  Modal,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '../../utils/VectorIcons';
import { COLORS } from '../../constants/colors';
// import ZelloPTTButton from '../../components/voice/ZelloPTTButton';
import audioService from '../../services/voice/AudioService';
import { supabase } from '../../utils/supabase';
import logger from '../../utils/logger/LoggerService.js';

const VoiceRadioScreen = ({ navigation }) => {
  const [activeChannel, setActiveChannel] = useState('main');
  const [isConnected, setIsConnected] = useState(true);
  const [userStatus, setUserStatus] = useState('online');
  const [recentActivity, setRecentActivity] = useState([]);
  const [showOnlineUsers, setShowOnlineUsers] = useState(false);
  const [showChannelSelector, setShowChannelSelector] = useState(false);
  const [activeTab, setActiveTab] = useState('talk'); // 'talk', 'messages', 'users'
  const [voiceTransmissions, setVoiceTransmissions] = useState([]);
  const [loadingTransmissions, setLoadingTransmissions] = useState(false);
  const [playingId, setPlayingId] = useState(null);

  // Mock online users for each channel
  const onlineUsersByChannel = {
    main: [
      { id: 1, name: 'John D.', status: 'active', location: 'Gate 3' },
      { id: 2, name: 'Sarah M.', status: 'active', location: 'Renaissance Hotel' },
      { id: 3, name: 'Mike R.', status: 'idle', location: 'South Entrance' },
      { id: 4, name: 'Lisa K.', status: 'active', location: 'Convention Center' },
      { id: 5, name: 'Tom B.', status: 'active', location: 'Main Lot' },
      { id: 6, name: 'Emma W.', status: 'idle', location: 'North Gate' },
      { id: 7, name: 'David L.', status: 'active', location: 'Valet Station' },
      { id: 8, name: 'Rachel P.', status: 'active', location: 'Loading Zone' },
      { id: 9, name: 'Chris M.', status: 'idle', location: 'Overflow Lot' },
      { id: 10, name: 'Ashley R.', status: 'active', location: 'East Wing' },
      { id: 11, name: 'Kevin T.', status: 'active', location: 'West Wing' },
      { id: 12, name: 'Nicole S.', status: 'active', location: 'Front Desk' },
    ],
    emergency: [
      { id: 1, name: 'John D.', status: 'active', location: 'Gate 3' },
      { id: 2, name: 'Sarah M.', status: 'active', location: 'Renaissance Hotel' },
      { id: 3, name: 'Mike R.', status: 'active', location: 'South Entrance' },
      { id: 4, name: 'Lisa K.', status: 'active', location: 'Convention Center' },
      { id: 5, name: 'Tom B.', status: 'active', location: 'Main Lot' },
    ],
  };

  const channels = [
    { id: 'main', name: 'Main Dispatch', users: 12, status: 'active' },
    { id: 'emergency', name: 'Emergency', users: 5, status: 'active' },
    { id: 'location-1', name: 'Renaissance Hotel', users: 3, status: 'active' },
    { id: 'location-2', name: 'Convention Center', users: 8, status: 'active' },
    { id: 'training', name: 'Training Channel', users: 2, status: 'quiet' },
  ];

  useEffect(() => {
    // Load voice transmissions from database
    loadVoiceTransmissions();

    // Set up real-time listener for new transmissions
    const subscription = supabase
      .channel('voice_transmissions')
      .on('postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'voice_transmissions',
          filter: `channel_id=eq.${activeChannel}`
        },
        (payload) => {
          logger.debug('🎙️ New voice transmission received:', payload.new);
          setVoiceTransmissions(prev => [payload.new, ...prev]);
        }
      )
      .subscribe();

    return () => {
      subscription.unsubscribe();
    };
  }, [activeChannel]);

  const loadVoiceTransmissions = async () => {
    setLoadingTransmissions(true);
    try {
      const { data, error } = await supabase
        .from('voice_transmissions')
        .select('*')
        .eq('channel_id', activeChannel)
        .order('timestamp', { ascending: false })
        .limit(20);

      if (error) {
        logger.error('Error loading voice transmissions:', error);
        // Fall back to mock data if table doesn't exist yet
        setRecentActivity([
          { id: 1, user: 'John D.', message: 'Voice message', time: '2 min ago', channel: 'Main Dispatch' },
          { id: 2, user: 'Sarah M.', message: 'Voice message', time: '5 min ago', channel: 'Renaissance Hotel' },
        ]);
      } else {
        setVoiceTransmissions(data || []);
        logger.debug(`✅ Loaded ${data?.length || 0} voice transmissions`);
      }
    } catch (error) {
      logger.error('Error loading voice transmissions:', error);
    } finally {
      setLoadingTransmissions(false);
    }
  };

  const handleStartTalking = () => {
    console.log('Started talking on channel:', activeChannel);
    // Add logic to start voice transmission
  };

  const handleStopTalking = (transmission) => {
    logger.debug('Stopped talking on channel:', activeChannel, transmission);

    // Transmission is already saved by AudioService, just refresh the list
    if (transmission) {
      loadVoiceTransmissions();
    }
  };

  const handlePlayTransmission = async (transmission) => {
    if (!transmission.audio_url) {
      Alert.alert('No Audio', 'This transmission has no audio file');
      return;
    }

    if (playingId === transmission.id) {
      // Stop current playback
      await audioService.stopPlayback();
      setPlayingId(null);
    } else {
      // Start playback
      setPlayingId(transmission.id);
      try {
        await audioService.playAudio(transmission.audio_url);
        setPlayingId(null); // Will be cleared when playback completes
      } catch (error) {
        logger.error('Error playing transmission:', error);
        setPlayingId(null);
        Alert.alert('Playback Error', 'Could not play this transmission');
      }
    }
  };

  const formatTransmissionTime = (timestamp) => {
    const now = new Date();
    const txTime = new Date(timestamp);
    const diffMs = now - txTime;
    const diffMins = Math.floor(diffMs / 60000);

    if (diffMins < 1) return 'Just now';
    if (diffMins < 60) return `${diffMins} min ago`;
    if (diffMins < 1440) return `${Math.floor(diffMins / 60)}h ago`;
    return `${Math.floor(diffMins / 1440)}d ago`;
  };

  const formatDuration = (seconds) => {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return mins > 0 ? `${mins}:${secs.toString().padStart(2, '0')}` : `0:${secs.toString().padStart(2, '0')}`;
  };

  const handleAlertUser = () => {
    console.log('Alert sent to channel:', activeChannel);
    // Add logic to send alert to channel users
    
    // Add to recent activity
    const newActivity = {
      id: Date.now(),
      user: 'You',
      message: 'Sent alert to channel',
      time: 'Just now',
      channel: channels.find(c => c.id === activeChannel)?.name || 'Unknown'
    };
    setRecentActivity(prev => [newActivity, ...prev.slice(0, 4)]);
  };

  const handleChannelSwitch = (channelId) => {
    setActiveChannel(channelId);
    Alert.alert(
      'Channel Switched',
      `Now connected to ${channels.find(c => c.id === channelId)?.name}`,
      [{ text: 'OK' }]
    );
  };

  const toggleUserStatus = () => {
    const statuses = ['online', 'busy', 'inactive'];
    const currentIndex = statuses.indexOf(userStatus);
    const nextStatus = statuses[(currentIndex + 1) % statuses.length];
    setUserStatus(nextStatus);
  };

  const getChannelIcon = (channel) => {
    switch (channel.id) {
      case 'emergency':
        return 'warning';
      case 'main':
        return 'radio';
      case 'training':
        return 'school';
      default:
        return 'location';
    }
  };

  const activeChannelData = channels.find(c => c.id === activeChannel);

  // Render tab content
  const renderTabContent = () => {
    switch (activeTab) {
      case 'talk':
        return (
          <View style={styles.talkContainer}>
            {/* <ZelloPTTButton
              onStartTalking={handleStartTalking}
              onStopTalking={handleStopTalking}
              onAlertUser={handleAlertUser}
              isConnected={isConnected}
              userStatus={userStatus}
              channelName={activeChannelData?.name}
            /> */}
          </View>
        );

      case 'messages':
        return (
          <ScrollView style={styles.messagesContainer}>
            {loadingTransmissions && (
              <View style={styles.loadingContainer}>
                <ActivityIndicator size="small" color={COLORS.vegasGold} />
                <Text style={styles.loadingText}>Loading transmissions...</Text>
              </View>
            )}

            {!loadingTransmissions && voiceTransmissions.length === 0 && (
              <View style={styles.emptyState}>
                <Ionicons name="mic-off-outline" size={48} color={COLORS.textSecondary} />
                <Text style={styles.emptyText}>No voice messages yet</Text>
                <Text style={styles.emptySubtext}>Press PTT to start talking</Text>
              </View>
            )}

            {voiceTransmissions.map((transmission) => (
              <View key={transmission.id} style={styles.messageItem}>
                <View style={styles.messageHeader}>
                  <Text style={styles.messageUser}>{transmission.user_name || 'Unknown'}</Text>
                  <Text style={styles.messageTime}>{formatTransmissionTime(transmission.timestamp)}</Text>
                </View>

                {transmission.transcription && (
                  <Text style={styles.messageText}>{transmission.transcription}</Text>
                )}

                <View style={styles.messageControls}>
                  <TouchableOpacity
                    style={styles.playButton}
                    onPress={() => handlePlayTransmission(transmission)}
                    disabled={!transmission.audio_url}
                  >
                    <Ionicons
                      name={playingId === transmission.id ? 'pause' : 'play'}
                      size={16}
                      color={transmission.audio_url ? COLORS.vegasGold : COLORS.textSecondary}
                    />
                  </TouchableOpacity>
                  <Text style={styles.messageDuration}>
                    {formatDuration(transmission.duration || 0)}
                  </Text>
                </View>
              </View>
            ))}

            {/* Show mock data as fallback */}
            {!loadingTransmissions && voiceTransmissions.length === 0 && recentActivity.map((activity) => (
              <View key={activity.id} style={styles.messageItem}>
                <View style={styles.messageHeader}>
                  <Text style={styles.messageUser}>{activity.user}</Text>
                  <Text style={styles.messageTime}>{activity.time}</Text>
                </View>
                <Text style={styles.messageText}>{activity.message}</Text>
                <View style={styles.messageControls}>
                  <TouchableOpacity style={styles.playButton} disabled>
                    <Ionicons name="play" size={16} color={COLORS.textSecondary} />
                  </TouchableOpacity>
                  <Text style={styles.messageDuration}>0:00</Text>
                </View>
              </View>
            ))}
          </ScrollView>
        );

      case 'users':
        return (
          <ScrollView style={styles.usersContainer}>
            <Text style={styles.usersHeader}>USERS ({activeChannelData?.users})</Text>
            {(onlineUsersByChannel[activeChannel] || []).map((user) => (
              <View key={user.id} style={styles.userItemInline}>
                <View style={styles.userAvatar}>
                  <Text style={styles.userInitials}>{user.name.split(' ').map(n => n[0]).join('')}</Text>
                  <View style={[styles.userStatusIndicator, { backgroundColor: user.status === 'active' ? '#4CAF50' : '#FFC107' }]} />
                </View>
                <View style={styles.userDetails}>
                  <Text style={styles.userNameInline}>{user.name}</Text>
                  <Text style={styles.userStatusText}>{user.status === 'active' ? 'Available' : 'Busy'}</Text>
                </View>
              </View>
            ))}
          </ScrollView>
        );

      default:
        return null;
    }
  };

  return (
    <>
    <View style={styles.container}>
      {/* Top Navigation Tabs */}
      <View style={styles.tabBar}>
        <TouchableOpacity
          style={styles.tabButton}
          onPress={() => setActiveTab('talk')}
        >
          <Ionicons name="mic" size={24} color={activeTab === 'talk' ? COLORS.vegasGold : COLORS.textSecondary} />
          {activeTab === 'talk' && <View style={styles.tabIndicator} />}
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.tabButton}
          onPress={() => setActiveTab('users')}
        >
          <Ionicons name="people" size={24} color={activeTab === 'users' ? COLORS.vegasGold : COLORS.textSecondary} />
          {activeTab === 'users' && <View style={styles.tabIndicator} />}
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.tabButton}
          onPress={() => setActiveTab('messages')}
        >
          <Ionicons name="chatbubbles" size={24} color={activeTab === 'messages' ? COLORS.vegasGold : COLORS.textSecondary} />
          {activeTab === 'messages' && <View style={styles.tabIndicator} />}
        </TouchableOpacity>

        <TouchableOpacity style={styles.tabButton}>
          <Ionicons name="ellipsis-vertical" size={24} color={COLORS.textSecondary} />
        </TouchableOpacity>
      </View>

      {/* Channel Header */}
      <TouchableOpacity
        style={styles.channelHeaderBar}
        onPress={() => setShowChannelSelector(true)}
        activeOpacity={0.7}
      >
        <View style={styles.channelInfo}>
          <Ionicons name={getChannelIcon(activeChannelData)} size={24} color={COLORS.vegasGold} />
          <View style={{ marginLeft: 12 }}>
            <Text style={styles.channelTitle}>{activeChannelData?.name}</Text>
            <Text style={styles.channelSubtitle}>{activeChannelData?.users} users</Text>
          </View>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <TouchableOpacity>
            <Ionicons name="refresh" size={20} color={COLORS.textSecondary} />
          </TouchableOpacity>
          <View style={[styles.connectionToggle, isConnected && styles.connectionToggleActive]}>
            <View style={[styles.connectionToggleThumb, isConnected && styles.connectionToggleThumbActive]} />
          </View>
          <TouchableOpacity>
            <Ionicons name="chevron-down" size={20} color={COLORS.textSecondary} />
          </TouchableOpacity>
        </View>
      </TouchableOpacity>

      {/* Tab Content */}
      {renderTabContent()}
    </View>

    {/* Online Users Modal */}
    <Modal
      visible={showOnlineUsers}
      transparent={true}
      animationType="slide"
      onRequestClose={() => setShowOnlineUsers(false)}
    >
      <View style={styles.modalOverlay}>
        <View style={styles.modalContent}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Online Users - {activeChannelData?.name}</Text>
            <TouchableOpacity onPress={() => setShowOnlineUsers(false)}>
              <Ionicons name="close" size={24} color={COLORS.textPrimary} />
            </TouchableOpacity>
          </View>

          <ScrollView style={styles.usersList}>
            {(onlineUsersByChannel[activeChannel] || []).map((user) => (
              <View key={user.id} style={styles.userItem}>
                <View style={styles.userInfo}>
                  <View style={[styles.userStatusDot, { backgroundColor: user.status === 'active' ? '#4CAF50' : '#FFC107' }]} />
                  <Text style={styles.userName}>{user.name}</Text>
                </View>
                <Text style={styles.userLocation}>{user.location}</Text>
              </View>
            ))}
          </ScrollView>
        </View>
      </View>
    </Modal>

    {/* Channel Selector Modal */}
    <Modal
      visible={showChannelSelector}
      transparent={true}
      animationType="slide"
      onRequestClose={() => setShowChannelSelector(false)}
    >
      <View style={styles.modalOverlay}>
        <View style={styles.modalContent}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Select Channel</Text>
            <TouchableOpacity onPress={() => setShowChannelSelector(false)}>
              <Ionicons name="close" size={24} color={COLORS.textPrimary} />
            </TouchableOpacity>
          </View>

          <ScrollView style={styles.usersList}>
            {channels.map((channel) => (
              <TouchableOpacity
                key={channel.id}
                style={styles.channelSelectorItem}
                onPress={() => {
                  handleChannelSwitch(channel.id);
                  setShowChannelSelector(false);
                }}
              >
                <View style={styles.channelSelectorInfo}>
                  <Ionicons name={getChannelIcon(channel)} size={24} color={COLORS.vegasGold} />
                  <View style={{ marginLeft: 12, flex: 1 }}>
                    <Text style={styles.channelSelectorName}>{channel.name}</Text>
                    <Text style={styles.channelSelectorMeta}>{channel.users} users • {channel.status}</Text>
                  </View>
                </View>
                {activeChannel === channel.id && (
                  <Ionicons name="checkmark-circle" size={24} color={COLORS.vegasGold} />
                )}
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>
      </View>
    </Modal>
    </>
  );
};

const getStatusColor = (status) => {
  switch (status) {
    case 'online':
      return '#4CAF50';
    case 'busy':
      return '#FF9800';
    case 'inactive':
      return '#9E9E9E';
    default:
      return '#9E9E9E';
  }
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  tabBar: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    backgroundColor: COLORS.background,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.1)',
    paddingTop: 8,
  },
  tabButton: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 12,
    position: 'relative',
  },
  tabIndicator: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 3,
    backgroundColor: COLORS.vegasGold,
  },
  channelHeaderBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    backgroundColor: COLORS.cardBackground,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.05)',
  },
  channelInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  channelTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: COLORS.textPrimary,
  },
  channelSubtitle: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  connectionToggle: {
    width: 40,
    height: 24,
    borderRadius: 12,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    padding: 2,
    justifyContent: 'center',
  },
  connectionToggleActive: {
    backgroundColor: COLORS.vegasGold,
  },
  connectionToggleThumb: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#FFF',
  },
  connectionToggleThumbActive: {
    marginLeft: 16,
  },
  talkContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  messagesContainer: {
    flex: 1,
    padding: 16,
  },
  messageItem: {
    backgroundColor: COLORS.cardBackground,
    padding: 12,
    borderRadius: 8,
    marginBottom: 8,
  },
  messageHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  messageUser: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  messageTime: {
    fontSize: 12,
    color: COLORS.textSecondary,
  },
  messageText: {
    fontSize: 14,
    color: COLORS.textSecondary,
    marginBottom: 8,
  },
  messageControls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  playButton: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: 'rgba(174, 163, 109, 0.2)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  messageDuration: {
    fontSize: 12,
    color: COLORS.textSecondary,
  },
  usersContainer: {
    flex: 1,
    padding: 16,
  },
  usersHeader: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textSecondary,
    marginBottom: 16,
    letterSpacing: 1,
  },
  userItemInline: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.05)',
  },
  userAvatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: COLORS.cardBackground,
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
    marginRight: 12,
  },
  userInitials: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  userStatusIndicator: {
    position: 'absolute',
    bottom: 2,
    right: 2,
    width: 12,
    height: 12,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: COLORS.background,
  },
  userDetails: {
    flex: 1,
  },
  userNameInline: {
    fontSize: 16,
    fontWeight: '500',
    color: COLORS.textPrimary,
    marginBottom: 2,
  },
  userStatusText: {
    fontSize: 14,
    color: COLORS.textSecondary,
  },
  contentContainer: {
    padding: 16,
    paddingBottom: 40,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    color: COLORS.textPrimary,
  },
  statusButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.cardBackground,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginRight: 6,
  },
  statusText: {
    fontSize: 12,
    color: COLORS.textSecondary,
    textTransform: 'capitalize',
  },
  connectionStatus: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 12,
    marginBottom: 20,
  },
  connected: {
    backgroundColor: 'rgba(76, 175, 80, 0.1)',
  },
  disconnected: {
    backgroundColor: 'rgba(244, 67, 54, 0.1)',
  },
  connectionText: {
    fontSize: 14,
    fontWeight: '600',
    marginLeft: 8,
  },
  activeChannelCard: {
    backgroundColor: COLORS.cardBackground,
    borderRadius: 12,
    padding: 16,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: 'rgba(174, 163, 109, 0.3)',
  },
  channelHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  activeChannelName: {
    fontSize: 18,
    fontWeight: 'bold',
    color: COLORS.vegasGold,
    marginLeft: 12,
    flex: 1,
  },
  usersIconButton: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: 8,
  },
  usersIconText: {
    fontSize: 12,
    color: COLORS.vegasGold,
    marginTop: 2,
    fontWeight: '600',
  },
  channelList: {
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: COLORS.textPrimary,
    marginBottom: 12,
  },
  channelItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: COLORS.cardBackground,
    padding: 12,
    borderRadius: 8,
    marginBottom: 8,
  },
  activeChannelItem: {
    borderWidth: 1,
    borderColor: COLORS.vegasGold,
    backgroundColor: 'rgba(174, 163, 109, 0.1)',
  },
  channelInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  channelDetails: {
    marginLeft: 12,
  },
  channelName: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  channelMeta: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  recentActivity: {
    marginBottom: 24,
  },
  activityItem: {
    backgroundColor: COLORS.cardBackground,
    padding: 12,
    borderRadius: 8,
    marginBottom: 8,
  },
  activityHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  activityUser: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.vegasGold,
  },
  activityTime: {
    fontSize: 12,
    color: COLORS.textSecondary,
  },
  activityMessage: {
    fontSize: 14,
    color: COLORS.textPrimary,
    marginBottom: 4,
  },
  activityChannel: {
    fontSize: 12,
    color: COLORS.textSecondary,
    fontStyle: 'italic',
  },
  quickActions: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    backgroundColor: COLORS.cardBackground,
    borderRadius: 12,
    padding: 16,
  },
  quickActionButton: {
    alignItems: 'center',
  },
  quickActionText: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginTop: 4,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: COLORS.background,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: '80%',
    paddingBottom: 20,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.1)',
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: COLORS.vegasGold,
  },
  usersList: {
    padding: 16,
  },
  userItem: {
    backgroundColor: COLORS.cardBackground,
    padding: 16,
    borderRadius: 12,
    marginBottom: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  userInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  userStatusDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  userName: {
    fontSize: 16,
    fontWeight: '500',
    color: COLORS.textPrimary,
  },
  userLocation: {
    fontSize: 14,
    color: COLORS.textSecondary,
  },
  channelSelectorItem: {
    backgroundColor: COLORS.cardBackground,
    padding: 16,
    borderRadius: 12,
    marginBottom: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  channelSelectorInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  channelSelectorName: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.textPrimary,
    marginBottom: 4,
  },
  channelSelectorMeta: {
    fontSize: 14,
    color: COLORS.textSecondary,
  },
  loadingContainer: {
    padding: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingText: {
    fontSize: 14,
    color: COLORS.textSecondary,
    marginTop: 12,
  },
  emptyState: {
    padding: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyText: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.textPrimary,
    marginTop: 16,
  },
  emptySubtext: {
    fontSize: 14,
    color: COLORS.textSecondary,
    marginTop: 8,
  },
});

export default VoiceRadioScreen;
