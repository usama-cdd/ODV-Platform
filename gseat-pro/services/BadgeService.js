// Migrated from Firebase to pure Supabase
// 📂 Save this file into: /valet-pro/services/BadgeService.js

import { supabase } from '../utils/supabase';
import supabaseService from './supabase/SupabaseService';
import logger from '../utils/logger/LoggerService.js';
import ValetProfileService from './ValetProfileService';

/**
 * Get all badges for a valet
 * @param {string} valetId - Valet ID (defaults to current user)
 * @returns {Promise<Array>} - Array of badge objects
 */
export const getValetBadges = async (valetId = null) => {
  try {
    // Get valet ID (properly mapped from auth user)
    let userId = valetId;
    if (!userId) {
      userId = await ValetProfileService.getCurrentValetId();
    }
    if (!userId) {
      logger.warn('User not authenticated, returning empty badges');
      return [];
    }

    // Get all badges from badge_assignments table (unified table)
    const { data: badges, error: badgesError } = await supabase
      .from('badge_assignments')
      .select(`
        id,
        badge_type,
        assigned_at,
        xp_earned,
        is_active,
        assignment_context,
        badge_definitions (
          name,
          description,
          icon,
          color,
          category
        )
      `)
      .eq('valet_id', userId)
      .eq('is_active', true);

    if (badgesError) {
      logger.error('Error fetching badge_assignments:', badgesError);
      // Don't throw, return empty array to prevent app crash
      return [];
    }

    // Map to consistent format
    const allBadges = (badges || []).map(b => ({
      id: b.id,
      badge_type: b.badge_type,
      badge_name: b.badge_definitions?.name || b.badge_type,
      description: b.badge_definitions?.description,
      icon: b.badge_definitions?.icon,
      color: b.badge_definitions?.color,
      category: b.badge_definitions?.category,
      earned_at: b.assigned_at,
      xp_earned: b.xp_earned,
      is_active: b.is_active,
      assignment_context: b.assignment_context
    }));

    return allBadges;
  } catch (error) {
    logger.error('Error getting valet badges:', error);
    // Return empty array instead of throwing to prevent app crash
    return [];
  }
};

/**
 * Check if a valet has a specific badge
 * @param {string} badgeId - Badge ID to check
 * @param {string} valetId - Valet ID (defaults to current user)
 * @returns {Promise<boolean>} - Whether the valet has the badge
 */
export const hasValetBadge = async (badgeId, valetId = null) => {
  try {
    // Get valet ID (properly mapped from auth user)
    let userId = valetId;
    if (!userId) {
      userId = await ValetProfileService.getCurrentValetId();
    }
    if (!userId) {
      logger.warn('User not authenticated');
      return false;
    }

    // Check if badge exists in badge_assignments
    const { data: badge, error: badgeError } = await supabase
      .from('badge_assignments')
      .select('id')
      .eq('valet_id', userId)
      .eq('badge_type', badgeId)
      .eq('is_active', true)
      .maybeSingle();

    if (badgeError) {
      logger.error('Error checking badge_assignments:', badgeError);
      return false;
    }

    return !!badge;
  } catch (error) {
    logger.error(`Error checking if valet has badge ${badgeId}:`, error);
    return false;
  }
};

/**
 * Award a badge to a valet
 * @param {string} badgeId - Badge ID to award
 * @param {Object} badgeData - Badge data
 * @param {string} valetId - Valet ID (defaults to current user)
 * @returns {Promise<Object>} - Awarded badge
 */
