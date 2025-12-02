// Phone (GSeat Line) Communication Service with Badge Hierarchy & Gamification
// ODV Badge Hierarchy: Council (admin) > KOT (manager) > Captain (supervisor) > ODV Phone User

import {supabase} from '../utils/supabase.js';
import {hasValetBadge} from './TicketService';
import logger from '../utils/logger/LoggerService.js';
import ValetProfileService from './ValetProfileService';

// Phone Access Badges
const ODV_PHONE_BADGE = 'odv-phone'; // ODV main line access (auto-granted to KOT/Council)
const PHONE_CAPTAIN_BADGE = 'phone-captain'; // Configurable - can escalate if assigned
const KOT_BADGE = 'kot-manager'; // Auto phone access + escalation handling
const COUNCIL_BADGE = 'council-member'; // Auto phone access + full control
const ARCHITECT_BADGE = 'architect'; // Architect - full system access
const ADMIN_ACCESS_BADGE = 'admin-access'; // Admin - full system access

// Auto-grant phone access (KOT/Council/Architect/Admin automatically get phone access)
const AUTO_PHONE_ACCESS_BADGES = [
  ADMIN_ACCESS_BADGE,
  ARCHITECT_BADGE,
  COUNCIL_BADGE,
  KOT_BADGE,
  ODV_PHONE_BADGE,
];

// ODV Badge Hierarchy for escalation permissions
const BADGE_HIERARCHY = {
  [COUNCIL_BADGE]: 4, // Admin - full access, handles all escalations
  [KOT_BADGE]: 3, // Manager - handles escalations from Captains
  [PHONE_CAPTAIN_BADGE]: 2, // Supervisor - can escalate to KOT
  [ODV_PHONE_BADGE]: 1, // Base phone access to ODV main line
};

const normalizeBadge = badge =>
  typeof badge === 'string' ? badge.trim().toLowerCase() : null;

const mapLineRecord = record => ({
  id: record.id,
  number: record.number,
  phoneNumber: record.number,
  twilioNumber: record.number,
  displayName: record.friendly_name || record.number,
  friendlyName: record.friendly_name,
  lineType: record.line_type,
  type: record.line_type,
  clientId: record.client_id,
  department: record.department,
  region: record.region,
  status: record.is_active ? 'active' : 'inactive',
  isActive: record.is_active,
  requiredBadges: record.required_badges || [],
  accessBadges: record.required_badges || [],
  metadata: record.metadata || {},
  createdAt: record.created_at ? new Date(record.created_at) : null,
  updatedAt: record.updated_at ? new Date(record.updated_at) : null,
});

const mapMessageRow = row => ({
  id: row.id,
  lineId: row.phone_line_id,
  from: row.from_number,
  to: row.to_number,
  body: row.body,
  direction: row.direction,
  status: row.status,
  createdAt: row.created_at ? new Date(row.created_at) : null,
  deliveredAt: row.delivered_at ? new Date(row.delivered_at) : null,
  twilioSid: row.twilio_message_sid,
  metadata: row.twilio_metadata || row.metadata || {},
});

const mapCallRow = row => ({
  id: row.id,
  lineId: row.phone_line_id,
  from: row.from_number,
  to: row.to_number,
  direction: row.direction,
  status: row.status,
  startTime: row.started_at ? new Date(row.started_at) : null,
  endTime: row.ended_at ? new Date(row.ended_at) : null,
  duration: typeof row.duration === 'number' ? row.duration : null,
  recordingUrl: row.recording_url || null,
  twilioSid: row.twilio_call_sid || null,
  metadata: row.twilio_metadata || row.ai_summary || {},
});

const getCurrentUser = async () => {
  const valet = await ValetProfileService.getCurrentValetProfile();
  if (!valet) {
    return null;
  }
  // Return in user format for compatibility
  return { id: valet.id, email: valet.email };
};

