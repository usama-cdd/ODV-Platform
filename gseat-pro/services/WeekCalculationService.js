/**
 * WeekCalculationService - Centralized ISO Week Calculations
 *
 * Purpose: Single source of truth for all week-related date calculations
 * Replaces duplicate logic in:
 * - InstantPayoutService.js
 * - useCleanFinanceData.js
 * - WeeklyPerformanceAggregator.js
 *
 * ISO Week Standard:
 * - Week starts on Monday
 * - Week 1 is the first week with a Thursday
 * - Weeks span Mon 00:00 to Sun 23:59:59.999
 */

import logger from '../utils/logger/LoggerService.js';

class WeekCalculationService {
  /**
   * Get ISO week start date (Monday at 00:00:00.000)
   * @param {Date|string} date - Any date in the week
   * @returns {Date} - Monday of that week at midnight
   */
  static getWeekStart(date) {
    const d = new Date(date);
    const day = d.getDay();
    const diff = d.getDate() - day + (day === 0 ? -6 : 1); // Adjust for Sunday
    const weekStart = new Date(d.setDate(diff));
    weekStart.setHours(0, 0, 0, 0);
    return weekStart;
  }

  /**
   * Get ISO week end date (Sunday at 23:59:59.999)
   * @param {Date|string} date - Any date in the week
   * @returns {Date} - Sunday of that week at end of day
   */
  static getWeekEnd(date) {
    const weekStart = this.getWeekStart(date);
    const weekEnd = new Date(weekStart);
    weekEnd.setDate(weekEnd.getDate() + 6);
    weekEnd.setHours(23, 59, 59, 999);
    return weekEnd;
  }

  /**
   * Get ISO week number (1-53)
   * @param {Date|string} date - Any date in the year
   * @returns {number} - ISO week number (1-53)
   */
  static getWeekNumber(date) {
    const d = new Date(date);
    d.setHours(0, 0, 0, 0);
    // Thursday in current week decides the year
    d.setDate(d.getDate() + 3 - ((d.getDay() + 6) % 7));
    // January 4 is always in week 1
    const week1 = new Date(d.getFullYear(), 0, 4);
    // Adjust to Thursday in week 1 and count number of weeks from date to week1
    return (
      1 +
      Math.round(
        ((d.getTime() - week1.getTime()) / 86400000 -
          3 +
          ((week1.getDay() + 6) % 7)) /
          7
      )
    );
  }

  /**
   * Get ISO year for a date (not the same as calendar year!)
   * @param {Date|string} date - Any date
   * @returns {number} - ISO week year (can differ from calendar year for dates near Jan 1/Dec 31)
   */
  static getWeekYear(date) {
    const d = new Date(date);
    d.setDate(d.getDate() + 3 - ((d.getDay() + 6) % 7));
    return d.getFullYear();
  }

  /**
   * Generate standardized week identifier
   * Format: "clientId_YYYY-MM-DD" (Monday date)
   * @param {string} clientId - Client UUID
   * @param {Date|string} date - Any date in the week
   * @returns {string} - Week ID (e.g., "uuid_2025-10-13")
   */
  static generateWeekId(clientId, date) {
    const weekStart = this.getWeekStart(date);
    const weekStartISO = weekStart.toISOString().split('T')[0];
    return `${clientId}_${weekStartISO}`;
  }

  /**
   * Get week range as human-readable string
   * @param {Date|string} date - Any date in the week
   * @returns {string} - "Oct 13 - Oct 19, 2025"
   */
  static getWeekRangeString(date) {
    const weekStart = this.getWeekStart(date);
    const weekEnd = this.getWeekEnd(date);

    const startMonth = weekStart.toLocaleDateString('en-US', {month: 'short'});
    const startDay = weekStart.getDate();
    const endMonth = weekEnd.toLocaleDateString('en-US', {month: 'short'});
    const endDay = weekEnd.getDate();
    const year = weekEnd.getFullYear();

    if (startMonth === endMonth) {
      return `${startMonth} ${startDay} - ${endDay}, ${year}`;
    } else {
      return `${startMonth} ${startDay} - ${endMonth} ${endDay}, ${year}`;
    }
  }

  /**
   * Check if a date is within a specific week
   * @param {Date|string} date - Date to check
   * @param {Date|string} weekStartDate - Monday of the target week
   * @returns {boolean}
   */
  static isDateInWeek(date, weekStartDate) {
    const d = new Date(date);
    const weekStart = this.getWeekStart(weekStartDate);
    const weekEnd = this.getWeekEnd(weekStartDate);
    return d >= weekStart && d <= weekEnd;
  }

  /**
   * Get all dates in a week (7 days, Mon-Sun)
   * @param {Date|string} date - Any date in the week
   * @returns {Date[]} - Array of 7 dates (Monday to Sunday)
   */
  static getDatesInWeek(date) {
    const weekStart = this.getWeekStart(date);
    const dates = [];
    for (let i = 0; i < 7; i++) {
      const d = new Date(weekStart);
      d.setDate(d.getDate() + i);
      dates.push(d);
    }
    return dates;
  }

  /**
   * Get week metadata (all useful info in one object)
   * @param {Date|string} date - Any date in the week
   * @returns {object} - {weekStart, weekEnd, weekNumber, weekYear, weekId (without clientId), rangeString}
   */
  static getWeekMetadata(date) {
    const weekStart = this.getWeekStart(date);
    const weekEnd = this.getWeekEnd(date);
    const weekNumber = this.getWeekNumber(date);
    const weekYear = this.getWeekYear(date);
    const weekId = weekStart.toISOString().split('T')[0];
    const rangeString = this.getWeekRangeString(date);

    return {
      weekStart,
      weekEnd,
      weekNumber,
      weekYear,
      weekId, // Just the date part, without clientId
      rangeString,
    };
  }

  /**
   * Calculate number of weeks between two dates
   * @param {Date|string} startDate
   * @param {Date|string} endDate
   * @returns {number} - Number of ISO weeks between dates
   */
  static getWeeksBetween(startDate, endDate) {
    const start = this.getWeekStart(startDate);
    const end = this.getWeekStart(endDate);
    const diffTime = Math.abs(end - start);
    const diffWeeks = Math.ceil(diffTime / (1000 * 60 * 60 * 24 * 7));
    return diffWeeks;
  }

  /**
   * Get previous week's Monday
   * @param {Date|string} date - Current date
   * @returns {Date} - Previous week's Monday
   */
  static getPreviousWeekStart(date) {
    const weekStart = this.getWeekStart(date);
    weekStart.setDate(weekStart.getDate() - 7);
    return weekStart;
  }

  /**
   * Get next week's Monday
   * @param {Date|string} date - Current date
   * @returns {Date} - Next week's Monday
   */
  static getNextWeekStart(date) {
    const weekStart = this.getWeekStart(date);
    weekStart.setDate(weekStart.getDate() + 7);
    return weekStart;
  }
}

export default WeekCalculationService;
