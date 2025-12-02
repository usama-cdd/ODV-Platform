// 📂 Save this file into: /valet-pro/services/XpService.js

import WalletService from './WalletService';
import logger from '../utils/logger/LoggerService.js';
import XpConstants, {
  OPERATIONAL_XP,
  CUSTOMER_XP,
  TRAINING_XP,
  getXpForAction,
  calculateRatingXp
} from './XpConstants.js';

// Legacy XP reward constants (for backward compatibility)
// TODO: Migrate all code to use XpConstants instead
export const XP_REWARDS = {
  TICKET_CREATED: OPERATIONAL_XP.ticket_created,                    // 10 XP
  VEHICLE_READY: OPERATIONAL_XP.vehicle_ready,                      // 5 XP (component)
  GUEST_RETURN_COMPLETED: OPERATIONAL_XP.guest_checked_out,         // 12 XP (component)
  TIP_RECEIVED: CUSTOMER_XP.tip_received,                           // 5 XP (per guest)
  // Rating rewards (per guest)
  RATING_RECEIVED: CUSTOMER_XP.rating_received,                     // 5 XP
  RATING_PER_POINT: CUSTOMER_XP.rating_per_star,                    // 5 XP per star
  PERFECT_RATING_BONUS: CUSTOMER_XP.perfect_rating_bonus,           // 10 XP
  COMMENT_BONUS: CUSTOMER_XP.comment_bonus,                         // 15 XP
  // Equipment documentation rewards
  EQUIPMENT_DOCUMENTATION: OPERATIONAL_XP.equipment_documented,     // 5 XP
  EQUIPMENT_PHOTO: OPERATIONAL_XP.equipment_photo,                  // 5 XP
  EQUIPMENT_REQUEST: OPERATIONAL_XP.equipment_request,              // 5 XP
  EQUIPMENT_REQUEST_APPROVED: OPERATIONAL_XP.equipment_request_approved, // 5 XP
  CONDITION_ASSESSMENT: OPERATIONAL_XP.condition_assessment,        // 5 XP
  PERFECT_WEEK_BONUS: 25, // From STREAK_XP.perfect_week_bonus
};

/**
 * Award XP for creating a ticket
 * @param {string} ticketId - The ticket ID
 * @param {string} valetId - The valet ID (optional, will get current valet if not provided)
 * @returns {Promise<Object>} - XP reward result
 */
export const awardTicketCreatedXp = async (ticketId, valetId = null) => {
  try {
    const result = await WalletService.addXp(
      XP_REWARDS.TICKET_CREATED,
      'ticket_created',
      ticketId,
      valetId, // Pass the valet ID
    );
    return {
      success: true,
      xpAwarded: XP_REWARDS.TICKET_CREATED,
      action: 'ticket_created',
      ...result,
    };
  } catch (error) {
    logger.error('Error awarding ticket created XP:', error);
    return {
      success: false,
      error: error.message,
    };
  }
};

/**
 * Award XP for marking a vehicle as ready
 * @param {string} ticketId - The ticket ID
 * @param {string} valetId - The valet ID (optional, will get current valet if not provided)
 * @returns {Promise<Object>} - XP reward result
 */
export const awardVehicleReadyXp = async (ticketId, valetId = null) => {
  try {
    const result = await WalletService.addXp(
      XP_REWARDS.VEHICLE_READY,
      'vehicle_ready',
      ticketId,
      valetId, // Pass the valet ID
    );
    return {
      success: true,
      xpAwarded: XP_REWARDS.VEHICLE_READY,
      action: 'vehicle_ready',
      ...result,
    };
  } catch (error) {
    logger.error('Error awarding vehicle ready XP:', error);
    return {
      success: false,
      error: error.message,
    };
  }
};

/**
 * Award XP for completing a guest return
 * @param {string} ticketId - The ticket ID
 * @returns {Promise<Object>} - XP reward result
 */