const getActiveBadgeSlugs = async userId => {
  const badges = new Set();

  if (!userId) {
    return badges;
  }

  try {
    // Get auth user ID from valet profile (userId might be valet ID or auth ID)
    let valetId = userId;
    let authUserId = userId;

    // Try to determine if userId is valet ID or auth user ID
    const { data: valetProfile } = await supabase
      .from('valets')
      .select('id, auth_user_id')
      .or(`id.eq.${userId},auth_user_id.eq.${userId}`)
      .single();

    if (valetProfile) {
      valetId = valetProfile.id;
      authUserId = valetProfile.auth_user_id;
    }

    // Use correct badge tables: badge_assignments + badge_definitions
    const {data: userBadges, error: badgeError} = await supabase
      .from('badge_assignments')
      .select(`
        id,
        badge_type,
        xp_earned,
        is_active,
        badge_definitions (
          badge_type,
          name,
          category,
          xp_value,
          metadata
        )
      `)
      .eq('valet_id', valetId)
      .eq('is_active', true);

    if (!badgeError && Array.isArray(userBadges)) {
      userBadges.forEach(record => {
        const badgeType = normalizeBadge(record?.badge_type);
        const badgeDefType = normalizeBadge(record?.badge_definitions?.badge_type);
        const badgeName = normalizeBadge(record?.badge_definitions?.name);
        const metaSlug = normalizeBadge(record?.badge_definitions?.metadata?.slug);
        const metaType = normalizeBadge(record?.badge_definitions?.metadata?.type);

        // Add all badge identifiers
        [badgeType, badgeDefType, badgeName, metaSlug, metaType].forEach(value => {
          if (value) {
            badges.add(value);
          }
        });

        // Add special phone access badges for elevated users
        if (badgeType) {
          if (badgeType.includes('council')) {
            badges.add('council-member');
            badges.add('odv-phone');
          }
          if (badgeType.includes('gseater')) {
            badges.add('odv-phone');
            badges.add('phone-captain');
          }
          if (badgeType.includes('real_rap') || badgeType.includes('realrap')) {
            badges.add('odv-phone');
          }
          if (badgeType.includes('kot')) {
            badges.add('kot-manager');
            badges.add('odv-phone');
          }
          if (badgeType.includes('admin') || badgeType.includes('architect')) {
            badges.add('admin-access');
            badges.add('architect');
            badges.add('odv-phone');
          }
        }

        // Check metadata for permissions (stored in badge_definitions)
        const metadata = record?.badge_definitions?.metadata;
        if (metadata?.permissions) {
          if (metadata.permissions.council?.is_council ||
              metadata.permissions.admin === true ||
              metadata.permissions.full_access === true) {
            badges.add('council-member');
            badges.add('odv-phone');
          }
        }
      });
    }

    logger.debug('📞 Phone badge check:', {
      userId,
      badgeCount: userBadges?.length || 0,
      phoneAccessBadges: Array.from(badges).filter(b =>
        b.includes('phone') || b.includes('council') || b.includes('kot') || b.includes('admin')
      )
    });

  } catch (error) {
    logger.error('Failed to load badges for phone access', error);
  }

  return badges;
};

class PhoneService {
  /**
   * Get user's highest badge level in the hierarchy
   * @returns {Promise<{level: number, badge: string} | null>}
   */
  async getUserBadgeLevel(userId = null) {
    try {
      const user = userId ? {id: userId} : await getCurrentUser();
      if (!user) return null;

      const userBadges = await getActiveBadgeSlugs(user.id);
      let highestLevel = 0;
      let highestBadge = null;

      // Check auto-access badges first (Council, KOT)
      for (const autoBadge of AUTO_PHONE_ACCESS_BADGES) {
        if (userBadges.has(autoBadge)) {
          const level = BADGE_HIERARCHY[autoBadge] || 4;
          if (level > highestLevel) {
            highestLevel = level;
            highestBadge = autoBadge;
          }
        }
      }

      // Check explicit phone badges (phone-captain, phone-user)
      for (const [badge, level] of Object.entries(BADGE_HIERARCHY)) {
        if (userBadges.has(badge) && level > highestLevel) {
          highestLevel = level;
          highestBadge = badge;
        }
      }

      return highestLevel > 0 ? {level: highestLevel, badge: highestBadge} : null;
    } catch (error) {
      logger.error('Error getting user badge level:', error);
      return null;
    }
  }

