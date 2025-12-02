/**
 * RadioConferenceService - True Real-Time Radio using Twilio Conferences
 * 
 * Implements Zello-style PTT (Push-to-Talk) radio communication with:
 * - Instant audio streaming (500ms-2s latency)
 * - Group mode with channel locking
 * - 1-on-1 mode with transmission queuing
 * - Conference recording for message history
 */

import TwilioVoiceService from '../TwilioVoiceService.js';
import { supabase } from '../../utils/supabase';
import logger from '../../utils/logger/LoggerService';

class RadioConferenceService {
  constructor() {
    this.voiceService = TwilioVoiceService; // Use unified voice service
    this.currentChannelId = null;
    this.currentConversationId = null;
    this.transmissionTimeout = null;
    this.maxTransmissionSeconds = 30;
    this.conferenceParticipants = [];

    logger.debug('📻 RadioConferenceService created (using unified TwilioVoiceService)');
  }

  /**
   * Join a radio channel (conference)
   * @param {string} channelId - Channel ID to join
   * @param {string} mode - 'group' or '1on1'
   */
  async joinChannel(channelId, mode = 'group') {
    try {
      logger.debug(`📻 Delegating to TwilioVoiceService.joinRadioConference`);

      // Delegate to unified voice service
      const result = await this.voiceService.joinRadioConference(channelId, mode);

      // Update local state
      this.currentChannelId = channelId;
      this.currentConversationId = null;

      logger.info(`📻 Successfully joined radio channel via unified service: ${channelId}`);

      return result;

    } catch (error) {
      logger.error('❌ Error joining radio channel:', error);

      // Fallback mode for messaging-only
      logger.warn('⚠️ Real-time transmission unavailable. Radio will work for messaging only.');
      this.currentChannelId = channelId;

      return {
        success: false,
        error: error.message,
        fallbackMode: true
      };
    }
  }

  /**
   * Press PTT - Start transmitting (unmute)
   */
  async pressPTT() {
    try {
      const status = this.voiceService.getConferenceStatus();

      if (!status.isInConference) {
        throw new Error('Not connected to radio channel');
      }

      if (!status.isMuted) {
        logger.debug('🎙️ Already transmitting');
        return;
      }

      logger.debug('🎙️ PTT pressed - starting transmission');

      // Unmute via unified service
      await this.voiceService.setConferenceMute(false);

      // Set up auto-timeout for long transmissions
      this.setupTransmissionTimeout();

      // Update presence in database
      await this.updateTransmissionStatus(true);

      logger.info('📻 LIVE TRANSMISSION STARTED');

    } catch (error) {
      logger.error('❌ Error starting transmission:', error);
      throw error;
    }
  }

  /**
   * Release PTT - Stop transmitting (mute)
   */
  async releasePTT() {
    try {
      const status = this.voiceService.getConferenceStatus();

      if (status.isMuted) {
        logger.debug('🛑 Not currently transmitting');
        return;
      }

      logger.debug('🛑 PTT released - stopping transmission');

      // Mute via unified service
      await this.voiceService.setConferenceMute(true);

      // Clear transmission timeout
      if (this.transmissionTimeout) {
        clearTimeout(this.transmissionTimeout);
        this.transmissionTimeout = null;
      }

      // Update presence in database
      await this.updateTransmissionStatus(false);

      logger.info('📻 TRANSMISSION ENDED');

    } catch (error) {
      logger.error('❌ Error stopping transmission:', error);
      throw error;
    }
  }

  /**
   * Leave radio channel (disconnect from conference)
   */
  async leaveChannel() {
    try {
      const status = this.voiceService.getConferenceStatus();

      if (!status.isInConference) {
        logger.debug('📻 Not in any channel');
        return;
      }

      logger.debug('📻 Leaving radio channel');

      // Stop any active transmission
      if (!status.isMuted) {
        await this.releasePTT();
      }

      // Delegate to unified voice service
      await this.voiceService.leaveRadioConference();

      // Clear state
      this.currentChannelId = null;
      this.currentConversationId = null;
      this.conferenceParticipants = [];

      // Update presence in database
      await this.updateChannelPresence(false);

      logger.info('📻 Left radio channel');

    } catch (error) {
      logger.error('❌ Error leaving channel:', error);
      throw error;
    }
  }