export const awardGuestReturnXp = async ticketId => {
  try {
    const result = await WalletService.addXp(
      XP_REWARDS.GUEST_RETURN_COMPLETED,
      'guest_return_completed',
      ticketId,
    );
    return {
      success: true,
      xpAwarded: XP_REWARDS.GUEST_RETURN_COMPLETED,
      action: 'guest_return_completed',
      ...result,
    };
  } catch (error) {
    logger.error('Error awarding guest return XP:', error);
    return {
      success: false,
      error: error.message,
    };
  }
};

/**
 * Award XP for receiving a tip
 * @param {string} ticketId - The ticket ID
 * @param {string} valetId - The valet ID who received the tip
 * @returns {Promise<Object>} - XP reward result
 */
export const awardTipReceivedXp = async (ticketId, valetId = null) => {
  try {
    const result = await WalletService.addXp(
      XP_REWARDS.TIP_RECEIVED,
      'tip_received',
      ticketId,
      valetId,
    );
    return {
      success: true,
      xpAwarded: XP_REWARDS.TIP_RECEIVED,
      action: 'tip_received',
      ...result,
    };
  } catch (error) {
    logger.error('Error awarding tip received XP:', error);
    return {
      success: false,
      error: error.message,
    };
  }
};

/**
 * Award XP for receiving a rating
 * @param {Object} ratingData - Rating data
 * @param {number} ratingData.rating - Rating value (1-5)
 * @param {string} ratingData.comment - Optional comment
 * @param {string} ratingData.visitId - Visit ID
 * @param {string} ratingData.ratingId - Rating ID
 * @param {string} valetId - The valet ID who received the rating
 * @returns {Promise<Object>} - XP reward result
 */
export const awardRatingXp = async (ratingData, valetId) => {
  try {
    if (!ratingData || !ratingData.rating || !valetId) {
      throw new Error('Missing required parameters');
    }

    // Calculate XP to award using new XP system
    const ratingValue = parseFloat(ratingData.rating);
    const hasComment = ratingData.comment && ratingData.comment.length > 0;

    // Use new calculateRatingXp function for consistency
    const xp = calculateRatingXp(ratingValue, hasComment);

    logger.info(`[XpService] Rating XP calculation:`, {
      rating: ratingValue,
      hasComment,
      totalXp: xp,
      breakdown: {
        base: CUSTOMER_XP.rating_received,
        perStar: ratingValue * CUSTOMER_XP.rating_per_star,
        perfectBonus: ratingValue === 5 ? CUSTOMER_XP.perfect_rating_bonus : 0,
        commentBonus: (ratingValue >= 4 && hasComment) ? CUSTOMER_XP.comment_bonus : 0
      }
    });

    // Award XP
    const result = await WalletService.addXp(
      xp,
      'rating_received',
      ratingData.visitId,
      valetId,
      // Additional metadata
      {
        ratingId: ratingData.ratingId,
        ratingValue,
        hasComment: Boolean(ratingData.comment),
      },
    );

    return {
      success: true,
      xpAwarded: xp,
      action: 'rating_received',
      ratingValue,
      hasComment: Boolean(ratingData.comment),
      ...result,
    };
  } catch (error) {
    logger.error('Error awarding rating XP:', error);
    return {
      success: false,
      error: error.message,
    };
  }
};

/**
 * Award XP for general activities
 * @param {string} userId - The user ID
 * @param {number} xpAmount - Amount of XP to award
 * @param {string} action - Action type
 * @param {Object} metadata - Additional metadata
 * @returns {Promise<Object>} - XP reward result
 */
export const awardXp = async (userId, xpAmount, action, metadata = {}) => {
  try {
    const result = await WalletService.addXp(
      xpAmount,
      action,
      metadata.referenceId || null,
      userId,
      metadata,
    );
    return {
      success: true,
      xpAwarded: xpAmount,
      action,
      userId,
      ...result,
    };
  } catch (error) {
    logger.error(`Error awarding ${action} XP:`, error);
    return {
      success: false,
      error: error.message,
    };
  }
};

/**
 * Award XP for equipment documentation
 * @param {string} userId - The user ID
 * @param {Object} equipmentData - Equipment data
 * @returns {Promise<Object>} - XP reward result
 */
