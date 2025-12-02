/**
 * ODVBrainService - Unified Intelligence Orchestrator
 *
 * The ONE brain that powers all voice interactions across GSeat Pro.
 * Coordinates context, permissions, commands, and suggestions.
 *
 * @author ODV Platform Team
 */

import { supabase } from '../../utils/supabase';
import { auth } from '../auth/authAdapter';
import screenContextService from './ScreenContextService';
import commandRegistry from './CommandRegistry';
import voiceCommandRouter from './VoiceCommandRouter';
import AudioService from './AudioService';
import logger from '../../utils/logger/LoggerService';

class ODVBrainService {
  constructor() {
    this.currentUser = null;
    this.userBadges = [];
    this.userLevel = 1;
    this.userPermissions = [];
    this.initialized = false;
  }

  /**
   * Initialize the ODV Brain with user data
   * Call this on app startup or login
   *
   * @param {string} userId - User ID to initialize for
   * @param {Object} userContext - Optional UserContext from UserProvider (NEW - PREFERRED)
   */
  async initialize(userId = null, userContext = null) {
    try {
      logger.debug('🧠 Initializing ODV Brain...');

      // PREFERRED: Use UserContext from UserProvider (real-time permissions)
      if (userContext && userContext.authenticated) {
        this.currentUser = {
          ...userContext.valetData,
          name: userContext.valetData?.name || userContext.user?.email,
        };
        this.userBadges = userContext.badges || [];
        this.userLevel = userContext.valetData?.xp_level || userContext.valetData?.level || 1;

        // Convert UserContext permissions object to array for compatibility
        this.userPermissions = Object.keys(userContext.permissions || {}).filter(
          key => userContext.permissions[key] === true
        );

        this.initialized = true;
        logger.debug('🧠 ODV Brain initialized successfully (from UserContext)', {
          user: this.currentUser?.name,
          level: this.userLevel,
          badges: this.userBadges.length,
          permissions: this.userPermissions.length,
        });
        return;
      }

      // FALLBACK: Load from database (legacy support)
      const targetUserId = userId || auth.currentUser?.uid;
      if (!targetUserId) {
        logger.warn('No user ID provided, operating in limited mode');
        this.initialized = true;
        return;
      }

      // Load user data
      await this.loadUserProfile(targetUserId);
      await this.loadUserBadges(targetUserId);
      await this.loadUserPermissions(targetUserId);

      this.initialized = true;
      logger.debug('🧠 ODV Brain initialized successfully (from database - legacy)', {
        user: this.currentUser?.name,
        level: this.userLevel,
        badges: this.userBadges.length,
        permissions: this.userPermissions.length,
      });
    } catch (error) {
      logger.error('❌ Error initializing ODV Brain:', error);
      // Don't throw - allow graceful degradation
      this.initialized = true;
    }
  }

  /**
   * Load user profile and level
   */
  async loadUserProfile(userId) {
    try {
      const { data, error } = await supabase
        .from('valets')
        .select('id, first_name, last_name, display_name, email, level, total_xp')
        .eq('auth_user_id', userId)
        .single();

      if (error) throw error;

      this.currentUser = {
        ...data,
        name: data.display_name || `${data.first_name} ${data.last_name}`.trim()
      };
      this.userLevel = data.level || 1;

      logger.debug('👤 User profile loaded:', this.currentUser.name, `Level ${this.userLevel}`);
    } catch (error) {
      logger.error('Error loading user profile:', error);
    }
  }

