/**
 * Assignment Radio Integration Service
 * Automatically manages radio channel joining/leaving based on assignment status
 * Ensures valets are always in the correct assignment-specific radio channel
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import {supabase} from '../utils/supabase';
import logger from '../utils/logger/LoggerService.js';
import {AuthService} from './UnifiedAuthService.js';

const STORAGE_KEYS = {
  ACTIVE_ASSIGNMENT_CHANNEL: '@active_assignment_channel',
  ASSIGNMENT_RADIO_HISTORY: '@assignment_radio_history',
};

class AssignmentRadioIntegrationService {
  constructor() {
    this.currentAssignmentChannel = null;
    this.isInitialized = false;
  }

  /**
   * Initialize the service and restore any active assignment channel
   */
  async initialize() {
    try {
      logger.debug('📻 Initializing Assignment Radio Integration Service');
      
      // Restore active assignment channel from storage
      await this.restoreActiveAssignmentChannel();
      
      // Set up real-time assignment status listeners
      await this.setupAssignmentStatusListeners();
      
      this.isInitialized = true;
      logger.debug('✅ Assignment Radio Integration Service initialized');
      
      return true;
    } catch (error) {
      logger.error('❌ Failed to initialize Assignment Radio Integration Service:', error);
      return false;
    }
  }

  /**
   * Handle assignment check-in - automatically join assignment channel
   */
  async handleAssignmentCheckIn(assignment, valetId) {
    try {
      logger.debug('📻 Handling assignment check-in for radio integration:', assignment.id);

      // Create or get assignment-specific channel
      const assignmentChannel = await this.createAssignmentChannel(assignment);
      
      // Join the assignment channel
      await this.joinAssignmentChannel(assignmentChannel, valetId);
      
      // Set as active assignment channel
      await this.setActiveAssignmentChannel(assignmentChannel, assignment);
      
      // Store assignment radio history
      await this.addToRadioHistory(assignment, assignmentChannel, 'checked_in');
      
      logger.info('✅ Assignment radio integration complete - joined channel:', assignmentChannel.name);
      
      return assignmentChannel;
    } catch (error) {
      logger.error('❌ Error handling assignment check-in for radio:', error);
      throw error;
    }
  }

  /**
   * Handle assignment check-out - leave assignment channel
   */
  async handleAssignmentCheckOut(assignment, valetId) {
    try {
      logger.debug('📻 Handling assignment check-out for radio integration:', assignment.id);

      // Get current assignment channel
      const assignmentChannel = await this.getActiveAssignmentChannel();
      
      if (assignmentChannel && assignmentChannel.assignmentId === assignment.id) {
        // Leave the assignment channel
        await this.leaveAssignmentChannel(assignmentChannel, valetId);
        
        // Clear active assignment channel
        await this.clearActiveAssignmentChannel();
        
        // Store assignment radio history
        await this.addToRadioHistory(assignment, assignmentChannel, 'checked_out');
        
        logger.info('✅ Assignment radio check-out complete - left channel:', assignmentChannel.name);
      }
      
      return true;
    } catch (error) {
      logger.error('❌ Error handling assignment check-out for radio:', error);
      throw error;
    }
  }

  /**
   * Create assignment-specific radio channel
   */
  async createAssignmentChannel(assignment) {
    try {
      // Generate channel ID based on assignment location and date
      const channelId = this.generateAssignmentChannelId(assignment);
      const channelName = this.generateAssignmentChannelName(assignment);
      
      // Check if channel already exists
      const {data: existingChannel} = await supabase
        .from('radio_channels')
        .select('*')
        .eq('id', channelId)
        .single();

      if (existingChannel) {
        logger.debug('📻 Using existing assignment channel:', channelName);
        return existingChannel;
      }

      // Create new assignment channel
      const channelData = {
        id: channelId,
        name: channelName,
        type: 'assignment',
        description: `Radio channel for ${assignment.client_name || 'assignment'} - ${assignment.date}`,
        assignment_id: assignment.id,
        location_id: assignment.location_id,
        client_id: assignment.client_id,
        is_active: true,
        auto_created: true,
        created_at: new Date().toISOString(),
        settings: {
          max_duration: 30, // 30 second max transmission
          auto_cleanup: true, // Auto-cleanup after assignment ends
          assignment_specific: true,
        },
      };

      const {data: newChannel, error} = await supabase
        .from('radio_channels')
        .insert(channelData)
        .select()
        .single();

      if (error) throw error;

      logger.info('✅ Created new assignment channel:', channelName);
      return newChannel;
    } catch (error) {
      logger.error('❌ Error creating assignment channel:', error);
      throw error;
    }
  }

  /**
   * Join assignment channel
   */
  async joinAssignmentChannel(channel, valetId) {
    try {
      const user = await AuthService.getCurrentUser();
      const userName = user?.user_metadata?.full_name || user?.email || 'Valet';

      // Add valet to channel members
      const memberData = {
        channel_id: channel.id,
        user_id: valetId,
        user_name: userName,
        joined_at: new Date().toISOString(),
        is_active: true,
        role: 'member',
      };

      const {error} = await supabase
        .from('radio_channel_members')
        .upsert(memberData, {
          onConflict: 'channel_id,user_id',
        });

      if (error) throw error;

      logger.debug('✅ Joined assignment channel:', channel.name);
      return true;
    } catch (error) {
      logger.error('❌ Error joining assignment channel:', error);
      throw error;
    }
  }

  /**
   * Leave assignment channel
   */
  async leaveAssignmentChannel(channel, valetId) {
    try {
      // Update member status to inactive
      const {error} = await supabase
        .from('radio_channel_members')
        .update({
          is_active: false,
          left_at: new Date().toISOString(),
        })
        .eq('channel_id', channel.id)
        .eq('user_id', valetId);

      if (error) throw error;

      logger.debug('✅ Left assignment channel:', channel.name);
      return true;
    } catch (error) {
      logger.error('❌ Error leaving assignment channel:', error);
      throw error;
    }
  }

  /**
   * Set active assignment channel for RealRap Radio
   */
  async setActiveAssignmentChannel(channel, assignment) {
    try {
      const activeChannelData = {
        id: channel.id,
        name: channel.name,
        type: 'assignment',
        assignmentId: assignment.id,
        clientName: assignment.client_name,
        location: assignment.location_name || assignment.client_name,
        date: assignment.date,
        autoJoined: true,
        joinedAt: new Date().toISOString(),
      };

      // Store in AsyncStorage for RealRap Radio to pick up
      await AsyncStorage.setItem(
        STORAGE_KEYS.ACTIVE_ASSIGNMENT_CHANNEL,
        JSON.stringify(activeChannelData)
      );

      // Also store in legacy format for compatibility
      await AsyncStorage.setItem(
        'activeRadioChannel',
        JSON.stringify(activeChannelData)
      );

      this.currentAssignmentChannel = activeChannelData;
      
      logger.debug('✅ Set active assignment channel:', channel.name);
      return true;
    } catch (error) {
      logger.error('❌ Error setting active assignment channel:', error);
      throw error;
    }
  }

  /**
   * Clear active assignment channel
   */
  async clearActiveAssignmentChannel() {
    try {
      await AsyncStorage.removeItem(STORAGE_KEYS.ACTIVE_ASSIGNMENT_CHANNEL);
      await AsyncStorage.removeItem('activeRadioChannel'); // Legacy cleanup
      
      this.currentAssignmentChannel = null;
      
      logger.debug('✅ Cleared active assignment channel');
      return true;
    } catch (error) {
      logger.error('❌ Error clearing active assignment channel:', error);
      throw error;
    }
  }

  /**
   * Get current active assignment channel
   */
  async getActiveAssignmentChannel() {
    try {
      if (this.currentAssignmentChannel) {
        return this.currentAssignmentChannel;
      }

      const stored = await AsyncStorage.getItem(STORAGE_KEYS.ACTIVE_ASSIGNMENT_CHANNEL);
      if (stored) {
        this.currentAssignmentChannel = JSON.parse(stored);
        return this.currentAssignmentChannel;
      }

      return null;
    } catch (error) {
      logger.error('❌ Error getting active assignment channel:', error);
      return null;
    }
  }

  /**
   * Generate assignment channel ID
   */
  generateAssignmentChannelId(assignment) {
    // Create deterministic channel ID based on location and date
    const locationKey = assignment.location_id || assignment.client_id || 'general';
    const dateKey = assignment.date || new Date().toISOString().split('T')[0];
    return `assignment-${locationKey}-${dateKey}`;
  }

  /**
   * Generate assignment channel name
   */
  generateAssignmentChannelName(assignment) {
    const clientName = assignment.client_name || 'Assignment';
    const date = assignment.date || 'Today';
    return `${clientName} - ${date}`;
  }

  /**
   * Add to radio history for analytics
   */
  async addToRadioHistory(assignment, channel, action) {
    try {
      const historyEntry = {
        assignmentId: assignment.id,
        channelId: channel.id,
        channelName: channel.name,
        action, // 'checked_in' or 'checked_out'
        timestamp: new Date().toISOString(),
        clientName: assignment.client_name,
        location: assignment.location_name,
      };

      const history = await this.getRadioHistory();
      history.push(historyEntry);

      // Keep only last 50 entries
      const trimmedHistory = history.slice(-50);

      await AsyncStorage.setItem(
        STORAGE_KEYS.ASSIGNMENT_RADIO_HISTORY,
        JSON.stringify(trimmedHistory)
      );

      logger.debug('✅ Added to radio history:', action, channel.name);
    } catch (error) {
      logger.error('❌ Error adding to radio history:', error);
    }
  }

  /**
   * Get radio history
   */
  async getRadioHistory() {
    try {
      const stored = await AsyncStorage.getItem(STORAGE_KEYS.ASSIGNMENT_RADIO_HISTORY);
      return stored ? JSON.parse(stored) : [];
    } catch (error) {
      logger.error('❌ Error getting radio history:', error);
      return [];
    }
  }

  /**
   * Restore active assignment channel on app start
   */
  async restoreActiveAssignmentChannel() {
    try {
      const activeChannel = await this.getActiveAssignmentChannel();
      
      if (activeChannel) {
        // Verify the assignment is still active
        const {data: assignment} = await supabase
          .from('assignments')
          .select('*')
          .eq('id', activeChannel.assignmentId)
          .single();

        if (assignment && (assignment.status === 'in_progress' || assignment.status === 'accepted')) {
          logger.debug('✅ Restored active assignment channel:', activeChannel.name);
          return activeChannel;
        } else {
          // Assignment is no longer active, clear the channel
          await this.clearActiveAssignmentChannel();
          logger.debug('🧹 Cleared inactive assignment channel');
        }
      }

      return null;
    } catch (error) {
      logger.error('❌ Error restoring active assignment channel:', error);
      return null;
    }
  }

  /**
   * Set up real-time listeners for assignment status changes
   */
  async setupAssignmentStatusListeners() {
    try {
      const user = await AuthService.getCurrentUser();
      if (!user) return;

      // Listen for assignment status changes
      const subscription = supabase
        .channel('assignment_radio_integration')
        .on(
          'postgres_changes',
          {
            event: 'UPDATE',
            schema: 'public',
            table: 'assignments',
            filter: `valet_id=eq.${user.id}`,
          },
          async (payload) => {
            const assignment = payload.new;
            const oldAssignment = payload.old;

            // Handle status changes
            if (assignment.status !== oldAssignment.status) {
              await this.handleAssignmentStatusChange(assignment, oldAssignment);
            }
          }
        )
        .subscribe();

      logger.debug('✅ Set up assignment status listeners for radio integration');
      return subscription;
    } catch (error) {
      logger.error('❌ Error setting up assignment status listeners:', error);
      return null;
    }
  }

  /**
   * Handle assignment status changes
   */
  async handleAssignmentStatusChange(newAssignment, oldAssignment) {
    try {
      const user = await AuthService.getCurrentUser();
      if (!user) return;

      logger.debug('📻 Assignment status changed:', {
        id: newAssignment.id,
        oldStatus: oldAssignment.status,
        newStatus: newAssignment.status,
      });

      // Handle check-in (accepted -> in_progress)
      if (oldAssignment.status === 'accepted' && newAssignment.status === 'in_progress') {
        await this.handleAssignmentCheckIn(newAssignment, user.id);
      }

      // Handle check-out (in_progress -> completed)
      if (oldAssignment.status === 'in_progress' && newAssignment.status === 'completed') {
        await this.handleAssignmentCheckOut(newAssignment, user.id);
      }

      // Handle assignment cancellation
      if (newAssignment.status === 'cancelled' || newAssignment.status === 'declined') {
        await this.handleAssignmentCheckOut(newAssignment, user.id);
      }
    } catch (error) {
      logger.error('❌ Error handling assignment status change:', error);
    }
  }

  /**
   * Get assignment channel info for UI display
   */
  async getAssignmentChannelInfo() {
    try {
      const activeChannel = await this.getActiveAssignmentChannel();
      
      if (!activeChannel) {
        return null;
      }

      return {
        channelId: activeChannel.id,
        channelName: activeChannel.name,
        assignmentId: activeChannel.assignmentId,
        clientName: activeChannel.clientName,
        location: activeChannel.location,
        isAssignmentChannel: true,
        autoJoined: true,
      };
    } catch (error) {
      logger.error('❌ Error getting assignment channel info:', error);
      return null;
    }
  }
}

export default new AssignmentRadioIntegrationService();
