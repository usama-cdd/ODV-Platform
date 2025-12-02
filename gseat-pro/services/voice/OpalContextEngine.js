/**
 * Opal Context Engine
 * Predicts available tools and suggests actions based on screen, recent activity, and user permissions
 *
 * Makes Opal context-aware:
 * - Screen-based tool suggestions (TicketList screen → park, deliver, view)
 * - Recent action patterns (just parked → likely to park another)
 * - Badge-based filtering (only show tools user has permission for)
 * - Time-based suggestions (end of day → check out)
 */

import logger from '../../utils/logger/LoggerService.js';
import LifecycleEngine from './LifecycleEngine.js';

class OpalContextEngine {
  constructor() {
    // Tool definitions with required badges and context hints
    this.tools = {
      // Ticket Operations
      park_vehicle: {
        name: 'Park Vehicle',
        category: 'ticket',
        requiredBadges: ['valet', 'valet_attendant'],
        keywords: ['park', 'parking', 'parked', 'vehicle', 'car'],
        screens: ['TicketList', 'GseaterScreen', 'Home'],
        recentActions: ['create_ticket', 'park_vehicle'], // Suggest after these
        timeRelevance: 'always',
        confidence: 90
      },

      deliver_vehicle: {
        name: 'Deliver Vehicle',
        category: 'ticket',
        requiredBadges: ['valet', 'valet_attendant'],
        keywords: ['deliver', 'retrieve', 'bring', 'get', 'hand', 'vehicle', 'car'],
        screens: ['TicketList', 'GseaterScreen', 'TicketDetail'],
        recentActions: ['mark_ready', 'request_vehicle'],
        timeRelevance: 'always',
        confidence: 90
      },

      request_vehicle: {
        name: 'Request Vehicle',
        category: 'ticket',
        requiredBadges: ['valet', 'valet_attendant', 'front_desk'],
        keywords: ['request', 'need', 'want', 'customer wants', 'guest wants'],
        screens: ['TicketList', 'GseaterScreen', 'TicketDetail'],
        recentActions: ['park_vehicle'],
        timeRelevance: 'always',
        confidence: 85
      },

      mark_ready: {
        name: 'Mark Vehicle Ready',
        category: 'ticket',
        requiredBadges: ['valet', 'valet_attendant'],
        keywords: ['ready', 'front', 'here', 'arrived'],
        screens: ['TicketList', 'GseaterScreen', 'TicketDetail'],
        recentActions: ['request_vehicle'],
        timeRelevance: 'always',
        confidence: 85
      },

      view_tickets: {
        name: 'View Tickets',
        category: 'navigation',
        requiredBadges: ['valet', 'valet_attendant', 'manager', 'front_desk'],
        keywords: ['show', 'view', 'list', 'tickets', 'active'],
        screens: ['Home', 'GseaterScreen'],
        recentActions: [],
        timeRelevance: 'always',
        confidence: 95
      },

      create_ticket: {
        name: 'Create Ticket',
        category: 'ticket',
        requiredBadges: ['valet', 'valet_attendant', 'front_desk'],
        keywords: ['new', 'create', 'add', 'ticket'],
        screens: ['TicketList', 'GseaterScreen', 'Home'],
        recentActions: [],
        timeRelevance: 'always',
        confidence: 80
      },

      // Assignment Operations
      check_in: {
        name: 'Check In',
        category: 'assignment',
        requiredBadges: ['valet', 'valet_attendant'],
        keywords: ['check in', 'start', 'begin', 'arrive'],
        screens: ['Home', 'AssignmentScreen'],
        recentActions: [],
        timeRelevance: 'morning', // 6am-10am
        confidence: 90
      },

      check_out: {
        name: 'Check Out',
        category: 'assignment',
        requiredBadges: ['valet', 'valet_attendant'],
        keywords: ['check out', 'end', 'finish', 'done', 'leave'],
        screens: ['Home', 'AssignmentScreen', 'TicketList'],
        recentActions: ['park_vehicle', 'deliver_vehicle'],
        timeRelevance: 'evening', // 5pm-8pm
        confidence: 90
      },

      take_break: {
        name: 'Take Break',
        category: 'shift',
        requiredBadges: ['valet', 'valet_attendant'],
        keywords: ['break', 'rest', 'pause'],
        screens: ['Home', 'Profile'],
        recentActions: [],
        timeRelevance: 'midday', // 12pm-2pm
        confidence: 70
      },

      // Tips & Earnings
      record_tip: {
        name: 'Record Tip',
        category: 'earnings',
        requiredBadges: ['valet', 'valet_attendant'],
        keywords: ['tip', 'tips', 'record', 'log', 'add', 'cash'],
        screens: ['TicketList', 'TicketDetail', 'GseaterScreen', 'Profile'],
        recentActions: ['deliver_vehicle', 'complete_ticket'],
        timeRelevance: 'always',
        confidence: 85
      },

      view_earnings: {
        name: 'View Earnings',
        category: 'earnings',
        requiredBadges: ['valet', 'valet_attendant'],
        keywords: ['earnings', 'money', 'pay', 'tips', 'how much'],
        screens: ['Profile', 'Home'],
        recentActions: ['record_tip', 'check_out'],
        timeRelevance: 'evening',
        confidence: 75
      },

      // Equipment
      request_equipment: {
        name: 'Request Equipment',
        category: 'equipment',
        requiredBadges: ['valet', 'valet_attendant', 'manager'],
        keywords: ['equipment', 'need', 'request', 'cone', 'sign', 'vest'],
        screens: ['Home', 'EquipmentScreen'],
        recentActions: [],
        timeRelevance: 'always',
        confidence: 70
      },

      // Navigation
      go_home: {
        name: 'Go Home',
        category: 'navigation',
        requiredBadges: ['valet', 'valet_attendant', 'manager', 'front_desk'],
        keywords: ['home', 'main', 'dashboard'],
        screens: ['*'],
        recentActions: [],
        timeRelevance: 'always',
        confidence: 95
      },

      view_profile: {
        name: 'View Profile',
        category: 'navigation',
        requiredBadges: ['valet', 'valet_attendant', 'manager', 'front_desk'],
        keywords: ['profile', 'settings', 'account', 'me'],
        screens: ['*'],
        recentActions: [],
        timeRelevance: 'always',
        confidence: 90
      }
    };

    // Recent action history (circular buffer, max 10)
    this.recentActions = [];
    this.maxRecentActions = 10;
  }

