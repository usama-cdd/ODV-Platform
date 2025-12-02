// Migrated from Firebase to pure Supabase
/**
 * Work History Service
 * Handles assignment history, work statistics, and performance metrics
 */

import { supabase } from '../utils/supabase';
import logger from '../utils/logger/LoggerService.js';

class WorkHistoryService {
  /**
   * Get assignment history for a user
   */
  async getAssignmentHistory(userId, period = 'all') {
    try {
      logger.debug('📋 Loading assignment history:', {userId, period});

      // Get current user from Supabase auth
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        logger.warn('No authenticated user found');
        return [];
      }

      const dateRange = this.getDateRange(period);
      
      // Build query for assignments
      // Note: Historical Bubble data has been migrated to check_in_time/check_out_time columns
      let query = supabase
        .from('assignments')
        .select(`
          *,
          client:clients!assignments_client_id_fkey(name, display_name, logo_url),
          location:locations(location_name, street_address, city, state)
        `)
        .eq('valet_id', user.id)
        .order('check_in_time', { ascending: false })
        .limit(100);

      const { data: assignments, error } = await query;

      if (error) {
        logger.error('Error fetching assignments:', error);
        return [];
      }

      // Transform assignments to the expected format
      const transformedAssignments = assignments.map(assignment => {
        // All assignments now have check_in_time (migrated from Bubble if needed)
        const startTime = assignment.check_in_time ? new Date(assignment.check_in_time) : null;
        const endTime = assignment.check_out_time ? new Date(assignment.check_out_time) : null;
        const duration = endTime && startTime
          ? ((endTime - startTime) / (1000 * 60 * 60)).toFixed(1)
          : 0;

        // Build location string from available fields
        // If no location linked, don't show location (user preference)
        let locationStr = null;
        if (assignment.location && assignment.location_id) {
          const parts = [];
          if (assignment.location.location_name) parts.push(assignment.location.location_name);
          if (assignment.location.street_address) parts.push(assignment.location.street_address);
          if (assignment.location.city) parts.push(assignment.location.city);
          if (parts.length > 0) {
            locationStr = parts.join(', ');
          }
        }

        return {
          id: assignment.id,
          clientName: assignment.client?.display_name || assignment.client?.name || 'Unknown Client',
          clientId: assignment.client_id,
          clientLogo: assignment.client?.logo_url || null,
          location: locationStr,
          date: startTime ? startTime.toISOString().split('T')[0] : 'N/A',
          startTime: startTime ? startTime.toLocaleTimeString('en-US', {
            hour: 'numeric',
            minute: '2-digit',
            hour12: true,
          }) : 'N/A',
          endTime: endTime
            ? endTime.toLocaleTimeString('en-US', {
                hour: 'numeric',
                minute: '2-digit',
                hour12: true,
              })
            : 'Not checked out',
          duration: parseFloat(duration),
          status: assignment.status || 'completed',
          basePay: assignment.valet_payout || 0,
          tips: assignment.tips || 0,
          totalEarnings: (assignment.valet_payout || 0) + (assignment.tips || 0),
          rating: assignment.valet_rating || null,
          feedback: assignment.client_feedback,
          assignmentType: assignment.assignment_type || 'valet',
          powerScoreEarned: assignment.xp_earned || 0,
          badges: assignment.badges_earned || [],
          originalData: assignment,
          isHistorical: !!assignment.bubble_id, // Flag for historical Bubble data
        };
      });

      logger.debug('✅ Loaded assignment history:', transformedAssignments.length);
      return transformedAssignments;
    } catch (error) {
      logger.error('❌ Error loading assignment history:', error);
      return [];
    }
  }

  /**
   * Get work statistics for a user
   */
  async getWorkStats(userId, period = 'all') {
    try {
      logger.debug('📊 Calculating work stats:', {userId, period});

      // Get current user from Supabase auth
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        logger.warn('No authenticated user found');
        return null;
      }

      // Get assignments for the period
      const assignments = await this.getAssignmentHistory(user.id, period);

      // Calculate statistics
      const stats = {
        totalAssignments: assignments.length,
        completedAssignments: assignments.filter(a => a.status === 'completed' || a.status === 'approved').length,
        totalHours: assignments.reduce((sum, a) => sum + (a.duration || 0), 0),
        totalEarnings: assignments.reduce((sum, a) => sum + (a.totalEarnings || 0), 0),
        basePay: assignments.reduce((sum, a) => sum + (a.basePay || 0), 0),
        tips: assignments.reduce((sum, a) => sum + (a.tips || 0), 0),
        averageRating: this.calculateAverageRating(assignments),
        completionRate: assignments.length > 0
          ? Math.round((assignments.filter(a => a.status === 'completed' || a.status === 'approved').length / assignments.length) * 100)
          : 0,
        onTimeRate: assignments.length > 0
          ? Math.round((assignments.filter(a => a.status !== 'late' && a.status !== 'no-show').length / assignments.length) * 100)
          : 100,
        topClients: this.getTopClients(assignments),
        powerScoreEarned: assignments.reduce((sum, a) => sum + (a.powerScoreEarned || 0), 0),
        badgesEarned: this.getAllBadges(assignments),
        period: period,
        dateRange: this.getDateRange(period),
      };

      // Calculate average per shift
      if (stats.completedAssignments > 0) {
        stats.averageEarningsPerShift = stats.totalEarnings / stats.completedAssignments;
        stats.averageHoursPerShift = stats.totalHours / stats.completedAssignments;
      } else {
        stats.averageEarningsPerShift = 0;
        stats.averageHoursPerShift = 0;
      }

      logger.debug('✅ Calculated work stats:', stats);
      return stats;
    } catch (error) {
      logger.error('❌ Error calculating work stats:', error);
      return null;
    }
  }

  /**
   * Get date range for period
   */
  getDateRange(period) {
    const now = new Date();
    const start = new Date();
    let end = now;

    switch (period) {
      case 'week':
        start.setDate(now.getDate() - 7);
        break;
      case 'month':
        start.setMonth(now.getMonth() - 1);
        break;
      case 'quarter':
        start.setMonth(now.getMonth() - 3);
        break;
      case 'year':
        start.setFullYear(now.getFullYear() - 1);
        break;
      case 'all':
      default:
        return {start: null, end: null};
    }

    return {start, end};
  }

  /**
   * Calculate average rating
   */
  calculateAverageRating(assignments) {
    const ratedAssignments = assignments.filter(a => a.rating !== null && a.rating !== undefined);
    if (ratedAssignments.length === 0) return 0;

    const totalRating = ratedAssignments.reduce((sum, a) => sum + (a.rating || 0), 0);
    return (totalRating / ratedAssignments.length).toFixed(1);
  }

  /**
   * Get top clients by assignments
   */
  getTopClients(assignments) {
    const clientCounts = {};

    assignments.forEach(assignment => {
      const clientName = assignment.clientName;
      if (clientName && clientName !== 'Unknown Client') {
        clientCounts[clientName] = (clientCounts[clientName] || 0) + 1;
      }
    });

    return Object.entries(clientCounts)
      .sort(([, a], [, b]) => b - a)
      .slice(0, 3)
      .map(([name, count]) => ({name, count}));
  }

  /**
   * Get all unique badges earned
   */
  getAllBadges(assignments) {
    const badgeSet = new Set();
    
    assignments.forEach(assignment => {
      if (assignment.badges && Array.isArray(assignment.badges)) {
        assignment.badges.forEach(badge => badgeSet.add(badge));
      }
    });

    return Array.from(badgeSet);
  }

  /**
   * Get performance trend data
   */
  async getPerformanceTrend(userId, months = 6) {
    try {
      logger.debug('📈 Loading performance trend:', {userId, months});

      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        return [];
      }

      // Get assignments for the last N months
      const startDate = new Date();
      startDate.setMonth(startDate.getMonth() - months);

      const { data: assignments, error } = await supabase
        .from('assignments')
        .select('check_in_time, valet_payout, tips, status')
        .eq('valet_id', user.id)
        .gte('check_in_time', startDate.toISOString())
        .order('check_in_time', { ascending: true });

      if (error) {
        logger.error('Error fetching performance trend:', error);
        return [];
      }

      // Group by month
      const monthlyData = {};

      assignments.forEach(assignment => {
        const date = new Date(assignment.check_in_time);
        const monthKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;

        if (!monthlyData[monthKey]) {
          monthlyData[monthKey] = {
            month: monthKey,
            totalEarnings: 0,
            assignmentCount: 0,
            completedCount: 0,
            totalRating: 0,
            ratingCount: 0,
          };
        }

        monthlyData[monthKey].assignmentCount++;
        monthlyData[monthKey].totalEarnings += (assignment.valet_payout || 0) + (assignment.tips || 0);

        if (assignment.status === 'completed' || assignment.status === 'approved') {
          monthlyData[monthKey].completedCount++;
        }

        if (assignment.valet_rating) {
          monthlyData[monthKey].totalRating += assignment.valet_rating;
          monthlyData[monthKey].ratingCount++;
        }
      });

      // Convert to array and calculate averages
      const trend = Object.values(monthlyData).map(data => ({
        month: data.month,
        earnings: data.totalEarnings,
        assignments: data.assignmentCount,
        completionRate: data.assignmentCount > 0 
          ? Math.round((data.completedCount / data.assignmentCount) * 100) 
          : 0,
        averageRating: data.ratingCount > 0 
          ? (data.totalRating / data.ratingCount).toFixed(1) 
          : 0,
      }));

      logger.debug('✅ Loaded performance trend:', trend.length);
      return trend.sort((a, b) => a.month.localeCompare(b.month));
    } catch (error) {
      logger.error('❌ Error loading performance trend:', error);
      return [];
    }
  }
}

export default new WorkHistoryService();