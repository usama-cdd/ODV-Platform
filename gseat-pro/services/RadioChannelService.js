// Migrated from Firebase to pure Supabase
// services/RadioChannelService.js
import supabaseService from './supabase/SupabaseService';
import UnifiedAuthService from './UnifiedAuthService';
import logger from '../utils/logger/LoggerService.js';

/**
 * RadioChannelService - Manages dynamic creation and management of RealRap Radio channels
 * Handles automatic channel creation based on client roster and special badge channels
 */
class RadioChannelService {
  constructor() {
    this.channelsTable = 'radioChannels';
    this.clientsTable = 'clients';
  }

  /**
   * Create channels for a newly rostered client
   * @param {string} clientId
   * @param {string} clientName
   * @param {string} clientCode - Short code for channel naming
   */
  async createClientChannels(clientId, clientName, clientCode) {
    try {
      const channels = [];

      // 1. Main team channel for all rostered valets
      const mainChannel = await this.createChannel({
        clientId,
        channelCode: `${clientCode}-MAIN`,
        channelName: `${clientName} Team`,
        channelType: 'client',
        description: `Main channel for ${clientName} valet team`,
        settings: {
          recordTransmissions: true,
          maxTransmissionLength: 30,
          allowGuestAccess: false,
          emergencyChannel: false,
          priorityLevel: 2,
        },
        accessRules: {
          requiredBadges: [`roster-${clientId}`, `badge-${clientId}-valet`],
          requiredRoles: ['valet', 'supervisor', 'manager'],
          allowedContacts: [],
          allowedDepartments: [],
          publicAccess: false,
        },
      });
      channels.push(mainChannel);

      // 2. Supervisor channel
      const supervisorChannel = await this.createChannel({
        clientId,
        channelCode: `${clientCode}-SUP`,
        channelName: `${clientName} Supervisors`,
        channelType: 'client',
        description: `Supervisor channel for ${clientName}`,
        settings: {
          recordTransmissions: true,
          maxTransmissionLength: 45,
          allowGuestAccess: false,
          emergencyChannel: false,
          priorityLevel: 3,
        },
        accessRules: {
          requiredBadges: [`roster-${clientId}`],
          requiredRoles: ['supervisor', 'manager', 'kot'],
          allowedContacts: [],
          allowedDepartments: [],
          publicAccess: false,
        },
      });
      channels.push(supervisorChannel);

      // 3. Emergency channel
      const emergencyChannel = await this.createChannel({
        clientId,
        channelCode: `${clientCode}-911`,
        channelName: `${clientName} Emergency`,
        channelType: 'emergency',
        description: `Emergency channel for ${clientName}`,
        settings: {
          recordTransmissions: true,
          maxTransmissionLength: 60,
          allowGuestAccess: false,
          emergencyChannel: true,
          priorityLevel: 5,
        },
        accessRules: {
          requiredBadges: [`roster-${clientId}`],
          requiredRoles: ['valet', 'supervisor', 'manager', 'security'],
          allowedContacts: [],
          allowedDepartments: ['Security', 'Management'],
          publicAccess: false,
        },
      });
      channels.push(emergencyChannel);

      // Update client with channel references
      await supabaseService.update(this.clientsTable, clientId, {
        radioChannels: channels.map(c => c.id),
        radioEnabled: true,
        updatedAt: new Date().toISOString(),
      });

      logger.debug(`✅ Created ${channels.length} channels for ${clientName}`);
      return channels;
    } catch (error) {
      logger.error('Error creating client channels:', error);
      throw error;
    }
  }

  /**
   * Create a single radio channel
   * @param {Object} channelData
   */
  async createChannel(channelData) {
    try {
      const timestamp = new Date().toISOString();

      const channel = {
        ...channelData,
        isActive: true,
        createdAt: timestamp,
        updatedAt: timestamp,
        activeUsers: [],
        lastActivity: null,
        totalTransmissions: 0,
      };

      const created = await supabaseService.create(this.channelsTable, channel);

      logger.debug(
        `✅ Created channel: ${created.channelName} (${created.channelCode})`,
      );
      return created;
    } catch (error) {
      logger.error('Error creating channel:', error);
      throw error;
    }
  }

