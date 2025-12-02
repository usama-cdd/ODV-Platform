/**
 * Badge Permission Service
 *
 * Checks badge-based permissions for KOT/Council access
 * Used to show/hide management tiles and features in GSEAT Pro
 *
 * @module BadgePermissionService
 * @requires supabase
 */

import { supabase } from '../lib/supabase';

/**
 * Leadership badge types that grant management access
 */
const LEADERSHIP_BADGES = {
  COUNCIL: 'council-member',
  KOT_MANAGER: 'kot-manager',
  KNIGHT: 'kot-manager', // Alias for KOT (Knight of the Table)
  ADMIN: 'admin-access',
  FINANCE_ADMIN: 'finance-admin',
  OPERATIONS_LEAD: 'operations-lead'
};

/**
 * Badge Permission Tiers
 */
const PERMISSION_TIERS = {
  COUNCIL: ['council-member'],
  KOT: ['council-member', 'kot-manager', 'admin-access'],
  MANAGEMENT: ['council-member', 'kot-manager', 'admin-access', 'operations-lead'],
  FINANCE: ['council-member', 'kot-manager', 'admin-access', 'finance-admin'],
  ALL_LEADERSHIP: Object.values(LEADERSHIP_BADGES)
};

class BadgePermissionService {
  /**
   * Check if user has any leadership badge
   * @param {string} valetId - Valet/user ID
   * @returns {Promise<boolean>}
   */
  static async hasLeadershipAccess(valetId) {
    try {
      const { data, error } = await supabase
        .from('badge_assignments')
        .select('badge_type')
        .eq('valet_id', valetId)
        .in('badge_type', PERMISSION_TIERS.ALL_LEADERSHIP)
        .eq('is_active', true)
        .limit(1);

      if (error) throw error;
      return data && data.length > 0;
    } catch (error) {
      console.error('Error checking leadership access:', error);
      return false;
    }
  }

  /**
   * Check if user has Council Member badge
   * @param {string} valetId - Valet/user ID
   * @returns {Promise<boolean>}
   */
  static async isCouncilMember(valetId) {
    try {
      const { data, error } = await supabase
        .from('badge_assignments')
        .select('badge_type')
        .eq('valet_id', valetId)
        .eq('badge_type', LEADERSHIP_BADGES.COUNCIL)
        .eq('is_active', true)
        .single();

      if (error && error.code !== 'PGRST116') throw error; // Ignore "not found"
      return !!data;
    } catch (error) {
      console.error('Error checking council status:', error);
      return false;
    }
  }

  /**
   * Check if user has KOT Manager or higher badge
   * @param {string} valetId - Valet/user ID
   * @returns {Promise<boolean>}
   */
  static async isKOT(valetId) {
    try {
      const { data, error } = await supabase
        .from('badge_assignments')
        .select('badge_type')
        .eq('valet_id', valetId)
        .in('badge_type', PERMISSION_TIERS.KOT)
        .eq('is_active', true)
        .limit(1);

      if (error) throw error;
      return data && data.length > 0;
    } catch (error) {
      console.error('Error checking KOT status:', error);
      return false;
    }
  }

  /**
   * Check if user has management access (KOT, Council, Operations Lead)
   * @param {string} valetId - Valet/user ID
   * @returns {Promise<boolean>}
   */
  static async hasManagementAccess(valetId) {
    try {
      const { data, error } = await supabase
        .from('badge_assignments')
        .select('badge_type')
        .eq('valet_id', valetId)
        .in('badge_type', PERMISSION_TIERS.MANAGEMENT)
        .eq('is_active', true)
        .limit(1);

      if (error) throw error;
      return data && data.length > 0;
    } catch (error) {
      console.error('Error checking management access:', error);
      return false;
    }
  }

  /**
   * Check if user has finance admin access
   * @param {string} valetId - Valet/user ID
   * @returns {Promise<boolean>}
   */
  static async hasFinanceAccess(valetId) {
    try {
      const { data, error } = await supabase
        .from('badge_assignments')
        .select('badge_type')
        .eq('valet_id', valetId)
        .in('badge_type', PERMISSION_TIERS.FINANCE)
        .eq('is_active', true)
        .limit(1);

      if (error) throw error;
      return data && data.length > 0;
    } catch (error) {
      console.error('Error checking finance access:', error);
      return false;
    }
  }

  /**
   * Get all leadership badges for a user
   * @param {string} valetId - Valet/user ID
   * @returns {Promise<Array>} Array of badge objects
   */
  static async getLeadershipBadges(valetId) {
    try {
      const { data, error } = await supabase
        .from('badge_assignments')
        .select('*')
        .eq('valet_id', valetId)
        .in('badge_type', PERMISSION_TIERS.ALL_LEADERSHIP)
        .eq('is_active', true)
        .order('assigned_at', { ascending: false });

      if (error) throw error;
      return data || [];
    } catch (error) {
      console.error('Error fetching leadership badges:', error);
      return [];
    }
  }

  /**
   * Get user's permission summary (cached for performance)
   * @param {string} valetId - Valet/user ID
   * @returns {Promise<Object>} Permission object with boolean flags
   */
  static async getPermissionSummary(valetId) {
    try {
      const { data, error } = await supabase
        .from('badge_assignments')
        .select('badge_type, assigned_at')
        .eq('valet_id', valetId)
        .in('badge_type', PERMISSION_TIERS.ALL_LEADERSHIP)
        .eq('is_active', true);

      if (error) throw error;

      const badgeTypes = (data || []).map(b => b.badge_type);

      return {
        isCouncil: badgeTypes.includes(LEADERSHIP_BADGES.COUNCIL),
        isKOT: badgeTypes.includes(LEADERSHIP_BADGES.KOT_MANAGER) ||
               badgeTypes.includes(LEADERSHIP_BADGES.ADMIN),
        hasManagementAccess: badgeTypes.some(bt =>
          PERMISSION_TIERS.MANAGEMENT.includes(bt)
        ),
        hasFinanceAccess: badgeTypes.some(bt =>
          PERMISSION_TIERS.FINANCE.includes(bt)
        ),
        hasLeadershipAccess: badgeTypes.length > 0,
        badges: data || [],
        badgeTypes
      };
    } catch (error) {
      console.error('Error getting permission summary:', error);
      return {
        isCouncil: false,
        isKOT: false,
        hasManagementAccess: false,
        hasFinanceAccess: false,
        hasLeadershipAccess: false,
        badges: [],
        badgeTypes: []
      };
    }
  }

  /**
   * Check specific permission by badge type
   * @param {string} valetId - Valet/user ID
   * @param {string} badgeType - Badge type to check
   * @returns {Promise<boolean>}
   */
  static async hasBadge(valetId, badgeType) {
    try {
      const { data, error } = await supabase
        .from('badge_assignments')
        .select('badge_type')
        .eq('valet_id', valetId)
        .eq('badge_type', badgeType)
        .eq('is_active', true)
        .single();

      if (error && error.code !== 'PGRST116') throw error;
      return !!data;
    } catch (error) {
      console.error(`Error checking badge ${badgeType}:`, error);
      return false;
    }
  }
}

export default BadgePermissionService;
export { LEADERSHIP_BADGES, PERMISSION_TIERS };