  /**
   * Load user badges using unified badge system
   */
  async loadUserBadges(userId) {
    try {
      // Get valet_id from auth user ID
      const valetId = this.currentUser?.id;

      // Load badges from badge_assignments table
      // Query both valet_id and user_id (auth_user_id) to get all badges
      const { data: userBadges, error } = await supabase
        .from('badge_assignments')
        .select(`
          badge_type,
          is_active,
          assigned_at,
          assignment_context,
          badge_definitions!inner (
            name,
            category,
            requirements,
            metadata
          )
        `)
        .or(`valet_id.eq.${valetId}${userId ? `,user_id.eq.${userId}` : ''}`)
        .eq('is_active', true);

      if (error) {
        logger.error('Error loading user badges:', error);
        this.userBadges = [];
        return;
      }

      // Transform to expected format
      this.userBadges = (userBadges || []).map(badge => ({
        type: badge.badge_type,
        badge_type: badge.badge_type,
        name: badge.badge_definitions.name,
        category: badge.badge_definitions.category,
        // Permissions derived from requirements/metadata
        permissions: badge.badge_definitions.requirements || {},
        metadata: badge.assignment_context || {},
        is_active: badge.is_active,
        granted_at: badge.assigned_at
      }));

      logger.debug('🏆 User badges loaded:', this.userBadges.length);
    } catch (error) {
      logger.error('Error loading user badges:', error);
      this.userBadges = [];
    }
  }

  /**
   * Load user permissions (derived from badges + role)
   */
  async loadUserPermissions(userId) {
    try {
      // Base permissions from role
      const rolePermissions = this._getRolePermissions(this.currentUser?.role);

      // Additional permissions from badges
      const badgePermissions = this._getBadgePermissions(this.userBadges);

      this.userPermissions = [
        ...new Set([...rolePermissions, ...badgePermissions]),
      ];

      logger.debug('🔐 User permissions loaded:', this.userPermissions);
    } catch (error) {
      logger.error('Error loading permissions:', error);
      this.userPermissions = [];
    }
  }

  /**
   * Get permissions based on role
   */
  _getRolePermissions(role) {
    const permissions = {
      valet: [
        'create_ticket',
        'park_vehicle',
        'mark_ready',
        'deliver_vehicle',
        'check_in',
        'check_out',
        'view_schedule',
        'check_balance',
        'record_tip',
      ],
      lead: [
        // All valet permissions +
        'call_supervisor',
        'reassign_ticket',
        'override_parking',
      ],
      supervisor: [
        // All lead permissions +
        'approve_payout',
        'manage_roster',
        'view_all_tickets',
        'emergency_override',
      ],
      admin: [
        // All permissions
        '*',
      ],
    };

    return permissions[role?.toLowerCase()] || permissions.valet;
  }

  /**
   * Get additional permissions from badges (roster entries)
   * Badges in ODV are roster entries with permissions in JSONB field
   */
  _getBadgePermissions(badges) {
    const permissions = [];

    badges.forEach(badge => {
      // Skip inactive badges
      if (!badge.is_active) {
        return;
      }

      // Extract permissions from JSONB field
      const badgePermissions = badge.permissions || {};

      // Map badge permissions to voice command permissions
      if (badgePermissions.is_admin || badgePermissions.role === 'kot_admin') {
        permissions.push('*'); // Admin gets all permissions
      }

      if (badgePermissions.can_manage_roster) {
        permissions.push('manage_roster', 'manage_team', 'view_team_stats');
      }

      if (badgePermissions.can_approve_payouts) {
        permissions.push('approve_payout');
      }

      if (badgePermissions.can_view_financials) {
        permissions.push('check_balance', 'view_payouts', 'request_1099');
      }

      if (badgePermissions.can_approve_assignments) {
        permissions.push('reassign_ticket', 'view_all_tickets');
      }

      if (badgePermissions.can_ticket) {
        permissions.push('create_ticket', 'park_vehicle', 'mark_ready', 'deliver_vehicle');
      }

      if (badgePermissions.can_checkin) {
        permissions.push('check_in');
      }

      if (badgePermissions.can_checkout) {
        permissions.push('check_out');
      }

      // Check position in metadata for role-based permissions
      const position = badge.metadata?.position?.toLowerCase();
      if (position === 'supervisor') {
        permissions.push('call_supervisor', 'manage_team', 'view_team_stats', 'emergency_override');
      } else if (position === 'lead') {
        permissions.push('call_supervisor', 'reassign_ticket', 'override_parking');
      }
    });

    return [...new Set(permissions)]; // Remove duplicates
  }

  /**
   * Check if user has permission for a command
   */
  hasPermission(permission) {
    if (!this.initialized) {
      logger.warn('ODV Brain not initialized');
      return false;
    }

    // Admin has all permissions
    if (this.userPermissions.includes('*')) {
      return true;
    }

    return this.userPermissions.includes(permission);
  }

