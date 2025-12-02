/**
 * Real-Time Audio Service
 * 
 * Implements Zello-style real-time audio streaming using WebRTC
 * Press PTT → Live audio transmission → Release PTT
 * NO file recording/uploading - true walkie-talkie experience
 */

import { supabase } from '../supabaseService';
import logger from '../LoggerService';

// WebRTC imports for React Native
let RTCPeerConnection, RTCSessionDescription, RTCIceCandidate, mediaDevices;

try {
  const WebRTC = require('react-native-webrtc');
  RTCPeerConnection = WebRTC.RTCPeerConnection;
  RTCSessionDescription = WebRTC.RTCSessionDescription;
  RTCIceCandidate = WebRTC.RTCIceCandidate;
  mediaDevices = WebRTC.mediaDevices;
} catch (error) {
  logger.warn('WebRTC not available - falling back to voice memo mode');
}

class RealTimeAudioService {
  constructor() {
    this.isTransmitting = false;
    this.isReceiving = false;
    this.currentChannel = null;
    this.userId = null;
    this.userName = null;
    
    // WebRTC connections
    this.peerConnections = new Map(); // userId -> RTCPeerConnection
    this.localStream = null;
    this.remoteStreams = new Map(); // userId -> MediaStream
    
    // Supabase real-time subscriptions
    this.channelSubscription = null;
    this.signalingSubscription = null;
    
    // Audio configuration
    this.audioConfig = {
      audio: {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
        sampleRate: 44100,
        channelCount: 1
      },
      video: false
    };
    
    // Activation delay (like Zello)
    this.activationDelay = 1000; // 1 second
    this.activationTimer = null;
  }

  /**
   * Initialize real-time audio service
   */
  async initialize(userId, userName) {
    this.userId = userId;
    this.userName = userName;
    
    if (!RTCPeerConnection) {
      logger.warn('WebRTC not available - real-time audio disabled');
      return false;
    }
    
    try {
      // Test microphone access
      const stream = await mediaDevices.getUserMedia(this.audioConfig);
      stream.getTracks().forEach(track => track.stop());
      
      logger.info('✅ Real-time audio service initialized');
      return true;
    } catch (error) {
      logger.error('❌ Failed to initialize real-time audio:', error);
      return false;
    }
  }

  /**
   * Join a voice channel for real-time communication
   */
  async joinChannel(channelId) {
    if (this.currentChannel === channelId) {
      return; // Already in this channel
    }
    
    // Leave current channel if any
    if (this.currentChannel) {
      await this.leaveChannel();
    }
    
    this.currentChannel = channelId;
    
    // Set up real-time signaling
    await this.setupSignaling(channelId);
    
    // Announce presence
    await this.announcePresence('joined');
    
    logger.info(`📻 Joined voice channel: ${channelId}`);
  }

  /**
   * Leave current voice channel
   */
  async leaveChannel() {
    if (!this.currentChannel) return;
    
    // Stop any active transmission
    if (this.isTransmitting) {
      await this.stopTransmission();
    }
    
    // Close all peer connections
    this.peerConnections.forEach((pc, userId) => {
      pc.close();
    });
    this.peerConnections.clear();
    this.remoteStreams.clear();
    
    // Announce departure
    await this.announcePresence('left');
    
    // Clean up subscriptions
    if (this.channelSubscription) {
      this.channelSubscription.unsubscribe();
      this.channelSubscription = null;
    }
    
    if (this.signalingSubscription) {
      this.signalingSubscription.unsubscribe();
      this.signalingSubscription = null;
    }
    
    logger.info(`📻 Left voice channel: ${this.currentChannel}`);
    this.currentChannel = null;
  }

