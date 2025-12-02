/**
 * RealWalletService - Connects Wallet to Real Supabase Data
 *
 * Replaces TemporaryBricksOSService with actual database queries.
 * Shows real assignments, payouts, and earnings.
 */

import {supabase, getSupabaseAdmin} from '../utils/supabase';
import logger from '../utils/logger/LoggerService.js';
import { getAssignmentDateColumn } from './utils/assignmentDateColumn.js';

class RealWalletService {
  /**
   * Get current valet profile from auth user
   */
  static async getCurrentValet() {
    try {
      // Get current auth user
      const { data: { user }, error: authError } = await supabase.auth.getUser();

      if (authError || !user) {
        logger.error('[RealWalletService] No authenticated user:', authError);
        return null;
      }

      // Find valet profile by auth_user_id OR email
      const { data: valet, error: valetError } = await supabase
        .from('valets')
        .select('*')
        .or(`auth_user_id.eq.${user.id},email.eq.${user.email}`)
        .single();

      if (valetError) {
        logger.error('[RealWalletService] Error fetching valet:', valetError);
        return null;
      }

      // If valet exists but auth_user_id is null, link it
      if (valet && !valet.auth_user_id) {
        logger.debug('[RealWalletService] Linking valet to auth user...');
        await supabase
          .from('valets')
          .update({ auth_user_id: user.id })
          .eq('id', valet.id);

        valet.auth_user_id = user.id;
      }

      return valet;
    } catch (error) {
      logger.error('[RealWalletService] Error in getCurrentValet:', error);
      return null;
    }
  }

  /**
   * Get wallet summary data (replaces getWalletData())
   */
  static async getWalletData(valetId = null) {
    try {
      // Get current valet if no ID provided
      const valet = valetId ? { id: valetId } : await this.getCurrentValet();

      if (!valet) {
        logger.warn('[RealWalletService] No valet profile found');
        return this.getEmptyWalletData();
      }

      logger.debug(`[RealWalletService] Loading wallet for valet ${valet.id}`);

      // Get assignments (using correct column names)
      const { data: assignments, error: assignmentsError } = await supabase
        .from('assignments')
        .select('id, status, valet_payout, tips, cc_tips')
        .eq('valet_id', valet.id);

      if (assignmentsError) {
        logger.error('[RealWalletService] Error fetching assignments:', assignmentsError);
      }

      // Calculate earnings from assignments
      const totalEarnings = assignments?.reduce((sum, a) => sum + (Number(a.valet_payout) || 0), 0) || 0;
      const cashTips = assignments?.reduce((sum, a) => sum + (Number(a.tips) || 0), 0) || 0;
      const cardTips = assignments?.reduce((sum, a) => sum + (Number(a.cc_tips) || 0), 0) || 0;
      const totalTips = cashTips + cardTips;

      // Get payouts
      const { data: payouts, error: payoutsError } = await supabase
        .from('payouts')
        .select('id, amount, status, week_end_date')
        .eq('valet_id', valet.id)
        .order('week_end_date', { ascending: false });

      if (payoutsError) {
        logger.error('[RealWalletService] Error fetching payouts:', payoutsError);
      }

      const totalPayouts = payouts?.reduce((sum, p) => sum + (Number(p.amount) || 0), 0) || 0;
      const completedPayouts = payouts?.filter(p => p.status === 'completed') || [];
      const totalPaid = completedPayouts.reduce((sum, p) => sum + (Number(p.amount) || 0), 0);

      // Calculate net earnings (total - already paid)
      const netEarnings = totalEarnings - totalPaid;

      logger.debug('[RealWalletService] Wallet data:', {
        totalEarnings,
        totalPaid,
        netEarnings,
        totalTips,
        assignments: assignments?.length,
        payouts: payouts?.length
      });

      return {
        totalEarnings,
        totalTips,
        totalDeductions: 0, // TODO: Calculate from deductions table
        netEarnings: Math.max(0, netEarnings),
        totalXp: valet.xp || 0,
        level: valet.level || 1,
        cashTips,
        cardTips,
        recentDisbursements: completedPayouts.slice(0, 5),
        currency: 'USD',
        bricksOSData: {
          source: 'supabase',
          valetId: valet.id,
          assignmentCount: assignments?.length || 0,
          payoutCount: payouts?.length || 0
        }
      };

    } catch (error) {
      logger.error('[RealWalletService] Error in getWalletData:', error);
      return this.getEmptyWalletData();
    }
  }

  /**
   * Get weekly payouts (replaces getWeeklyPayouts())
   */
  static async getWeeklyPayouts(valetId = null, limit = 20) {
    try {
      const valet = valetId ? { id: valetId } : await this.getCurrentValet();

      if (!valet) {
        return [];
      }

      const { data: payouts, error } = await supabase
        .from('payouts')
        .select('*')
        .eq('valet_id', valet.id)
        .order('week_end_date', { ascending: false })
        .limit(limit);

      if (error) {
        logger.error('[RealWalletService] Error fetching weekly payouts:', error);
        return [];
      }

      // For each payout, get related assignments to calculate tips
      const payoutsWithTips = await Promise.all(
        payouts.map(async (payout) => {
          // Query assignments linked to this payout
          const { data: assignments } = await supabase
            .from('assignments')
            .select('tips, cc_tips, valet_payout')
            .eq('payout_id', payout.id);

          // Calculate tips from assignments
          const cashTips = assignments?.reduce((sum, a) => sum + (Number(a.tips) || 0), 0) || 0;
          const cardTips = assignments?.reduce((sum, a) => sum + (Number(a.cc_tips) || 0), 0) || 0;
          const totalTips = cashTips + cardTips;
          const totalPayout = assignments?.reduce((sum, a) => sum + (Number(a.valet_payout) || 0), 0) || 0;

          return {
            id: payout.id,
            displayWeek: `Week ${payout.week_number || 'N/A'}`,
            displayAmount: `$${Number(payout.amount || 0).toFixed(2)}`,
            grossAmount: Number(payout.amount || 0),
            netAmount: Number(payout.amount || 0),
            cashTips,
            cardTips,
            totalTips,
            deductions: 0, // TODO: Calculate from deductions table
            status: payout.status || 'pending',
            weekEndDate: payout.week_end_date,
            processedAt: payout.processed_at,
            assignmentCount: assignments?.length || 0,
            bricksOSData: {
              source: 'supabase',
              payoutId: payout.id,
              assignmentCount: assignments?.length || 0
            }
          };
        })
      );

      return payoutsWithTips;

    } catch (error) {
      logger.error('[RealWalletService] Error in getWeeklyPayouts:', error);
      return [];
    }
  }