export const awardBadge = async (badgeId, badgeData, valetId = null) => {
  try {
    // Get valet ID (properly mapped from auth user)
    let userId = valetId;
    if (!userId) {
      userId = await ValetProfileService.getCurrentValetId();
    }
    if (!userId) {
      throw new Error('User not authenticated');
    }

    // Check if badge already exists
    const hasAlready = await hasValetBadge(badgeId, userId);
    if (hasAlready) {
      throw new Error(`Valet already has badge ${badgeId}`);
    }

    // Award badge to badge_assignments
    const badge = {
      valet_id: userId,
      badge_type: badgeId,
      xp_earned: badgeData.xp_reward || badgeData.xpReward || 0,
      is_active: true,
      assigned_at: new Date().toISOString(),
      assignment_context: {
        ...badgeData,
        awarded_via: 'system'
      }
    };

    const { data, error } = await supabase
      .from('badge_assignments')
      .insert(badge)
      .select()
      .single();

    if (error) {
      throw error;
    }

    return data;
  } catch (error) {
    logger.error(`Error awarding badge ${badgeId}:`, error);
    throw error;
  }
};

/**
 * Get badge requirements for the Direct Tipping badge
 * @returns {Promise<Object>} - Badge requirements
 */
export const getDirectTipBadgeRequirements = async () => {
  try {
    // Get badge requirements from Supabase
    const requirements = await supabaseService.getById('badge_requirements', 'direct_tipping');

    if (!requirements) {
      // Return default requirements if not found
      return {
        xpRequired: 500,
        tipsRequired: 50,
        daysActive: 30,
      };
    }

    return requirements;
  } catch (error) {
    logger.error('Error getting direct tip badge requirements:', error);
    // Return default requirements on error
    return {
      xpRequired: 500,
      tipsRequired: 50,
      daysActive: 30,
    };
  }
};

/**
 * Check if a valet qualifies for the Direct Tipping badge
 * @param {string} valetId - Valet ID (defaults to current user)
 * @returns {Promise<Object>} - Qualification result
 */
export const checkDirectTipBadgeQualification = async (valetId = null) => {
  try {
    // Get valet ID (properly mapped from auth user)
    let userId = valetId;
    if (!userId) {
      userId = await ValetProfileService.getCurrentValetId();
    }
    if (!userId) {
      throw new Error('User not authenticated');
    }

    // Get badge requirements
    const requirements = await getDirectTipBadgeRequirements();

    // Get valet data (includes wallet fields: total_xp, level, cash_tips, card_tips)
    const valetData = await supabaseService.getById('valets', userId);

    if (!valetData) {
      return {
        qualifies: false,
        reason: 'No valet data found',
        progress: {
          xp: 0,
          tips: 0,
          daysActive: 0,
        },
        requirements,
      };
    }

    // Calculate days active
    const createdAt = valetData.created_at ? new Date(valetData.created_at) : new Date();
    const now = new Date();
    const daysActive = Math.floor((now - createdAt) / (1000 * 60 * 60 * 24));

    // Count total tips
    const tips = await supabaseService.getMany('tip_records', {
      valet_id: userId,
    });
    const tipCount = tips?.length || 0;

    // Check qualification (valets table now includes total_xp)
    const xpQualifies = (valetData.total_xp || 0) >= requirements.xpRequired;
    const tipsQualify = tipCount >= requirements.tipsRequired;
    const daysQualify = daysActive >= requirements.daysActive;

    const qualifies = xpQualifies && tipsQualify && daysQualify;

    let reason = '';
    if (!qualifies) {
      if (!xpQualifies) {
        reason = 'Not enough XP';
      } else if (!tipsQualify) {
        reason = 'Not enough tips received';
      } else if (!daysQualify) {
        reason = 'Not active for enough days';
      }
    }

    return {
      qualifies,
      reason,
      progress: {
        xp: valetData.total_xp || 0,
        tips: tipCount,
        daysActive,
      },
      requirements,
    };
  } catch (error) {
    logger.error('Error checking direct tip badge qualification:', error);
    return {
      qualifies: false,
      reason: 'Error checking qualification',
      error: error.message,
    };
  }
};

/**
 * Check if a valet qualifies for equipment documentation badges
 * @param {string} valetId - Valet ID (defaults to current user)
 * @returns {Promise<Object>} - Badge check results
 */
