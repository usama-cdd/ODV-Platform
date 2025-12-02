// Migrated from Firebase to pure Supabase
// services/TwilioVoiceService.js
// Twilio Voice SDK integration for in-app calling

import {Platform, PermissionsAndroid} from 'react-native';
import supabaseService from './supabase/SupabaseService';
import PhoneAccessService from './PhoneAccessService';
import logger from '../utils/logger/LoggerService.js';

// Twilio Voice SDK import
import { Voice } from '@twilio/voice-react-native-sdk';

class TwilioVoiceService {
  constructor() {
    this.voice = new Voice(); // Instantiate the Voice SDK
    this.activeCall = null;
    this.activeConference = null; // Add conference support
    this.isInitialized = false;
    this.accessToken = null;
    this.callListeners = new Map();
    this.conferenceListeners = new Map(); // Add conference listeners
    this.currentUser = null;
    this.availablePhoneLines = [];
    this.conferenceMode = false; // Track if in conference mode
  }

  /**
   * Initialize Twilio Voice SDK
   */
  async initialize() {
    try {
      if (this.isInitialized) {
        logger.debug('Twilio Voice already initialized');
        return;
      }

      // Request permissions
      await this.requestPermissions();

      // Get Twilio access token from backend
      const tokenData = await this.fetchAccessToken();
      this.accessToken = tokenData.token;
      this.currentUser = tokenData.valet;
      this.availablePhoneLines = tokenData.phoneLines;

      // Initialize Voice SDK
      await this.voice.initializePushRegistry();

      // Set up event listeners
      this.setupVoiceListeners();

      // Register with access token
      await this.voice.register(this.accessToken);

      this.isInitialized = true;
      logger.debug('✅ Twilio Voice SDK initialized', {
        user: this.currentUser?.name,
        phoneLines: this.availablePhoneLines.length
      });
    } catch (error) {
      logger.error('❌ Failed to initialize Twilio Voice:', error);
      throw error;
    }
  }

  /**
   * Request microphone permissions
   */
  async requestPermissions() {
    if (Platform.OS === 'android') {
      const granted = await PermissionsAndroid.request(
        PermissionsAndroid.PERMISSIONS.RECORD_AUDIO,
        {
          title: 'Microphone Permission',
          message: 'G-Seat Pro needs access to your microphone to make calls',
          buttonNeutral: 'Ask Me Later',
          buttonNegative: 'Cancel',
          buttonPositive: 'OK',
        },
      );

      if (granted !== PermissionsAndroid.RESULTS.GRANTED) {
        throw new Error('Microphone permission denied');
      }
    }
    // iOS permissions handled in Info.plist
  }

  /**
   * Fetch Twilio access token from Supabase Edge Function
   */
  async fetchAccessToken() {
    try {
      const session = await supabaseService.getSession();
      if (!session?.user) {
        throw new Error('No authenticated user');
      }

      // Get valet ID from session
      const { data: valet } = await supabaseService.supabase
        .from('valets')
        .select('id')
        .eq('auth_user_id', session.user.id)
        .single();

      if (!valet) {
        throw new Error('Valet profile not found');
      }

      // Call Supabase Edge Function to get Twilio token
      const {data, error} = await supabaseService.supabase.functions.invoke(
        'get-twilio-token',
        {
          body: {identity: valet.id},
        },
      );

      if (error) {
        throw error;
      }

      return data; // Returns { token, identity, valet, phoneLines, expiresAt }
    } catch (error) {
      logger.error('Error fetching Twilio token:', error);
      throw error;
    }
  }

  /**
   * Set up Voice SDK event listeners
   */
  setupVoiceListeners() {
    // Device ready
    this.voice.on('deviceReady', () => {
      logger.debug('📞 Twilio Voice device ready');
    });

    // Registration events
    this.voice.on('registered', () => {
      logger.debug('📞 Twilio Voice registered successfully');
    });

    this.voice.on('registrationFailed', (error) => {
      logger.error('📞 Twilio Voice registration failed:', error);
    });

    // Call events
    this.voice.on('callInvite', (callInvite) => {
      logger.debug('📞 Incoming call invite:', callInvite.getFrom());
      this.handleIncomingCall(callInvite);
    });

    this.voice.on('callInviteCancelled', (callInvite) => {
      logger.debug('📞 Call invite cancelled');
    });

    // Active call events
    this.voice.on('callConnected', (call) => {
      logger.debug('📞 Call connected');
      this.activeCall = call;
      this.updateCallStatus(call, 'connected');
    });

    this.voice.on('callDisconnected', (call) => {
      logger.debug('📞 Call disconnected');
      this.activeCall = null;
      this.updateCallStatus(call, 'completed');
    });

    this.voice.on('callFailed', (call, error) => {
      logger.error('📞 Call failed:', error);
      this.activeCall = null;
      this.updateCallStatus(call, 'failed');
    });

    // Error handling
    this.voice.on('error', (error) => {
      logger.error('📞 Twilio Voice error:', error);
    });
  }