  async checkAccess(userId = null) {
    try {
      const user = userId ? {id: userId} : await getCurrentUser();
      if (!user) {
        console.log('❌ Phone access denied: Not authenticated');
        logger.warn('Phone access denied: Not authenticated');
        return false;
      }

      console.log('🔍 Checking phone access for user:', user.id);
      const userBadges = await getActiveBadgeSlugs(user.id);
      console.log('📛 User badges:', Array.from(userBadges));

      // Auto-grant for Council/KOT (no phone badge needed)
      for (const autoBadge of AUTO_PHONE_ACCESS_BADGES) {
        console.log(`🔎 Checking auto-access badge: ${autoBadge}, has: ${userBadges.has(autoBadge)}`);
        if (userBadges.has(autoBadge)) {
          console.log(`✅ Phone access auto-granted: ${autoBadge}`);
          logger.info(`Phone access auto-granted: ${autoBadge}`);
          return true;
        }
      }

      // Check explicit phone badges
      if (userBadges.has(ODV_PHONE_BADGE) || userBadges.has(PHONE_CAPTAIN_BADGE)) {
        console.log(`✅ Phone access granted: explicit phone badge`);
        logger.info(`Phone access granted: explicit phone badge`);
        return true;
      }

      console.log('❌ Phone access denied: No required badges found');
      logger.warn('Phone access denied: No required badges found');
      return false;
    } catch (error) {
      console.log('❌ Error checking phone system access:', error);
      logger.error('Error checking phone system access:', error);
      return false;
    }
  }

  /**
   * Check if user can handle escalations (KOT or Council)
   */
  async canHandleEscalations(userId = null) {
    const badgeLevel = await this.getUserBadgeLevel(userId);
    return badgeLevel && badgeLevel.level >= 3; // KOT or Council
  }

  /**
   * Check if user can escalate calls (Captain or higher)
   */
  async canEscalate(userId = null) {
    const badgeLevel = await this.getUserBadgeLevel(userId);
    return badgeLevel && badgeLevel.level >= 2; // Captain or higher
  }

  hasLineAccess(line, userBadgesSet) {
    const requiredBadges = Array.isArray(line.requiredBadges)
      ? line.requiredBadges
      : [];

    if (requiredBadges.length === 0) {
      return true;
    }

    return requiredBadges.some(badge =>
      userBadgesSet.has(normalizeBadge(badge)),
    );
  }

  async getPhoneLines() {
    const accessGranted = await this.checkAccess();
    if (!accessGranted) {
      throw new Error('Access denied: odv-phone badge required');
    }

    const user = await getCurrentUser();
    if (!user) {
      throw new Error('Not authenticated');
    }

    const userBadges = await getActiveBadgeSlugs(user.id);

    const {data, error} = await supabase
      .from('phone_lines')
      .select('*')
      .eq('is_active', true);

    if (error) {
      logger.error('Error fetching phone lines:', error);
      throw error;
    }

    const lines = (data || [])
      .map(mapLineRecord)
      .filter(line => this.hasLineAccess(line, userBadges));

    return lines;
  }

  async getRecentMessages(limit = 50) {
    const phoneLines = await this.getPhoneLines();
    const lineIds = phoneLines.map(line => line.id);

    if (lineIds.length === 0) {
      return [];
    }

    const {data, error} = await supabase
      .from('sms_messages')
      .select(
        'id, phone_line_id, from_number, to_number, body, direction, status, created_at, delivered_at, twilio_message_sid, twilio_metadata',
      )
      .in('phone_line_id', lineIds)
      .order('created_at', {ascending: false})
      .limit(limit);

    if (error) {
      logger.error('Error fetching recent messages:', error);
      throw error;
    }

    return (data || []).map(mapMessageRow);
  }

