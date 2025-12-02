// Migrated from Firebase to pure Supabase
// services/PhoneAccessService.js
// Manages phone/SMS access based on badges

import supabaseService from './supabase/SupabaseService';
import {PHONE_BADGES, COMPANY_NUMBERS} from '../models/clientAttributes';
import UnifiedAuthService from './UnifiedAuthService';
import logger from '../utils/logger/LoggerService.js';

class PhoneAccessService {
  constructor() {
    this.currentUser = null;
    this.userBadges = [];
    this.phonePermissions = {};
  }

  /**
   * Initialize service with current user
   */
  async initialize() {
    try {
      const session = await supabaseService.getSession();
      if (!session?.user) {
        throw new Error('No authenticated user');
      }

      this.currentUser = session.user;

      // Load user badges from consolidated badges table (both valet_id and user_id)
      // Get valet profile to determine both IDs
      let valetId = this.currentUser.id;
      let authUserId = this.currentUser.id;

      const valetProfile = await supabaseService.query('valets', {
        filters: {
          $or: [
            { id: this.currentUser.id },
            { user_id: this.currentUser.id }
          ]
        }
      });

      if (valetProfile && valetProfile.length > 0) {
        valetId = valetProfile[0].id;
        authUserId = valetProfile[0].user_id;
      }

      const userBadges = await supabaseService.query('badges', {
        filters: {
          $or: [
            { valet_id: valetId },
            { user_id: authUserId }
          ],
          is_active: true
        }
      });

      // Convert badges to badge type array for compatibility
      this.userBadges = userBadges.map(badge => {
        const badges = [];

        // Add main badge type
        if (badge.badge_type) {
          badges.push(badge.badge_type);
        }

        // Add metadata badge types
        if (badge.metadata?.badge_type) {
          badges.push(badge.metadata.badge_type);
        }

        // Add special phone access for elevated badges
        if (badge.badge_type?.includes('council')) {
          badges.push('company_main_line_8446381283', 'phone_supervisor');
        }
        if (badge.badge_type?.includes('gseater')) {
          badges.push('company_main_line_8446381283');
        }
        if (badge.badge_type?.includes('real_rap') || badge.badge_type?.includes('realrap')) {
          badges.push('company_main_line_8446381283');
        }
        if (badge.badge_type?.includes('kot')) {
          badges.push('company_main_line_8446381283', 'phone_supervisor');
        }

        return badges;
      }).flat();

      await this.loadPhonePermissions();
    } catch (error) {
      logger.error('Error initializing PhoneAccessService:', error);
      throw error;
    }
  }

  /**
   * Load phone permissions based on badges
   */
  async loadPhonePermissions() {
    this.phonePermissions = {
      companyMainLine: this.hasCompanyMainLineAccess(),
      companySMS: this.hasCompanySMSAccess(),
      clientPhones: await this.getClientPhoneAccess(),
      outboundNumbers: await this.getOutboundNumbers(),
      isPhoneSupervisor: this.hasPhoneSupervisorAccess(),
      isCRMManager: this.hasCRMManagerAccess(),
    };
  }

  /**
   * Check if user has access to company main line
   */
  hasCompanyMainLineAccess() {
    return (
      this.userBadges.includes(PHONE_BADGES.COMPANY_MAIN_LINE) ||
      this.userBadges.includes(PHONE_BADGES.PHONE_SUPERVISOR)
    );
  }

  /**
   * Check if user has company SMS access
   */
  hasCompanySMSAccess() {
    return (
      this.userBadges.includes(PHONE_BADGES.COMPANY_SMS) ||
      this.userBadges.includes(PHONE_BADGES.SMS_AUTOMATION) ||
      this.userBadges.includes(PHONE_BADGES.PHONE_SUPERVISOR)
    );
  }

  /**
   * Check if user has phone supervisor access
   */
  hasPhoneSupervisorAccess() {
    return this.userBadges.includes(PHONE_BADGES.PHONE_SUPERVISOR);
  }

  /**
   * Check if user has CRM manager access
   */
  hasCRMManagerAccess() {
    return this.userBadges.includes(PHONE_BADGES.CRM_MANAGER);
  }

  /**
   * Get all client phone lines user has access to
   */
  async getClientPhoneAccess() {
    const clientAccess = [];

    // Extract client IDs from phone badges
    const phonePattern = /^phone_access_(.+)$/;
    const smsPattern = /^sms_access_(.+)$/;
    const vegasJackPattern = /^vegas_jack_(.+)$/;

    for (const badge of this.userBadges) {
      let match = badge.match(phonePattern);
      if (match) {
        const clientId = match[1];
        const client = await this.getClientPhoneInfo(clientId);
        if (client) {
          clientAccess.push({
            clientId,
            clientName: client.name,
            phoneAccess: true,
            smsAccess: this.userBadges.includes(`sms_access_${clientId}`),
            vegasJackAccess: this.userBadges.includes(`vegas_jack_${clientId}`),
            phoneNumber: client.phone_lines?.vegas_jack?.number,
            smsNumber: client.phone_lines?.sms?.number,
          });
        }
      }
    }

    return clientAccess;
  }

  /**
   * Get client phone information
   */
  async getClientPhoneInfo(clientId) {
    try {
      const client = await supabaseService.getById('clients', clientId);
      return client || null;
    } catch (error) {
      logger.error('Error fetching client phone info:', error);
      return null;
    }
  }