  /**
   * Make an outbound call
   * @param {string} toNumber - Number to call
   * @param {string} fromNumber - Caller ID to use
   * @param {string} clientId - Client ID if using client line
   */
  async makeCall(toNumber, fromNumber, clientId = null) {
    try {
      if (!this.isInitialized) {
        await this.initialize();
      }

      // Verify user has permission to use this number
      await PhoneAccessService.initialize();
      const availableNumbers = await PhoneAccessService.getOutboundNumbers();

      const hasAccess = availableNumbers.some(num => num.number === fromNumber);
      if (!hasAccess) {
        throw new Error('No access to use this phone number');
      }

      // Start call tracking
      const callId = await this.startCallTracking({
        toNumber,
        fromNumber,
        clientId,
        direction: 'outbound',
      });

      // Make the actual call using Twilio Voice SDK
      const callParams = {
        To: toNumber,
        From: fromNumber,
      };

      logger.debug(`📞 Initiating call from ${fromNumber} to ${toNumber}`);

      this.activeCall = await this.voice.connect(callParams);

      // Update call tracking
      await this.updateCallTracking(callId, {status: 'connecting'});

      return {
        callId,
        status: 'connecting',
        from: fromNumber,
        to: toNumber,
      };
    } catch (error) {
      logger.error('Error making call:', error);
      throw error;
    }
  }

  /**
   * End active call
   */
  async endCall() {
    try {
      if (this.activeCall) {
        // In actual implementation:
        // await this.activeCall.disconnect();

        logger.debug('📞 Call ended');
        this.activeCall = null;
        this.conferenceMode = false;
      }
    } catch (error) {
      logger.error('Error ending call:', error);
      throw error;
    }
  }

  /**
   * Join a radio conference for group communication
   * @param {string} channelId - Radio channel ID
   * @param {string} conferenceMode - Conference mode (group, broadcast, etc.)
   */
  async joinRadioConference(channelId, conferenceMode = 'group') {
    try {
      if (!this.isInitialized) {
        await this.initialize();
      }

      logger.debug('📻 Joining radio conference:', { channelId, conferenceMode });

      // Get conference token (reuse existing Edge Function)
      const { data, error } = await supabaseService.supabase.functions.invoke('get-radio-conference-token', {
        body: { channelId, channelType: conferenceMode }
      });

      if (error || !data.token) {
        throw new Error('Failed to get conference token');
      }

      // Connect to conference using Twilio Voice SDK
      const conference = await this.voice.connect({
        ConferenceName: `radio_${channelId}`,
        Token: data.token
      });

      this.activeConference = conference;
      this.conferenceMode = true;
      logger.debug('✅ Joined radio conference:', { channelId, identity: data.identity });

      return {
        conference,
        channelId,
        identity: data.identity,
        token: data.token
      };

    } catch (error) {
      logger.error('❌ Failed to join radio conference:', error);
      throw error;
    }
  }

  /**
   * Leave the current radio conference
   */
  async leaveRadioConference() {
    try {
      if (this.activeConference) {
        await this.activeConference.disconnect();
        this.activeConference = null;
        this.conferenceMode = false;
        logger.debug('📻 Left radio conference');
      }
    } catch (error) {
      logger.error('❌ Failed to leave radio conference:', error);
      throw error;
    }
  }

  /**
   * Mute/unmute in conference (for PTT functionality)
   * @param {boolean} muted - Whether to mute or unmute
   */
  async setConferenceMute(muted) {
    try {
      if (!this.activeConference) {
        throw new Error('No active conference');
      }

      if (muted) {
        await this.activeConference.mute();
        logger.debug('🔇 Conference muted');
      } else {
        await this.activeConference.unmute();
        logger.debug('🔊 Conference unmuted');
      }

      return true;
    } catch (error) {
      logger.error('❌ Failed to set conference mute:', error);
      throw error;
    }
  }

  /**
   * Mute/unmute microphone
   */
  async toggleMute() {
    try {
      if (this.activeCall) {
        // In actual implementation:
        // const isMuted = await this.activeCall.isMuted();
        // await this.activeCall.mute(!isMuted);
        // return !isMuted;

        logger.debug('🔇 Toggling mute');
        return false;
      }
    } catch (error) {
      logger.error('Error toggling mute:', error);
      throw error;
    }
  }

