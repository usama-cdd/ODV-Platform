/**
 * ValetProfileService - Maps auth.users to valet profiles
 *
 * After auth migration (Oct 2025), auth.users.id != valets.id
 * This service provides the correct mapping via valets.auth_user_id
 */

import { supabase } from '../utils/supabase';
import logger from '../utils/logger/LoggerService';

const log = logger.createScopedLogger('ValetProfileService');

/**
 * Get current authenticated valet's profile
 * @returns {Promise<Object|null>} Valet profile with all data
 */
export const getCurrentValetProfile = async () => {
  try {
    // Get auth user
    const { data: { user }, error: authError } = await supabase.auth.getUser();

    if (authError) {
      // This is expected when no user is logged in - use debug instead of error
      log.debug('[ValetProfileService] No authenticated user:', authError.message);
      return null;
    }

    if (!user) {
      log.debug('No authenticated user');
      return null;
    }

    // Look up valet by auth_user_id
    const { data: valet, error: valetError } = await supabase
      .from('valets')
      .select('*')
      .eq('auth_user_id', user.id)
      .single();

    if (valetError) {
      log.error('Error fetching valet profile:', valetError);
      return null;
    }

    if (!valet) {
      log.warn(`No valet found for auth user ${user.id}`);
      return null;
    }

    log.debug(`Found valet ${valet.id} for auth user ${user.id}`);
    return valet;

  } catch (error) {
    log.error('Unexpected error in getCurrentValetProfile:', error);
    return null;
  }
};

/**
 * Get valet ID for current authenticated user
 * @returns {Promise<string|null>} Valet UUID
 */
export const getCurrentValetId = async () => {
  const valet = await getCurrentValetProfile();
  return valet?.id || null;
};

/**
 * Get valet profile by valet ID (not auth ID)
 * @param {string} valetId - Valet UUID
 * @returns {Promise<Object|null>} Valet profile
 */
export const getValetById = async (valetId) => {
  try {
    const { data: valet, error } = await supabase
      .from('valets')
      .select('*')
      .eq('id', valetId)
      .single();

    if (error) {
      log.error('Error fetching valet by ID:', error);
      return null;
    }

    return valet;

  } catch (error) {
    log.error('Unexpected error in getValetById:', error);
    return null;
  }
};

/**
 * Check if current user has a specific badge
 * @param {string} badgeType - Badge type to check
 * @returns {Promise<boolean>} True if user has badge
 */
export const hasUserBadge = async (badgeType) => {
  const valetId = await getCurrentValetId();
  if (!valetId) return false;

  try {
    const { data, error } = await supabase
      .from('badge_assignments')
      .select('id')
      .eq('valet_id', valetId)
      .eq('badge_type', badgeType)
      .eq('is_active', true)
      .maybeSingle();

    if (error) {
      log.error('Error checking user badge:', error);
      return false;
    }

    return !!data;

  } catch (error) {
    log.error('Unexpected error in hasUserBadge:', error);
    return false;
  }
};

/**
 * Get all user badges for current user
 * @returns {Promise<Array>} Array of badge types
 */
export const getUserBadges = async () => {
  const valetId = await getCurrentValetId();
  if (!valetId) return [];

  try {
    const { data, error } = await supabase
      .from('badge_assignments')
      .select('badge_type')
      .eq('valet_id', valetId)
      .eq('is_active', true);

    if (error) {
      log.error('Error fetching user badges:', error);
      return [];
    }

    return data.map(b => b.badge_type);

  } catch (error) {
    log.error('Unexpected error in getUserBadges:', error);
    return [];
  }
};

export default {
  getCurrentValetProfile,
  getCurrentValetId,
  getValetById,
  hasUserBadge,
  getUserBadges
};