  /**
   * Set up auto-timeout for long transmissions
   */
  setupTransmissionTimeout() {
    if (this.transmissionTimeout) {
      clearTimeout(this.transmissionTimeout);
    }

    this.transmissionTimeout = setTimeout(async () => {
      logger.warn(`⏰ Auto-releasing PTT after ${this.maxTransmissionSeconds} seconds`);
      await this.releasePTT();
    }, this.maxTransmissionSeconds * 1000);
  }

  /**
   * Update transmission status in database
   */
  async updateTransmissionStatus(isTransmitting) {
    try {
      // Get current authenticated user
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        logger.warn('⚠️ No authenticated user - skipping transmission status update');
        return;
      }

      // Update real-time presence for other users
      const { error } = await supabase
        .from('radio_presence')
        .upsert({
          channel_id: this.currentChannelId,
          user_id: user.id, // Use actual authenticated user ID
          is_transmitting: isTransmitting,
          last_seen: new Date().toISOString()
        });

      if (error) {
        logger.error('❌ Error updating transmission status:', error);
      }
    } catch (error) {
      logger.error('❌ Error in updateTransmissionStatus:', error);
    }
  }

  /**
   * Update channel presence
   */
  async updateChannelPresence(isPresent) {
    try {
      // Get current authenticated user
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        logger.warn('⚠️ No authenticated user - skipping channel presence update');
        return;
      }

      if (isPresent) {
        // Add to presence
        const { error } = await supabase
          .from('radio_presence')
          .upsert({
            channel_id: this.currentChannelId,
            user_id: user.id, // Use actual authenticated user ID
            is_transmitting: false,
            last_seen: new Date().toISOString()
          });

        if (error) {
          logger.error('❌ Error updating presence:', error);
        }
      } else {
        // Remove from presence
        const { error } = await supabase
          .from('radio_presence')
          .delete()
          .eq('channel_id', this.currentChannelId)
          .eq('user_id', user.id); // Use actual authenticated user ID

        if (error) {
          logger.error('❌ Error removing presence:', error);
        }
      }
    } catch (error) {
      logger.error('❌ Error in updateChannelPresence:', error);
    }
  }

  // Event Handlers
  handleCallInvite(callInvite) {
    logger.debug('📞 Received call invite:', callInvite);
  }

  handleCancelledCallInvite(cancelledCallInvite) {
    logger.debug('📞 Call invite cancelled:', cancelledCallInvite);
  }

  handleCallConnected(call) {
    logger.info('📻 Connected to radio conference');
    this.currentCall = call;
  }

  handleCallDisconnected(call) {
    logger.info('📻 Disconnected from radio conference');
    this.currentCall = null;
    this.isInChannel = false;
    this.isTransmitting = false;
  }

  handleCallReconnecting(call) {
    logger.debug('📻 Reconnecting to radio conference');
  }

  handleCallReconnected(call) {
    logger.info('📻 Reconnected to radio conference');
  }

  handleError(error) {
    logger.error('❌ Twilio Voice error:', error);
  }

  // Getters
  get isConnected() {
    const status = this.voiceService.getConferenceStatus();
    return status.isInConference;
  }

  get currentChannel() {
    return this.currentChannelId;
  }

  get transmissionStatus() {
    const status = this.voiceService.getConferenceStatus();
    return {
      isInChannel: status.isInConference,
      isTransmitting: !status.isMuted,
      channelId: this.currentChannelId
    };
  }
}

// Export singleton instance
const radioConferenceService = new RadioConferenceService();
export default radioConferenceService;
