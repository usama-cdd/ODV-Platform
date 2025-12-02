// /services/voice/VoiceChannelAccessService.js

import { supabase } from '../../utils/supabase';
import supabaseService from '../supabase/SupabaseService';
import UnifiedAuthService from '../UnifiedAuthService';
import BadgeAccessService from '../BadgeAccessService';
import RadioChannelService from '../RadioChannelService';
import logger from '../../utils/logger/LoggerService.js';

/**
 * Voice Channel Access Service
 * Manages access control for RealRap Radio channels based on badges and roster assignments
 * Now integrated with RadioChannelService for dynamic channel management
 */
class VoiceChannelAccessService {
  /**
   * Check if user has access to RealRap Radio system
   * @returns {Promise<boolean>}
   */
  static async hasRealRapRadioAccess() {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        return false;
      }

      // Check for basic RealRap Radio access badges
      // Doug has garage-all which should grant access
      const hasBasicAccess =
        (await UnifiedAuthService.hasBadge('real_rap_radio_member')) ||
        (await UnifiedAuthService.hasBadge('cert-valet-base')) ||
        (await UnifiedAuthService.hasBadge('garage-all')) ||
        (await UnifiedAuthService.hasBadge('architect-001'));

      // Also check if user is an admin - admins should have full access
      const userProfile = await UnifiedAuthService.getUserProfile();
      const isAdmin = userProfile?.role === 'admin';

