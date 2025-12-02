/**
 * Temporary BricksOS Service replacement
 * Now connects to real Supabase data
 */

import { supabase } from '../utils/supabase.js';

// Use console for logging instead of importing logger to avoid dependencies
const logger = {
  debug: (...args) => console.log('[DEBUG]', ...args),
  error: (...args) => console.error('[ERROR]', ...args),
  info: (...args) => console.log('[INFO]', ...args),
};

class TemporaryBricksOSService {
  /**
   * Get fallback badges data
   */
  async getBadges(options = {}) {
    logger.debug('🎯 Using temporary badge data...');

    return [
      {
        id: 'temp-badge-1',
        name: 'Valet Pro',
        domain: 'badges',
        componentType: 'BadgeCard',
        icon: 'medal',
        count: 1,
        tier: 'bronze',
        xp: 100,
        unlocked: true,
      }
    ];
  }

  /**
   * Get real assignments data from Supabase
   */
  async getAssignments(limitCount = 50, options = {}) {
    try {
      logger.info('🎯 Fetching real assignments from Supabase...');

      // Query assignments from Supabase
      const { data, error } = await supabase
        .from('assignments')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(limitCount);

      if (error) {
        logger.error('Error fetching assignments:', error);
        // Return fallback data if there's an error
        return this.getFallbackAssignments();
      }

      if (!data || data.length === 0) {
        logger.info('No assignments found in database, using fallback data');
        return this.getFallbackAssignments();
      }

      logger.info(`✅ Loaded ${data.length} real assignments from Supabase`);

      // Map Supabase data to expected format
      return data.map(assignment => ({
        id: assignment.id,
        client_name: assignment.client_name || assignment.location_name || 'Unknown Client',
        location: assignment.location_name || assignment.address || 'Unknown Location',
        status: assignment.status || 'pending',
        displayTitle: `${assignment.client_name || assignment.location_name} - ${assignment.shift_name || 'Shift'}`,
        statusColor: this.getStatusColor(assignment.status),
        priority: assignment.priority || 'medium',
        start_time: assignment.start_time || assignment.shift_start || new Date().toISOString(),
        end_time: assignment.end_time || assignment.shift_end || new Date(Date.now() + 8 * 60 * 60 * 1000).toISOString(),
        pay_rate: assignment.hourly_rate || assignment.pay_rate || '20',
        valet_id: assignment.valet_id,
        valet_name: assignment.valet_name,
        week_start: assignment.week_start,
        ...assignment, // Include all original fields
      }));
    } catch (err) {
      logger.error('Unexpected error fetching assignments:', err);
      return this.getFallbackAssignments();
    }
  }

  /**
   * Get status color based on assignment status
   */
  getStatusColor(status) {
    const colors = {
      active: '#27AE60',
      accepted: '#27AE60',
      pending: '#F39C12',
      open: '#3498DB',
      completed: '#95A5A6',
      cancelled: '#E74C3C',
    };
    return colors[status] || '#95A5A6';
  }

  /**
   * Fallback assignments if database is unavailable
   */
  getFallbackAssignments() {
    return [
      {
        id: 'temp-assignment-1',
        client_name: 'ODV Platform',
        location: 'Mobile Operations',
        status: 'active',
        displayTitle: 'ODV Platform - Mobile Operations',
        statusColor: '#27AE60',
        priority: 'medium',
        start_time: new Date().toISOString(),
        end_time: new Date(Date.now() + 8 * 60 * 60 * 1000).toISOString(),
        pay_rate: '20',
      }
    ];
  }

