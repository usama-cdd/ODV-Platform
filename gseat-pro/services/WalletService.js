// Migrated from Firebase to pure Supabase
// 📂 Save this file into: /valet-pro/services/WalletService.js

import supabaseService from './supabase/SupabaseService';
import logger from '../utils/logger/LoggerService.js';

/**
 * Get the current user's wallet data
 * @returns {Promise<Object>} - Wallet data
 */
export const getWalletData = async () => {
  try {
    // Get current user ID
    const userId = supabaseService.auth?.currentUser?.uid;
    if (!userId) {
      throw new Error('User not authenticated');
    }

    // Get wallet data from valets table (already has total_xp, level, earnings, tips)
    const wallet = await supabaseService.getById('valets', userId);

    if (!wallet) {
      logger.warn('No valet record found for user:', userId);
      // Return default structure (valet should already exist from onboarding)
      return {
        id: userId,
        total_xp: 0,
        level: 1,
        total_earnings: 0,
        cash_tips: 0,
        card_tips: 0,
      };
    }

    // Return wallet data (valets table now includes all wallet fields)
    return {
      id: wallet.id,
      total_xp: wallet.total_xp || 0,
      level: wallet.level || 1,
      total_earnings: wallet.total_earnings || 0,
      cash_tips: wallet.cash_tips || 0,
      card_tips: wallet.card_tips || 0,
      created_at: wallet.created_at,
      updated_at: wallet.updated_at,
    };
  } catch (error) {
    logger.error('Error getting wallet data:', error);
    throw error;
  }
};

/**
 * Get weekly payouts for the current user
 * @returns {Promise<Array>} - Array of weekly payouts
 */
export const getWeeklyPayouts = async () => {
  try {
    // Get current user ID
    const userId = supabaseService.auth?.currentUser?.uid;
    if (!userId) {
      throw new Error('User not authenticated');
    }

    // Get payout documents
    const payouts = await supabaseService.getMany('weekly_payouts', {
      valet_id: userId,
    });

    if (!payouts || payouts.length === 0) {
      // Return mock data if no payouts exist
      return [
        {
          id: '1',
          week: 'Apr 14 - Apr 20',
          amount: 350.25,
          cash_tips: 42.0,
          card_tips: 70.0,
          week_start_date: new Date('2025-04-14'),
          week_end_date: new Date('2025-04-20'),
        },
        {
          id: '2',
          week: 'Apr 21 - Apr 27',
          amount: 420.5,
          cash_tips: 55.0,
          card_tips: 85.0,
          week_start_date: new Date('2025-04-21'),
          week_end_date: new Date('2025-04-27'),
        },
        {
          id: '3',
          week: 'Apr 28 - May 4',
          amount: 380.0,
          cash_tips: 45.0,
          card_tips: 75.0,
          week_start_date: new Date('2025-04-28'),
          week_end_date: new Date('2025-05-04'),
        },
      ];
    }

    // Sort by week_end_date descending and limit to 10
    return payouts
      .sort((a, b) => new Date(b.week_end_date) - new Date(a.week_end_date))
      .slice(0, 10)
      .map(payout => ({
        ...payout,
        week_start_date: new Date(payout.week_start_date),
        week_end_date: new Date(payout.week_end_date),
      }));
  } catch (error) {
    logger.error('Error getting weekly payouts:', error);
    throw error;
  }
};

/**
 * Get tip records for the current user
 * @returns {Promise<Array>} - Array of tip records
 */
export const getTipRecords = async () => {
  try {
    // Get current user ID
    const userId = supabaseService.auth?.currentUser?.uid;
    if (!userId) {
      throw new Error('User not authenticated');
    }

    // Get tip documents
    const tips = await supabaseService.getMany('tip_records', {
      valet_id: userId,
    });

    // Sort by created_at descending and limit to 20
    return (tips || [])
      .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
      .slice(0, 20)
      .map(tip => ({
        ...tip,
        created_at: new Date(tip.created_at),
      }));
  } catch (error) {
    logger.error('Error getting tip records:', error);
    throw error;
  }
};

/**
 * Add XP to the user's wallet
 * @param {number} xpAmount - Amount of XP to add
 * @param {string} action - Action that earned the XP
 * @param {string} ticketId - Optional ticket ID associated with the XP
 * @param {string} valetId - Optional valet ID to award XP to (defaults to current user)
 * @param {Object} metadata - Optional additional metadata about the XP award
 * @returns {Promise<Object>} - Updated wallet data
 */