  /**
   * Get available commands for current user
   */
  getAvailableCommands(currentScreen = null) {
    const allCommands = commandRegistry.getAvailableCommands(currentScreen);

    // Filter by permissions
    return allCommands.filter(cmd => {
      // Check if user has permission
      if (cmd.name && !this.hasPermission(cmd.name)) {
        return false;
      }

      // Check badge requirements (position/role-based)
      if (cmd.requiredBadges && cmd.requiredBadges.length > 0) {
        const hasRequiredBadge = cmd.requiredBadges.some(requiredBadge => {
          return this.userBadges.some(badge => {
            if (!badge.is_active) return false;

            // Check position in metadata
            const position = badge.metadata?.position;
            if (position === requiredBadge) return true;

            // Check admin permissions
            const permissions = badge.permissions || {};
            if (requiredBadge === 'Admin' && (permissions.is_admin || permissions.role === 'kot_admin')) return true;

            return false;
          });
        });

        if (!hasRequiredBadge) {
          return false;
        }
      }

      // Check level requirement
      if (cmd.minLevel && this.userLevel < cmd.minLevel) {
        return false;
      }

      return true;
    });
  }

  /**
   * Process voice command - The main entry point
   * This is THE function that handles all PTT button presses
   */
  async processVoiceCommand(transcription) {
    if (!this.initialized) {
      await this.initialize();
    }

    logger.debug('🧠 ODV Brain processing voice command:', transcription);

    try {
      // Get current context
      const context = await screenContextService.getFullContext();

      // Add user data to context
      context.user = {
        ...context.user,
        id: this.currentUser?.id,
        name: this.currentUser?.name,
        level: this.userLevel,
        badges: this.userBadges,
        permissions: this.userPermissions,
      };

      // Update screen context service with user data
      screenContextService.setUserContext({
        id: this.currentUser?.id,
        name: this.currentUser?.name,
        level: this.userLevel,
        badges: this.userBadges,
        permissions: this.userPermissions,
      });

      // Check command registry with permissions
      const commandMatch = commandRegistry.isRegisteredCommand(
        transcription,
        context.currentScreen,
        this.userBadges,
        this.userLevel
      );

      // Log permission check
      if (!commandMatch.isCommand && commandMatch.reason) {
        logger.debug('❌ Command denied:', commandMatch.reason);
      }

      // Route through voice command router
      const result = await voiceCommandRouter.route(
        transcription,
        this.currentUser?.id || 'anonymous'
      );

      // Enhance result with permission info
      if (!commandMatch.isCommand) {
        result.permissionDenied = true;
        result.reason = commandMatch.reason;
        result.missingBadges = commandMatch.missingBadges;
        result.insufficientLevel = commandMatch.insufficientLevel;
      }

      logger.debug('🧠 ODV Brain result:', result.type, result.command || result.classification);

      return result;
    } catch (error) {
      logger.error('❌ ODV Brain error:', error);
      return {
        type: 'error',
        message: 'Error processing voice command',
        error: error.message,
      };
    }
  }

  /**
   * Get user stats for display
   */
  getUserStats() {
    return {
      name: this.currentUser?.name || 'Unknown',
      level: this.userLevel,
      xp: this.currentUser?.xp || 0,
      badges: this.userBadges.length,
      permissions: this.userPermissions.length,
      availableCommands: this.getAvailableCommands().length,
    };
  }

  /**
   * Refresh user data (call after earning badge, leveling up, etc.)
   */
  async refresh() {
    if (this.currentUser?.id) {
      await this.initialize(this.currentUser.id);
    }
  }

  /**
   * Clear all data (call on logout)
   */
  clear() {
    this.currentUser = null;
    this.userBadges = [];
    this.userLevel = 1;
    this.userPermissions = [];
    this.initialized = false;

    screenContextService.clearContext();

    logger.debug('🧠 ODV Brain cleared');
  }
}

// Export singleton instance - THE ONE BRAIN
const odvBrainService = new ODVBrainService();
export default odvBrainService;