  /**
   * Start real-time audio transmission (PTT pressed)
   */
  async startTransmission() {
    if (this.isTransmitting) {
      logger.warn('Already transmitting');
      return false;
    }
    
    if (!this.currentChannel) {
      logger.error('No channel joined');
      return false;
    }
    
    try {
      logger.info('🎙️ Starting real-time transmission...');
      
      // Zello-style activation delay
      this.activationTimer = setTimeout(async () => {
        await this.beginLiveTransmission();
      }, this.activationDelay);
      
      // Immediate feedback to user
      this.isTransmitting = true;
      return true;
      
    } catch (error) {
      logger.error('❌ Failed to start transmission:', error);
      this.isTransmitting = false;
      return false;
    }
  }

  /**
   * Begin live audio transmission after activation delay
   */
  async beginLiveTransmission() {
    try {
      // Get microphone stream
      this.localStream = await mediaDevices.getUserMedia(this.audioConfig);
      
      // Announce transmission start
      await this.announceTransmissionState('started');
      
      // Set up WebRTC connections to all channel participants
      await this.setupPeerConnections();
      
      logger.info('📡 Live transmission active');
      
    } catch (error) {
      logger.error('❌ Failed to begin live transmission:', error);
      this.isTransmitting = false;
      await this.announceTransmissionState('failed');
    }
  }

  /**
   * Stop real-time audio transmission (PTT released)
   */
  async stopTransmission() {
    if (!this.isTransmitting) {
      return;
    }
    
    // Cancel activation timer if still waiting
    if (this.activationTimer) {
      clearTimeout(this.activationTimer);
      this.activationTimer = null;
    }
    
    // Stop local stream
    if (this.localStream) {
      this.localStream.getTracks().forEach(track => track.stop());
      this.localStream = null;
    }
    
    // Close peer connections (but keep them for receiving)
    this.peerConnections.forEach((pc, userId) => {
      // Remove local stream from connection
      pc.getSenders().forEach(sender => {
        if (sender.track) {
          pc.removeTrack(sender);
        }
      });
    });
    
    // Announce transmission end
    await this.announceTransmissionState('ended');
    
    this.isTransmitting = false;
    logger.info('📡 Transmission ended');
  }

  /**
   * Setup WebRTC peer connections to channel participants
   */
  async setupPeerConnections() {
    // Get list of active participants in channel
    const { data: participants, error } = await supabase
      .from('voice_channel_presence')
      .select('user_id, user_name')
      .eq('channel_id', this.currentChannel)
      .eq('status', 'active')
      .neq('user_id', this.userId);
    
    if (error) {
      logger.error('Failed to get channel participants:', error);
      return;
    }
    
    // Create peer connection to each participant
    for (const participant of participants) {
      await this.createPeerConnection(participant.user_id, participant.user_name);
    }
  }

  /**
   * Create WebRTC peer connection to specific user
   */
  async createPeerConnection(targetUserId, targetUserName) {
    if (this.peerConnections.has(targetUserId)) {
      return; // Already connected
    }
    
    const pc = new RTCPeerConnection({
      iceServers: [
        { urls: 'stun:stun.l.google.com:19302' },
        // Add TURN servers for production
      ]
    });
    
    // Add local stream
    if (this.localStream) {
      this.localStream.getTracks().forEach(track => {
        pc.addTrack(track, this.localStream);
      });
    }
    
    // Handle remote stream
    pc.ontrack = (event) => {
      logger.info(`📻 Receiving audio from ${targetUserName}`);
      this.remoteStreams.set(targetUserId, event.streams[0]);
      this.playRemoteStream(event.streams[0]);
    };
    
    // Handle ICE candidates
    pc.onicecandidate = (event) => {
      if (event.candidate) {
        this.sendSignalingMessage(targetUserId, {
          type: 'ice-candidate',
          candidate: event.candidate
        });
      }
    };
    
    this.peerConnections.set(targetUserId, pc);
    
    // Create and send offer
    const offer = await pc.createOffer();
    await pc.setLocalDescription(offer);
    
    this.sendSignalingMessage(targetUserId, {
      type: 'offer',
      offer: offer
    });
  }

  /**
   * Play remote audio stream
   */
  playRemoteStream(stream) {
    // In React Native, audio streams are played automatically
    // No additional setup needed for audio playback
    logger.info('🔊 Playing remote audio stream');
  }

