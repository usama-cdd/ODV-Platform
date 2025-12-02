/**
 * Pending Payout Service
 * Handles pending assignments, cashout calculations, and payout processing
 * Implements Breaking Bread formula and early cashout fees
 */

import supabase from '../utils/supabase';
import logger from '../utils/logger/LoggerService.js';

/**
 * Breaking Bread Formula - SACRED PERCENTAGES
 * DO NOT MODIFY WITHOUT MANAGEMENT APPROVAL
 */
const BREAKING_BREAD_TIERS = {
  rookie: { split: "50/50", valetPercentage: 0.50 },
  field: { split: "60/40", valetPercentage: 0.60 },
  pro: { split: "70/30", valetPercentage: 0.70 },
  elite: { 
    split: "70/30", 
    valetPercentage: 0.70,
    bonusMultiplier: 1.1 // 10% bonus on total earnings
  }
};

/**
 * Early Cashout Fee Structure
 * Based on DraftKings-style tiered fees
 */
const CASHOUT_FEE_TIERS = {
  instant: { days: 0, fee: 0.22, label: 'Instant Cash' },
  express: { days: 3, fee: 0.18, label: '3-Day Express' },
  priority: { days: 5, fee: 0.14, label: '5-Day Priority' },
  scheduled: { days: 7, fee: 0.08, label: '7-Day Scheduled' },
  regular: { days: 12, fee: 0, label: 'NET 12' }
};

class PendingPayoutService {
  /**
   * Get pending assignments for a valet
   */
  static async getPendingAssignments(valetId) {
    try {
      logger.debug(`[PendingPayoutService] Loading pending assignments for valet: ${valetId}`);

      // Get assignments that are completed but not yet paid out
      const { data: assignments, error } = await supabase
        .from('assignments')
        .select(`
          id,
          valet_id,
          client_id,
          location_id,
          shift_date,
          actual_start_time,
          actual_end_time,
          hours_worked,
          scheduled_hours,
          status,
          valet_earnings,
          valet_payout,
          tips,
          cc_tips,
          total_earnings,
          base_rate,
          service_type,
          approved_for_payout,
          valet_payout_status,
          completed_at,
          created_at,
          clients!inner(name, location),
          products(clientRate, valetPayout, sales_percentage)
        `)
        .eq('valet_id', valetId)
        .in('status', ['completed', 'approved'])
        .in('valet_payout_status', ['pending', 'approved', null])
        .order('completed_at', { ascending: false });

      if (error) {
        logger.error('[PendingPayoutService] Error fetching assignments:', error);
        throw error;
      }

      // Get valet badge tier for Breaking Bread calculation
      const valetTier = await this.getValetBadgeTier(valetId);

      // Process assignments with Breaking Bread formula
      const processedAssignments = assignments.map(assignment => {
        const earnings = this.calculateValetEarnings(assignment, valetTier);
        const daysSinceCompletion = this.calculateDaysSinceCompletion(assignment.completed_at);
        
        return {
          ...assignment,
          ...earnings,
          valet_tier: valetTier,
          days_since_completion: daysSinceCompletion,
          client_name: assignment.clients?.name || 'Unknown Client',
          location: assignment.clients?.location || 'Unknown Location',
          payout_status: this.determinePayoutStatus(assignment, daysSinceCompletion)
        };
      });

      logger.debug(`[PendingPayoutService] Processed ${processedAssignments.length} pending assignments`);
      return processedAssignments;

    } catch (error) {
      logger.error('[PendingPayoutService] Error in getPendingAssignments:', error);
      throw error;
    }
  }

  /**
   * Calculate valet earnings using Breaking Bread formula
   */
  static calculateValetEarnings(assignment, valetTier = 'rookie') {
    const tierConfig = BREAKING_BREAD_TIERS[valetTier];
    
    // Base earnings calculation
    let grossAmount = 0;
    
    if (assignment.total_earnings) {
      grossAmount = assignment.total_earnings;
    } else if (assignment.valet_earnings) {
      grossAmount = assignment.valet_earnings;
    } else if (assignment.hours_worked && assignment.base_rate) {
      grossAmount = assignment.hours_worked * assignment.base_rate;
    } else if (assignment.hours_worked && assignment.products?.clientRate) {
      grossAmount = assignment.hours_worked * assignment.products.clientRate;
    }

    // Apply Breaking Bread percentage
    let valetEarnings = grossAmount * tierConfig.valetPercentage;

    // Apply elite bonus if applicable
    if (valetTier === 'elite' && tierConfig.bonusMultiplier) {
      valetEarnings *= tierConfig.bonusMultiplier;
    }

    // Add tips
    const cashTips = assignment.tips || 0;
    const cardTips = assignment.cc_tips || 0;
    const totalTips = cashTips + cardTips;

    const totalPayout = valetEarnings + totalTips;

    return {
      gross_amount: grossAmount,
      valet_earnings: valetEarnings,
      cash_tips: cashTips,
      card_tips: cardTips,
      total_tips: totalTips,
      total_payout: totalPayout,
      breaking_bread_split: tierConfig.split,
      valet_percentage: tierConfig.valetPercentage
    };
  }