export const checkEquipmentDocumentationBadges = async (valetId = null) => {
  try {
    let userId = valetId;
    if (!userId) {
      userId = await ValetProfileService.getCurrentValetId();
    }
    if (!userId) {
      throw new Error('User not authenticated');
    }

    // Get equipment documentation count
    const equipment = await supabaseService.getMany('equipment', {
      documented_by: userId,
    });

    const documentedCount = equipment?.length || 0;

    // Get unique equipment types documented
    const equipmentTypes = new Set();
    (equipment || []).forEach(item => {
      if (item.type) {
        equipmentTypes.add(item.type);
      }
    });

    const uniqueTypesCount = equipmentTypes.size;

    // Badge thresholds
    const BADGE_THRESHOLDS = {
      documentationMaster: [5, 15, 30, 50], // Different equipment types
      photoExpert: [10, 25, 50, 100], // Photos uploaded
      requestSpecialist: [5, 10, 20, 30], // Approved requests
    };

    const badges = [];

    // Documentation Master Badge
    for (let i = 0; i < BADGE_THRESHOLDS.documentationMaster.length; i++) {
      const threshold = BADGE_THRESHOLDS.documentationMaster[i];
      const badgeId = `documentation_master_${i + 1}`;

      if (uniqueTypesCount >= threshold) {
        const hasAlready = await hasValetBadge(badgeId, userId);
        if (!hasAlready) {
          const badge = await awardBadge(
            badgeId,
            {
              name: `Documentation Master ${getTierName(i + 1)}`,
              description: `Documented ${threshold} different equipment types`,
              category: 'equipment',
              tier: i + 1,
              icon: '📋',
              xpReward: 25 * (i + 1),
            },
            userId,
          );
          badges.push(badge);
        }
      }
    }

    return {
      success: true,
      badgesAwarded: badges,
      progress: {
        documentedCount,
        uniqueTypesCount,
      },
    };
  } catch (error) {
    logger.error('Error checking equipment documentation badges:', error);
    return {
      success: false,
      error: error.message,
    };
  }
};

/**
 * Get tier name for badge levels
 * @param {number} tier - Badge tier (1-4)
 * @returns {string} - Tier name
 */
const getTierName = tier => {
  const tiers = ['Bronze', 'Silver', 'Gold', 'Platinum'];
  return tiers[tier - 1] || 'Unknown';
};

/**
 * Check if a valet qualifies for photo expert badges
 * @param {string} valetId - Valet ID (defaults to current user)
 * @returns {Promise<Object>} - Badge check results
 */
export const checkPhotoExpertBadges = async (valetId = null) => {
  try {
    let userId = valetId;
    if (!userId) {
      userId = await ValetProfileService.getCurrentValetId();
    }
    if (!userId) {
      throw new Error('User not authenticated');
    }

    // Count equipment with photos
    const equipment = await supabaseService.getMany('equipment', {
      documented_by: userId,
    });

    const photoCount = (equipment || []).filter(item => item.image_url).length;
    const THRESHOLDS = [10, 25, 50, 100];
    const badges = [];

    for (let i = 0; i < THRESHOLDS.length; i++) {
      const threshold = THRESHOLDS[i];
      const badgeId = `photo_expert_${i + 1}`;

      if (photoCount >= threshold) {
        const hasAlready = await hasValetBadge(badgeId, userId);
        if (!hasAlready) {
          const badge = await awardBadge(
            badgeId,
            {
              name: `Photo Expert ${getTierName(i + 1)}`,
              description: `Uploaded ${threshold} quality equipment photos`,
              category: 'equipment',
              tier: i + 1,
              icon: '📸',
              xpReward: 30 * (i + 1),
            },
            userId,
          );
          badges.push(badge);
        }
      }
    }

    return {
      success: true,
      badgesAwarded: badges,
      progress: {photoCount},
    };
  } catch (error) {
    logger.error('Error checking photo expert badges:', error);
    return {
      success: false,
      error: error.message,
    };
  }
};