  /**
   * Setup real-time signaling for WebRTC
   */
  async setupSignaling(channelId) {
    // Subscribe to signaling messages
    this.signalingSubscription = supabase
      .channel(`voice_signaling_${channelId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'voice_signaling',
          filter: `channel_id=eq.${channelId}`
        },
        (payload) => {
          this.handleSignalingMessage(payload.new);
        }
      )
      .subscribe();
    
    // Subscribe to presence changes
    this.channelSubscription = supabase
      .channel(`voice_presence_${channelId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'voice_channel_presence',
          filter: `channel_id=eq.${channelId}`
        },
        (payload) => {
          this.handlePresenceChange(payload);
        }
      )
      .subscribe();
  }

  /**
   * Send signaling message via Supabase
   */
  async sendSignalingMessage(targetUserId, message) {
    await supabase
      .from('voice_signaling')
      .insert({
        channel_id: this.currentChannel,
        from_user_id: this.userId,
        to_user_id: targetUserId,
        message: message,
        created_at: new Date().toISOString()
      });
  }

  /**
   * Handle incoming signaling messages
   */
  async handleSignalingMessage(signal) {
    if (signal.to_user_id !== this.userId) {
      return; // Not for us
    }
    
    const message = signal.message;
    const fromUserId = signal.from_user_id;
    
    let pc = this.peerConnections.get(fromUserId);
    
    switch (message.type) {
      case 'offer':
        if (!pc) {
          pc = await this.createPeerConnection(fromUserId, 'Remote User');
        }
        await pc.setRemoteDescription(new RTCSessionDescription(message.offer));
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        this.sendSignalingMessage(fromUserId, {
          type: 'answer',
          answer: answer
        });
        break;
        
      case 'answer':
        if (pc) {
          await pc.setRemoteDescription(new RTCSessionDescription(message.answer));
        }
        break;
        
      case 'ice-candidate':
        if (pc) {
          await pc.addIceCandidate(new RTCIceCandidate(message.candidate));
        }
        break;
    }
  }

  /**
   * Handle presence changes in channel
   */
  handlePresenceChange(payload) {
    const { eventType, new: newData, old: oldData } = payload;
    
    if (eventType === 'INSERT' && newData.user_id !== this.userId) {
      logger.info(`👋 ${newData.user_name} joined the channel`);
    } else if (eventType === 'DELETE' && oldData.user_id !== this.userId) {
      logger.info(`👋 User left the channel`);
      // Clean up peer connection
      const pc = this.peerConnections.get(oldData.user_id);
      if (pc) {
        pc.close();
        this.peerConnections.delete(oldData.user_id);
        this.remoteStreams.delete(oldData.user_id);
      }
    }
  }

  /**
   * Announce presence in channel
   */
  async announcePresence(status) {
    if (status === 'joined') {
      await supabase
        .from('voice_channel_presence')
        .upsert({
          channel_id: this.currentChannel,
          user_id: this.userId,
          user_name: this.userName,
          status: 'active',
          joined_at: new Date().toISOString()
        });
    } else if (status === 'left') {
      await supabase
        .from('voice_channel_presence')
        .delete()
        .eq('channel_id', this.currentChannel)
        .eq('user_id', this.userId);
    }
  }

  /**
   * Announce transmission state
   */
  async announceTransmissionState(state) {
    await supabase
      .from('voice_transmission_events')
      .insert({
        channel_id: this.currentChannel,
        user_id: this.userId,
        user_name: this.userName,
        event_type: state,
        timestamp: new Date().toISOString()
      });
  }

  /**
   * Check if real-time audio is supported
   */
  isRealTimeSupported() {
    return !!RTCPeerConnection;
  }

  /**
   * Get current transmission state
   */
  getTransmissionState() {
    return {
      isTransmitting: this.isTransmitting,
      isReceiving: this.isReceiving,
      currentChannel: this.currentChannel,
      connectedUsers: Array.from(this.peerConnections.keys()),
      activationDelay: this.activationDelay
    };
  }
}

export default new RealTimeAudioService();