  /**
   * Get valet badge tier for Breaking Bread calculation
   */
  static async getValetBadgeTier(valetId) {
    try {
      // Get valet's highest badge tier
      const { data: badges, error } = await supabase
        .from('badge_assignments')
        .select(`
          badge_definitions!inner(
            name,
            tier,
            metadata
          )
        `)
        .eq('user_id', valetId)
        .eq('status', 'active')
        .order('badge_definitions.tier', { ascending: false })
        .limit(1);

      if (error || !badges || badges.length === 0) {
        logger.debug(`[PendingPayoutService] No badges found for valet ${valetId}, defaulting to rookie`);
        return 'rookie';
      }

      const highestBadge = badges[0].badge_definitions;
      
      // Map badge tier to Breaking Bread tier
      const tierMapping = {
        1: 'rookie',
        2: 'field', 
        3: 'pro',
        4: 'elite'
      };

      const tier = tierMapping[highestBadge.tier] || 'rookie';
      logger.debug(`[PendingPayoutService] Valet ${valetId} has tier: ${tier} (badge: ${highestBadge.name})`);
      
      return tier;

    } catch (error) {
      logger.error('[PendingPayoutService] Error getting valet badge tier:', error);
      return 'rookie'; // Default to rookie on error
    }
  }

  /**
   * Calculate days since assignment completion
   */
  static calculateDaysSinceCompletion(completedAt) {
    if (!completedAt) return 0;
    
    const completionDate = new Date(completedAt);
    const now = new Date();
    const diffTime = Math.abs(now - completionDate);
    const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));
    
    return diffDays;
  }

  /**
   * Determine payout status based on assignment and timing
   */
  static determinePayoutStatus(assignment, daysSinceCompletion) {
    if (assignment.valet_payout_status === 'paid') {
      return 'paid';
    }
    
    if (assignment.approved_for_payout || assignment.valet_payout_status === 'approved') {
      return 'approved_pending_payout';
    }
    
    if (assignment.status === 'completed') {
      return 'completed_pending_approval';
    }
    
    return 'processing';
  }

  /**
   * Calculate cashout options with fees
   */
  static calculateCashoutOptions(totalAmount) {
    const options = Object.keys(CASHOUT_FEE_TIERS).map(speed => {
      const tier = CASHOUT_FEE_TIERS[speed];
      const feeAmount = totalAmount * tier.fee;
      const netAmount = totalAmount - feeAmount;
      
      return {
        speed,
        ...tier,
        grossAmount: totalAmount,
        feeAmount: feeAmount,
        netAmount: netAmount,
        estimatedArrival: this.calculateArrivalDate(tier.days)
      };
    });

    return options;
  }

  /**
   * Calculate estimated arrival date
   */
  static calculateArrivalDate(days) {
    const date = new Date();
    date.setDate(date.getDate() + days);
    return date;
  }

  /**
   * Process cashout request
   */
  static async processCashout(valetId, assignments, cashoutSpeed, paymentMethodId = null) {
    try {
      logger.info(`[PendingPayoutService] Processing ${cashoutSpeed} cashout for valet ${valetId}`);

      // Calculate total amount
      const totalAmount = assignments.reduce((sum, assignment) => sum + assignment.total_payout, 0);
      
      // Get cashout details
      const cashoutTier = CASHOUT_FEE_TIERS[cashoutSpeed];
      const feeAmount = totalAmount * cashoutTier.fee;
      const netAmount = totalAmount - feeAmount;

      // Create payout record
      const { data: payout, error: payoutError } = await supabase
        .from('payouts')
        .insert({
          valet_id: valetId,
          amount: netAmount,
          gross_amount: totalAmount,
          fee_amount: feeAmount,
          fee_percentage: cashoutTier.fee,
          cashout_speed: cashoutSpeed,
          status: 'processing',
          payment_method_id: paymentMethodId,
          related_assignments: assignments.map(a => ({
            assignment_id: a.id,
            amount: a.total_payout
          })),
          estimated_arrival: this.calculateArrivalDate(cashoutTier.days),
          created_at: new Date().toISOString()
        })
        .select()
        .single();

      if (payoutError) {
        logger.error('[PendingPayoutService] Error creating payout:', payoutError);
        throw payoutError;
      }

      // Update assignments to mark as processing payout
      const assignmentIds = assignments.map(a => a.id);
      const { error: updateError } = await supabase
        .from('assignments')
        .update({
          valet_payout_status: 'processing',
          payout_id: payout.id,
          updated_at: new Date().toISOString()
        })
        .in('id', assignmentIds);

      if (updateError) {
        logger.error('[PendingPayoutService] Error updating assignments:', updateError);
        // Don't throw here, payout was created successfully
      }

      // TODO: Integrate with actual payment processor (Dots.dev)
      // await DotsPaymentService.processInstantPayout({
      //   valetId,
      //   amount: netAmount,
      //   paymentMethodId,
      //   assignmentIds,
      //   payoutId: payout.id
      // });

      logger.info(`[PendingPayoutService] Cashout processed successfully: ${payout.id}`);
      
      return {
        success: true,
        payout,
        netAmount,
        feeAmount,
        estimatedArrival: this.calculateArrivalDate(cashoutTier.days)
      };

    } catch (error) {
      logger.error('[PendingPayoutService] Error processing cashout:', error);
      throw error;
    }
  }

  /**
   * Get total pending amount for valet
   */
  static async getTotalPendingAmount(valetId) {
    try {
      const assignments = await this.getPendingAssignments(valetId);
      const approvedAssignments = assignments.filter(a => a.payout_status === 'approved_pending_payout');
      const totalAmount = approvedAssignments.reduce((sum, assignment) => sum + assignment.total_payout, 0);
      
      return {
        totalAmount,
        assignmentCount: approvedAssignments.length,
        assignments: approvedAssignments
      };
    } catch (error) {
      logger.error('[PendingPayoutService] Error getting total pending amount:', error);
      return { totalAmount: 0, assignmentCount: 0, assignments: [] };
    }
  }
}

export default PendingPayoutService;
