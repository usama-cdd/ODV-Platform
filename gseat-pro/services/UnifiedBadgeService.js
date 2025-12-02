/**
 * UnifiedBadgeService - Single source of truth for all badge operations
 * 
 * Consolidates all badge systems into one clean API:
 * - badge_definitions: Master list of all possible badges
 * - badge_assignments: Who has what badges and when
 * 
 * @author ODV Platform Team
 */

import { supabase } from '../utils/supabase';
import logger from '../utils/logger/LoggerService';
import ValetProfileService from './ValetProfileService';

class UnifiedBadgeService {
  /**
   * Get all badges for a user (auth user ID)
   * @param {string} userId - Auth user ID (optional, defaults to current user)
   * @returns {Promise<Array>} Array of badge objects with definitions
   */
  static async getUserBadges(userId = null) {
    try {
      // Get user ID
      let targetUserId = userId;
      if (!targetUserId) {
        const currentUser = supabase.auth.getUser();
        targetUserId = currentUser?.data?.user?.id;
      }
      
      if (!targetUserId) {
        logger.warn('No user ID provided for badge lookup');
        return [];
      }

      // Get user badges with definitions
      const { data, error } = await supabase
        .from('badge_assignments')
        .select(`
          id,
          badge_type,
          is_active,
          assigned_at,
          expires_at,
          assignment_context,
          badge_definitions!inner (
            name,
            description,
            category,
            icon,
            color
          )
        `)
        .eq('user_id', targetUserId)
        .eq('is_active', true);

      if (error) {
        logger.error('Error fetching user badges:', error);
        return [];
      }

      // Transform to clean format
      return (data || []).map(badge => ({
        id: badge.id,
        type: badge.badge_type,
        badge_type: badge.badge_type, // For compatibility
        name: badge.badge_definitions.name,
        description: badge.badge_definitions.description,
        category: badge.badge_definitions.category,
        icon: badge.badge_definitions.icon,
        color: badge.badge_definitions.color,
        status: badge.is_active ? 'active' : 'inactive',
        granted_at: badge.assigned_at,
        expires_at: badge.expires_at,
        metadata: badge.assignment_context
      }));

    } catch (error) {
      logger.error('Error in getUserBadges:', error);
      return [];
    }
  }

  /**
   * Get badges for a valet (by valet ID)
   * @param {string} valetId - Valet ID (optional, defaults to current user's valet)
   * @returns {Promise<Array>} Array of badge objects
   */
  static async getValetBadges(valetId = null) {
    try {
      // Get valet ID
      let targetValetId = valetId;
      if (!targetValetId) {
        targetValetId = await ValetProfileService.getCurrentValetId();
      }
      
      if (!targetValetId) {
        logger.warn('No valet ID provided for badge lookup');
        return [];
      }

      // Get badges by valet_id
      const { data, error } = await supabase
        .from('badge_assignments')
        .select(`
          id,
          badge_type,
          is_active,
          assigned_at,
          expires_at,
          assignment_context,
          badge_definitions!inner (
            name,
            description,
            category,
            icon,
            color
          )
        `)
        .eq('valet_id', targetValetId)
        .eq('is_active', true);

      if (error) {
        logger.error('Error fetching valet badges:', error);
        return [];
      }

      return (data || []).map(badge => ({
        id: badge.id,
        type: badge.badge_type,
        badge_type: badge.badge_type,
        name: badge.badge_definitions.name,
        description: badge.badge_definitions.description,
        category: badge.badge_definitions.category,
        icon: badge.badge_definitions.icon,
        color: badge.badge_definitions.color,
        status: badge.is_active ? 'active' : 'inactive',
        granted_at: badge.assigned_at,
        expires_at: badge.expires_at,
        metadata: badge.assignment_context
      }));

    } catch (error) {
      logger.error('Error in getValetBadges:', error);
      return [];
    }
  }

  /**
   * Check if user has a specific badge
   * @param {string} badgeType - Badge type to check
   * @param {string} userId - User ID (optional)
   * @returns {Promise<boolean>}
   */
  static async hasBadge(badgeType, userId = null) {
    try {
      const badges = await this.getUserBadges(userId);
      return badges.some(badge => badge.badge_type === badgeType);
    } catch (error) {
      logger.error('Error checking badge:', error);
      return false;
    }
  }

  /**
   * Get badge types as simple array (for compatibility with PhoneService)
   * @param {string} userId - User ID (optional)
   * @returns {Promise<Array<string>>}
   */
  static async getBadgeTypes(userId = null) {
    try {
      const badges = await this.getUserBadges(userId);
      return badges.map(badge => badge.badge_type);
    } catch (error) {
      logger.error('Error getting badge types:', error);
      return [];
    }
  }

  /**
   * Grant a badge to a user
   * @param {string} userId - User ID
   * @param {string} badgeType - Badge type to grant
   * @param {Object} options - Additional options
   * @returns {Promise<Object>}
   */
  static async grantBadge(userId, badgeType, options = {}) {
    try {
      const {
        valetId = null,
        grantedBy = null,
        expiresAt = null,
        metadata = {}
      } = options;

      // Check if badge definition exists
      const { data: badgeDefinition, error: defError } = await supabase
        .from('badge_definitions')
        .select('badge_type, name')
        .eq('badge_type', badgeType)
        .eq('is_active', true)
        .single();

      if (defError || !badgeDefinition) {
        throw new Error(`Badge type '${badgeType}' not found or inactive`);
      }

      // Insert badge assignment
      const { data, error } = await supabase
        .from('badge_assignments')
        .insert({
          user_id: userId,
          valet_id: valetId,
          badge_type: badgeType,
          is_active: true,
          assigned_by: grantedBy,
          expires_at: expiresAt,
          assignment_context: {
            ...metadata,
            granted_via: 'UnifiedBadgeService'
          }
        })
        .select()
        .single();

      if (error) {
        throw error;
      }

      logger.info(`✅ Badge '${badgeType}' granted to user ${userId}`);
      return { success: true, badge: data };

    } catch (error) {
      logger.error('Error granting badge:', error);
      return { success: false, error: error.message };
    }
  }

  /**
   * Revoke a badge from a user
   * @param {string} userId - User ID
   * @param {string} badgeType - Badge type to revoke
   * @param {string} revokedBy - Who revoked the badge
   * @returns {Promise<Object>}
   */
  static async revokeBadge(userId, badgeType, revokedBy = null) {
    try {
      const { data, error } = await supabase
        .from('badge_assignments')
        .update({
          is_active: false,
          assignment_context: {
            revoked_at: new Date().toISOString(),
            revoked_by: revokedBy
          },
          updated_at: new Date().toISOString()
        })
        .eq('user_id', userId)
        .eq('badge_type', badgeType)
        .eq('is_active', true)
        .select()
        .single();

      if (error) {
        throw error;
      }

      logger.info(`❌ Badge '${badgeType}' revoked from user ${userId}`);
      return { success: true, badge: data };

    } catch (error) {
      logger.error('Error revoking badge:', error);
      return { success: false, error: error.message };
    }
  }

  /**
   * Get all available badge definitions
   * @returns {Promise<Array>}
   */
  static async getAllBadgeDefinitions() {
    try {
      const { data, error } = await supabase
        .from('badge_definitions')
        .select('*')
        .eq('is_active', true)
        .order('category', { ascending: true })
        .order('name', { ascending: true });

      if (error) {
        throw error;
      }

      return data || [];

    } catch (error) {
      logger.error('Error fetching badge definitions:', error);
      return [];
    }
  }
}

export default UnifiedBadgeService;