  /**
   * Get available outbound numbers for user
   */
  async getOutboundNumbers() {
    const numbers = [];

    // Add company main line if user has access
    if (this.hasCompanyMainLineAccess()) {
      numbers.push({
        number: COMPANY_NUMBERS.MAIN_LINE.number,
        displayName: COMPANY_NUMBERS.MAIN_LINE.display_name,
        type: 'company',
      });
    }

    // Add client-specific numbers
    const clientAccess = await this.getClientPhoneAccess();
    for (const client of clientAccess) {
      if (client.phoneNumber && client.vegasJackAccess) {
        numbers.push({
          number: client.phoneNumber,
          displayName: `${client.clientName} Line`,
          type: 'client',
          clientId: client.clientId,
        });
      }
    }

    return numbers;
  }

  /**
   * Log phone call for tracking and points
   */
  async logPhoneCall(callData) {
    try {
      const callRecord = {
        userId: this.currentUser.id,
        timestamp: new Date().toISOString(),
        duration: callData.duration,
        direction: callData.direction, // inbound/outbound
        number: callData.number,
        clientId: callData.clientId,
        fromNumber: callData.fromNumber,
        toNumber: callData.toNumber,
        status: callData.status, // answered, missed, voicemail
        notes: callData.notes,
        tags: callData.tags || [],
        quality: callData.quality, // rating if applicable
      };

      // Save to calls collection
      const created = await supabaseService.create('calls', callRecord);

      // Award points based on call
      await this.awardCallPoints(callRecord);

      // Update user stats
      await this.updateUserCallStats(callRecord);

      return created.id;
    } catch (error) {
      logger.error('Error logging phone call:', error);
      throw error;
    }
  }

  /**
   * Award points for phone calls
   */
  async awardCallPoints(callRecord) {
    let points = 0;

    if (callRecord.status === 'answered') {
      points += 10; // Base points for answering

      if (callRecord.duration > 60) {
        points += 5; // Bonus for longer calls
      }

      if (callRecord.quality >= 4) {
        points += 5; // Quality bonus
      }

      if (callRecord.tags.includes('resolved')) {
        points += 20; // Resolution bonus
      }
    }

    if (points > 0) {
      // Get current user data
      const userData = await supabaseService.getById('users', this.currentUser.id);

      // Update user points
      await supabaseService.update('users', this.currentUser.id, {
        phonePoints: (userData.phonePoints || 0) + points,
        totalCallPoints: (userData.totalCallPoints || 0) + points,
        lastCallActivity: new Date().toISOString(),
      });
    }
  }

  /**
   * Update user call statistics
   */
  async updateUserCallStats(callRecord) {
    const userData = await supabaseService.getById('users', this.currentUser.id);
    const currentStats = userData.callStats || {};

    const statsUpdate = {
      totalCalls: (currentStats.totalCalls || 0) + 1,
      lastCallDate: new Date().toISOString(),
      answeredCalls: currentStats.answeredCalls || 0,
      missedCalls: currentStats.missedCalls || 0,
      totalCallDuration: currentStats.totalCallDuration || 0,
      inboundCalls: currentStats.inboundCalls || 0,
      outboundCalls: currentStats.outboundCalls || 0,
    };

    if (callRecord.status === 'answered') {
      statsUpdate.answeredCalls += 1;
      statsUpdate.totalCallDuration += callRecord.duration || 0;
    } else if (callRecord.status === 'missed') {
      statsUpdate.missedCalls += 1;
    }

    if (callRecord.direction === 'inbound') {
      statsUpdate.inboundCalls += 1;
    } else {
      statsUpdate.outboundCalls += 1;
    }

    await supabaseService.update('users', this.currentUser.id, {
      callStats: statsUpdate,
    });
  }

  /**
   * Get user's call history
   */
  async getCallHistory(limit = 50) {
    try {
      const calls = await supabaseService.query('calls', {
        filters: {userId: this.currentUser.id},
        orderBy: {column: 'timestamp', ascending: false},
        limit,
      });

      return calls || [];
    } catch (error) {
      logger.error('Error fetching call history:', error);
      return [];
    }
  }

  /**
   * Get team call metrics (for supervisors)
   */
  async getTeamCallMetrics(dateRange) {
    if (!this.hasPhoneSupervisorAccess()) {
      throw new Error('Insufficient permissions');
    }

    try {
      const filters = {};

      if (dateRange?.start) {
        filters.timestamp = {gte: dateRange.start};
      }
      if (dateRange?.end) {
        filters.timestamp = {...(filters.timestamp || {}), lte: dateRange.end};
      }

      const calls = await supabaseService.query('calls', {filters});

      // Aggregate metrics
      const metrics = {
        totalCalls: calls.length,
        answeredCalls: 0,
        missedCalls: 0,
        avgDuration: 0,
        topPerformers: {},
        callsByHour: {},
        callsByClient: {},
      };

      let totalDuration = 0;

      calls.forEach(call => {
        if (call.status === 'answered') {
          metrics.answeredCalls++;
          totalDuration += call.duration || 0;
        } else if (call.status === 'missed') {
          metrics.missedCalls++;
        }

        // Track by user
        if (!metrics.topPerformers[call.userId]) {
          metrics.topPerformers[call.userId] = {calls: 0, duration: 0};
        }
        metrics.topPerformers[call.userId].calls++;
        metrics.topPerformers[call.userId].duration += call.duration || 0;

        // Track by hour
        const timestamp = new Date(call.timestamp);
        const hour = timestamp.getHours();
        if (hour !== undefined) {
          metrics.callsByHour[hour] = (metrics.callsByHour[hour] || 0) + 1;
        }

        // Track by client
        if (call.clientId) {
          metrics.callsByClient[call.clientId] =
            (metrics.callsByClient[call.clientId] || 0) + 1;
        }
      });

      metrics.avgDuration =
        metrics.answeredCalls > 0
          ? Math.round(totalDuration / metrics.answeredCalls)
          : 0;

      return metrics;
    } catch (error) {
      logger.error('Error fetching team metrics:', error);
      throw error;
    }
  }
}

export default new PhoneAccessService();