  /**
   * Get context-aware tool suggestions
   * @param {Object} context - Current context
   * @param {string} context.currentScreen - Current screen name
   * @param {Array<string>} context.userBadges - User's badges
   * @param {Object} context.currentTicket - Current ticket (if on ticket detail screen)
   * @param {Object} context.currentAssignment - Current assignment
   * @param {number} context.timeOfDay - Hour (0-23)
   * @param {string} context.transcription - Voice transcription (optional)
   * @returns {Array<Object>} - Suggested tools with confidence scores
   */
  getSuggestedTools(context = {}) {
    const {
      currentScreen = 'Home',
      userBadges = [],
      currentTicket = null,
      currentAssignment = null,
      timeOfDay = new Date().getHours(),
      transcription = ''
    } = context;

    logger.debug('🧠 OpalContextEngine analyzing context:', {
      screen: currentScreen,
      badges: userBadges.length,
      hasTicket: !!currentTicket,
      hasAssignment: !!currentAssignment,
      hour: timeOfDay
    });

    const suggestions = [];

    // Filter tools by badges first
    const availableTools = Object.entries(this.tools).filter(([toolId, tool]) => {
      return this.hasRequiredBadges(tool.requiredBadges, userBadges);
    });

    // Score each available tool
    for (const [toolId, tool] of availableTools) {
      let score = tool.confidence;

      // Boost: Screen relevance
      if (tool.screens.includes('*') || tool.screens.includes(currentScreen)) {
        score += 10;
      }

      // Boost: Recent action patterns
      if (this.matchesRecentActions(tool.recentActions)) {
        score += 15;
      }

      // Boost: Time relevance
      const timeBoost = this.getTimeRelevanceBoost(tool.timeRelevance, timeOfDay);
      score += timeBoost;

      // Boost: Keyword match in transcription
      if (transcription && this.matchesKeywords(tool.keywords, transcription)) {
        score += 20;
      }

      // Boost: Lifecycle validity (if applicable)
      if (tool.category === 'ticket' && currentTicket) {
        const lifecycleBoost = this.getLifecycleBoost(toolId, currentTicket.status);
        score += lifecycleBoost;
      }

      // Penalty: Irrelevant screen
      if (!tool.screens.includes('*') && !tool.screens.includes(currentScreen)) {
        score -= 20;
      }

      // Only include if score is above threshold
      if (score >= 50) {
        suggestions.push({
          toolId,
          name: tool.name,
          category: tool.category,
          confidence: Math.min(score, 100),
          reason: this.getReasonForSuggestion(tool, currentScreen, timeOfDay, transcription)
        });
      }
    }

    // Sort by confidence (highest first)
    suggestions.sort((a, b) => b.confidence - a.confidence);

    logger.debug(`🎯 OpalContextEngine suggestions: ${suggestions.length} tools (top: ${suggestions[0]?.name || 'none'})`);

    return suggestions.slice(0, 5); // Return top 5
  }