  async getRecentCalls(limit = 50) {
    const phoneLines = await this.getPhoneLines();
    const lineIds = phoneLines.map(line => line.id);

    if (lineIds.length === 0) {
      return [];
    }

    const {data, error} = await supabase
      .from('calls')
      .select(
        'id, phone_line_id, from_number, to_number, direction, status, started_at, ended_at, duration, recording_url, twilio_call_sid, twilio_metadata, ai_summary',
      )
      .in('phone_line_id', lineIds)
      .order('started_at', {ascending: false})
      .limit(limit);

    if (error) {
      logger.error('Error fetching recent calls:', error);
      throw error;
    }

    return (data || []).map(mapCallRow);
  }

  async sendSMS(to, lineId, body) {
    const accessGranted = await this.checkAccess();
    if (!accessGranted) {
      throw new Error('Access denied: odv-phone badge required');
    }

    const {data, error} = await supabase.functions.invoke('phone-send-sms', {
      body: {
        to,
        lineId,
        body,
      },
    });

    if (error) {
      logger.error('Error sending SMS via edge function:', error);
      throw new Error(error.message || 'Failed to send SMS');
    }

    if (!data?.message) {
      logger.warn('phone-send-sms returned no message payload');
      return null;
    }

    return mapMessageRow(data.message);
  }

  async initiateCall(to, lineId) {
    const accessGranted = await this.checkAccess();
    if (!accessGranted) {
      throw new Error('Access denied: odv-phone badge required');
    }

    const {data, error} = await supabase.functions.invoke(
      'phone-initiate-call',
      {
        body: {
          to,
          lineId,
        },
      },
    );

    if (error) {
      logger.error('Error initiating call via edge function:', error);
      throw new Error(error.message || 'Failed to initiate call');
    }

    if (!data?.call) {
      logger.warn('phone-initiate-call returned no call payload');
      return null;
    }

    return mapCallRow(data.call);
  }

  async getStats() {
    const phoneLines = await this.getPhoneLines();
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const [recentMessages, recentCalls] = await Promise.all([
      this.getRecentMessages(500),
      this.getRecentCalls(500),
    ]);

    const todayMessages = recentMessages.filter(message => {
      if (!message.createdAt) {
        return false;
      }
      return message.createdAt >= today;
    }).length;

    const todayCalls = recentCalls.filter(call => {
      if (!call.startTime) {
        return false;
      }
      return call.startTime >= today;
    }).length;

    return {
      totalLines: phoneLines.length,
      activeLines: phoneLines.filter(line => line.status === 'active').length,
      todayMessages,
      todayCalls,
    };
  }

  // ========== GAMIFICATION & LOGGING ==========

  /**
   * Log phone interaction and calculate XP
   */
  async logInteraction({
    interactionType,
    callId = null,
    smsId = null,
    phoneLineId = null,
    durationSeconds = null,
    customerPhone = null,
    outcome = null,
    notes = null,
    qualityScore = null,
    responseTimeSeconds = null,
  }) {
    try {
      const user = await getCurrentUser();
      if (!user) {
        logger.warn('Cannot log interaction: user not authenticated');
        return null;
      }

      // Calculate XP using database function
      const {data: xpData} = await supabase.rpc('calculate_phone_xp', {
        p_interaction_type: interactionType,
        p_duration_seconds: durationSeconds,
        p_quality_score: qualityScore,
        p_response_time_seconds: responseTimeSeconds,
      });

      const xpEarned = xpData || 0;

      // Insert interaction log
      const {data: log, error} = await supabase
        .from('phone_interaction_logs')
        .insert({
          user_id: user.id,
          interaction_type: interactionType,
          call_id: callId,
          sms_id: smsId,
          phone_line_id: phoneLineId,
          duration_seconds: durationSeconds,
          customer_phone: customerPhone,
          outcome: outcome,
          notes: notes,
          xp_earned: xpEarned,
          quality_score: qualityScore,
          response_time_seconds: responseTimeSeconds,
        })
        .select()
        .single();

      if (error) {
        logger.error('Error logging phone interaction:', error);
        return null;
      }

      logger.info(
        `Phone interaction logged: ${interactionType} (+${xpEarned} XP)`,
      );

      // Update leaderboard stats asynchronously (don't await)
      this.updateLeaderboardStats(user.id).catch(err =>
        logger.error('Error updating leaderboard:', err),
      );

      return {log, xpEarned};
    } catch (error) {
      logger.error('Error in logInteraction:', error);
      return null;
    }
  }

