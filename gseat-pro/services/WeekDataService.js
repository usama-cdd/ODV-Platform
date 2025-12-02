import { supabase } from '../utils/supabase';
import logger from '../utils/logger/LoggerService';

/**
 * WeekDataService - Handles week-based earnings and hours calculations
 * Provides projected vs actual data for the enhanced header
 */
class WeekDataService {
  /**
   * Get week data for a specific week offset
   * @param {number} weekOffset - 0 = current week, -1 = last week, +1 = next week
   * @param {string} valetId - Valet ID
   * @returns {Object} Week data with projected and actual values
   */
  static async getWeekData(weekOffset = 0, valetId) {
    try {
      const weekDates = this.getWeekDates(weekOffset);
      const isCurrentWeek = weekOffset === 0;
      const isFutureWeek = weekOffset > 0;
      
      if (isFutureWeek) {
        // Future weeks - only show projected data
        return await this.getFutureWeekData(weekDates, valetId);
      } else if (isCurrentWeek) {
        // Current week - show both actual and projected
        return await this.getCurrentWeekData(weekDates, valetId);
      } else {
        // Past weeks - only show actual data
        return await this.getPastWeekData(weekDates, valetId);
      }
    } catch (error) {
      logger.error('Error fetching week data:', error);
      return this.getDefaultWeekData();
    }
  }

  /**
   * Calculate week start and end dates for given offset
   */
  static getWeekDates(offset = 0) {
    const today = new Date();
    const currentWeekStart = new Date(today);
    currentWeekStart.setDate(today.getDate() - today.getDay() + offset * 7);
    currentWeekStart.setHours(0, 0, 0, 0);
    
    const weekEnd = new Date(currentWeekStart);
    weekEnd.setDate(currentWeekStart.getDate() + 6);
    weekEnd.setHours(23, 59, 59, 999);

    return { start: currentWeekStart, end: weekEnd };
  }

  /**
   * Get current week data (actual + projected)
   */
  static async getCurrentWeekData(weekDates, valetId) {
    const [actualData, projectedData] = await Promise.all([
      this.getActualWeekData(weekDates, valetId),
      this.getProjectedWeekData(weekDates, valetId)
    ]);

    return {
      ...actualData,
      projectedEarnings: projectedData.projectedEarnings,
      projectedHours: projectedData.projectedHours,
      isCurrentWeek: true,
    };
  }

  /**
   * Get past week data (actual only)
   */
  static async getPastWeekData(weekDates, valetId) {
    const actualData = await this.getActualWeekData(weekDates, valetId);
    return {
      ...actualData,
      projectedEarnings: actualData.actualEarnings,
      projectedHours: actualData.actualHours,
      isCurrentWeek: false,
    };
  }

  /**
   * Get future week data (projected only)
   */
  static async getFutureWeekData(weekDates, valetId) {
    const projectedData = await this.getProjectedWeekData(weekDates, valetId);
    return {
      actualEarnings: 0,
      actualHours: 0,
      projectedEarnings: projectedData.projectedEarnings,
      projectedHours: projectedData.projectedHours,
      isCurrentWeek: false,
    };
  }

  /**
   * Get actual earnings and hours for completed assignments
   */
  static async getActualWeekData(weekDates, valetId) {
    try {
      const { data: assignments, error } = await supabase
        .from('assignments')
        .select(`
          *,
          payout:payouts!payout_id (
            id,
            amount,
            status
          )
        `)
        .eq('valet_id', valetId)
        .gte('date', weekDates.start.toISOString())
        .lte('date', weekDates.end.toISOString())
        .in('status', ['completed', 'paid']);

      if (error) throw error;

      let actualEarnings = 0;
      let actualHours = 0;

      assignments?.forEach(assignment => {
        // Use valet_payout from assignment (primary source)
        actualEarnings += assignment.valet_payout || 0;

        // Calculate hours from start_time and end_time
        if (assignment.start_time && assignment.end_time) {
          const startTime = new Date(`${assignment.date}T${assignment.start_time}`);
          const endTime = new Date(`${assignment.date}T${assignment.end_time}`);
          const hours = (endTime - startTime) / (1000 * 60 * 60);
          actualHours += hours;
        }
      });

      return { actualEarnings, actualHours };
    } catch (error) {
      logger.error('Error fetching actual week data:', error);
      return { actualEarnings: 0, actualHours: 0 };
    }
  }