  /**
   * Record an action for pattern learning
   */
  recordAction(actionId) {
    this.recentActions.push({
      actionId,
      timestamp: Date.now()
    });

    // Keep only recent actions (circular buffer)
    if (this.recentActions.length > this.maxRecentActions) {
      this.recentActions.shift();
    }

    logger.debug(`📝 Recorded action: ${actionId} (recent: ${this.recentActions.length})`);
  }

  /**
   * Check if user has required badges
   */
  hasRequiredBadges(requiredBadges, userBadges) {
    if (!requiredBadges || requiredBadges.length === 0) return true;

    return requiredBadges.some(required =>
      userBadges.some(badge =>
        badge.badge_name?.toLowerCase() === required.toLowerCase()
      )
    );
  }

  /**
   * Check if recent actions match tool's pattern
   */
  matchesRecentActions(toolRecentActions) {
    if (!toolRecentActions || toolRecentActions.length === 0) return false;

    const recentActionIds = this.recentActions
      .slice(-3) // Last 3 actions
      .map(a => a.actionId);

    return toolRecentActions.some(actionId => recentActionIds.includes(actionId));
  }

  /**
   * Get time-based relevance boost
   */
  getTimeRelevanceBoost(timeRelevance, hour) {
    switch (timeRelevance) {
      case 'morning': // 6am-10am
        return (hour >= 6 && hour <= 10) ? 15 : 0;

      case 'midday': // 12pm-2pm
        return (hour >= 12 && hour <= 14) ? 15 : 0;

      case 'evening': // 5pm-8pm
        return (hour >= 17 && hour <= 20) ? 15 : 0;

      case 'always':
      default:
        return 0;
    }
  }

  /**
   * Check if transcription matches tool keywords
   */
  matchesKeywords(keywords, transcription) {
    const lowerTranscription = transcription.toLowerCase();
    return keywords.some(keyword =>
      lowerTranscription.includes(keyword.toLowerCase())
    );
  }

  /**
   * Get lifecycle-based confidence boost
   */
  getLifecycleBoost(toolId, currentTicketStatus) {
    if (!currentTicketStatus) return 0;

    // Map tool to lifecycle action
    const lifecycleActionMap = {
      park_vehicle: 'park_vehicle',
      deliver_vehicle: 'deliver_vehicle',
      request_vehicle: 'request_vehicle',
      mark_ready: 'mark_ready'
    };

    const action = lifecycleActionMap[toolId];
    if (!action) return 0;

    // Check if action is valid from current state
    const validation = LifecycleEngine.validateAction(
      'ticket',
      currentTicketStatus,
      action
    );

    return validation.valid ? 15 : -30; // Boost valid, heavily penalize invalid
  }

  /**
   * Generate human-readable reason for suggestion
   */
  getReasonForSuggestion(tool, currentScreen, timeOfDay, transcription) {
    const reasons = [];

    if (tool.screens.includes(currentScreen)) {
      reasons.push(`relevant to ${currentScreen}`);
    }

    if (this.matchesRecentActions(tool.recentActions)) {
      reasons.push('follows recent pattern');
    }

    const timeBoost = this.getTimeRelevanceBoost(tool.timeRelevance, timeOfDay);
    if (timeBoost > 0) {
      reasons.push('time-appropriate');
    }

    if (transcription && this.matchesKeywords(tool.keywords, transcription)) {
      reasons.push('matches voice command');
    }

    return reasons.join(', ') || 'available tool';
  }

  /**
   * Get proactive suggestion (when user hasn't said anything)
   */
  getProactiveSuggestion(context = {}) {
    const suggestions = this.getSuggestedTools(context);

    // Return highest confidence suggestion that makes sense proactively
    const proactiveSuggestion = suggestions.find(s => s.confidence >= 75);

    if (proactiveSuggestion) {
      logger.debug(`💡 Proactive suggestion: ${proactiveSuggestion.name} (${proactiveSuggestion.confidence}% confidence)`);
    }

    return proactiveSuggestion;
  }

  /**
   * Clear recent action history (e.g., on logout)
   */
  clearHistory() {
    this.recentActions = [];
    logger.debug('🗑️ Cleared action history');
  }
}

// Export singleton instance
export default new OpalContextEngine();