  /**
   * Escalate call to KOT or Council
   */
  async escalateCall(callId, escalationReason, transferType = 'to_kot') {
    try {
      const user = await getCurrentUser();
      if (!user) throw new Error('Not authenticated');

      // Check if user can escalate
      const canEscalate = await this.canEscalate();
      if (!canEscalate) {
        throw new Error('Access denied: Captain badge or higher required to escalate');
      }

      // Get available KOT/Council members
      const targetUsers = await this.getEscalationTargets(transferType);
      if (targetUsers.length === 0) {
        throw new Error(`No ${transferType === 'to_kot' ? 'KOT' : 'Council'} members available`);
      }

      // For now, assign to first available (could be round-robin or based on load)
      const escalatedToUserId = targetUsers[0].id;

      // Update call record
      const {data: call, error} = await supabase
        .from('calls')
        .update({
          escalated_to_user_id: escalatedToUserId,
          escalation_reason: escalationReason,
          escalated_at: new Date().toISOString(),
        })
        .eq('id', callId)
        .select()
        .single();

      if (error) {
        logger.error('Error escalating call:', error);
        throw error;
      }

      // Log escalation interaction
      await this.logInteraction({
        interactionType: 'escalation',
        callId: callId,
        notes: escalationReason,
      });

      logger.info(
        `Call ${callId} escalated to ${escalatedToUserId} (${transferType})`,
      );

      return {call, escalatedTo: targetUsers[0]};
    } catch (error) {
      logger.error('Error in escalateCall:', error);
      throw error;
    }
  }

  /**
   * Transfer call to specific user
   */
  async transferCall(callId, targetUserId, reason = null) {
    try {
      const user = await getCurrentUser();
      if (!user) throw new Error('Not authenticated');

      // Update call record
      const {data: call, error} = await supabase
        .from('calls')
        .update({
          escalated_to_user_id: targetUserId,
          escalation_reason: reason || 'Transferred to specific user',
          escalated_at: new Date().toISOString(),
        })
        .eq('id', callId)
        .select()
        .single();

      if (error) {
        logger.error('Error transferring call:', error);
        throw error;
      }

      // Log transfer interaction
      await this.logInteraction({
        interactionType: 'transfer',
        callId: callId,
        notes: reason,
      });

      logger.info(`Call ${callId} transferred to ${targetUserId}`);

      return call;
    } catch (error) {
      logger.error('Error in transferCall:', error);
      throw error;
    }
  }

  /**
   * Get available escalation targets (KOT or Council)
   */
  async getEscalationTargets(transferType = 'to_kot') {
    try {
      const requiredBadge = transferType === 'to_council'
        ? COUNCIL_BADGE
        : KOT_BADGE;

      const {data, error} = await supabase
        .from('badge_assignments')
        .select(`
          valet_id,
          badge_type,
          valets (
            id,
            email,
            first_name,
            last_name,
            user_id
          )
        `)
        .eq('badge_type', requiredBadge)
        .eq('is_active', true);

      if (error) {
        logger.error('Error fetching escalation targets:', error);
        return [];
      }

      const targets = (data || []).map(record => ({
        id: record.valet_id,
        email: record.valets?.email,
        name: `${record.valets?.first_name || ''} ${record.valets?.last_name || ''}`.trim() || 'Unknown',
        badge: requiredBadge,
      }));

      logger.info(`Found ${targets.length} ${requiredBadge} members for escalation`);
      return targets;
    } catch (error) {
      logger.error('Error in getEscalationTargets:', error);
      return [];
    }
  }