/**
 * Check if a valet qualifies for request specialist badges
 * @param {string} valetId - Valet ID (defaults to current user)
 * @returns {Promise<Object>} - Badge check results
 */
export const checkRequestSpecialistBadges = async (valetId = null) => {
  try {
    let userId = valetId;
    if (!userId) {
      userId = await ValetProfileService.getCurrentValetId();
    }
    if (!userId) {
      throw new Error('User not authenticated');
    }

    // Count approved equipment requests
    const requests = await supabaseService.getMany('equipment_requests', {
      requested_by: userId,
      status: 'approved',
    });

    const approvedCount = requests?.length || 0;
    const THRESHOLDS = [5, 10, 20, 30];
    const badges = [];

    for (let i = 0; i < THRESHOLDS.length; i++) {
      const threshold = THRESHOLDS[i];
      const badgeId = `request_specialist_${i + 1}`;

      if (approvedCount >= threshold) {
        const hasAlready = await hasValetBadge(badgeId, userId);
        if (!hasAlready) {
          const badge = await awardBadge(
            badgeId,
            {
              name: `Request Specialist ${getTierName(i + 1)}`,
              description: `${threshold} equipment requests approved`,
              category: 'equipment',
              tier: i + 1,
              icon: '🛒',
              xpReward: 40 * (i + 1),
            },
            userId,
          );
          badges.push(badge);
        }
      }
    }

    return {
      success: true,
      badgesAwarded: badges,
      progress: {approvedCount},
    };
  } catch (error) {
    logger.error('Error checking request specialist badges:', error);
    return {
      success: false,
      error: error.message,
    };
  }
};

/**
 * Award the RealRap Radio Certified badge
 * @param {string} valetId - Valet ID (defaults to current user)
 * @returns {Promise<Object>} - Awarded badge
 */
export const awardRealRapRadioBadge = async (valetId = null) => {
  const badgeId = 'realrap_radio_certified';
  const badgeData = {
    name: 'RealRap Radio Certified',
    description:
      'Certified to use the RealRap Radio for team communication. Welcome to the net.',
    category: 'communication',
    tier: 1,
    icon: '🎙️',
    xp_reward: 100,
  };

  try {
    // Check if user already has the badge first
    let userId = valetId;
    if (!userId) {
      userId = await ValetProfileService.getCurrentValetId();
    }
    if (userId) {
      const hasAlready = await hasValetBadge(badgeId, userId);
      if (hasAlready) {
        logger.debug('✅ User already has the RealRap Radio badge.');
        return {success: true, message: 'Badge already awarded'};
      }
    }

    const awarded = await awardBadge(badgeId, badgeData, valetId);
    logger.debug('🏆 Awarded RealRap Radio Certified badge!');
    return awarded;
  } catch (error) {
    // If the badge already exists, just log it and return success
    if (error.message.includes('already has badge')) {
      logger.debug('✅ User already has the RealRap Radio badge.');
      return {success: true, message: 'Badge already awarded'};
    }
    logger.error('Error awarding RealRap Radio badge:', error);
    throw error;
  }
};

export const BadgeService = {
  getValetBadges,
  hasValetBadge,
  awardBadge,
  getDirectTipBadgeRequirements,
  checkDirectTipBadgeQualification,
  checkEquipmentDocumentationBadges,
  checkPhotoExpertBadges,
  checkRequestSpecialistBadges,
};

export default {
  getValetBadges,
  hasValetBadge,
  awardBadge,
  getDirectTipBadgeRequirements,
  checkDirectTipBadgeQualification,
  checkEquipmentDocumentationBadges,
  checkPhotoExpertBadges,
  checkRequestSpecialistBadges,
};