  /**
   * Toggle speaker
   */
  async toggleSpeaker() {
    try {
      if (this.activeCall) {
        // In actual implementation:
        // const isSpeaker = await this.activeCall.isSpeakerOn();
        // await this.activeCall.setSpeakerOn(!isSpeaker);
        // return !isSpeaker;

        logger.debug('🔊 Toggling speaker');
        return false;
      }
    } catch (error) {
      logger.error('Error toggling speaker:', error);
      throw error;
    }
  }

  /**
   * Start call tracking in Supabase
   */
  async startCallTracking(callData) {
    try {
      const session = await supabaseService.getSession();
      const callRecord = {
        userId: session.user.id,
        timestamp: new Date().toISOString(),
        direction: callData.direction,
        fromNumber: callData.fromNumber,
        toNumber: callData.toNumber,
        clientId: callData.clientId,
        status: 'initiated',
        startTime: new Date().toISOString(),
      };

      const created = await supabaseService.create('calls', callRecord);

      return created.id;
    } catch (error) {
      logger.error('Error starting call tracking:', error);
      throw error;
    }
  }

  /**
   * Update call tracking
   */
  async updateCallTracking(callId, updates) {
    try {
      await supabaseService.update('calls', callId, {
        ...updates,
        lastUpdated: new Date().toISOString(),
      });
    } catch (error) {
      logger.error('Error updating call tracking:', error);
    }
  }

  /**
   * End call tracking and calculate duration
   */
  async endCallTracking(callId, status = 'completed') {
    try {
      const callData = await supabaseService.getById('calls', callId);

      if (callData) {
        const endTime = new Date();
        const startTime = new Date(callData.startTime);
        const duration = Math.round((endTime - startTime) / 1000);

        await supabaseService.update('calls', callId, {
          status,
          endTime: new Date().toISOString(),
          duration,
        });

        // Log call for points and tracking
        await PhoneAccessService.logPhoneCall({
          ...callData,
          duration,
          status: status === 'completed' ? 'answered' : status,
        });
      }
    } catch (error) {
      logger.error('Error ending call tracking:', error);
    }
  }

  /**
   * Handle incoming call
   */
  async handleIncomingCall(call) {
    try {
      // Start tracking
      const callId = await this.startCallTracking({
        fromNumber: call.from,
        toNumber: call.to,
        direction: 'inbound',
      });

      // Notify UI
      this.notifyCallListeners('incoming', {
        callId,
        from: call.from,
        to: call.to,
      });
    } catch (error) {
      logger.error('Error handling incoming call:', error);
    }
  }

  /**
   * Register call event listener
   */
  onCallEvent(event, callback) {
    if (!this.callListeners.has(event)) {
      this.callListeners.set(event, new Set());
    }
    this.callListeners.get(event).add(callback);

    // Return unsubscribe function
    return () => {
      this.callListeners.get(event)?.delete(callback);
    };
  }

  /**
   * Notify call event listeners
   */
  notifyCallListeners(event, data) {
    this.callListeners.get(event)?.forEach(callback => {
      try {
        callback(data);
      } catch (error) {
        logger.error('Error in call event listener:', error);
      }
    });
  }

  /**
   * Get call quality stats
   */
  async getCallQuality() {
    if (this.activeCall) {
      // In actual implementation:
      // return await this.activeCall.getStats();

      return {
        quality: 'good',
        latency: 45,
        packetLoss: 0.1,
      };
    }
    return null;
  }

  /**
   * Get available phone lines for current user
   */
  getAvailablePhoneLines() {
    return this.availablePhoneLines || [];
  }

  /**
   * Get current user info
   */
  getCurrentUser() {
    return this.currentUser;
  }

  /**
   * Disconnect current call
   */
  async disconnectCall() {
    if (this.activeCall) {
      await this.activeCall.disconnect();
      this.activeCall = null;
    }
  }

  /**
   * Mute/unmute current call
   */
  async muteCall(muted = true) {
    if (this.activeCall) {
      await this.activeCall.mute(muted);
    }
  }

  /**
   * Put call on hold
   */
  async holdCall(hold = true) {
    if (this.activeCall) {
      await this.activeCall.hold(hold);
    }
  }

  /**
   * Check if currently in a call
   */
  isInCall() {
    return !!this.activeCall;
  }

