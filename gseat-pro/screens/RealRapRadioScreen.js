import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  FlatList,
  ScrollView,
  TextInput,
  Modal,
  Alert,
  Vibration,
  Platform,
  KeyboardAvoidingView,
  PermissionsAndroid,
  Image,
  ActivityIndicator,
  Animated,
} from 'react-native';
// import ReactNativeHapticFeedback from 'react-native-haptic-feedback';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { supabase } from '../utils/supabase';
import AsyncStorage from '@react-native-async-storage/async-storage';
import AudioService from '../services/voice/AudioService';
import RadioConferenceService from '../services/voice/RadioConferenceService';
import authValetService from '../services/auth/AuthValetService';
import AssignmentRadioIntegrationService from '../services/AssignmentRadioIntegrationService.js';
import AudioTranscriptionService from '../services/voice/AudioTranscriptionService.js';

const RealRapRadioScreen = ({ navigation, route }) => {
  const [activeTab, setActiveTab] = useState('radio');
  const [channelSubTab, setChannelSubTab] = useState('radio'); // 'radio' or 'history'
  const [textMessage, setTextMessage] = useState('');
  const [assignmentContext, setAssignmentContext] = useState(null);
  const [channels, setChannels] = useState([]);
  const [conversations, setConversations] = useState([]);
  const [recentChats, setRecentChats] = useState([]);
  const [activeValets, setActiveValets] = useState([]);
  const [favoriteValets, setFavoriteValets] = useState([]);
  const [recentValets, setRecentValets] = useState([]);
  const [valetsLoading, setValetsLoading] = useState(false);
  const [valetsPage, setValetsPage] = useState(1);
  const [hasMoreValets, setHasMoreValets] = useState(true);
  const [currentChannel, setCurrentChannel] = useState(null);
  const [currentConversation, setCurrentConversation] = useState(null);
  const [messages, setMessages] = useState([]);
  const [isRecording, setIsRecording] = useState(false);
  const [isPTTPressed, setIsPTTPressed] = useState(false);
  const [onlineUsers, setOnlineUsers] = useState({});
  const [searchQuery, setSearchQuery] = useState('');
  const [showNewChannelModal, setShowNewChannelModal] = useState(false);
  const [newChannelName, setNewChannelName] = useState('');
  const [newChannelDescription, setNewChannelDescription] = useState('');
  const [user, setUser] = useState(null);
  const [unreadCounts, setUnreadCounts] = useState({});
  const [playingMessageId, setPlayingMessageId] = useState(null);
  const [voiceMessageLimit, setVoiceMessageLimit] = useState(300); // 5 minutes in seconds
  const [lastActiveChannelId, setLastActiveChannelId] = useState(null);
  const [lastActiveConversationId, setLastActiveConversationId] = useState(null);
  const [needsDefaultChannel, setNeedsDefaultChannel] = useState(false);
  const [messageTranscriptions, setMessageTranscriptions] = useState({});
  const [isPhoneSilent, setIsPhoneSilent] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [messageToDelete, setMessageToDelete] = useState(null);

  // Real-time radio state
  const [isInRadioChannel, setIsInRadioChannel] = useState(false);
  const [isTransmitting, setIsTransmitting] = useState(false);
  const [radioMode, setRadioMode] = useState('group'); // 'group' or '1on1'

  // PTT pulsating animation
  const pulseAnim = useRef(new Animated.Value(1)).current;

  // Services - use singletons directly
  const audioService = AudioService; // Keep for legacy recording
  const radioService = RadioConferenceService; // New real-time radio
  const recording = useRef(null);
  const recordSubscription = useRef(null);
  const playbackSubscription = useRef(null);
  const messagesSubscription = useRef(null);
  const presenceSubscription = useRef(null);
  const messageEndRef = useRef(null);

  const CHANNEL_TYPES = {
    GENERAL: 'general',
    LOCATION: 'location',
    MANAGEMENT: 'management',
    EMERGENCY: 'emergency',
    TEAM: 'team'
  };

  const HAPTIC_OPTIONS = {
    enableVibrateFallback: true,
    ignoreAndroidSystemSettings: false,
  };

  const triggerHaptic = useCallback(pattern => {
    try {
      // Use simple vibration instead of haptic feedback to avoid import issues
      Vibration.vibrate(pattern === 'impactLight' ? 25 : 50);
    } catch (error) {
      console.log('Haptic feedback not available');
    }
  }, []);

  // Simple silent mode detection (basic implementation)
  const checkPhoneSilentMode = useCallback(async () => {
    try {
      // Simple heuristic: if we can't play a very quiet test sound, phone might be silent
      // This is a basic implementation - in production you'd use a proper volume detection library
      setIsPhoneSilent(false); // Default to not silent for now
      // TODO: Implement proper silent mode detection with react-native-system-setting or similar
    } catch (error) {
      console.log('Silent mode detection not available');
      setIsPhoneSilent(false);
    }
  }, []);

  // Pulsating animation for PTT button when transmitting
  useEffect(() => {
    if (isTransmitting) {
      // Start pulsating animation
      Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, {
            toValue: 1.15,
            duration: 600,
            useNativeDriver: true,
          }),
          Animated.timing(pulseAnim, {
            toValue: 1,
            duration: 600,
            useNativeDriver: true,
          }),
        ])
      ).start();
    } else {
      // Reset to normal size when not transmitting
      Animated.timing(pulseAnim, {
        toValue: 1,
        duration: 200,
        useNativeDriver: true,
      }).start();
    }
  }, [isTransmitting, pulseAnim]);

  useEffect(() => {
    loadUserData();
    loadChannels();
    loadConversations();
    loadRecentChats();
    loadVoiceSettings();
    loadLastActiveChannel(); // Load last used channel/conversation
    setupAudioPermissions();
    setupRealtimeSubscriptions();
    checkPhoneSilentMode();

    // Initialize transcription service
    AudioTranscriptionService.initialize().catch(error => {
      console.error('Failed to initialize transcription service:', error);
    });

    // Handle route params for assignment context
    if (route?.params?.assignmentContext) {
      setAssignmentContext(route.params.assignmentContext);
      console.log('📻 Assignment context received:', route.params.assignmentContext);
    }

    // Handle initial channel from route params
    if (route?.params?.initialChannel) {
      console.log('📻 Initial channel received:', route.params.initialChannel);
      setCurrentChannel(route.params.initialChannel);
      setCurrentConversation(null);
      loadMessages(route.params.initialChannel.id, null);
    }

    return () => {
      cleanupSubscriptions();
      cleanupAudio();
    };
  }, [route?.params]);

  // Load valets once user data is available
  useEffect(() => {
    if (user?.id) {
      loadActiveValets(); // Load active valets for People tab
    }
  }, [user]);

  const loadUserData = async () => {
    try {
      // Use the centralized auth-valet service
      const userData = await authValetService.getCurrentUserWithProfile();

      if (userData) {
        setUser(userData);
        console.log('📻 User loaded via AuthValetService:', {
          authUserId: userData.auth_user_id,
          valetId: userData.id,
          email: userData.email,
          isActive: userData.is_active
        });
      } else {
        console.warn('📻 No user data available from AuthValetService');
      }
    } catch (error) {
      console.error('Error loading user data:', error);
    }
  };

  const loadVoiceSettings = async () => {
    try {
      const settings = await AsyncStorage.getItem('voiceSettings');
      if (settings) {
        const { messageLimit } = JSON.parse(settings);
        setVoiceMessageLimit(messageLimit || 300); // Default 5 minutes
      }
    } catch (error) {
      console.error('Error loading voice settings:', error);
    }
  };

  const loadLastActiveChannel = async () => {
    try {
      console.log('📻 Loading last active channel...');

      // First check for auto-joined assignment channel
      const activeRadioChannel = await AsyncStorage.getItem('activeRadioChannel');
      if (activeRadioChannel) {
        const channelData = JSON.parse(activeRadioChannel);
        console.log('📻 Found auto-joined assignment channel:', channelData.name);

        // Create channel object for assignment location
        const assignmentChannel = {
          id: channelData.id,
          name: channelData.name,
          type: 'location',
          description: `Live radio for ${channelData.location}`,
          icon: 'location-on',
          memberCount: 0,
          isDefault: false,
          location: channelData.location,
          autoJoined: true
        };

        setCurrentChannel(assignmentChannel);
        setCurrentConversation(null);
        loadMessages(assignmentChannel.id, null);
        console.log('📻 Auto-joined assignment channel:', assignmentChannel.name);
        return;
      }

      // Fallback to last active channel
      const lastActive = await AsyncStorage.getItem('lastActiveRealRap');
      if (lastActive) {
        const { channelId, conversationId, type } = JSON.parse(lastActive);
        console.log('📻 Found last active:', { channelId, conversationId, type });

        if (type === 'channel' && channelId) {
          // Store for later when channels load
          setLastActiveChannelId(channelId);
        } else if (type === 'conversation' && conversationId) {
          // Store for later when conversations load
          setLastActiveConversationId(conversationId);
        }
      }

      // Always ensure we have a default channel ready
      setNeedsDefaultChannel(true);
    } catch (error) {
      console.error('Error loading last active channel:', error);
      setNeedsDefaultChannel(true);
    }
  };

  const saveLastActiveChannel = async (channel, conversation) => {
    try {
      const lastActive = {
        channelId: channel?.id || null,
        conversationId: conversation?.id || null,
        type: channel ? 'channel' : 'conversation',
        timestamp: new Date().toISOString()
      };
      await AsyncStorage.setItem('lastActiveRealRap', JSON.stringify(lastActive));
    } catch (error) {
      console.error('Error saving last active channel:', error);
    }
  };

  const loadActiveValets = async (page = 1, append = false) => {
    if (valetsLoading) return;

    // Don't load valets if user isn't loaded yet
    if (!user?.id) {
      console.log('📻 Skipping valet load - user not loaded yet');
      return;
    }

    try {
      setValetsLoading(true);

      // Load favorites and recents first (only on first page)
      if (page === 1) {
        await loadFavoriteValets();
        await loadRecentValets();
      }

      // First, get the current user's rosters (clients they work with)
      const { data: userRosters, error: userRostersError } = await supabase
        .from('rosters')
        .select('client_id')
        .eq('valet_id', user.id)
        .eq('is_active', true);

      if (userRostersError) {
        console.error('Error loading user rosters:', userRostersError);
        // Fallback to loading all active valets if roster query fails
        await loadAllActiveValets(page, append);
        return;
      }

      if (!userRosters || userRosters.length === 0) {
        console.log('📻 No rosters found for user, loading all active valets as fallback');
        // Fallback to loading all active valets if no rosters found
        await loadAllActiveValets(page, append);
        return;
      }

      const userClientIds = userRosters.map(roster => roster.client_id);
      console.log('📻 Loading valets with shared clients:', userClientIds.length, 'clients');

      // Load active valets with pagination who share badges with current user
      const pageSize = 20;
      const from = (page - 1) * pageSize;
      const to = from + pageSize - 1;

      // Query valets who share clients with the current user
      const { data: sharedClientUsers, error: sharedError } = await supabase
        .from('rosters')
        .select(`
          valet_id,
          client_id,
          valets!inner (
            id,
            first_name,
            last_name,
            email,
            phone,
            status,
            updated_at,
            is_active
          )
        `)
        .in('client_id', userClientIds)
        .neq('valet_id', user.id) // Exclude current user
        .eq('is_active', true)
        .eq('valets.is_active', true)
        .order('created_at', { ascending: false })
        .range(from, to);

      if (sharedError) {
        console.error('Error loading valets with shared clients:', sharedError);
        // Fallback to all active valets
        await loadAllActiveValets(page, append);
        return;
      }

      // Process and deduplicate valets (same valet might work with multiple shared clients)
      const valetMap = new Map();
      (sharedClientUsers || []).forEach(item => {
        const valet = item.valets;
        if (valet && !valetMap.has(valet.id)) {
          valetMap.set(valet.id, {
            ...valet,
            name: `${valet.first_name} ${valet.last_name}`.trim(),
            isOnline: valet.updated_at &&
              new Date(valet.updated_at) > new Date(Date.now() - 15 * 60 * 1000),
            location: 'Available',
            sharedClients: userClientIds.filter(clientId =>
              sharedClientUsers.some(u => u.valet_id === valet.id && u.client_id === clientId)
            ).length
          });
        }
      });

      const processedValets = Array.from(valetMap.values());
      console.log(`📻 Loaded ${processedValets.length} valets with shared clients`);

      if (append) {
        setActiveValets(prev => [...prev, ...processedValets]);
      } else {
        setActiveValets(processedValets);
      }

      setHasMoreValets(processedValets.length === pageSize);
      setValetsPage(page);

    } catch (error) {
      console.error('Error loading active valets:', error);
      // Fallback to all active valets on error
      await loadAllActiveValets(page, append);
    } finally {
      setValetsLoading(false);
    }
  };

  // Fallback function to load all active valets
  const loadAllActiveValets = async (page = 1, append = false) => {
    try {
      const pageSize = 20;
      const from = (page - 1) * pageSize;
      const to = from + pageSize - 1;

      const { data: valets, error } = await supabase
        .from('valets')
        .select(`
          id,
          first_name,
          last_name,
          email,
          phone,
          status,
          updated_at
        `)
        .eq('is_active', true)
        .neq('id', user.id) // Exclude current user
        .order('updated_at', { ascending: false })
        .range(from, to);

      if (error) {
        console.error('Error loading all active valets:', error);
        return;
      }

      const processedValets = (valets || []).map(valet => ({
        ...valet,
        name: `${valet.first_name} ${valet.last_name}`.trim(),
        isOnline: valet.updated_at &&
          new Date(valet.updated_at) > new Date(Date.now() - 15 * 60 * 1000),
        location: 'Available' // Remove location_id reference
      }));

      if (append) {
        setActiveValets(prev => [...prev, ...processedValets]);
      } else {
        setActiveValets(processedValets);
      }

      setHasMoreValets(processedValets.length === pageSize);
      setValetsPage(page);

    } catch (error) {
      console.error('Error in fallback valet loading:', error);
    }
  };

  const loadFavoriteValets = async () => {
    try {
      // Load user's favorite valets from preferences or a favorites table
      const favorites = await AsyncStorage.getItem('favoriteValets');
      if (favorites) {
        const favoriteIds = JSON.parse(favorites);

        const { data: favoriteValets, error } = await supabase
          .from('valets')
          .select(`
            id,
            first_name,
            last_name,
            email,
            status,
            updated_at,
            location_id
          `)
          .in('id', favoriteIds)
          .eq('active', true);

        if (!error && favoriteValets) {
          const processedFavorites = favoriteValets.map(valet => ({
            ...valet,
            name: `${valet.first_name} ${valet.last_name}`.trim(),
            isOnline: valet.updated_at &&
              new Date(valet.updated_at) > new Date(Date.now() - 15 * 60 * 1000),
            location: valet.location_id ? `Location ${valet.location_id}` : 'No Location',
            isFavorite: true
          }));

          setFavoriteValets(processedFavorites);
        }
      }
    } catch (error) {
      console.error('Error loading favorite valets:', error);
    }
  };

  const loadRecentValets = async () => {
    try {
      // Load recent voice message conversations
      const { data: recentMessages, error } = await supabase
        .from('radio_messages')
        .select(`
          sender_id,
          created_at,
          sender:sender_id(
            id,
            first_name,
            last_name,
            email,
            status,
            updated_at,
            location_id
          )
        `)
        .eq('type', 'voice')
        .neq('sender_id', user?.id)
        .order('created_at', { ascending: false })
        .limit(10);

      if (!error && recentMessages) {
        // Get unique recent valets
        const uniqueValets = new Map();
        recentMessages.forEach(msg => {
          if (msg.sender && !uniqueValets.has(msg.sender.id)) {
            uniqueValets.set(msg.sender.id, {
              ...msg.sender,
              name: `${msg.sender.first_name} ${msg.sender.last_name}`.trim(),
              isOnline: msg.sender.updated_at &&
                new Date(msg.sender.updated_at) > new Date(Date.now() - 15 * 60 * 1000),
              location: msg.sender.location_id ? `Location ${msg.sender.location_id}` : 'No Location',
              lastMessageAt: msg.created_at,
              isRecent: true
            });
          }
        });

        setRecentValets(Array.from(uniqueValets.values()).slice(0, 5));
      }
    } catch (error) {
      console.error('Error loading recent valets:', error);
    }
  };

  const setupAudioPermissions = async () => {
    try {
      if (Platform.OS === 'android') {
        const micPermission = await PermissionsAndroid.request(
          PermissionsAndroid.PERMISSIONS.RECORD_AUDIO,
          {
            title: 'Microphone Permission',
            message: 'RealRap Radio needs access to your microphone for push-to-talk.',
            buttonPositive: 'OK',
          },
        );

        if (micPermission !== PermissionsAndroid.RESULTS.GRANTED) {
          Alert.alert('Permission Required', 'Microphone permission is required for push-to-talk.');
        }

        // Note: Storage permissions not needed on modern Android (API 29+)
        // Audio files are saved to app-specific storage automatically
      } else {
        // iOS permissions are handled by AudioService
        const permissionGranted = await audioService.requestPermissions();
        if (!permissionGranted) {
          Alert.alert('Permission Required', 'Microphone permission is required for push-to-talk.');
        }
      }
    } catch (error) {
      console.error('Error setting up audio permissions:', error);
    }
  };

  const loadChannels = async () => {
    try {
      // Non-location based channels with proper UUIDs
      const systemChannels = [
        {
          id: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890', // Council UUID
          name: 'Council',
          type: CHANNEL_TYPES.MANAGEMENT,
          description: 'Leadership and management discussions',
          icon: 'account-balance',
          memberCount: 0,
          isDefault: true,
          priority: true,
          channelKey: 'council'
        },
        {
          id: 'b2c3d4e5-f6g7-8901-bcde-f12345678901', // RoundTable UUID
          name: 'RoundTable',
          type: CHANNEL_TYPES.TEAM,
          description: 'Team discussions and collaboration',
          icon: 'group',
          memberCount: 0,
          isDefault: true,
          channelKey: 'roundtable'
        },
        {
          id: 'c3d4e5f6-g7h8-9012-cdef-123456789012', // ODVCentral UUID
          name: 'ODVCentral',
          type: CHANNEL_TYPES.GENERAL,
          description: 'Company-wide announcements and updates',
          icon: 'business',
          memberCount: 0,
          isDefault: true,
          channelKey: 'odvcentral'
        },
        {
          id: 'd4e5f6g7-h8i9-0123-def1-234567890123', // Emergencies UUID
          name: 'Emergencies',
          type: CHANNEL_TYPES.EMERGENCY,
          description: 'Emergency communications only',
          icon: 'warning',
          memberCount: 0,
          isDefault: true,
          priority: true,
          channelKey: 'emergencies'
        }
      ];

      const { data: locationChannels } = await supabase
        .from('locations')
        .select('id, name, address')
        .eq('active', true);

      // Create RealRap and GSeat channels for each location
      const locationBasedChannels = [];
      (locationChannels || []).forEach(loc => {
        // RealRap channel for this location
        locationBasedChannels.push({
          id: `realrap_${loc.id}`,
          name: `${loc.name} - RealRap`,
          type: CHANNEL_TYPES.LOCATION,
          description: `RealRap radio for ${loc.name}`,
          icon: 'radio',
          locationId: loc.id,
          channelType: 'realrap',
          memberCount: 0
        });

        // GSeat channel for this location
        locationBasedChannels.push({
          id: `gseat_${loc.id}`,
          name: `${loc.name} - GSeat`,
          type: CHANNEL_TYPES.LOCATION,
          description: `GSeat operations for ${loc.name}`,
          icon: 'directions-car',
          locationId: loc.id,
          channelType: 'gseat',
          memberCount: 0
        });
      });

      const { data: customChannels } = await supabase
        .from('radio_channels')
        .select('*')
        .order('created_at', { ascending: false });

      // Combine all channels: System channels first, then location-based, then custom
      const allChannels = [
        ...systemChannels,
        ...locationBasedChannels,
        ...(customChannels || [])
      ];

      setChannels(allChannels);
      loadUnreadCounts(allChannels);

      // Auto-select channel after loading
      autoSelectChannel(allChannels);
    } catch (error) {
      console.error('Error loading channels:', error);
      // Even on error, try to set a default
      autoSelectChannel([]);
    }
  };

  const autoSelectChannel = (availableChannels) => {
    console.log('📻 Auto-selecting channel...', {
      availableChannels: availableChannels.length,
      lastActiveChannelId,
      lastActiveConversationId,
      needsDefaultChannel,
      currentChannel: currentChannel?.name
    });

    // Don't override if already have a channel
    if (currentChannel || currentConversation) {
      console.log('📻 Already have active channel/conversation, skipping auto-select');
      return;
    }

    // Try to restore last active channel
    if (lastActiveChannelId) {
      const channel = availableChannels.find(ch => ch.id === lastActiveChannelId);
      if (channel) {
        console.log('📻 Restoring last active channel:', channel.name);
        setCurrentChannel(channel);
        setCurrentConversation(null);
        loadMessages(channel.id, null);
        return;
      }
    }

    // Try to restore last active conversation (will be handled when conversations load)
    if (lastActiveConversationId) {
      console.log('📻 Will restore conversation when conversations load');
      return;
    }

    // Default to first available channel
    if (availableChannels.length > 0) {
      const defaultChannel = availableChannels.find(ch => ch.channelKey === 'council') || availableChannels[0];
      console.log('📻 Setting default channel:', defaultChannel.name);
      setCurrentChannel(defaultChannel);
      setCurrentConversation(null);
      loadMessages(defaultChannel.id, null);
    } else {
      console.log('📻 No channels available for auto-select');
    }
  };

  const loadConversations = async () => {
    if (!user) return;

    try {
      const { data } = await supabase
        .from('radio_conversations')
        .select(`
          *,
          participants:radio_conversation_participants(
            user_id,
            users:user_id(id, name, email)
          ),
          last_message:radio_messages(
            content,
            created_at,
            sender:sender_id(name)
          )
        `)
        .or(`participant_ids.cs.{${user.id}}`)
        .order('last_activity', { ascending: false });

      setConversations(data || []);
      loadUnreadCounts(data || [], 'conversation');

      // Try to restore last active conversation if we have one
      if (lastActiveConversationId && !currentChannel && !currentConversation) {
        const conversation = (data || []).find(conv => conv.id === lastActiveConversationId);
        if (conversation) {
          console.log('📻 Restoring last active conversation:', conversation.name);
          setCurrentConversation(conversation);
          setCurrentChannel(null);
          loadMessages(null, conversation.id);
        }
      }
    } catch (error) {
      console.error('Error loading conversations:', error);
    }
  };

  const loadRecentChats = async () => {
    try {
      const stored = await AsyncStorage.getItem('recentRadioChats');
      if (stored) {
        setRecentChats(JSON.parse(stored));
      }
    } catch (error) {
      console.error('Error loading recent chats:', error);
    }
  };

  const loadUnreadCounts = async (items, type = 'channel') => {
    if (!user) return;

    try {
      const counts = {};
      for (const item of items) {
        const lastRead = await AsyncStorage.getItem(`lastRead_${type}_${item.id}`);
        
        const { count } = await supabase
          .from('radio_messages')
          .select('*', { count: 'exact', head: true })
          .eq(type === 'channel' ? 'channel_id' : 'conversation_id', item.id)
          .gt('created_at', lastRead || new Date(0).toISOString());

        if (count > 0) {
          counts[item.id] = count;
        }
      }
      setUnreadCounts(prev => ({ ...prev, ...counts }));
    } catch (error) {
      console.error('Error loading unread counts:', error);
    }
  };

  const setupRealtimeSubscriptions = () => {
    messagesSubscription.current = supabase
      .channel('radio_messages')
      .on('postgres_changes', {
        event: 'INSERT',
        schema: 'public',
        table: 'radio_messages'
      }, handleNewMessage)
      .subscribe();

    // Subscribe to live transmission events for real-time radio coordination
    const transmissionSubscription = supabase
      .channel('radio_transmission_events')
      .on('postgres_changes', {
        event: 'INSERT',
        schema: 'public',
        table: 'radio_transmission_events'
      }, handleLiveTransmissionEvent)
      .subscribe();

    presenceSubscription.current = supabase
      .channel('radio_presence')
      .on('presence', { event: 'sync' }, () => {
        const state = presenceSubscription.current.presenceState();
        const users = {};
        Object.keys(state).forEach(key => {
          const presence = state[key][0];
          users[presence.user_id] = {
            ...presence,
            lastSeen: new Date()
          };
        });
        setOnlineUsers(users);
      })
      .on('presence', { event: 'join' }, ({ key, newPresences }) => {
        const presence = newPresences[0];
        setOnlineUsers(prev => ({
          ...prev,
          [presence.user_id]: { ...presence, lastSeen: new Date() }
        }));
      })
      .on('presence', { event: 'leave' }, ({ key, leftPresences }) => {
        const presence = leftPresences[0];
        setOnlineUsers(prev => {
          const updated = { ...prev };
          delete updated[presence.user_id];
          return updated;
        });
      })
      .subscribe(async (status) => {
        if (status === 'SUBSCRIBED' && user) {
          await presenceSubscription.current.track({
            user_id: user.id,
            online_at: new Date().toISOString(),
            user_name: user.name || user.email
          });
        }
      });
  };

  const handleNewMessage = async (payload) => {
    const message = payload.new;

    // Load sender data for the new message
    let messageWithSender = message;
    if (message.sender_id) {
      try {
        const { data: senderData } = await supabase
          .from('valets')
          .select('id, first_name, last_name, email')
          .eq('id', message.sender_id)
          .single();

        messageWithSender = {
          ...message,
          sender: senderData
        };
      } catch (error) {
        console.error('Failed to load sender data:', error);
      }
    }

    if (currentChannel?.id === message.channel_id ||
        currentConversation?.id === message.conversation_id) {
      setMessages(prev => [...prev, messageWithSender]);
      messageEndRef.current?.scrollToEnd();

      if (message.type === 'voice' && message.sender_id !== user?.id) {
        playVoiceMessage(messageWithSender);
      }
    } else {
      Vibration.vibrate(100);

      const channelId = message.channel_id || message.conversation_id;
      setUnreadCounts(prev => ({
        ...prev,
        [channelId]: (prev[channelId] || 0) + 1
      }));
    }
  };

  const handleLiveTransmissionEvent = (payload) => {
    const event = payload.new;
    console.log('📻 Live transmission event:', event);

    // Only handle events for current channel
    if (currentChannel?.id !== event.channel_id) {
      return;
    }

    // Don't handle our own transmission events
    if (event.sender_id === user?.id) {
      return;
    }

    switch (event.event_type) {
      case 'start_transmission':
        console.log('📻 Someone started transmitting');
        // Show "User is transmitting" indicator
        setOnlineUsers(prev => ({
          ...prev,
          [event.sender_id]: {
            ...prev[event.sender_id],
            isTransmitting: true,
            transmissionStarted: new Date()
          }
        }));
        break;

      case 'end_transmission':
        console.log('📻 Transmission ended');
        // Remove "User is transmitting" indicator
        setOnlineUsers(prev => ({
          ...prev,
          [event.sender_id]: {
            ...prev[event.sender_id],
            isTransmitting: false
          }
        }));
        break;

      case 'audio_chunk':
        // In production, this would handle real-time audio streaming
        console.log('📻 Audio chunk received (live streaming)');
        break;
    }
  };

  const joinChannel = async (channel) => {
    try {
      // Leave current radio channel before switching
      await leaveRadioChannel();

      setCurrentChannel(channel);
      setCurrentConversation(null);

      // Save as last active
      await saveLastActiveChannel(channel, null);

      await AsyncStorage.setItem(`lastRead_channel_${channel.id}`, new Date().toISOString());
      setUnreadCounts(prev => ({ ...prev, [channel.id]: 0 }));

      const { data: channelMessages } = await supabase
        .from('radio_messages')
        .select(`
          *,
          sender:sender_id(id, first_name, last_name, email)
        `)
        .eq('channel_id', channel.id)
        .order('created_at', { ascending: false })
        .limit(100);

      setMessages(channelMessages || []);

      updateRecentChats({ ...channel, type: 'channel' });

      // Switch to radio tab to show PTT button immediately
      setActiveTab('radio');
      setChannelSubTab('radio');

      setTimeout(() => messageEndRef.current?.scrollToOffset({ offset: 0, animated: true }), 100);
    } catch (error) {
      console.error('Error joining channel:', error);
      Alert.alert('Error', 'Failed to join channel');
    }
  };

  const openConversation = async (conversation) => {
    try {
      // Leave current radio channel before switching
      await leaveRadioChannel();

      setCurrentConversation(conversation);
      setCurrentChannel(null);

      // Save as last active
      await saveLastActiveChannel(null, conversation);

      await AsyncStorage.setItem(`lastRead_conversation_${conversation.id}`, new Date().toISOString());
      setUnreadCounts(prev => ({ ...prev, [conversation.id]: 0 }));

      const { data: conversationMessages } = await supabase
        .from('radio_messages')
        .select(`
          *,
          sender:sender_id(id, name, email)
        `)
        .eq('conversation_id', conversation.id)
        .order('created_at', { ascending: false })
        .limit(100);

      setMessages(conversationMessages || []);

      updateRecentChats({ ...conversation, type: 'conversation' });

      // Switch to radio tab to show PTT button immediately
      setActiveTab('radio');
      setChannelSubTab('radio');

      setTimeout(() => messageEndRef.current?.scrollToOffset({ offset: 0, animated: true }), 100);
    } catch (error) {
      console.error('Error opening conversation:', error);
      Alert.alert('Error', 'Failed to open conversation');
    }
  };

  const updateRecentChats = async (item) => {
    const updated = [
      item,
      ...recentChats.filter(chat => chat.id !== item.id)
    ].slice(0, 10);
    
    setRecentChats(updated);
    await AsyncStorage.setItem('recentRadioChats', JSON.stringify(updated));
  };

  const startRecording = async () => {
    try {
      if (!user?.id) {
        Alert.alert('Error', 'User not loaded. Please try again.');
        return;
      }

      if (!currentChannel && !currentConversation) {
        Alert.alert('Error', 'Please select a channel or conversation first.');
        return;
      }

      // Check audio capabilities first
      const diagnosis = await AudioService.diagnoseAudioCapabilities();
      if (!diagnosis.audioRecordAvailable) {
        Alert.alert(
          'Audio Recording Unavailable',
          'The audio recording system is not available on this device. This may be due to:\n\n• Missing native audio module\n• Insufficient permissions\n• Device compatibility issues\n\nPlease restart the app or contact support.',
          [{ text: 'OK' }]
        );
        return;
      }

      triggerHaptic('impactMedium');
      setIsPTTPressed(true);

      const channelId = currentChannel?.id || currentConversation?.id;

      // Join radio channel if not already connected
      if (!isInRadioChannel) {
        console.log('📻 Joining radio channel for real-time transmission...');
        const joinResult = await radioService.joinChannel(channelId, radioMode);

        if (joinResult && joinResult.fallbackMode) {
          // Edge Function failed, but radio can still work for messaging
          console.warn('⚠️ Real-time transmission unavailable. Using fallback mode for voice messages.');
          setIsInRadioChannel(false); // Keep false to indicate no real-time

          // Show user that real-time is unavailable but voice messages work
          Alert.alert(
            'Real-time Unavailable',
            'Live transmission is temporarily unavailable, but you can still send voice messages.',
            [{ text: 'OK' }]
          );

          // Fall back to regular voice message recording
          setIsPTTPressed(false);
          return;
        } else {
          setIsInRadioChannel(true);
        }
      }

      // Start transmitting (unmute in conference)
      await radioService.pressPTT();
      setIsTransmitting(true);

      // ALSO record audio locally for message history
      console.log('🎤 Starting local recording for message history...');
      await AudioService.startRecording(channelId, false);

      console.log('🎙️ LIVE TRANSMISSION STARTED (Real-time streaming via Twilio Conference + Local Recording)');
    } catch (error) {
      console.error('Error starting real-time transmission:', error);
      Alert.alert('Error', 'Failed to start transmission');
      setIsPTTPressed(false);
      setIsTransmitting(false);
    }
  };

  const stopRecording = async () => {
    try {
      setIsPTTPressed(false);

      if (!isTransmitting) {
        console.log('🛑 Not currently transmitting');
        return;
      }

      console.log('🛑 Stopping real-time transmission...');

      // Stop transmitting (mute in conference)
      await radioService.releasePTT();
      setIsTransmitting(false);

      // Stop local recording and save to message history
      console.log('🎤 Stopping local recording and saving to history...');
      const audioUri = await AudioService.stopRecording();

      if (audioUri) {
        console.log('💾 Saving recorded message to history:', audioUri);
        // Extract the audioUrl from the returned object
        const audioUrl = audioUri.audioUrl || audioUri;
        await sendVoiceMessage(audioUrl);
      } else {
        console.warn('⚠️ No audio file returned from recording');
      }

      console.log('📡 Real-time transmission ended and saved to history');
      triggerHaptic('impactLight');

      // Reset PTT button visual state after a short delay to show completion
      setTimeout(() => {
        setIsPTTPressed(false);
        setIsTransmitting(false);
      }, 100);

    } catch (error) {
      console.error('Error stopping real-time transmission:', error);
      Alert.alert('Error', 'Failed to stop transmission');
      // Ensure button state is reset even on error
      setIsPTTPressed(false);
      setIsTransmitting(false);
    }
  };

  // Leave radio channel when switching channels/conversations
  const leaveRadioChannel = async () => {
    try {
      if (isInRadioChannel) {
        console.log('📻 Leaving radio channel...');
        await radioService.leaveChannel();
        setIsInRadioChannel(false);
        setIsTransmitting(false);
      }
    } catch (error) {
      console.error('Error leaving radio channel:', error);
    }
  };

  const sendVoiceMessage = async (audioUri) => {
    console.log('🔍 sendVoiceMessage called with:', audioUri);
    console.log('🔍 User check:', user ? 'exists' : 'missing');
    console.log('🔍 Channel check:', currentChannel ? currentChannel.id : 'missing');
    console.log('🔍 Conversation check:', currentConversation ? currentConversation.id : 'missing');

    if (!user || (!currentChannel && !currentConversation)) {
      console.log('🔍 Early return - missing user or channel/conversation');
      return;
    }

    try {
      console.log('🔍 Starting sendVoiceMessage process...');
      console.log('🔍 Using existing audio URL:', audioUri);

      // No need to re-upload - the file is already uploaded and we have the URL
      const publicUrl = audioUri;

      const messageData = {
        sender_id: user.id,
        type: 'voice',
        audio_url: publicUrl,
        duration: 0,
        created_at: new Date().toISOString()
      };

      if (currentChannel) {
        messageData.channel_id = currentChannel.id;
      } else if (currentConversation) {
        // Strip "dm_" prefix from conversation_id if present (database expects pure UUID)
        const conversationId = currentConversation.id?.startsWith('dm_')
          ? currentConversation.id.substring(3)
          : currentConversation.id;
        messageData.conversation_id = conversationId;
      }

      console.log('🔍 Attempting to insert message data:', messageData);
      console.log('🔍 User object:', { id: user.id, email: user.email, auth_user_id: user.auth_user_id });

      const { data: savedMessage, error } = await supabase
        .from('radio_messages')
        .insert([messageData])
        .select()
        .single();

      if (error) {
        console.error('🔍 Detailed insert error:', error);
        throw error;
      }

      // Start transcription for AI analysis
      if (savedMessage) {
        try {
          console.log('🎤 Starting transcription for voice message:', savedMessage.id);
          await AudioTranscriptionService.transcribeAudio(
            publicUrl,
            savedMessage.id,
            currentChannel?.id || currentConversation?.id,
            user.id,
            {
              isRealTime: false,
              channelName: currentChannel?.name || currentConversation?.name,
              messageType: 'voice'
            }
          );
          console.log('✅ Transcription queued for voice message');
        } catch (transcriptionError) {
          console.error('❌ Error starting transcription for voice message:', transcriptionError);
          // Don't fail the message if transcription fails
        }
      }
    } catch (error) {
      console.error('Error sending voice message:', error);
      Alert.alert('Error', 'Failed to send voice message');
    }
  };

  const toggleFavoriteValet = async (valet) => {
    try {
      const favorites = await AsyncStorage.getItem('favoriteValets');
      let favoriteIds = favorites ? JSON.parse(favorites) : [];

      if (favoriteIds.includes(valet.id)) {
        // Remove from favorites
        favoriteIds = favoriteIds.filter(id => id !== valet.id);
        setFavoriteValets(prev => prev.filter(fav => fav.id !== valet.id));
      } else {
        // Add to favorites
        favoriteIds.push(valet.id);
        setFavoriteValets(prev => [...prev, { ...valet, isFavorite: true }]);
      }

      await AsyncStorage.setItem('favoriteValets', JSON.stringify(favoriteIds));
    } catch (error) {
      console.error('Error toggling favorite valet:', error);
    }
  };

  const loadMoreValets = () => {
    if (!valetsLoading && hasMoreValets) {
      loadActiveValets(valetsPage + 1, true);
    }
  };

  const refreshValets = () => {
    setValetsPage(1);
    setHasMoreValets(true);
    loadActiveValets(1, false);
  };

  const loadMessages = async (channelId, conversationId) => {
    try {
      // Use manual join to ensure sender data is loaded correctly
      let baseQuery = supabase
        .from('radio_messages')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(100);

      if (channelId) {
        baseQuery = baseQuery.eq('channel_id', channelId);
      } else if (conversationId) {
        baseQuery = baseQuery.eq('conversation_id', conversationId);
      }

      const { data: messageData, error } = await baseQuery;

      if (error) {
        console.error('Error loading messages:', error);
        return;
      }

      // Manually load sender data for each message
      const messagesWithSenders = await Promise.all(
        (messageData || []).map(async (message) => {
          if (message.sender_id) {
            const { data: senderData } = await supabase
              .from('valets')
              .select('id, first_name, last_name, email')
              .eq('id', message.sender_id)
              .single();

            return {
              ...message,
              sender: senderData
            };
          }
          return message;
        })
      );

      setMessages(messagesWithSenders);
      console.log(`📻 Loaded ${messagesWithSenders.length} messages with sender data`);

      // Load transcriptions for voice messages
      await loadTranscriptionsForMessages(messagesWithSenders);

      // Scroll to top after loading messages (newest first)
      setTimeout(() => messageEndRef.current?.scrollToOffset({ offset: 0, animated: true }), 100);
    } catch (error) {
      console.error('Error loading messages:', error);
    }
  };

  const loadTranscriptionsForMessages = async (messages) => {
    try {
      const voiceMessages = messages.filter(msg => msg.type === 'voice');
      if (voiceMessages.length === 0) return;

      const messageIds = voiceMessages.map(msg => msg.id);

      // Transcriptions are now stored in the content field of radio_messages
      // No need for separate query - transcriptions are already loaded with messages

      // Transcriptions are now in the content field of each message
      // Extract transcriptions from voice messages that have content
      const transcriptionMap = {};
      voiceMessages.forEach(msg => {
        if (msg.content) {
          transcriptionMap[msg.id] = {
            text: msg.content,
            confidence: 1.0 // Assume high confidence for stored transcriptions
          };
        }
      });

      setMessageTranscriptions(transcriptionMap);
      console.log(`📝 Loaded ${Object.keys(transcriptionMap).length} transcriptions from message content`);
    } catch (error) {
      console.error('Error loading transcriptions:', error);
    }
  };

  const sendTextMessage = async () => {
    if (!textMessage.trim() || !user) return;

    try {
      const messageData = {
        sender_id: user.id,
        type: 'text',
        content: textMessage.trim(),
        created_at: new Date().toISOString()
      };

      if (currentChannel) {
        messageData.channel_id = currentChannel.id;
      } else if (currentConversation) {
        messageData.conversation_id = currentConversation.id;
      } else {
        Alert.alert('Error', 'No channel or conversation selected');
        return;
      }

      const { error } = await supabase
        .from('radio_messages')
        .insert([messageData]);

      if (error) {
        console.error('Error sending text message:', error);
        Alert.alert('Error', 'Failed to send message');
        return;
      }

      setTextMessage('');
      console.log('📝 Text message sent successfully');
    } catch (error) {
      console.error('Error sending text message:', error);
      Alert.alert('Error', 'Failed to send message');
    }
  };

  const playVoiceMessage = async (message) => {
    try {
      if (playingMessageId === message.id) {
        // Stop current playback
        await audioService.stopPlayback();
        setPlayingMessageId(null);
        return;
      }

      // Stop any current playback
      if (playingMessageId) {
        await audioService.stopPlayback();
      }

      console.log('🎵 Attempting to play audio:', message.audio_url);

      // Start new playback
      setPlayingMessageId(message.id);

      try {
        await audioService.playAudio(message.audio_url);
        console.log('✅ Audio playback started successfully');

        // Show visual feedback that audio is "playing"
        const duration = parseFloat(message.duration) || 5;

        // Add a subtle visual indicator
        console.log(`🎵 Playing voice message (${duration}s)`);

        // Check if this is an old WAV file that might not play
        if (message.audio_url && message.audio_url.includes('.wav')) {
          console.log('⚠️ Playing legacy WAV file - may use visual feedback only');
        }

        setTimeout(() => {
          setPlayingMessageId(null);
          console.log('🎵 Voice message playback completed');
        }, duration * 1000);

      } catch (playError) {
        console.error('❌ Audio playback failed:', playError);
        setPlayingMessageId(null);
        Alert.alert('Error', 'Failed to play audio');
      }

    } catch (error) {
      console.error('Error playing voice message:', error);
      setPlayingMessageId(null);
      Alert.alert('Error', 'Failed to play voice message');
    }
  };

  const handleDeleteMessage = (message) => {
    setMessageToDelete(message);
    setShowDeleteModal(true);
  };

  const confirmDeleteMessage = async () => {
    if (!messageToDelete) return;

    try {
      console.log('🗑️ Deleting message:', messageToDelete.id);

      // Delete from database
      const { error } = await supabase
        .from('radio_messages')
        .delete()
        .eq('id', messageToDelete.id);

      if (error) {
        console.error('❌ Error deleting message:', error);
        Alert.alert('Error', 'Failed to delete message');
        return;
      }

      // Remove from local state
      setMessages(prev => prev.filter(msg => msg.id !== messageToDelete.id));

      console.log('✅ Message deleted successfully');
      setShowDeleteModal(false);
      setMessageToDelete(null);
    } catch (error) {
      console.error('❌ Error deleting message:', error);
      Alert.alert('Error', 'Failed to delete message');
    }
  };

  const cancelDeleteMessage = () => {
    setShowDeleteModal(false);
    setMessageToDelete(null);
  };



  const createNewChannel = async () => {
    if (!newChannelName.trim()) {
      Alert.alert('Error', 'Channel name is required');
      return;
    }

    try {
      const { data, error } = await supabase
        .from('radio_channels')
        .insert([{
          name: newChannelName,
          description: newChannelDescription,
          type: CHANNEL_TYPES.TEAM,
          created_by: user.id,
          icon: 'group'
        }])
        .select()
        .single();

      if (error) throw error;

      setChannels(prev => [data, ...prev]);
      setShowNewChannelModal(false);
      setNewChannelName('');
      setNewChannelDescription('');
      
      joinChannel(data);
    } catch (error) {
      console.error('Error creating channel:', error);
      Alert.alert('Error', 'Failed to create channel');
    }
  };

  const cleanupSubscriptions = () => {
    if (messagesSubscription.current) {
      messagesSubscription.current.unsubscribe();
    }
    if (presenceSubscription.current) {
      presenceSubscription.current.unsubscribe();
    }
  };

  const cleanupAudio = async () => {
    try {
      await audioService.stopRecording();
      await audioService.stopPlayback();
      recording.current = null;
    } catch (error) {
      console.error('Error cleaning up audio:', error);
    }
  };

  const renderChannelItem = ({ item }) => {
    const isActive = currentChannel?.id === item.id;
    const unreadCount = unreadCounts[item.id] || 0;
    const onlineCount = item.memberCount || Object.keys(onlineUsers).length;

    return (
      <TouchableOpacity
        style={[styles.channelItem, isActive && styles.activeChannel]}
        onPress={() => joinChannel(item)}
      >
        <View style={styles.channelIcon}>
          <Icon 
            name={item.icon || 'radio'} 
            size={24} 
            color={item.priority ? '#FF4444' : '#666'} 
          />
        </View>
        <View style={styles.channelInfo}>
          <Text style={[styles.channelName, item.priority && styles.priorityChannel]}>
            {item.name}
          </Text>
          <Text style={styles.channelDescription}>{item.description}</Text>
        </View>
        <View style={styles.channelMeta}>
          {unreadCount > 0 && (
            <View style={styles.unreadBadge}>
              <Text style={styles.unreadCount}>{unreadCount}</Text>
            </View>
          )}
          <View style={styles.onlineIndicator}>
            <View style={styles.onlineDot} />
            <Text style={styles.onlineCount}>{onlineCount}</Text>
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  const renderConversationItem = ({ item }) => {
    const isActive = currentConversation?.id === item.id;
    const unreadCount = unreadCounts[item.id] || 0;
    const otherParticipants = item.participants?.filter(p => p.user_id !== user?.id) || [];

    return (
      <TouchableOpacity
        style={[styles.channelItem, isActive && styles.activeChannel]}
        onPress={() => openConversation(item)}
      >
        <View style={styles.channelIcon}>
          <Icon name="person" size={24} color="#666" />
        </View>
        <View style={styles.channelInfo}>
          <Text style={styles.channelName}>
            {otherParticipants.map(p => p.users?.name || p.users?.email).join(', ')}
          </Text>
          {item.last_message && (
            <Text style={styles.channelDescription} numberOfLines={1}>
              {item.last_message.content}
            </Text>
          )}
        </View>
        {unreadCount > 0 && (
          <View style={styles.unreadBadge}>
            <Text style={styles.unreadCount}>{unreadCount}</Text>
          </View>
        )}
      </TouchableOpacity>
    );
  };

  const renderMessage = ({ item }) => {
    const isOwnMessage = item.sender_id === user?.id;
    const isPlaying = playingMessageId === item.id;
    const isRealTime = item.is_real_time;
    const duration = item.duration || 0;
    const isOverLimit = duration > voiceMessageLimit;

    // Format duration for display
    const formatDuration = (seconds) => {
      const mins = Math.floor(seconds / 60);
      const secs = Math.floor(seconds % 60);
      return `${mins}:${secs.toString().padStart(2, '0')}`;
    };

    return (
      <View style={styles.messageRow}>
        <TouchableOpacity
          style={[
            styles.message,
            isOwnMessage && styles.ownMessage,
            isRealTime && styles.realTimeMessage
          ]}
          onLongPress={() => handleDeleteMessage(item)}
          delayLongPress={500}
          activeOpacity={0.7}
        >
          <View style={styles.messageHeader}>
            <View style={styles.senderInfo}>
              <Text style={styles.messageSender}>
                {item.sender ?
                  `${item.sender.first_name || ''} ${item.sender.last_name || ''}`.trim() ||
                  item.sender.email ||
                  'Unknown'
                  : 'Unknown'}
              </Text>
              {/* Silent mode indicator for sender awareness */}
              {isPhoneSilent && (
                <View style={styles.silentModeIndicator}>
                  <Icon name="volume-off" size={10} color="#FF9500" />
                </View>
              )}
            </View>
            <View style={styles.messageTimeContainer}>
              <Text style={styles.messageTime}>
                {new Date(item.created_at).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}
              </Text>
              <Text style={styles.deleteHint}>Hold to delete</Text>
            </View>
          </View>

          {item.type === 'voice' ? (
            <TouchableOpacity
              style={[
                styles.voiceMessageRow,
                isOverLimit && styles.voiceMessageOverLimit
              ]}
              onPress={() => playVoiceMessage(item)}
            >
              <View style={[styles.playButton, isPlaying && styles.playButtonActive]}>
                <Icon
                  name={isPlaying ? "volume-up" : "play-arrow"}
                  size={16} // Increased from 10 to 16 (bigger)
                  color={isPlaying ? "#4A90E2" : "#AEA36D"}
                />
              </View>

              <View style={styles.voiceContent}>
                <View style={styles.voiceWaveform}>
                  {/* Simple waveform visualization */}
                  {[...Array(8)].map((_, i) => (
                    <View
                      key={i}
                      style={[
                        styles.waveformBar,
                        isPlaying && styles.waveformBarActive,
                        { height: Math.random() * 4 + 2 } // Reduced from 20+10 to 4+2
                      ]}
                    />
                  ))}
                </View>

                <View style={styles.voiceInfo}>
                  <View style={styles.voiceMeta}>
                    <Text style={styles.voiceDuration}>
                      {isPlaying ? '🔊 Playing...' : formatDuration(duration)}
                    </Text>
                    {messageTranscriptions[item.id] && !isPlaying && (
                      <Text style={styles.voiceTranscriptionInline}>
                        "{messageTranscriptions[item.id].text}"
                      </Text>
                    )}
                  </View>
                  {isOverLimit && (
                    <Text style={styles.voiceWarning}>
                      Exceeds {formatDuration(voiceMessageLimit)} limit
                    </Text>
                  )}
                </View>
              </View>
            </TouchableOpacity>
          ) : (
            <View style={styles.textMessageContent}>
              <Text style={styles.messageContent}>{item.content}</Text>
            </View>
          )}
        </TouchableOpacity>
      </View>
    );
  };

  const filteredChannels = channels.filter(channel =>
    channel.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    channel.description?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const filteredConversations = conversations.filter(conv => {
    const participants = conv.participants?.filter(p => p.user_id !== user?.id) || [];
    return participants.some(p => 
      p.users?.name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.users?.email?.toLowerCase().includes(searchQuery.toLowerCase())
    );
  });

  // Modal Content Renderer
  const renderModalContent = () => {
    switch (activeTab) {
      case 'channels':
        return renderChannelsList();
      case 'persons':
        return renderPersonsList();
      case 'recent':
        return renderRecentList();
      default:
        return null;
    }
  };

  // Clean Channels List with sections
  const renderChannelsList = () => {
    const systemChannels = filteredChannels.filter(ch => ch.isDefault && !ch.locationId);
    const locationChannels = filteredChannels.filter(ch => ch.locationId);
    const customChannels = filteredChannels.filter(ch => !ch.isDefault && !ch.locationId);

    return (
      <View style={styles.listContainer}>
        <View style={styles.searchBar}>
          <Icon name="search" size={20} color="#999" />
          <TextInput
            style={styles.searchInput}
            placeholder="Search channels"
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholderTextColor="#999"
          />
        </View>

        <ScrollView style={styles.list} showsVerticalScrollIndicator={false}>
          {/* System Channels */}
          {systemChannels.length > 0 && (
            <View style={styles.channelSection}>
              <Text style={styles.sectionHeader}>System Channels</Text>
              {systemChannels.map(channel => renderChannelItem({ item: channel }))}
            </View>
          )}

          {/* Location Channels */}
          {locationChannels.length > 0 && (
            <View style={styles.channelSection}>
              <Text style={styles.sectionHeader}>Location Channels</Text>
              {locationChannels.map(channel => renderChannelItem({ item: channel }))}
            </View>
          )}

          {/* Custom Channels */}
          {customChannels.length > 0 && (
            <View style={styles.channelSection}>
              <Text style={styles.sectionHeader}>Custom Channels</Text>
              {customChannels.map(channel => renderChannelItem({ item: channel }))}
            </View>
          )}
        </ScrollView>
      </View>
    );
  };

  // Active Valets List with Favorites and Recents
  const renderPersonsList = () => {
    const filteredActiveValets = activeValets.filter(valet =>
      valet.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      valet.email.toLowerCase().includes(searchQuery.toLowerCase())
    );

    return (
      <View style={styles.listContainer}>
        <View style={styles.searchBar}>
          <Icon name="search" size={20} color="#999" />
          <TextInput
            style={styles.searchInput}
            placeholder="Search valets"
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholderTextColor="#999"
          />
          <TouchableOpacity onPress={refreshValets} style={styles.refreshButton}>
            <Icon name="refresh" size={20} color="#AEA36D" />
          </TouchableOpacity>
        </View>

        <FlatList
          data={[]}
          ListHeaderComponent={() => (
            <View>
              {/* Favorites Section */}
              {favoriteValets.length > 0 && (
                <View style={styles.valetSection}>
                  <Text style={styles.sectionHeader}>⭐ Favorites</Text>
                  {favoriteValets.map(valet => (
                    <View key={`favorite-${valet.id}`}>
                      {renderValetItem(valet, true)}
                    </View>
                  ))}
                </View>
              )}

              {/* Recent Section */}
              {recentValets.length > 0 && (
                <View style={styles.valetSection}>
                  <Text style={styles.sectionHeader}>🕒 Recent</Text>
                  {recentValets.map(valet => (
                    <View key={`recent-${valet.id}`}>
                      {renderValetItem(valet, true)}
                    </View>
                  ))}
                </View>
              )}

              {/* All Active Valets Section */}
              <View style={styles.valetSection}>
                <Text style={styles.sectionHeader}>
                  👥 Active Valets ({filteredActiveValets.length})
                </Text>
              </View>
            </View>
          )}
          data={filteredActiveValets}
          renderItem={({ item }) => renderValetItem(item, false)}
          keyExtractor={(item) => item.id}
          style={styles.list}
          showsVerticalScrollIndicator={false}
          onEndReached={loadMoreValets}
          onEndReachedThreshold={0.1}
          ListFooterComponent={() => (
            valetsLoading ? (
              <View style={styles.loadingContainer}>
                <Text style={styles.loadingText}>Loading more valets...</Text>
              </View>
            ) : null
          )}
        />
      </View>
    );
  };

  // Clean Recent List
  const renderRecentList = () => (
    <View style={styles.listContainer}>
      <FlatList
        data={recentChats}
        renderItem={renderRecentItem}
        keyExtractor={(item) => item.id}
        style={styles.list}
        showsVerticalScrollIndicator={false}
      />
    </View>
  );

  // Render Person Item
  const renderPersonItem = ({ item }) => (
    <TouchableOpacity
      style={styles.listItem}
      onPress={async () => {
        await openConversation(item); // Use openConversation to save last active
      }}
    >
      <View style={styles.itemIcon}>
        <Icon name="person" size={24} color="#AEA36D" />
      </View>
      <View style={styles.itemContent}>
        <Text style={styles.itemTitle}>{item.name}</Text>
        <Text style={styles.itemSubtitle}>
          {item.last_message ? item.last_message.substring(0, 50) + '...' : 'No messages yet'}
        </Text>
      </View>
      <View style={styles.itemMeta}>
        {item.unread_count > 0 && (
          <View style={styles.unreadBadge}>
            <Text style={styles.unreadText}>{item.unread_count}</Text>
          </View>
        )}
      </View>
    </TouchableOpacity>
  );

  // Render Valet Item
  const renderValetItem = (valet, isSpecialSection = false) => {
    const isFavorite = favoriteValets.some(fav => fav.id === valet.id);

    return (
      <TouchableOpacity
        key={valet.id}
        style={[
          styles.valetItem,
          isSpecialSection && styles.specialSectionItem
        ]}
        onPress={async () => {
          // Create a conversation object for this valet
          const conversation = {
            id: `dm_${valet.id}`,
            name: valet.name,
            type: 'direct_message',
            participant_id: valet.id,
            participant: valet
          };
          await openConversation(conversation);
        }}
      >
        <View style={styles.valetAvatar}>
          <View style={[styles.avatarPlaceholder, valet.isOnline && styles.onlineAvatar]}>
            <Text style={styles.avatarText}>
              {valet.first_name?.[0] || '?'}{valet.last_name?.[0] || ''}
            </Text>
          </View>
          {valet.isOnline && <View style={styles.onlineIndicator} />}
        </View>

        <View style={styles.valetInfo}>
          <View style={styles.valetHeader}>
            <Text style={styles.valetName}>{valet.name}</Text>
            <View style={styles.valetBadges}>
              {valet.isFavorite && <Text style={styles.favoriteBadge}>⭐</Text>}
              {valet.isRecent && <Text style={styles.recentBadge}>🕒</Text>}
              {valet.isOnline && <Text style={styles.onlineBadge}>🟢</Text>}
            </View>
          </View>

          <Text style={styles.valetLocation}>{valet.location}</Text>

          {valet.lastMessageAt && (
            <Text style={styles.lastMessageTime}>
              Last message: {new Date(valet.lastMessageAt).toLocaleDateString()}
            </Text>
          )}
        </View>

        <TouchableOpacity
          style={styles.favoriteButton}
          onPress={() => toggleFavoriteValet(valet)}
        >
          <Icon
            name={isFavorite ? "star" : "star-border"}
            size={20}
            color={isFavorite ? "#FFD700" : "#666"}
          />
        </TouchableOpacity>
      </TouchableOpacity>
    );
  };

  // Render Recent Item
  const renderRecentItem = ({ item }) => (
    <TouchableOpacity
      style={styles.listItem}
      onPress={async () => {
        if (item.type === 'channel') {
          await joinChannel(item); // Use joinChannel to save last active
        } else {
          await openConversation(item); // Use openConversation to save last active
        }
      }}
    >
      <View style={styles.itemIcon}>
        <Icon
          name={item.type === 'channel' ? 'radio-tower' : 'person'}
          size={24}
          color="#AEA36D"
        />
      </View>
      <View style={styles.itemContent}>
        <Text style={styles.itemTitle}>{item.name}</Text>
        <Text style={styles.itemSubtitle}>
          {item.last_activity ? new Date(item.last_activity).toLocaleTimeString() : 'No recent activity'}
        </Text>
      </View>
    </TouchableOpacity>
  );

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <Icon name="arrow-back" size={24} color="#000" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>RealRap Radio</Text>
        <TouchableOpacity
          style={styles.headerRight}
          onPress={() => Alert.alert(
            'Voice Message Limit',
            `Current limit: ${Math.floor(voiceMessageLimit / 60)}:${(voiceMessageLimit % 60).toString().padStart(2, '0')}\n\nThis is configurable in settings.`,
            [{ text: 'OK' }]
          )}
        >
          <Icon name="settings" size={24} color="#AEA36D" />
        </TouchableOpacity>
      </View>

      {/* 4 Tabs: Radio, Channels, People, Recent */}
      <View style={styles.tabs}>
        <TouchableOpacity
          style={[styles.tab, activeTab === 'radio' && styles.activeTab]}
          onPress={() => setActiveTab('radio')}
        >
          <Icon
            name="mic"
            size={20}
            color={activeTab === 'radio' ? '#AEA36D' : '#666'}
          />
          <Text style={[styles.tabText, activeTab === 'radio' && styles.activeTabText]}>
            Radio
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.tab, activeTab === 'channels' && styles.activeTab]}
          onPress={() => setActiveTab('channels')}
        >
          <Icon
            name="radio"
            size={20}
            color={activeTab === 'channels' ? '#AEA36D' : '#666'}
          />
          <Text style={[styles.tabText, activeTab === 'channels' && styles.activeTabText]}>
            Channels
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.tab, activeTab === 'persons' && styles.activeTab]}
          onPress={() => setActiveTab('persons')}
        >
          <Icon
            name="people"
            size={20}
            color={activeTab === 'persons' ? '#AEA36D' : '#666'}
          />
          <Text style={[styles.tabText, activeTab === 'persons' && styles.activeTabText]}>
            People
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.tab, activeTab === 'recent' && styles.activeTab]}
          onPress={() => setActiveTab('recent')}
        >
          <Icon
            name="history"
            size={20}
            color={activeTab === 'recent' ? '#AEA36D' : '#666'}
          />
          <Text style={[styles.tabText, activeTab === 'recent' && styles.activeTabText]}>
            Recent
          </Text>
        </TouchableOpacity>
      </View>

      {/* Current Channel/Person Bar */}
      <View style={styles.currentChannelBar}>
        <View style={styles.channelNameSection}>
          <Text style={styles.currentChannelName}>
            {currentChannel?.name || currentConversation?.name || 'ODV Central'}
          </Text>
          {(currentChannel?.autoJoined || assignmentContext) && (
            <View style={styles.assignmentBadge}>
              <Icon name="work" size={12} color="#4CAF50" />
              <Text style={styles.assignmentBadgeText}>ON ASSIGNMENT</Text>
            </View>
          )}
        </View>

        {/* Assignment Context Display */}
        {assignmentContext && (
          <View style={styles.assignmentContextBar}>
            <Icon name="location-on" size={14} color="#AEA36D" />
            <Text style={styles.assignmentContextText}>
              {assignmentContext.clientName} • {assignmentContext.location}
            </Text>
          </View>
        )}
        <Text style={styles.onlineCount}>{Object.keys(onlineUsers).length || 5} online</Text>
      </View>

      {/* Main Content Area with Centered PTT */}
      <View style={styles.mainContent}>
        {/* Content Area */}
        <View style={styles.contentArea}>
          {activeTab === 'radio' ? (
            currentChannel || currentConversation ? (
              <View style={styles.channelContent}>
                {/* Channel Sub-Tabs: Radio & History */}
                <View style={styles.channelSubTabs}>
                  <TouchableOpacity
                    style={[styles.subTab, channelSubTab === 'radio' && styles.activeSubTab]}
                    onPress={() => setChannelSubTab('radio')}
                  >
                    <Icon
                      name="radio"
                      size={18}
                      color={channelSubTab === 'radio' ? '#AEA36D' : '#666'}
                    />
                    <Text style={[styles.subTabText, channelSubTab === 'radio' && styles.activeSubTabText]}>
                      Radio
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.subTab, channelSubTab === 'history' && styles.activeSubTab]}
                    onPress={() => setChannelSubTab('history')}
                  >
                    <Icon
                      name="chat"
                      size={18}
                      color={channelSubTab === 'history' ? '#AEA36D' : '#666'}
                    />
                    <Text style={[styles.subTabText, channelSubTab === 'history' && styles.activeSubTabText]}>
                      History
                    </Text>
                  </TouchableOpacity>
                </View>

                {/* Sub-Tab Content */}
                {channelSubTab === 'radio' ? (
                  // Radio Tab - Clean interface for live radio (no message history)
                  <View style={styles.radioTab}>
                    {/* Clean radio interface - no overlapping badges */}
                  </View>
                ) : (
                  // History Tab - Full conversation thread with text input
                  <View style={styles.historyTab}>
                    <FlatList
                      data={messages}
                      renderItem={renderMessage}
                      keyExtractor={(item) => item.id || `${item.created_at}_${item.sender_id}`}
                      contentContainerStyle={styles.messagesList}
                      showsVerticalScrollIndicator={false}
                      inverted={false}
                    />

                    {/* Text Input for History Tab */}
                    <View style={styles.textInputContainer}>
                      <TextInput
                        style={styles.textInput}
                        placeholder="Type a message..."
                        value={textMessage}
                        onChangeText={setTextMessage}
                        placeholderTextColor="#999"
                        multiline
                        maxLength={500}
                      />
                      <TouchableOpacity
                        style={[styles.sendButton, !textMessage.trim() && styles.sendButtonDisabled]}
                        onPress={sendTextMessage}
                        disabled={!textMessage.trim()}
                      >
                        <Icon name="send" size={24} color={textMessage.trim() ? '#AEA36D' : '#666'} />
                      </TouchableOpacity>
                    </View>
                  </View>
                )}
              </View>
            ) : (
              // Loading or no channel - show loading state
              <View style={styles.welcomeContainer}>
                <Icon name="radio" size={64} color="#AEA36D" />
                <Text style={styles.welcomeTitle}>RealRap Radio</Text>
                {channels.length === 0 ? (
                  <View style={styles.loadingContainer}>
                    <ActivityIndicator size="large" color="#AEA36D" />
                    <Text style={styles.welcomeText}>Loading channels...</Text>
                  </View>
                ) : (
                  <View>
                    <Text style={styles.welcomeText}>
                      Quick select a channel to start transmitting:
                    </Text>
                    {/* Quick Channel Buttons */}
                    <View style={styles.quickChannels}>
                      {channels.slice(0, 4).map(channel => (
                        <TouchableOpacity
                          key={channel.id}
                          style={styles.quickChannelButton}
                          onPress={() => joinChannel(channel)}
                        >
                          <Icon name={channel.icon || 'radio'} size={20} color="#AEA36D" />
                          <Text style={styles.quickChannelText}>{channel.name}</Text>
                        </TouchableOpacity>
                      ))}
                    </View>
                  </View>
                )}
              </View>
            )
          ) : activeTab === 'channels' ? (
            renderChannelsList()
          ) : activeTab === 'persons' ? (
            renderPersonsList()
          ) : activeTab === 'recent' ? (
            <FlatList
              data={recentChats}
              renderItem={renderRecentItem}
              keyExtractor={(item) => item.id}
              contentContainerStyle={styles.recentList}
              showsVerticalScrollIndicator={false}
            />
          ) : null}
        </View>

        {/* CENTERED BIG PTT Button (Zello-style) - Only show on Radio tab */}
        {activeTab === 'radio' && (currentChannel || currentConversation) && channelSubTab === 'radio' && (
          <View style={styles.pttSection}>
            <TouchableOpacity
              style={[
                styles.pttButton,
                isPTTPressed && styles.pttButtonActive,
                isTransmitting && styles.pttButtonTransmitting
              ]}
              onPressIn={startRecording}
              onPressOut={stopRecording}
              activeOpacity={0.9}
            >
              <Animated.View
                style={{
                  transform: [{ scale: pulseAnim }],
                }}
              >
                <Icon
                  name="mic"
                  size={120}
                  color={
                    isTransmitting ? '#4A90E2' :
                    isPTTPressed ? '#4A90E2' :
                    isInRadioChannel ? '#AEA36D' :
                    '#AEA36D'
                  }
                />
              </Animated.View>
              {isInRadioChannel && (
                <Text style={[
                  styles.pttStatusText,
                  { color: isTransmitting ? '#4A90E2' : '#AEA36D' }
                ]}>
                  {isTransmitting ? 'TRANSMITTING' : 'READY'}
                </Text>
              )}
            </TouchableOpacity>
          </View>
        )}

        {/* Inspirational Quote - Only show in Radio mode to avoid overlap with text input */}
        {(currentChannel || currentConversation) && channelSubTab === 'radio' && (
          <View style={styles.quoteContainer}>
            <Text style={styles.inspirationalQuote}>
              "Be impeccable with your word"
            </Text>
            <Text style={styles.quoteAttribution}>
              — The Four Agreements
            </Text>
          </View>
        )}
      </View>

      <Modal
        visible={showNewChannelModal}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setShowNewChannelModal(false)}
      >
        <KeyboardAvoidingView 
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.modalContainer}
        >
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Create New Channel</Text>
            
            <TextInput
              style={styles.modalInput}
              placeholder="Channel Name"
              value={newChannelName}
              onChangeText={setNewChannelName}
              placeholderTextColor="#999"
            />
            
            <TextInput
              style={[styles.modalInput, styles.modalTextArea]}
              placeholder="Description (optional)"
              value={newChannelDescription}
              onChangeText={setNewChannelDescription}
              multiline
              numberOfLines={3}
              placeholderTextColor="#999"
            />
            
            <View style={styles.modalButtons}>
              <TouchableOpacity
                style={[styles.modalButton, styles.cancelButton]}
                onPress={() => setShowNewChannelModal(false)}
              >
                <Text style={styles.cancelButtonText}>Cancel</Text>
              </TouchableOpacity>
              
              <TouchableOpacity
                style={[styles.modalButton, styles.createButton]}
                onPress={createNewChannel}
              >
                <Text style={styles.createButtonText}>Create</Text>
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Delete Message Confirmation Modal */}
      <Modal
        visible={showDeleteModal}
        animationType="fade"
        transparent={true}
        onRequestClose={cancelDeleteMessage}
      >
        <View style={styles.modalContainer}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Delete Message</Text>
            <Text style={styles.modalMessage}>
              Are you sure you want to delete this message? This action cannot be undone.
            </Text>

            <View style={styles.modalButtons}>
              <TouchableOpacity
                style={[styles.modalButton, styles.cancelButton]}
                onPress={cancelDeleteMessage}
              >
                <Text style={styles.cancelButtonText}>Cancel</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.modalButton, styles.deleteButton]}
                onPress={confirmDeleteMessage}
              >
                <Text style={styles.deleteButtonText}>Delete</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#1A1A1A',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
    backgroundColor: '#AEA36D',
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#000',
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  wisdomIndicator: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: 'rgba(255, 215, 0, 0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabs: {
    flexDirection: 'row',
    backgroundColor: '#2A2A2A',
    paddingHorizontal: 16,
  },
  tab: {
    flex: 1,
    paddingVertical: 12,
    alignItems: 'center',
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
    gap: 4,
  },
  activeTab: {
    borderBottomColor: '#AEA36D',
  },
  tabText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#666',
  },
  activeTabText: {
    color: '#AEA36D',
  },
  channelSection: {
    marginBottom: 24,
  },
  sectionHeader: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#AEA36D',
    marginBottom: 12,
    marginLeft: 16,
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  realTimeMessage: {
    borderLeftWidth: 4,
    borderLeftColor: '#4A90E2',
  },
  senderInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  silentModeIndicator: {
    backgroundColor: 'rgba(255, 149, 0, 0.2)',
    borderRadius: 8,
    paddingHorizontal: 4,
    paddingVertical: 1,
    marginLeft: 4,
  },
  realTimeBadge: {
    backgroundColor: '#4A90E2',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  realTimeBadgeText: {
    fontSize: 10,
    fontWeight: 'bold',
    color: '#fff',
  },
  voiceContent: {
    flex: 1,
    marginLeft: 4, // Reduced from 12 to 4
  },
  voiceWaveform: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 1, // Reduced from 2 to 1
    marginBottom: 2, // Reduced from 8 to 2
    height: 8, // Add small height constraint
  },
  waveformBar: {
    width: 1, // Reduced from 3 to 1
    backgroundColor: '#AEA36D',
    borderRadius: 0.5, // Reduced from 1.5 to 0.5
    opacity: 0.6,
  },
  waveformBarActive: {
    backgroundColor: '#4A90E2',
    opacity: 1,
  },
  voiceInfo: {
    gap: 1, // Reduced from 4 to 1
  },
  voiceMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flex: 1,
  },
  voiceDuration: {
    fontSize: 8, // Reduced from 14 to 8
    fontWeight: 'bold',
    color: '#AEA36D',
    minWidth: 30, // Ensure duration doesn't get squished
  },
  voiceTranscriptionInline: {
    fontSize: 8,
    color: '#999',
    fontStyle: 'italic',
    flex: 1,
    numberOfLines: 1,
  },
  voiceWarning: {
    fontSize: 12,
    color: '#FF4444',
    fontStyle: 'italic',
  },
  voiceTranscription: {
    fontSize: 12,
    color: '#999',
    fontStyle: 'italic',
    marginTop: 4,
  },
  playButtonActive: {
    backgroundColor: 'rgba(74, 144, 226, 0.2)',
    borderColor: '#4A90E2',
    borderWidth: 2,
    shadowColor: '#4A90E2',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.5,
    shadowRadius: 4,
    elevation: 4,
  },
  voiceMessageOverLimit: {
    borderColor: '#FF4444',
    borderWidth: 1,
  },
  channelContent: {
    flex: 1,
  },
  channelSubTabs: {
    flexDirection: 'row',
    backgroundColor: '#2A2A2A',
    borderBottomWidth: 1,
    borderBottomColor: '#3A3A3A',
  },
  subTab: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    gap: 6,
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  activeSubTab: {
    borderBottomColor: '#AEA36D',
  },
  subTabText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#666',
  },
  activeSubTabText: {
    color: '#AEA36D',
  },
  radioTab: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  radioStatus: {
    alignItems: 'center',
    backgroundColor: '#2A2A2A',
    padding: 20,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#AEA36D',
  },
  radioStatusText: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#AEA36D',
    marginBottom: 8,
    textAlign: 'center',
  },
  radioInstructions: {
    fontSize: 14,
    color: '#999',
    textAlign: 'center',
  },
  historyTab: {
    flex: 1,
  },
  textInputContainer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    padding: 16,
    backgroundColor: '#2A2A2A',
    borderTopWidth: 1,
    borderTopColor: '#3A3A3A',
    gap: 12,
  },
  textInput: {
    flex: 1,
    backgroundColor: '#1A1A1A',
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 12,
    color: '#fff',
    fontSize: 16,
    maxHeight: 100,
    borderWidth: 1,
    borderColor: '#3A3A3A',
  },
  sendButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#3A3A3A',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendButtonDisabled: {
    opacity: 0.5,
  },
  textMessageContent: {
    paddingVertical: 8,
  },
  welcomeContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 32,
  },
  welcomeTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#AEA36D',
    marginTop: 16,
    marginBottom: 8,
    textAlign: 'center',
  },
  welcomeText: {
    fontSize: 16,
    color: '#999',
    textAlign: 'center',
    lineHeight: 24,
    marginBottom: 24,
  },
  loadingContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  quickChannels: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 12,
  },
  quickChannelButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#2A2A2A',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#AEA36D',
    gap: 8,
  },
  quickChannelText: {
    fontSize: 14,
    color: '#AEA36D',
    fontWeight: '600',
  },
  valetSection: {
    marginBottom: 16,
  },
  valetItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    backgroundColor: '#2A2A2A',
    marginHorizontal: 16,
    marginVertical: 4,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#3A3A3A',
  },
  specialSectionItem: {
    backgroundColor: '#1A1A1A',
    borderColor: '#AEA36D',
  },
  valetAvatar: {
    position: 'relative',
    marginRight: 12,
  },
  avatarImage: {
    width: 48,
    height: 48,
    borderRadius: 24,
  },
  avatarPlaceholder: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#3A3A3A',
    justifyContent: 'center',
    alignItems: 'center',
  },
  onlineAvatar: {
    borderWidth: 2,
    borderColor: '#4CAF50',
  },
  avatarText: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#AEA36D',
  },
  onlineIndicator: {
    position: 'absolute',
    bottom: 2,
    right: 2,
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: '#4CAF50',
    borderWidth: 2,
    borderColor: '#2A2A2A',
  },
  valetInfo: {
    flex: 1,
  },
  valetHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  valetName: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#fff',
  },
  valetBadges: {
    flexDirection: 'row',
    gap: 4,
  },
  favoriteBadge: {
    fontSize: 12,
  },
  recentBadge: {
    fontSize: 12,
  },
  onlineBadge: {
    fontSize: 12,
  },
  valetLocation: {
    fontSize: 14,
    color: '#999',
    marginBottom: 2,
  },
  lastMessageTime: {
    fontSize: 12,
    color: '#666',
  },
  favoriteButton: {
    padding: 8,
  },
  refreshButton: {
    padding: 8,
  },
  loadingContainer: {
    padding: 20,
    alignItems: 'center',
  },
  loadingText: {
    fontSize: 14,
    color: '#999',
  },
  channelSwitcher: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#2A2A2A',
    borderBottomWidth: 1,
    borderBottomColor: '#3A3A3A',
  },
  channelText: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#AEA36D',
    marginLeft: 8,
    flex: 1,
  },
  onlineCount: {
    fontSize: 12,
    color: '#4CAF50',
    position: 'absolute',
    right: 16,
    top: '50%',
    transform: [{ translateY: -6 }], // Half of font size to center vertically
  },
  mainContent: {
    flex: 1,
    position: 'relative',
  },
  contentArea: {
    flex: 1,
  },
  messagesList: {
    padding: 16,
  },
  recentList: {
    padding: 16,
  },
  currentChannelBar: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: '#2A2A2A',
    borderBottomWidth: 1,
    borderBottomColor: '#3A3A3A',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center', // Center the content
    position: 'relative', // Allow absolute positioning for online count
  },
  channelNameSection: {
    flexDirection: 'column', // Stack vertically for better centering
    alignItems: 'center',
    gap: 4,
  },
  currentChannelName: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#AEA36D',
  },
  assignmentBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1B5E20',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 10,
    gap: 4,
  },
  assignmentBadgeText: {
    fontSize: 10,
    fontWeight: 'bold',
    color: '#4CAF50',
  },
  assignmentContextBar: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    backgroundColor: 'rgba(174, 163, 109, 0.1)',
    borderRadius: 12,
    gap: 6,
  },
  assignmentContextText: {
    fontSize: 12,
    color: '#AEA36D',
    fontWeight: '500',
  },
  pttSection: {
    position: 'absolute',
    top: '50%',
    left: '50%',
    transform: [{ translateX: -100 }, { translateY: -100 }], // Center the 200x200 button
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 10,
  },
  pttButton: {
    width: 200,
    height: 200,
    borderRadius: 100,
    backgroundColor: 'transparent',
    borderWidth: 8,
    borderColor: '#AEA36D',
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 12,
    shadowColor: '#AEA36D',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.6,
    shadowRadius: 16,
  },
  pttButtonActive: {
    borderColor: '#4A90E2',
    backgroundColor: 'rgba(74, 144, 226, 0.1)',
    shadowColor: '#4A90E2',
    transform: [{ scale: 1.05 }],
  },
  pttButtonTransmitting: {
    borderColor: '#4A90E2',
    backgroundColor: 'rgba(74, 144, 226, 0.2)',
    shadowColor: '#4A90E2',
    shadowOpacity: 0.8,
    shadowRadius: 20,
    elevation: 16,
  },
  pttButtonConnected: {
    borderColor: '#AEA36D',
    shadowColor: '#AEA36D',
  },
  pttStatusText: {
    position: 'absolute',
    bottom: -30,
    fontSize: 12,
    fontWeight: 'bold',
    textAlign: 'center',
  },
  modalOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContent: {
    backgroundColor: '#2A2A2A',
    borderRadius: 16,
    width: '90%',
    maxHeight: '80%',
    overflow: 'hidden',
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 16,
    backgroundColor: '#AEA36D',
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#000',
  },
  closeButton: {
    padding: 4,
  },
  modalBody: {
    flex: 1,
  },
  listContainer: {
    flex: 1,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    backgroundColor: '#3A3A3A',
    margin: 16,
    borderRadius: 8,
  },
  searchInput: {
    flex: 1,
    marginLeft: 8,
    fontSize: 14,
    color: '#FFF',
  },
  list: {
    flex: 1,
  },
  listItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#3A3A3A',
  },
  itemIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(174, 163, 109, 0.2)',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  itemContent: {
    flex: 1,
  },
  itemTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#FFF',
    marginBottom: 4,
  },
  itemSubtitle: {
    fontSize: 14,
    color: '#999',
  },
  itemMeta: {
    alignItems: 'flex-end',
  },
  unreadBadge: {
    backgroundColor: '#4A90E2',
    borderRadius: 12,
    paddingHorizontal: 8,
    paddingVertical: 2,
    minWidth: 20,
    alignItems: 'center',
  },
  unreadText: {
    color: '#FFF',
    fontSize: 12,
    fontWeight: 'bold',
  },
  channelItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#3A3A3A',
  },
  activeChannel: {
    backgroundColor: 'rgba(174, 163, 109, 0.2)',
  },
  channelIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(174, 163, 109, 0.2)',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  channelInfo: {
    flex: 1,
  },
  channelName: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#FFF',
    marginBottom: 4,
  },
  channelDescription: {
    fontSize: 14,
    color: '#999',
  },
  messageRow: {
    marginBottom: 8, // Increased from 2 to 8 for better separation
    paddingHorizontal: 12, // Increased from 6 to 12 for better spacing
  },
  message: {
    backgroundColor: '#2A2A2A',
    padding: 8, // Increased from 2 to 8 for better readability
    borderRadius: 6, // Increased from 2 to 6 for better appearance
    borderLeftWidth: 2, // Increased from 1 to 2 for better visibility
    borderLeftColor: '#AEA36D',
  },
  ownMessage: {
    borderLeftColor: '#4CAF50',
  },
  messageHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4, // Increased from 1 to 4 for better spacing
    paddingBottom: 2, // Add padding for better separation
  },
  messageSender: {
    fontSize: 12, // Increased from 8 to 12 (bigger)
    fontWeight: 'bold',
    color: '#AEA36D',
  },
  messageTime: {
    fontSize: 12, // Increased from 6 to 12 for better visibility
    color: '#999', // Lighter color for better contrast
    fontWeight: '500', // Add some weight for better readability
  },
  messageContent: {
    fontSize: 14,
    color: '#FFF',
    lineHeight: 20,
  },
  voiceMessageRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 2, // Add minimal padding
    minHeight: 20, // Set very small minimum height
  },
  playButton: {
    width: 28, // Increased from 16 to 28 (bigger)
    height: 28, // Increased from 16 to 28
    borderRadius: 14, // Increased from 8 to 14
    backgroundColor: 'rgba(174, 163, 109, 0.2)',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 6, // Increased from 4 to 6
  },
  voiceWaveform: {
    flex: 1,
  },
  voiceText: {
    color: '#AEA36D',
    fontSize: 14,
    fontWeight: '600',
  },
  modalContainer: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalInput: {
    borderWidth: 1,
    borderColor: '#3A3A3A',
    borderRadius: 8,
    padding: 12,
    fontSize: 14,
    color: '#FFF',
    backgroundColor: '#2A2A2A',
    marginBottom: 12,
  },
  modalTextArea: {
    height: 80,
    textAlignVertical: 'top',
  },
  modalButtons: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 20,
  },
  modalButton: {
    flex: 1,
    padding: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  cancelButton: {
    backgroundColor: '#3A3A3A',
    marginRight: 8,
  },
  createButton: {
    backgroundColor: '#AEA36D',
    marginLeft: 8,
  },
  cancelButtonText: {
    color: '#999',
    fontWeight: 'bold',
  },
  createButtonText: {
    color: '#000',
    fontWeight: 'bold',
  },

  // Inspirational Quote Styles
  quoteContainer: {
    position: 'absolute',
    bottom: 80, // Moved up from 20 to avoid overlap with text input (which is ~70px tall)
    left: 20,
    right: 20,
    alignItems: 'center',
    paddingHorizontal: 20,
    pointerEvents: 'none', // Prevent blocking touch events to input
  },
  inspirationalQuote: {
    fontSize: 16,
    fontStyle: 'italic',
    color: '#AEA36D', // Vegas Gold
    textAlign: 'center',
    letterSpacing: 1.2,
    fontWeight: '500',
    marginBottom: 4,
    textShadowColor: 'rgba(0, 0, 0, 0.3)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 2,
  },
  quoteAttribution: {
    fontSize: 12,
    color: '#999',
    textAlign: 'center',
    letterSpacing: 0.8,
    fontStyle: 'italic',
    opacity: 0.8,
  },

  // Delete message styles
  messageTimeContainer: {
    alignItems: 'flex-end',
  },
  deleteHint: {
    fontSize: 8,
    color: '#666',
    fontStyle: 'italic',
    marginTop: 2,
  },
  modalMessage: {
    fontSize: 14,
    color: '#FFF',
    textAlign: 'center',
    marginBottom: 20,
    lineHeight: 20,
  },
  deleteButton: {
    backgroundColor: '#FF4444',
    marginLeft: 8,
  },
  deleteButtonText: {
    color: '#FFF',
    fontWeight: 'bold',
  },
});

export default RealRapRadioScreen;