  /**
   * Get real tickets data from Supabase
   */
  async getTickets(assignmentId, limitCount = 100) {
    try {
      logger.debug('🎯 Fetching real tickets from Supabase for assignment:', assignmentId);

      // Query tickets from Supabase with valet information
      let query = supabase
        .from('tickets')
        .select(`
          *,
          marked_ready_valet:valets!marked_ready_by(
            id,
            first_name,
            last_name,
            display_name
          ),
          retrieving_valet:valets!retrieving_by(
            id,
            first_name,
            last_name,
            display_name
          )
        `)
        .order('created_at', { ascending: false })
        .limit(limitCount);

      // Filter by assignment ID if provided
      if (assignmentId && assignmentId !== 'default-assignment') {
        query = query.eq('assignment_id', assignmentId);
      }

      const { data, error } = await query;

      if (error) {
        logger.error('Error fetching tickets:', error);
        // Return fallback data if there's an error
        return this.getFallbackTickets(assignmentId);
      }

      if (!data || data.length === 0) {
        logger.info('No tickets found in database, using fallback data');
        return this.getFallbackTickets(assignmentId);
      }

      logger.info(`✅ Loaded ${data.length} real tickets from Supabase`);

      // Map Supabase data to expected format
      return data.map(ticket => ({
        id: ticket.id,
        ticketNumber: ticket.ticket_number || `${ticket.id.slice(-3)}`, // 3-digit ticket number
        customerName: ticket.customer_name || 'Unknown Customer',
        licensePlate: ticket.license_plate || 'NO PLATE',
        vehicleMake: ticket.vehicle_make || 'Unknown',
        vehicleModel: ticket.vehicle_model || 'Vehicle',
        vehicleColor: ticket.vehicle_color || 'Unknown',
        vehicle: ticket.vehicle || `${ticket.vehicle_color || ''} ${ticket.vehicle_make || ''} ${ticket.vehicle_model || ''}`.trim(),
        status: ticket.status || 'created',
        assignmentId: ticket.assignment_id || assignmentId,
        createdAt: ticket.created_at || new Date().toISOString(),
        updatedAt: ticket.updated_at,
        displayStatus: this.getDisplayStatus(ticket.status),
        statusColor: this.getStatusColor(ticket.status),
        timeElapsed: this.calculateTimeElapsed(ticket.created_at),
        customerDisplayName: ticket.customer_name || 'Unknown Customer',
        vehicleDisplayName: ticket.vehicle || `${ticket.vehicle_color || ''} ${ticket.vehicle_make || ''} ${ticket.vehicle_model || ''}`.trim(),
        parkingLocation: ticket.parking_location,
        customerPhone: ticket.customer_phone,
        priceAmount: ticket.price_amount,
        rateLabel: ticket.rate_label,
        // Valet information for tracking
        marked_ready_by: ticket.marked_ready_by,
        marked_ready_at: ticket.marked_ready_at,
        marked_ready_valet_name: ticket.marked_ready_valet
          ? (ticket.marked_ready_valet.display_name ||
             `${ticket.marked_ready_valet.first_name || ''} ${ticket.marked_ready_valet.last_name || ''}`.trim() ||
             'Unknown Valet')
          : null,
        retrieving_by: ticket.retrieving_by,
        retrieving_at: ticket.retrieving_at,
        retrieving_valet_name: ticket.retrieving_valet
          ? (ticket.retrieving_valet.display_name ||
             `${ticket.retrieving_valet.first_name || ''} ${ticket.retrieving_valet.last_name || ''}`.trim() ||
             'Unknown Valet')
          : null
      }));
    } catch (error) {
      logger.error('Error in getTickets:', error);
      return this.getFallbackTickets(assignmentId);
    }
  }

  /**
   * Get fallback tickets data when Supabase fails
   */
  getFallbackTickets(assignmentId) {
    logger.debug('🎯 Using fallback ticket data...');

    return [
      {
        id: 'temp-ticket-1',
        ticketNumber: 'T001',
        customerName: 'Test Customer',
        licensePlate: 'TEST123',
        vehicleMake: 'Toyota',
        vehicleModel: 'Camry',
        vehicleColor: 'Silver',
        status: 'received', // Changed from 'parked' to 'received' (Created tab)
        assignmentId: assignmentId || 'temp-assignment-1',
        createdAt: new Date().toISOString(),
        displayStatus: 'Received',
        statusColor: '#3498DB',
        timeElapsed: '5m',
        customerDisplayName: 'Test Customer',
        vehicleDisplayName: 'Silver Toyota Camry',
      }
    ];
  }