  /**
   * Get current call info
   */
  getCurrentCallInfo() {
    if (this.activeCall) {
      return {
        sid: this.activeCall.getSid(),
        from: this.activeCall.getFrom(),
        to: this.activeCall.getTo(),
        status: this.activeCall.getState(),
        isMuted: this.activeCall.isMuted(),
        isOnHold: this.activeCall.isOnHold()
      };
    }
    return null;
  }

  // ============================================================================
  // RADIO CONFERENCE METHODS (PTT Group Communication)
  // ============================================================================

  /**
   * Join a radio conference channel
   * @param {string} channelId - Channel ID to join
   * @param {string} mode - 'group' or '1on1'
   */
  async joinRadioConference(channelId, mode = 'group') {
    try {
      logger.debug(`📻 Joining radio conference: ${channelId} (${mode} mode)`);

      // Request microphone permissions
      await this.requestPermissions();

      // Get conference access token from Edge Function
      const { supabase } = await import('../utils/supabase');
      const { data: tokenData, error: tokenError } = await supabase.functions.invoke(
        'get-radio-conference-token',
        {
          body: {
            channelId,
            mode,
            identity: `valet_${Date.now()}`
          }
        }
      );

      if (tokenError) {
        throw new Error(`Failed to get conference token: ${tokenError.message}`);
      }

      const { accessToken, conferenceName } = tokenData;

      // Unregister if currently registered with phone token
      if (this.isInitialized && !this.conferenceMode) {
        await this.voice.unregister();
        logger.debug('📻 Unregistered phone mode for conference');
      }

      // Register with conference access token
      await this.voice.register(accessToken);
      this.isInitialized = true;
      this.conferenceMode = true;
      this.accessToken = accessToken;
      logger.debug('✅ Voice SDK registered for conference');

      // Connect to conference
      // Voice SDK: connect(token, options)
      const connectOptions = {
        params: {
          To: conferenceName
        }
      };

      this.activeConference = await this.voice.connect(accessToken, connectOptions);

      // Mute immediately after connecting (PTT requires manual unmute)
      this.activeConference.mute(true);

      logger.info(`📻 Successfully joined conference: ${channelId}`);

      return {
        success: true,
        channelId,
        conferenceName
      };

    } catch (error) {
      logger.error('❌ Error joining radio conference:', error);
      throw error;
    }
  }

  /**
   * Leave the current radio conference
   */
  async leaveRadioConference() {
    try {
      if (!this.activeConference) {
        logger.debug('📻 Not in any conference');
        return;
      }

      logger.debug('📻 Leaving radio conference');

      // Disconnect from conference
      this.activeConference.disconnect();
      this.activeConference = null;

      // Unregister conference token
      if (this.conferenceMode) {
        await this.voice.unregister();
        this.isInitialized = false;
        this.conferenceMode = false;
        this.accessToken = null;
        logger.debug('✅ Conference unregistered');
      }

      logger.info('📻 Left radio conference');

    } catch (error) {
      logger.error('❌ Error leaving conference:', error);
      throw error;
    }
  }

  /**
   * Set conference mute state (PTT control)
   * @param {boolean} muted - true to mute (release PTT), false to unmute (press PTT)
   */
  async setConferenceMute(muted) {
    try {
      if (!this.activeConference) {
        throw new Error('Not in a conference');
      }

      this.activeConference.mute(muted);
      logger.debug(`🎙️ Conference ${muted ? 'muted' : 'unmuted'} (PTT ${muted ? 'released' : 'pressed'})`);

      return { success: true, muted };

    } catch (error) {
      logger.error('❌ Error setting conference mute:', error);
      throw error;
    }
  }

  /**
   * Get current conference status
   */
  getConferenceStatus() {
    return {
      isInConference: this.conferenceMode && this.activeConference !== null,
      isMuted: this.activeConference?.isMuted() ?? true,
      conferenceMode: this.conferenceMode
    };
  }

  /**
   * Clean up service
   */
  async cleanup() {
    try {
      // Disconnect active call
      if (this.activeCall) {
        await this.disconnectCall();
      }

      // Disconnect active conference
      if (this.activeConference) {
        await this.leaveRadioConference();
      }

      // Unregister from Twilio Voice
      if (this.voice && this.isInitialized) {
        await this.voice.unregister();
      }

      this.callListeners.clear();
      this.conferenceListeners.clear();
      this.isInitialized = false;
      this.accessToken = null;
      this.currentUser = null;
      this.availablePhoneLines = [];
      this.conferenceMode = false;

      logger.debug('📞 Twilio Voice service cleaned up');
    } catch (error) {
      logger.error('Error cleaning up Twilio Voice:', error);
    }
  }
}

export default new TwilioVoiceService();