export const awardEquipmentDocumentationXp = async (userId, equipmentData) => {
  try {
    let totalXp = XP_REWARDS.EQUIPMENT_DOCUMENTATION;

    // Bonus for photo upload
    if (equipmentData.imageUrl) {
      totalXp += XP_REWARDS.EQUIPMENT_PHOTO;
    }

    // Bonus for detailed condition assessment
    if (equipmentData.notes && equipmentData.notes.length > 20) {
      totalXp += XP_REWARDS.CONDITION_ASSESSMENT;
    }

    const result = await WalletService.addXp(
      totalXp,
      'equipment_documentation',
      equipmentData.equipmentId,
      userId,
      {
        equipmentType: equipmentData.equipmentType,
        equipmentName: equipmentData.equipmentName,
        hasPhoto: Boolean(equipmentData.imageUrl),
        hasDetailedNotes:
          equipmentData.notes && equipmentData.notes.length > 20,
      },
    );

    return {
      success: true,
      xpAwarded: totalXp,
      action: 'equipment_documentation',
      breakdown: {
        base: XP_REWARDS.EQUIPMENT_DOCUMENTATION,
        photo: equipmentData.imageUrl ? XP_REWARDS.EQUIPMENT_PHOTO : 0,
        assessment:
          equipmentData.notes && equipmentData.notes.length > 20
            ? XP_REWARDS.CONDITION_ASSESSMENT
            : 0,
      },
      ...result,
    };
  } catch (error) {
    logger.error('Error awarding equipment documentation XP:', error);
    return {
      success: false,
      error: error.message,
    };
  }
};

/**
 * Award XP for any action using the new XP constants system
 * @param {string} action - Action name (e.g., 'vehicle_ready', 'ticket_created')
 * @param {string} valetId - Valet ID to award XP to
 * @param {string} ticketId - Optional ticket ID
 * @param {Object} context - Additional context for XP calculation
 * @returns {Promise<Object>} - Result of XP award
 */
export const awardActionXp = async (action, valetId, ticketId = null, context = {}) => {
  try {
    const xpAmount = getXpForAction(action, context);

    if (xpAmount <= 0) {
      logger.warn(`[XpService] No XP defined for action: ${action}`);
      return { success: false, error: `Unknown action: ${action}` };
    }

    logger.info(`[XpService] Awarding ${xpAmount} XP for action: ${action}`, {
      valetId,
      ticketId,
      context
    });

    // Award XP using WalletService
    const result = await WalletService.addXp(
      xpAmount,
      action,
      ticketId,
      valetId,
      {
        action_category: getActionCategory(action),
        context,
        awarded_at: new Date().toISOString()
      }
    );

    return {
      success: true,
      xpAwarded: xpAmount,
      action,
      ...result
    };

  } catch (error) {
    logger.error(`[XpService] Error awarding XP for action ${action}:`, error);
    return { success: false, error: error.message };
  }
};

/**
 * Get the category for an action (for metadata)
 * @param {string} action - Action name
 * @returns {string} Category name
 */
function getActionCategory(action) {
  if (Object.keys(OPERATIONAL_XP).includes(action)) return 'operational';
  if (Object.keys(CUSTOMER_XP).includes(action)) return 'customer_experience';
  if (Object.keys(TRAINING_XP).includes(action)) return 'training';
  return 'other';
}

export const XpService = {
  XP_REWARDS,
  awardXp,
  awardActionXp,
  awardTicketCreatedXp,
  awardVehicleReadyXp,
  awardGuestReturnXp,
  awardTipReceivedXp,
  awardRatingXp,
  awardEquipmentDocumentationXp,
  XpConstants, // New system
};

export default {
  XP_REWARDS,
  awardXp,
  awardActionXp,
  awardTicketCreatedXp,
  awardVehicleReadyXp,
  awardGuestReturnXp,
  awardTipReceivedXp,
  awardRatingXp,
  awardEquipmentDocumentationXp,
  XpConstants, // New system
};