  /**
   * Get display status for UI
   */
  getDisplayStatus(status) {
    const statusMap = {
      'created': 'Created',
      'parked': 'Parked',
      'requested': 'Requested',
      'retrieving': 'Retrieving',
      'completed': 'Completed',
      'cancelled': 'Cancelled'
    };
    return statusMap[status] || 'Unknown';
  }

  /**
   * Calculate time elapsed since creation
   */
  calculateTimeElapsed(createdAt) {
    if (!createdAt) return '0m';

    const now = new Date();
    const created = new Date(createdAt);
    const diffMs = now - created;
    const diffMins = Math.floor(diffMs / (1000 * 60));

    if (diffMins < 60) {
      return `${diffMins}m`;
    } else {
      const diffHours = Math.floor(diffMins / 60);
      return `${diffHours}h ${diffMins % 60}m`;
    }
  }

  /**
   * Get fallback voice channels
   */
  async getVoiceChannels() {
    logger.debug('🎯 Using temporary voice channel data...');

    return [
      {
        id: 'temp-channel-1',
        name: 'ODV Central',
        channelName: 'ODV Central',
        displayName: 'ODV Central',
        active: true,
        userCount: 3,
        isVoiceAI: false,
        priority: 10,
      }
    ];
  }

  /**
   * Get voice transmissions for a channel
   */
  async getVoiceTransmissions(channelId, limit = 20) {
    try {
      logger.debug(`🎯 Fetching voice transmissions for channel ${channelId}...`);

      // Query voice transmissions from Supabase
      const { data, error } = await supabase
        .from('voice')
        .select('*')
        .eq('channel_id', channelId)
        .order('created_at', { ascending: false })
        .limit(limit);

      if (error) {
        logger.error('❌ Error fetching voice transmissions:', error);
        return [];
      }

      return data || [];
    } catch (error) {
      logger.error('❌ Error in getVoiceTransmissions:', error);
      return [];
    }
  }

  /**
   * Get active voice users for a channel
   */
  async getActiveVoiceUsers(channelId) {
    try {
      logger.debug(`🎯 Fetching active voice users for channel ${channelId}...`);

      // This could query a voice_sessions table or similar
      // For now, return empty array as fallback
      return [];
    } catch (error) {
      logger.error('❌ Error in getActiveVoiceUsers:', error);
      return [];
    }
  }

  /**
   * Get fallback wallet data
   */
  async getWalletData(valetId = null) {
    logger.debug('🎯 Using temporary wallet data...');

    return {
      totalEarnings: 1500.0,
      totalTips: 250.0,
      totalDeductions: 30.0,
      netEarnings: 1720.0,
      totalXp: 150,
      level: 2,
      cashTips: 150.0,
      cardTips: 100.0,
      recentDisbursements: [],
      currency: 'USD',
    };
  }

  /**
   * Get fallback component registry
   */
  async getComponentRegistry() {
    logger.debug('🎯 Using temporary component registry...');
    return [];
  }

  /**
   * Placeholder subscription methods
   */
  subscribeToAssignments(callback, userId = null) {
    // Return empty cleanup function
    return () => {};
  }

  subscribeToTickets(assignmentId, callback) {
    return () => {};
  }

  subscribeToVoiceTransmissions(channelId, callback) {
    return () => {};
  }

  // Helper methods
  mapBadgeIcon(badgeName) {
    return 'medal';
  }

  getStatusColor(status) {
    const colorMap = {
      'created': '#3498DB',    // Blue
      'parked': '#27AE60',     // Green
      'requested': '#F39C12',  // Orange
      'retrieving': '#E74C3C', // Red
      'completed': '#95A5A6',  // Gray
      'cancelled': '#7F8C8D'   // Dark Gray
    };
    return colorMap[status] || '#95A5A6';
  }

  formatCurrency(amount) {
    return `$${(amount || 0).toFixed(2)}`;
  }

  formatDate(date) {
    if (!date) return 'Unknown Date';
    return new Date(date).toLocaleDateString();
  }
}

// Export singleton instance
const tempBricksOSService = new TemporaryBricksOSService();
export default tempBricksOSService;