  /**
   * Create special badge channels (KOT, Council, etc.)
   */
  async createSpecialBadgeChannels() {
    try {
      const specialChannels = [
        {
          channelCode: 'ROUND-TABLE',
          channelName: 'The Round Table',
          channelType: 'special',
          description: 'Elite operations channel for KOT members',
          settings: {
            recordTransmissions: true,
            maxTransmissionLength: 60,
            allowGuestAccess: false,
            emergencyChannel: false,
            priorityLevel: 4,
          },
          accessRules: {
            requiredBadges: ['kot'],
            requiredRoles: [],
            allowedContacts: [],
            allowedDepartments: [],
            publicAccess: false,
          },
        },
        {
          channelCode: 'COUNCIL',
          channelName: 'Council',
          channelType: 'special',
          description: 'Administrative council channel',
          settings: {
            recordTransmissions: true,
            maxTransmissionLength: 60,
            allowGuestAccess: false,
            emergencyChannel: false,
            priorityLevel: 4,
          },
          accessRules: {
            requiredBadges: ['council'],
            requiredRoles: [],
            allowedContacts: [],
            allowedDepartments: [],
            publicAccess: false,
          },
        },
        {
          channelCode: 'ARCHITECTS',
          channelName: 'Architects',
          channelType: 'special',
          description: 'System architects channel',
          settings: {
            recordTransmissions: true,
            maxTransmissionLength: 90,
            allowGuestAccess: false,
            emergencyChannel: false,
            priorityLevel: 5,
          },
          accessRules: {
            requiredBadges: ['architect-001'],
            requiredRoles: [],
            allowedContacts: [],
            allowedDepartments: [],
            publicAccess: false,
          },
        },
      ];

      const createdChannels = [];
      for (const channelData of specialChannels) {
        // Check if channel already exists
        const existing = await supabaseService.query(this.channelsTable, {
          filters: {channelCode: channelData.channelCode},
          limit: 1
        });

        if (!existing || existing.length === 0) {
          const channel = await this.createChannel(channelData);
          createdChannels.push(channel);
        } else {
          logger.debug(`Channel ${channelData.channelCode} already exists`);
        }
      }

      return createdChannels;
    } catch (error) {
      logger.error('Error creating special badge channels:', error);
      throw error;
    }
  }

  /**
   * Get channels accessible to current user based on badges and roster
   */
  async getUserAccessibleChannels() {
    try {
      const currentUser = await UnifiedAuthService.getCurrentUser();
      if (!currentUser) {
        return [];
      }

      // Get user's badges from consolidated badges table (both valet_id and user_id)
      // Note: currentUser.id might be auth user ID or valet ID depending on context

      // Try to get valet profile if currentUser.id is auth user ID
      let valetId = currentUser.id;
      let authUserId = currentUser.id;

      const valetProfile = await supabaseService.query('valets', {
        filters: { user_id: currentUser.id }
      });

      if (valetProfile && valetProfile.length > 0) {
        valetId = valetProfile[0].id;
      } else {
        // currentUser.id might be valet ID, try to get auth user ID
        const valetData = await supabaseService.getById('valets', currentUser.id);
        if (valetData?.user_id) {
          authUserId = valetData.user_id;
        }
      }

      // Query badges using both valet_id and user_id
      const userBadges = await supabaseService.query('badges', {
        filters: {
          $or: [
            { valet_id: valetId },
            { user_id: authUserId }
          ],
          is_active: true
        }
      });

      // Process badges directly (badges table contains all badge info)
      const rosterUserBadges = [];
      for (const badge of userBadges) {
        // Check if this is a roster badge or special access badge
        if (
          badge.badge_type?.includes('roster') ||
          badge.badge_type?.includes('council') ||
          badge.badge_type?.includes('gseater') ||
          badge.badge_type?.includes('real_rap') ||
          badge.badge_type?.includes('realrap') ||
          badge.badge_type?.includes('kot') ||
          badge.metadata?.badge_type?.includes('roster') ||
          badge.metadata?.badge_type?.includes('council') ||
          badge.metadata?.badge_type?.includes('gseater') ||
          badge.metadata?.badge_type?.includes('real_rap')
        ) {
          rosterUserBadges.push({
            ...badge,
            clientId: badge.metadata?.clientId || badge.client_id,
          });
        }
      }

      // Get user profile for role info
      const userProfile = await UnifiedAuthService.getCurrentUser();
      const userRole = userProfile?.role || 'valet';

      // Build badge array from roster badges and add special access badges
      const userBadgeIds = [
        // Roster badges for client channels
        ...rosterUserBadges
          .filter(badge => badge.clientId)
          .map(badge => `roster-${badge.clientId}`),

        // Special access badges for Real Rap and GSEATer channels
        ...rosterUserBadges
          .filter(badge => badge.badge_type?.includes('council'))
          .map(() => 'council'),
        ...rosterUserBadges
          .filter(badge => badge.badge_type?.includes('gseater'))
          .map(() => 'gseater'),
        ...rosterUserBadges
          .filter(badge => badge.badge_type?.includes('real_rap') || badge.badge_type?.includes('realrap'))
          .map(() => 'real_rap'),
        ...rosterUserBadges
          .filter(badge => badge.badge_type?.includes('kot'))
          .map(() => 'kot'),

        // Base access badges
        'real_rap_radio_member', // Base radio access
        'cert-valet-base', // Base valet certification
      ];

      logger.debug('🎙️ Radio channel access check:', {
        userId: currentUser.id,
        userRole,
        totalBadges: userBadges.length,
        rosterBadges: rosterUserBadges.length,
        accessBadgeIds: userBadgeIds,
        badgeTypes: rosterUserBadges.map(b => b.badge_type)
      });

      // Get all channels
      const channels = await supabaseService.query(this.channelsTable, {
        filters: {isActive: true}
      });

      const accessibleChannels = [];

      for (const channel of channels) {
        // Check if user has access
        if (this.hasChannelAccess(channel, userBadgeIds, userRole)) {
          accessibleChannels.push(channel);
        }
      }

      // Sort by priority
      accessibleChannels.sort((a, b) => {
        return (
          (b.settings?.priorityLevel || 0) - (a.settings?.priorityLevel || 0)
        );
      });

      return accessibleChannels;
    } catch (error) {
      logger.error('Error getting user channels:', error);
      return [];
    }
  }