  /**
   * Get projected earnings and hours for scheduled assignments
   */
  static async getProjectedWeekData(weekDates, valetId) {
    try {
      const { data: assignments, error } = await supabase
        .from('assignments')
        .select(`
          *,
          product:products!product_id (
            valetPayout,
            payRate,
            payType,
            valetPercentage,
            salesPercentage,
            minimumHours
          )
        `)
        .eq('valet_id', valetId)
        .gte('date', weekDates.start.toISOString())
        .lte('date', weekDates.end.toISOString())
        .in('status', ['accepted', 'checked_in', 'active']);

      if (error) throw error;

      let projectedEarnings = 0;
      let projectedHours = 0;

      assignments?.forEach(assignment => {
        const product = assignment.product;
        if (product) {
          const startTime = new Date(`${assignment.date}T${assignment.start_time}`);
          const endTime = new Date(`${assignment.date}T${assignment.end_time}`);
          const hours = (endTime - startTime) / (1000 * 60 * 60);

          projectedHours += hours;

          // Calculate earnings based on product payment type
          if (product.payType === 'hourly' && product.payRate) {
            projectedEarnings += product.payRate * hours;
          } else if (product.valetPayout) {
            // Fixed payout per assignment
            projectedEarnings += product.valetPayout;
          } else if (product.payRate) {
            // Per-event rate
            projectedEarnings += product.payRate;
          }
        }
      });

      return { projectedEarnings, projectedHours };
    } catch (error) {
      logger.error('Error fetching projected week data:', error);
      return { projectedEarnings: 0, projectedHours: 0 };
    }
  }

  /**
   * Get default week data when service fails
   */
  static getDefaultWeekData() {
    return {
      actualEarnings: 0,
      actualHours: 0,
      projectedEarnings: 0,
      projectedHours: 0,
      isCurrentWeek: true,
    };
  }

  /**
   * Get week number for a given date
   */
  static getWeekNumber(date) {
    const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
    const dayNum = d.getUTCDay() || 7;
    d.setUTCDate(d.getUTCDate() + 4 - dayNum);
    const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
    return Math.ceil((((d - yearStart) / 86400000) + 1) / 7);
  }

  /**
   * Format week display string with week number
   */
  static formatWeekDisplay(weekDates) {
    const start = weekDates.start;
    const end = weekDates.end;
    const weekNumber = this.getWeekNumber(start);

    const startMonth = start.toLocaleDateString('en-US', { month: 'short' });
    const endMonth = end.toLocaleDateString('en-US', { month: 'short' });
    const startDay = start.getDate();
    const endDay = end.getDate();

    let dateRange;
    if (startMonth === endMonth) {
      dateRange = `${startMonth} ${startDay}-${endDay}`;
    } else {
      dateRange = `${startMonth} ${startDay} - ${endMonth} ${endDay}`;
    }

    return `Week ${weekNumber} • ${dateRange}`;
  }

  /**
   * Get week summary for multiple weeks (for analytics)
   */
  static async getWeekSummary(startWeekOffset, endWeekOffset, valetId) {
    const weeks = [];
    
    for (let offset = startWeekOffset; offset <= endWeekOffset; offset++) {
      const weekData = await this.getWeekData(offset, valetId);
      const weekDates = this.getWeekDates(offset);
      
      weeks.push({
        offset,
        display: this.formatWeekDisplay(weekDates),
        ...weekData,
      });
    }
    
    return weeks;
  }
}

export default WeekDataService;