export const addXp = async (
  xpAmount,
  action,
  ticketId = null,
  valetId = null,
  metadata = {},
) => {
  try {
    // Get user ID (either specified valet or current user)
    const userId = valetId || supabaseService.auth?.currentUser?.uid;
    if (!userId) {
      throw new Error('User not authenticated');
    }

    // Get current valet data (includes total_xp and level)
    const valet = await supabaseService.getById('valets', userId);

    // Calculate new XP and level
    let currentXp = 0;
    let currentLevel = 1;

    if (valet) {
      currentXp = valet.total_xp || 0;
      currentLevel = valet.level || 1;
    }

    const newXp = currentXp + xpAmount;

    // Use LevelingService for proper level calculation with 6% exponential progression
    // This replaces the simple level = 1 + floor(totalXp / 100) formula
    const levelInfo = require('./LevelingService.js').default.calculateLevel(newXp);
    const newLevel = levelInfo.level;

    // Update valet XP and level
    await supabaseService.update('valets', userId, {
      total_xp: newXp,
      level: newLevel,
      updated_at: new Date().toISOString(),
    });

    // Record XP transaction
    await supabaseService.create('xp_transactions', {
      user_id: userId,           // Primary user reference
      valet_id: userId,          // Duplicate for compatibility
      amount: xpAmount,
      action,                    // Action that triggered XP
      transaction_type: action,  // Duplicate for compatibility
      source: 'wallet_service',  // Source system
      reference_id: ticketId,    // Related ticket/assignment
      ticket_id: ticketId,       // Duplicate for compatibility
      level_before: currentLevel,
      level_after: newLevel,
      created_at: new Date().toISOString(),
      metadata: {
        ...metadata,
        xp_source: 'operational_activity',
        awarded_by: 'system'
      }
    });

    // Return updated wallet data
    return {
      total_xp: newXp,
      level: newLevel,
      leveled_up: newLevel > currentLevel,
    };
  } catch (error) {
    logger.error('Error adding XP:', error);
    throw error;
  }
};

/**
 * Record a tip
 * @param {Object} tipData - Tip data
 * @param {number} tipData.amount - Tip amount
 * @param {string} tipData.type - Tip type (cash or card)
 * @param {string} tipData.ticketId - Ticket ID associated with the tip
 * @param {string} tipData.valetId - Optional valet ID (defaults to current user)
 * @param {string} tipData.paymentId - Optional payment ID for card tips
 * @param {string} tipData.assignmentId - Optional assignment ID
 * @returns {Promise<Object>} - Created tip record
 */
export const recordTip = async tipData => {
  try {
    // Get user ID (either specified valet or current user)
    const userId = tipData.valetId || supabaseService.auth?.currentUser?.uid;
    if (!userId) {
      throw new Error('User not authenticated');
    }

    // Validate tip data
    if (!tipData.amount || !tipData.type || !tipData.ticketId) {
      throw new Error('Invalid tip data');
    }

    // If this is an assignment tip, also record it in the assignment_tips table
    if (tipData.assignmentId) {
      await supabaseService.create('assignment_tips', {
        assignment_id: tipData.assignmentId,
        amount: parseFloat(tipData.amount),
        type: tipData.type,
        ticket_id: tipData.ticketId,
        valet_id: userId,
        created_at: new Date().toISOString(),
        payment_id: tipData.paymentId || null,
      });
    }

    // Create tip record
    const tipRecord = {
      valet_id: userId,
      amount: parseFloat(tipData.amount),
      type: tipData.type,
      ticket_id: tipData.ticketId,
      created_at: new Date().toISOString(),
      recorded_by: supabaseService.auth?.currentUser?.uid || userId,
      payment_id: tipData.paymentId || null,
      assignment_id: tipData.assignmentId || null,
    };

    const created = await supabaseService.create('tip_records', tipRecord);

    // Update valet tip counters (valets table includes cash_tips and card_tips)
    const valet = await supabaseService.getById('valets', userId);

    // Update the appropriate tip counter
    if (tipData.type === 'cash') {
      await supabaseService.update('valets', userId, {
        cash_tips: (valet?.cash_tips || 0) + parseFloat(tipData.amount),
        updated_at: new Date().toISOString(),
      });
    } else if (tipData.type === 'card') {
      await supabaseService.update('valets', userId, {
        card_tips: (valet?.card_tips || 0) + parseFloat(tipData.amount),
        updated_at: new Date().toISOString(),
      });
    }
    // Note: total_earnings is automatically updated by database trigger

    return created;
  } catch (error) {
    logger.error('Error recording tip:', error);
    throw error;
  }
};

/**
 * Record a direct tip attempt (Venmo, Cash App)
 * @param {Object} tipData - Tip data
 * @param {string} tipData.platform - Platform used (Venmo, CashApp)
 * @param {string} tipData.ticketId - Ticket ID associated with the tip
 * @param {string} tipData.valetId - Valet ID who received the tip
 * @param {Date} tipData.timestamp - Timestamp of the attempt
 * @returns {Promise<Object>} - Created tip record
 */
export const recordDirectTipAttempt = async tipData => {
  try {
    // Validate tip data
    if (!tipData.platform || !tipData.ticketId || !tipData.valetId) {
      throw new Error('Invalid direct tip data');
    }

    // Record the direct tip attempt
    const directTipRecord = {
      valet_id: tipData.valetId,
      platform: tipData.platform,
      ticket_id: tipData.ticketId,
      timestamp: tipData.timestamp || new Date().toISOString(),
      recorded_by: supabaseService.auth?.currentUser?.uid || tipData.valetId,
    };

    const created = await supabaseService.create('direct_tip_attempts', directTipRecord);

    return created;
  } catch (error) {
    logger.error('Error recording direct tip attempt:', error);
    throw error;
  }
};

export default {
  getWalletData,
  getWeeklyPayouts,
  getTipRecords,
  addXp,
  recordTip,
  recordDirectTipAttempt,
};