  /**
   * Get tip records (replaces getTipRecords())
   */
  static async getTipRecords(valetId = null, limit = 50) {
    try {
      const valet = valetId ? { id: valetId } : await this.getCurrentValet();

      if (!valet) {
        return [];
      }

      const dateColumn = await getAssignmentDateColumn();
      const selectColumns = [
        'id',
        'created_at',
        'client_id',
        'tips',
        'cc_tips',
        'status',
        'clients!assignments_client_id_fkey(name)',
      ];

      if (dateColumn) {
        selectColumns.push(`date:${dateColumn}`);
      } else {
        selectColumns.push('date');
      }

      const { data: assignments, error } = await supabase
        .from('assignments')
        .select(selectColumns.join(', '))
        .eq('valet_id', valet.id)
        .or('tips.gt.0,cc_tips.gt.0') // Has either cash or card tips
        .order(dateColumn || 'created_at', { ascending: false, nullsFirst: true })
        .limit(limit);

      if (error) {
        logger.error('[RealWalletService] Error fetching tip records:', error);
        return [];
      }

      // Transform to match expected format
      return assignments.map(assignment => {
        const cashTip = Number(assignment.tips || 0);
        const cardTip = Number(assignment.cc_tips || 0);
        const totalTip = cashTip + cardTip;

        return {
          id: assignment.id,
          date: assignment.date || assignment.assignment_date || assignment.created_at,
          amount: totalTip,
          cashTip,
          cardTip,
          clientId: assignment.client_id,
          clientName: assignment.clients?.name || 'Unknown',
          assignmentId: assignment.id,
          status: assignment.status,
          bricksOSData: {
            source: 'supabase',
            assignmentId: assignment.id
          }
        };
      });

    } catch (error) {
      logger.error('[RealWalletService] Error in getTipRecords:', error);
      return [];
    }
  }

  /**
   * Get tickets (for ticket creation screen)
   * @param {string} locationId - REQUIRED location ID to filter tickets (prevents data leaks)
   * @param {object} options - Query options
   * @param {string} options.assignmentId - Optional assignment ID to filter
   * @param {number} options.limit - Maximum tickets to return (default: 100)
   * @returns {Promise<Array>} - Array of ticket objects
   */
  static async getTickets(locationId, options = {}) {
    const {
      assignmentId = null,
      limit = 100,
    } = options;

    try {
      // SECURITY: locationId is REQUIRED to prevent data leaks
      if (!locationId) {
        logger.error('[RealWalletService] ⚠️ SECURITY: locationId is REQUIRED for getTickets()');
        return [];
      }

      logger.debug(`[RealWalletService] Loading tickets for location ${locationId}`, options);

      // Build query - ALWAYS filter by location FIRST
      let query = supabase
        .from('tickets')
        .select('*')
        .eq('location_id', locationId)  // REQUIRED FILTER - prevents data leaks
        .order('created_at', { ascending: false })
        .limit(limit);

      // Optional: Filter by assignment_id
      if (assignmentId && assignmentId !== 'default-assignment' && assignmentId !== 'fallback-assignment') {
        query = query.eq('assignment_id', assignmentId);
      }

      const { data: tickets, error } = await query;

      if (error) {
        logger.error('[RealWalletService] Error fetching tickets:', error);
        return [];
      }

      logger.debug(`[RealWalletService] Loaded ${tickets?.length || 0} tickets`);

      // Transform to match expected format
      return tickets.map(ticket => ({
        ...ticket,
        // Legacy compatibility fields
        createdAt: ticket.created_at,
        displayStatus: ticket.status,
        ticketNumber: ticket.ticket_number || ticket.id?.slice(-6),
        bricksOSData: {
          source: 'supabase',
          ticketId: ticket.id,
        }
      }));

    } catch (error) {
      logger.error('[RealWalletService] Error in getTickets:', error);
      return [];
    }
  }

  /**
   * Format currency
   */
  static formatCurrency(amount) {
    return `$${Number(amount || 0).toFixed(2)}`;
  }

  /**
   * Return empty wallet data
   */
  static getEmptyWalletData() {
    return {
      totalEarnings: 0,
      totalTips: 0,
      totalDeductions: 0,
      netEarnings: 0,
      totalXp: 0,
      level: 1,
      cashTips: 0,
      cardTips: 0,
      recentDisbursements: [],
      currency: 'USD',
      bricksOSData: {
        source: 'supabase',
        error: 'No valet profile found'
      }
    };
  }
}

export default RealWalletService;