      return hasBasicAccess || isAdmin;
    } catch (error) {
      logger.error('Error checking RealRap Radio access:', error);
      return false;
    }
  }

  /**
   * Get accessible voice channels for current user
   * @returns {Promise<Array>} Array of channel objects user can access
   */
  static async getAccessibleChannels() {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        return [];
      }

      // Use RadioChannelService to get channels based on badges
      const channels = await RadioChannelService.getUserAccessibleChannels();

      logger.debug(`✅ User has access to ${channels.length} voice channels`);
      return channels;
    } catch (error) {
      logger.error('Error getting accessible channels:', error);
      return [];
    }
  }

  /**
   * Check if user has access to specific channel
   * @param {string} channelId - Channel ID to check
   * @returns {Promise<boolean>}
   */
  static async hasChannelAccess(channelId) {
    try {
      const accessibleChannels = await this.getAccessibleChannels();
      return accessibleChannels.includes(channelId);
    } catch (error) {
      logger.error(`Error checking access to channel ${channelId}:`, error);
      return false;
    }
  }

  /**
   * Get channel display information with access control
   * @param {string} channelId - Channel ID
   * @returns {Promise<Object|null>} Channel info or null if no access
   */
  static async getChannelInfo(channelId) {
    const hasAccess = await this.hasChannelAccess(channelId);
    if (!hasAccess) {
      return null;
    }

    // Channel definitions
    const channelDefinitions = {
      'odv-central': {
        id: 'odv-central',
        name: 'ODV Central',
        displayName: 'ODV Central',
        description: 'Main communication channel for all ODV team members',
        priority: 10,
        active: true,
        isVoiceAI: false,
        type: 'public',
        accessBadges: ['real_rap_radio_member', 'cert-valet-base'],
      },
      operations: {
        id: 'operations',
        name: 'Operations',
        displayName: 'Operations',
        description: 'Operations team coordination',
        priority: 8,
        active: true,
        isVoiceAI: false,
        type: 'restricted',
        accessBadges: ['operations-team'],
      },
      supervisors: {
        id: 'supervisors',
        name: 'Supervisors',
        displayName: 'Supervisors',
        description: 'Supervisor coordination channel',
        priority: 7,
        active: true,
        isVoiceAI: false,
        type: 'restricted',
        accessBadges: ['supervisor'],
      },
      architects: {
        id: 'architects',
        name: 'Architects',
        displayName: 'Architects',
        description: 'System architects channel',
        priority: 9,
        active: true,
        isVoiceAI: false,
        type: 'restricted',
        accessBadges: ['architect-001'],
      },
    };

    // Handle client-specific channels
    if (channelId.startsWith('client-')) {
      const clientId = channelId.replace('client-', '');
      const { data: { user } } = await supabase.auth.getUser();
      return {
        id: channelId,
        name: `Client ${clientId}`,
        displayName: `Client ${clientId}`,
        description: `Communication channel for client ${clientId}`,
        priority: 5,
        active: true,
        isVoiceAI: false,
        type: 'client',
        clientId: clientId,
        accessBadges: [
          `roster_${user?.id}_${clientId}`,
          `cert-client-${clientId}`,
        ],
      };
    }

    return channelDefinitions[channelId] || null;
  }

  /**
   * Filter channels based on user access
   * @param {Array} channels - Array of channel objects
   * @returns {Promise<Array>} Filtered channels user can access
   */
  static async filterAccessibleChannels(channels) {
    try {
      const accessibleChannelIds = await this.getAccessibleChannels();

      const filteredChannels = [];
      for (const channel of channels) {
        if (accessibleChannelIds.includes(channel.id)) {
          // Enhance channel with access info
          const channelInfo = await this.getChannelInfo(channel.id);
          if (channelInfo) {
            filteredChannels.push({
              ...channel,
              ...channelInfo,
              hasAccess: true,
            });
          }
        }
      }

      return filteredChannels;
    } catch (error) {
      logger.error('Error filtering accessible channels:', error);
      return channels; // Return original channels as fallback
    }
  }

  /**
   * Create default channels if they don't exist
   * @returns {Promise<Array>} Array of default channel objects
   */
  static async getDefaultChannels() {
    const defaultChannels = [
      {
        id: 'odv-central',
        name: 'ODV Central',
        channelName: 'ODV Central',
        displayName: 'ODV Central',
        description: 'Main communication channel for all ODV team members',
        active: true,
        userCount: 0,
        isVoiceAI: false,
        priority: 10,
        type: 'public',
        bricksOSData: {source: 'default'},
      },
      {
        id: 'operations',
        name: 'Operations',
        channelName: 'Operations',
        displayName: 'Operations',
        description: 'Operations team coordination',
        active: true,
        userCount: 0,
        isVoiceAI: false,
        priority: 8,
        type: 'restricted',
        bricksOSData: {source: 'default'},
      },
      {
        id: 'voice-ai',
        name: 'Voice AI',
        channelName: 'Voice AI',
        displayName: 'Voice AI',
        description: 'AI-powered voice assistant',
        active: true,
        userCount: 0,
        isVoiceAI: true,
        priority: 6,
        type: 'ai',
        bricksOSData: {source: 'default'},
      },
    ];

    // Filter based on user access
    return await this.filterAccessibleChannels(defaultChannels);
  }

  /**
   * Get icon for channel type
   */
  static getChannelIcon(channelType) {
    const iconMap = {
      client: 'domain',
      special: 'crown',
      emergency: 'alert-circle',
      global: 'radio-tower',
    };
    return iconMap[channelType] || 'radio';
  }

  /**
   * Get color for channel type
   */
  static getChannelColor(channelType) {
    const colorMap = {
      client: '#FF9800',
      special: '#9C27B0',
      emergency: '#F44336',
      global: '#AEA36D',
    };
    return colorMap[channelType] || '#AEA36D';
  }

  /**
   * Handle badge changes - create channels if needed
   * @param {Array} newBadges - Updated badge list for user
   */
  static async handleBadgeUpdate(newBadges) {
    try {
      // Check for special badge channels
      if (
        newBadges.includes('kot') ||
        newBadges.includes('council') ||
        newBadges.includes('architect-001')
      ) {
        // Ensure special badge channels exist
        await RadioChannelService.createSpecialBadgeChannels();
      }

      // Check for new client roster badges
      const rosterBadges = newBadges.filter(badge =>
        badge.startsWith('roster-'),
      );
      for (const rosterBadge of rosterBadges) {
        const clientId = rosterBadge.replace('roster-', '');

        // Check if client channels exist
        const clientData = await supabaseService.getById('clients', clientId);
        if (clientData && !clientData.radioEnabled) {
          // Create channels for this client
          await RadioChannelService.createClientChannels(
            clientId,
            clientData.name,
            clientData.code || clientId.substring(0, 3).toUpperCase(),
          );
        }
      }
    } catch (error) {
      logger.error('Error handling badge update:', error);
    }
  }
}

export default VoiceChannelAccessService;
