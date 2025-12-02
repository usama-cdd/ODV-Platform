/**
 * TicketNumberService - Assign sequential hook numbers (1, 2, 3...)
 *
 * 🪝 HOOK NUMBERS: Simple integers for hanging car keys on physical podium
 * - Customer sees: "Ticket #5"  (not UUID)
 * - Valet sees: "Hook #5" (where to hang the key)
 * - Database: ticket_number column stores the integer
 * - UUID: Stays in background (used for QR, not displayed)
 *
 * Logic: Find lowest available integer at location
 * Example: If hooks 1,2,3,5 are taken → next = 4
 */

import logger from '../utils/logger/LoggerService';
import { supabase } from '../utils/supabase';

class TicketNumberService {
  /**
   * Get the next available hook number for a location
   * Finds lowest unused integer at that location
   *
   * @param {string} locationId - Location/service ID
   * @returns {Promise<number>} - Next available hook number
   */
  async getNextHookNumber(locationId) {
    try {
      if (!locationId) {
        logger.warn('TicketNumberService: No locationId provided, returning 1');
        return 1;
      }

      logger.debug(`🔢 Finding lowest available hook number for location: ${locationId}`);

      // Get all active tickets at this location
      // Only count tickets from today (within ~12 hours to reset at end of day)
      const today = new Date();
      today.setHours(0, 0, 0, 0);

      const { data: existingTickets, error } = await supabase
        .from('tickets')
        .select('ticket_number')
        .eq('location_id', locationId)
        .gt('created_at', today.toISOString())
        .order('ticket_number', { ascending: true });

      if (error) {
        logger.warn('Error fetching existing ticket numbers:', error);
        // Fallback to timestamp-based if query fails
        return Math.floor(Date.now() / 1000) % 1000;
      }

      // Find the lowest available integer
      // Example: if we have [1, 2, 3, 5], next = 4
      if (!existingTickets || existingTickets.length === 0) {
        logger.info('🎫 No existing tickets at location, starting at hook #1');
        return 1;
      }

      const usedNumbers = existingTickets
        .filter(t => typeof t.ticket_number === 'number' && t.ticket_number > 0)
        .map(t => t.ticket_number)
        .sort((a, b) => a - b);

      logger.debug(`Used hook numbers at location: ${usedNumbers.join(', ')}`);

      // Find first gap in sequence
      for (let i = 1; i <= usedNumbers.length + 1; i++) {
        if (!usedNumbers.includes(i)) {
          logger.info(`🎫 Assigned hook number: ${i}`);
          return i;
        }
      }

      // Should never reach here, but fallback
      return usedNumbers[usedNumbers.length - 1] + 1;
    } catch (error) {
      logger.error('TicketNumberService error:', error);
      // Fallback to simple random if everything fails
      const fallback = Math.floor(Math.random() * 1000) + 1;
      logger.warn(`Falling back to random hook number: ${fallback}`);
      return fallback;
    }
  }

  /**
   * Release/cleanup hook number when ticket is completed/deleted
   * (Optional - useful if hooks need to be reused throughout the day)
   *
   * @param {string} locationId
   * @param {number} hookNumber
   */
  async releaseHookNumber(locationId, hookNumber) {
    logger.debug(`Releasing hook #${hookNumber} at location ${locationId}`);
    // Could mark as "returned" or available for reuse
    // For now, just log it
  }
}

// Export singleton instance
const ticketNumberService = new TicketNumberService();

export default ticketNumberService;