  /**
   * Update leaderboard stats for user
   */
  async updateLeaderboardStats(userId) {
    try {
      const periods = ['daily', 'weekly', 'monthly', 'all_time'];
      const now = new Date();

      for (const period of periods) {
        let periodStart;
        if (period === 'daily') {
          periodStart = new Date(now);
          periodStart.setHours(0, 0, 0, 0);
        } else if (period === 'weekly') {
          periodStart = new Date(now);
          periodStart.setDate(now.getDate() - now.getDay());
          periodStart.setHours(0, 0, 0, 0);
        } else if (period === 'monthly') {
          periodStart = new Date(now.getFullYear(), now.getMonth(), 1);
        } else {
          periodStart = new Date('2000-01-01');
        }

        // Get aggregated stats from logs
        const {data: stats} = await supabase
          .from('phone_interaction_logs')
          .select('*')
          .eq('user_id', userId)
          .gte('created_at', periodStart.toISOString());

        if (!stats) continue;

        const calls_answered = stats.filter(s => s.interaction_type === 'call_answered').length;
        const calls_made = stats.filter(s => s.interaction_type === 'call_made').length;
        const sms_sent = stats.filter(s => s.interaction_type === 'sms_sent').length;
        const escalations_handled = stats.filter(s => s.interaction_type === 'escalation').length;

        const total_xp_earned = stats.reduce((sum, s) => sum + (s.xp_earned || 0), 0);
        const avg_response_time = stats
          .filter(s => s.response_time_seconds)
          .reduce((sum, s, i, arr) => sum + s.response_time_seconds / arr.length, 0);
        const avg_quality_score = stats
          .filter(s => s.quality_score)
          .reduce((sum, s, i, arr) => sum + s.quality_score / arr.length, 0);

        // Upsert leaderboard stats
        await supabase
          .from('phone_leaderboard_stats')
          .upsert({
            user_id: userId,
            period: period,
            period_start: periodStart.toISOString(),
            calls_answered,
            calls_made,
            sms_sent,
            escalations_handled,
            total_xp_earned,
            avg_response_time_seconds: avg_response_time || null,
            avg_quality_score: avg_quality_score || null,
            updated_at: new Date().toISOString(),
          }, {
            onConflict: 'user_id,period,period_start',
          });
      }

      logger.info(`Leaderboard stats updated for user ${userId}`);
    } catch (error) {
      logger.error('Error updating leaderboard stats:', error);
    }
  }

  /**
   * Get leaderboard rankings
   */
  async getLeaderboard(period = 'weekly', limit = 50) {
    try {
      const now = new Date();
      let periodStart;

      if (period === 'daily') {
        periodStart = new Date(now);
        periodStart.setHours(0, 0, 0, 0);
      } else if (period === 'weekly') {
        periodStart = new Date(now);
        periodStart.setDate(now.getDate() - now.getDay());
        periodStart.setHours(0, 0, 0, 0);
      } else if (period === 'monthly') {
        periodStart = new Date(now.getFullYear(), now.getMonth(), 1);
      } else {
        periodStart = new Date('2000-01-01');
      }

      const {data, error} = await supabase
        .from('phone_leaderboard_stats')
        .select('*, users:user_id(email, raw_user_meta_data)')
        .eq('period', period)
        .eq('period_start', periodStart.toISOString())
        .order('total_xp_earned', {ascending: false})
        .limit(limit);

      if (error) {
        logger.error('Error fetching leaderboard:', error);
        return [];
      }

      return (data || []).map((entry, index) => ({
        rank: index + 1,
        userId: entry.user_id,
        email: entry.users?.email,
        name: entry.users?.raw_user_meta_data?.full_name || 'Unknown',
        callsAnswered: entry.calls_answered,
        callsMade: entry.calls_made,
        smsSent: entry.sms_sent,
        escalationsHandled: entry.escalations_handled,
        totalXp: entry.total_xp_earned,
        avgResponseTime: entry.avg_response_time_seconds,
        avgQualityScore: entry.avg_quality_score,
      }));
    } catch (error) {
      logger.error('Error in getLeaderboard:', error);
      return [];
    }
  }
}

export default new PhoneService();