  /**
   * Check if user has access to a specific channel
   */
  hasChannelAccess(channel, userBadges, userRole) {
    const rules = channel.accessRules;
    if (!rules) {
      return false;
    }

    // Special access for architects and admins - they can access all channels
    if (
      userRole === 'architect' ||
      userRole === 'admin' ||
      userBadges.includes('architect-001') ||
      userBadges.includes('garage-all')
    ) {
      return true;
    }

    // Check badge requirements
    if (rules.requiredBadges?.length > 0) {
      const hasRequiredBadge = rules.requiredBadges.some(badge =>
        userBadges.includes(badge),
      );
      if (!hasRequiredBadge) {
        return false;
      }
    }

    // Check role requirements
    if (rules.requiredRoles?.length > 0) {
      if (!rules.requiredRoles.includes(userRole)) {
        return false;
      }
    }

    return true;
  }

  /**
   * Add client contact to channel
   */
  async addContactToChannel(contactId, channelId) {
    try {
      const channel = await supabaseService.getById(this.channelsTable, channelId);
      if (!channel) {
        throw new Error('Channel not found');
      }

      const allowedContacts = channel.accessRules?.allowedContacts || [];

      if (!allowedContacts.includes(contactId)) {
        allowedContacts.push(contactId);

        await supabaseService.update(this.channelsTable, channelId, {
          accessRules: {
            ...channel.accessRules,
            allowedContacts
          },
          updatedAt: new Date().toISOString(),
        });
      }

      return true;
    } catch (error) {
      logger.error('Error adding contact to channel:', error);
      throw error;
    }
  }

  /**
   * Join a channel (add user to active users)
   */
  async joinChannel(channelId, userId, userName) {
    try {
      // Create or update active user entry
      await supabaseService.create('radioChannelActiveUsers', {
        channelId,
        userId,
        userName,
        joinedAt: new Date().toISOString(),
        isActive: true,
      });

      // Update channel activity
      await supabaseService.update(this.channelsTable, channelId, {
        lastActivity: new Date().toISOString(),
      });

      return true;
    } catch (error) {
      logger.error('Error joining channel:', error);
      throw error;
    }
  }

  /**
   * Leave a channel
   */
  async leaveChannel(channelId, userId) {
    try {
      // Find and delete the active user entry
      const activeUsers = await supabaseService.query('radioChannelActiveUsers', {
        filters: {channelId, userId}
      });

      if (activeUsers && activeUsers.length > 0) {
        await supabaseService.delete('radioChannelActiveUsers', activeUsers[0].id);
      }

      return true;
    } catch (error) {
      logger.error('Error leaving channel:', error);
      throw error;
    }
  }
}

export default new RadioChannelService();
