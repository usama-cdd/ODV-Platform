/**
 * ODV Intelligence Service
 * Natural language processing and intelligent task execution for voice and text commands
 * NOW USES UNIFIED AI BRAIN - Connects to Ollama/Mistral with pattern matching fallback
 */

import {supabase} from '../utils/supabase';
import {auth} from './auth/authAdapter';
import UnifiedAIBrainService from './UnifiedAIBrainService';
import VoiceCommandPermissionService from './voice/VoiceCommandPermissionService.js';
import BadgeAuthService from '../src/services/BadgeAuthService.js';
import logger from '../utils/logger/LoggerService.js';

class ODVIntelligenceService {
  constructor() {
    this.conversationHistory = [];
    this.activeSession = null;
  }

  /**
   * Process natural language input and return appropriate response/action
   * NOW USES UNIFIED AI BRAIN FIRST, THEN FALLBACK TO PATTERNS
   *
   * @param {string} input - User input text
   * @param {Object} context - Additional context (lot, interface, etc.)
   * @param {Object} userContext - User context from UserProvider (badges, permissions, etc.)
   */
  async processNaturalLanguage(input, context = {}, userContext = null) {
    try {
      logger.debug(
        '🧠 ODV Intelligence: Processing input with Unified AI Brain:',
        input,
      );

      // 1. Validate user context - if not provided, load it (fallback for backward compatibility)
      const effectiveUserContext = userContext || await this.loadUserContext();

      if (!effectiveUserContext || !effectiveUserContext.authenticated) {
        logger.warn('⚠️ No authenticated user context available');
        return {
          success: false,
          message: 'Please log in to use voice commands.',
          requiresAuth: true,
        };
      }

      // 2. Prepare enriched context for AI Brain
      const enrichedContext = {
        ...context,
        userId: effectiveUserContext.userId,
        user: {firebaseUser: {uid: effectiveUserContext.userId}},
        userRole: effectiveUserContext.role,
        userBadges: effectiveUserContext.badges,
        platform: 'gseat-pro',
        interface: context.interface || 'text',
        conversationHistory: this.conversationHistory.slice(-6), // Last 3 exchanges
        assignments: effectiveUserContext.assignments || [],
        tickets: effectiveUserContext.tickets || [],
        permissions: effectiveUserContext.permissions || {},
      };

      // 3. Try Unified AI Brain FIRST (Ollama/Mistral)
      logger.debug('🤖 Trying Unified AI Brain (Ollama/Mistral)...');
      const brainResponse =
        await UnifiedAIBrainService.processIntelligentRequest(
          input,
          enrichedContext,
        );

      if (brainResponse.success && brainResponse.confidence > 0.7) {
        logger.debug('✅ Unified AI Brain succeeded:', brainResponse.source);

        // Format for voice if needed
        if (context.interface === 'voice') {
          brainResponse.voiceResponse = this.formatForVoice(
            brainResponse.response,
          );
        }

        // Add ODV-specific properties for compatibility
        brainResponse.message = brainResponse.response;
        brainResponse.intent = 'intelligent_response';
        brainResponse.analysis = {
          primaryIntent: 'intelligent_response',
          confidence: brainResponse.confidence,
          source: brainResponse.source,
          model: brainResponse.model,
        };

        // Log for learning
        this.conversationHistory.push({
          input,
          response: brainResponse,
          source: 'unified_brain',
          timestamp: new Date(),
        });

        return brainResponse;
      }

      // 4. FALLBACK: Use existing pattern matching for reliability
      logger.debug(
        '🔄 AI Brain failed or low confidence, using pattern fallback...',
      );

      // For testing voice system (quick pattern for reliability)
      if (
        input.toLowerCase().includes('test') ||
        input.toLowerCase().includes('hello')
      ) {
        return {
          success: true,
          message: 'Voice system is working! I can hear you.',
          voiceResponse: 'Hello! The voice system is working perfectly.',
          analysis: {
            primaryIntent: 'greeting',
            confidence: 1.0,
            source: 'pattern_fallback',
          },
          intent: 'greeting',
        };
      }

      // Use existing pattern-based analysis and routing
      const analysis = await this.analyzeInput(input);

      // CHECK BADGE-BASED PERMISSIONS before executing command
      const commandIntent = this.mapIntentToCommand(analysis.primaryIntent);
      if (commandIntent) {
        const permissionCheck = await VoiceCommandPermissionService.canExecuteCommand(
          effectiveUserContext.userId,
          commandIntent,
          context
        );

        if (!permissionCheck.allowed) {
          logger.warn('🚫 Permission denied:', {
            userId: effectiveUserContext.userId,
            tier: permissionCheck.tier,
            command: commandIntent,
            reason: permissionCheck.reason
          });

          return {
            success: false,
            message: permissionCheck.reason,
            voiceResponse: permissionCheck.reason,
            permissionDenied: true,
            tier: permissionCheck.tier,
            analysis: {
              primaryIntent: analysis.primaryIntent,
              confidence: analysis.confidence,
              source: 'permission_denied'
            }
          };
        }

        logger.debug('✅ Permission granted:', {
          userId: effectiveUserContext.userId,
          tier: permissionCheck.tier,
          command: commandIntent
        });
      }

      const response = await this.routeToHandler(analysis, context, effectiveUserContext);

      // Format response for voice if needed
      if (context.interface === 'voice') {
        response.voiceResponse = this.formatForVoice(response.message);
      }

      // Include analysis data in response
      response.analysis = {...analysis, source: 'pattern_fallback'};
      response.intent = analysis.primaryIntent;
      response.confidence = analysis.confidence;

      // Log for learning
      this.conversationHistory.push({
        input,
        analysis,
        response,
        source: 'pattern_fallback',
        timestamp: new Date(),
      });

      return response;
    } catch (error) {
      logger.error('❌ ODV Intelligence Error:', error);
      return {
        success: false,
        message:
          "I'm having trouble understanding that request. Could you try rephrasing?",
        voiceResponse: "Sorry, I didn't catch that. Please try again.",
        error: error.message,
        source: 'error_fallback',
      };
    }
  }

  /**
   * Load comprehensive user context
   *
   * NOTE: This is now a FALLBACK/UTILITY function for backward compatibility.
   *
   * PREFERRED APPROACH:
   * - Use UserContext from UserProvider (gseat-pro/contexts/UserContext.jsx)
   * - Pass userContext from React components to processNaturalLanguage()
   * - This enables real-time badge/permission updates via Supabase Realtime
   *
   * This method is kept for:
   * - Legacy code that doesn't have access to UserProvider
   * - One-time utility loads
   * - Testing/debugging
   */
  async loadUserContext() {
    const currentUser = auth.currentUser;
    if (!currentUser) {
      logger.warn('ODV Intelligence: No current user found');
      return {authenticated: false};
    }

    logger.debug(
      'ODV Intelligence: Loading context for user:',
      currentUser.uid,
    );

    try {
      // Get valet profile from Supabase
      const {data: valetData, error: valetError} = await supabase
        .from('valets')
        .select('*')
        .eq('auth_user_id', currentUser.uid)
        .single();

      if (valetError) {
        logger.error('Error fetching valet profile:', valetError);
      }

      // If no valet found, return minimal context
      if (!valetData) {
        logger.warn('No valet profile found for user:', currentUser.uid);
        return {
          authenticated: true,
          userId: currentUser.uid,
          valetId: null,
          name: currentUser.email,
          role: 'valet',
          badges: [],
          assignments: [],
          tickets: [],
          powerScore: 0,
          ratings: {},
          currentLocation: null,
          permissions: this.calculatePermissions([], 'valet'),
        };
      }

      // Get user badges from Supabase (production table: badge_assignments)
      const {data: badgeAssignments, error: badgesError} = await supabase
        .from('badge_assignments')
        .select('*, badge_definitions(*)')
        .eq('valet_id', valetData.id);

      if (badgesError) {
        logger.error('Error fetching badges:', badgesError);
      }

      const badges = badgeAssignments?.map(ba => ba.badge_definitions) || [];

      // Get current assignments
      const {data: assignments, error: assignmentsError} = await supabase
        .from('assignments')
        .select('*')
        .eq('valet_id', valetData.id)
        .in('status', ['pending', 'active'])
        .limit(5);

      if (assignmentsError) {
        logger.error('Error fetching assignments:', assignmentsError);
      }

      // Get active tickets (tickets don't have valet_id, they track actions separately)
      // Query by parked_by or ticketed_by
      const {data: tickets, error: ticketsError} = await supabase
        .from('tickets')
        .select('*')
        .or(`parked_by.eq.${valetData.id},ticketed_by.eq.${valetData.id},retrieving_by.eq.${valetData.id}`)
        .in('status', ['parked', 'retrieving'])
        .limit(5);

      if (ticketsError) {
        logger.error('Error fetching tickets:', ticketsError);
      }

      return {
        authenticated: true,
        userId: currentUser.uid,
        valetId: valetData.id,
        name: valetData.name || currentUser.email,
        role: 'valet',
        badges: badges || [],
        assignments: assignments || [],
        tickets: tickets || [],
        powerScore: valetData.power_score || 0,
        ratings: valetData.ratings || {},
        currentLocation: valetData.last_known_location,
        permissions: this.calculatePermissions(badges || [], 'valet'),
      };
    } catch (error) {
      logger.error('Error loading user context:', error);
      return {
        authenticated: true,
        userId: currentUser.uid,
        error: 'Failed to load complete context',
      };
    }
  }

  /**
   * Calculate what user can do based on badges and role
   * NOW WITH VOICE COMMAND TIERS
   */
  calculatePermissions(badges, role) {
    const permissions = {
      // Basic permissions (all users)
      canViewSchedule: true,
      canViewPayouts: true,
      canViewRatings: true,
      canAccessLeaderboard: true,

      // Badge-based permissions
      // Fix: Check badge.name instead of treating badge as string
      canManageTickets: badges.some(b => b?.name?.includes('valet')),
      canAccessPhoneSystem: badges.some(
        b => b?.name?.includes('vegas_jack') || b?.name?.includes('phone_access'),
      ),
      canViewClientData: badges.some(
        b => b?.name?.includes('client_manager') || b?.name?.includes('roster'),
      ),
      canAccessReports: badges.some(
        b => b?.name?.includes('reporting') || role === 'manager',
      ),
      canManageAssignments: badges.some(
        b => b?.name?.includes('dispatcher') || role === 'manager',
      ),

      // Role flags
      isKOT: badges.some(b => b?.name?.includes('kot')) || role === 'kot',
      isSupervisor: role === 'supervisor' || role === 'manager',
      isAdmin: role === 'admin' || role === 'architect',

      // VOICE COMMAND TIERS
      voiceCommandTier: this.calculateVoiceCommandTier(badges, role),

      // Specific command permissions
      canExecuteInstantPayouts: role === 'admin' || role === 'architect',
      canCreateBonus:
        role === 'admin' || role === 'architect' || role === 'manager',
      canOrderMerch:
        badges.some(b => b?.name?.includes('merch_access')) || role !== 'valet',
      canDropAssignments: true, // All can drop their own
      canGrabAssignments: true, // All can grab available
      canTradeAssignments: badges.some(b => b?.name?.includes('trade_certified')),
      canFileIncidents: true, // All can file incidents
      canSendEmergencyAlerts:
        badges.some(b => b?.name?.includes('emergency_certified')) || role !== 'valet',
      canAccessFinancialCommands:
        role === 'admin' || role === 'architect' || role === 'manager',
      canManageOthersAssignments:
        role === 'kot' || role === 'manager' || role === 'admin',
    };

    return permissions;
  }

  /**
   * Calculate voice command tier based on role and badges
   * Logic (Basic) -> Voice (Advanced) -> Opal (Full Intelligence)
   */
  calculateVoiceCommandTier(badges, role) {
    // Admin/Architect gets highest tier
    if (role === 'admin' || role === 'architect') {
      return 'opal'; // Full AI intelligence + all commands
    }

    // KOT/Manager gets voice tier
    if (role === 'kot' || role === 'manager' || role === 'supervisor') {
      return 'voice'; // Advanced commands + operational intelligence
    }

    // Special badge overrides
    // Fix: Check badge.name instead of treating badge as string
    if (badges.some(b => b?.name?.includes('opal_certified'))) {
      return 'opal';
    }

    if (badges.some(b => b?.name?.includes('voice_certified'))) {
      return 'voice';
    }

    // Default valet gets logic tier
    return 'logic'; // Basic commands only
  }

  /**
   * Analyze input to determine intent and entities
   */
  async analyzeInput(input) {
    const lowercaseInput = input.toLowerCase();

    // Enhanced intent patterns for Universal Command Handler
    const intents = {
      // "I NEED THIS DONE" - Universal Commands
      universalRequest: /\b(i need|need to|can you|please|help me|do this)\b/i,

      // FINANCIAL COMMANDS (Opal/Admin tier)
      instantPayout: /\b(pay|send|give).*\$?\d+.*\b(to|for)?\b/i,
      createBonus: /\b(bonus|extra|additional).*\b(pay|payment|payout)\b/i,

      // BADGE MANAGEMENT (Council tier only)
      grantCouncilBadge: /\b(grant|give|add).*\b(council|admin).*\b(badge|access|permission)\b/i,
      grantFinanceBadge: /\b(grant|give|add).*\b(finance|financial).*\b(badge|access|permission)\b/i,
      grantInvoiceBadge: /\b(grant|give|add).*\b(invoice|invoicing).*\b(badge|access|permission)\b/i,
      setPosition: /\b(make|set|promote|assign).*\b(supervisor|lead|manager)\b/i,

      // COMMUNICATIONS
      emailCommand: /\b(email|send.*email|message.*email)\b/i,
      textCommand: /\b(text|sms|send.*text|message.*text)\b/i,
      callCommand: /\b(call|phone|dial|ring)\b/i,
      notifyCommand: /\b(notify|alert|tell|inform|let.*know)\b/i,

      // SCHEDULING & ASSIGNMENTS
      addAssignment:
        /\b(add|create|new|schedule).*\b(assignment|shift|work)\b/i,
      changeAssignment:
        /\b(change|modify|update|move|reschedule).*\b(assignment|shift|time)\b/i,
      cancelAssignment: /\b(cancel|remove|delete).*\b(assignment|shift)\b/i,
      tradeAssignment: /\b(trade|swap|switch).*\b(assignment|shift)\b/i,
      dropAssignment: /\b(drop|quit|leave).*\b(assignment|shift)\b/i,
      grabAssignment: /\b(grab|take|pick up|get).*\b(assignment|shift)\b/i,

      // MERCHANDISE & ORDERS
      orderMerch:
        /\b(order|get|buy).*\b(polo|shirt|merch|merchandise|uniform)\b/i,

      // EMERGENCY PROTOCOLS
      emergency911: /\b(911|emergency|urgent|help|accident|injury)\b/i,
      missingKey: /\b(missing.*key|lost.*key|locked.*out|key.*problem)\b/i,
      accidentClaim: /\b(accident|damage|claim|incident|crash|hit)\b/i,

      // CLIENT INTELLIGENCE
      checkCovers:
        /\b(covers|reservations|how.*many|busy|slow).*\b(tonight|today|tomorrow)\b/i,
      clientInfo: /\b(client.*info|customer.*info|about.*client)\b/i,

      // Schedule & Assignments (Original)
      viewSchedule: /\b(schedule|shift|assignment|when.*work|next.*shift)\b/i,
      acceptAssignment: /\b(accept|take|confirm).*assignment\b/i,

      // Financial
      viewPayout: /\b(payout|earning|balance|money|pay|salary|wage)\b/i,
      request1099: /\b(1099|tax.*form|tax.*document)\b/i,

      // Tickets & Operations
      createTicket: /\b(create|new|make).*ticket\b/i,
      viewTickets: /\b(show|view|list|my).*ticket\b/i,
      updateTicket:
        /\b(update|mark|set).*ticket.*\b(ready|retrieved|parked)\b/i,

      // Ratings & Performance
      viewRatings: /\b(rating|review|feedback|score|performance)\b/i,
      viewLeaderboard: /\b(leaderboard|ranking|top|best|leader)\b/i,
      viewPowerScore: /\b(powerscore|power.*score|my.*score|level|my.*level|what.*level|this.*level|current.*level)\b/i,

      // Communication
      callClient: /\b(call|phone|dial).*\b(client|customer|guest)\b/i,
      sendMessage: /\b(message|text|sms|send).*\b/i,

      // App Help
      howToUse: /\b(how.*to|how.*do|how.*can|show.*me|teach|help.*with)\b/i,
      whatCanIDo: /\b(what.*can.*do|capabilities|features|help)\b/i,
      explain: /\b(explain|what.*is|tell.*about|describe)\b/i,

      // General
      greeting: /\b(hello|hi|hey|good.*morning|good.*afternoon|test)\b/i,
      thanks: /\b(thank|thanks|appreciate)\b/i,
    };

    // Enhanced entity extraction for operational commands
    const entities = {
      // Core entities
      time: this.extractTimeEntity(input),
      location: this.extractLocationEntity(input),
      ticketInfo: this.extractTicketInfo(input),
      amount: this.extractAmountEntity(input),

      // Operational entities
      person: this.extractPersonEntity(input),
      client: this.extractClientEntity(input),
      action: this.extractActionEntity(input),
      urgency: this.extractUrgencyEntity(input),
      vehicle: this.extractVehicleEntity(input),
      contact: this.extractContactEntity(input),

      // Merchandise entities
      merchItem: this.extractMerchItem(input),
      size: this.extractSize(input),
      quantity: this.extractQuantity(input),

      // Assignment entities
      assignment: this.extractAssignmentEntity(input),
      reason: this.extractReasonEntity(input),
    };

    // Determine primary intent
    let primaryIntent = 'unknown';
    let confidence = 0;

    for (const [intent, pattern] of Object.entries(intents)) {
      if (pattern.test(lowercaseInput)) {
        primaryIntent = intent;
        confidence = 0.8; // Base confidence
        break;
      }
    }

    // Boost confidence if entities match intent
    if (primaryIntent === 'viewSchedule' && entities.time) {
      confidence = 0.9;
    }

    return {
      input,
      primaryIntent,
      confidence,
      entities,
      timestamp: new Date(),
    };
  }

  /**
   * Route analyzed input to appropriate handler
   * @param {Object} analysis - Intent analysis result
   * @param {Object} context - Additional context
   * @param {Object} userContext - User context from UserProvider
   */
  async routeToHandler(analysis, context, userContext) {
    const {primaryIntent, entities} = analysis;

    switch (primaryIntent) {
      // Schedule & Assignments
      case 'viewSchedule':
        return await this.handleViewSchedule(entities, userContext);

      case 'acceptAssignment':
        return await this.handleAcceptAssignment(entities, userContext);

      // Financial
      case 'viewPayout':
        return await this.handleViewPayout();

      case 'request1099':
        return await this.handleRequest1099();

      // Tickets
      case 'createTicket':
        return await this.handleCreateTicket(entities);

      case 'viewTickets':
        return await this.handleViewTickets();

      case 'updateTicket':
        return await this.handleUpdateTicket(entities);

      // Ratings & Performance
      case 'viewRatings':
        return await this.handleViewRatings();

      case 'viewLeaderboard':
        return await this.handleViewLeaderboard();

      case 'viewPowerScore':
        return await this.handleViewPowerScore();

      // App Help
      case 'howToUse':
        return await this.handleHowToUse(analysis.input);

      case 'whatCanIDo':
        return await this.handleWhatCanIDo();

      case 'explain':
        return await this.handleExplain(analysis.input);

      // === NEW OPERATIONAL COMMANDS ===

      // Universal "I need this done" handler
      case 'universalRequest':
        return await this.handleUniversalRequest(analysis.input, entities);

      // FINANCIAL COMMANDS (Permission-gated)
      case 'instantPayout':
        return await this.handleInstantPayout(entities);

      case 'createBonus':
        return await this.handleCreateBonus(entities);

      // BADGE MANAGEMENT (Council tier only)
      case 'grantCouncilBadge':
        return await this.handleGrantCouncilBadge(entities);

      case 'grantFinanceBadge':
        return await this.handleGrantFinanceBadge(entities);

      case 'grantInvoiceBadge':
        return await this.handleGrantInvoiceBadge(entities);

      case 'setPosition':
        return await this.handleSetPosition(entities);

      // Communications
      case 'emailCommand':
        return await this.handleEmailCommand(entities);

      case 'textCommand':
        return await this.handleTextCommand(entities);

      case 'callCommand':
        return await this.handleCallCommand(entities);

      case 'notifyCommand':
        return await this.handleNotifyCommand(entities);

      // Emergency Protocols
      case 'emergency911':
        return await this.handleEmergency911(entities);

      case 'missingKey':
        return await this.handleMissingKey(entities);

      case 'accidentClaim':
        return await this.handleAccidentClaim(entities);

      // Assignment Management
      case 'addAssignment':
        return await this.handleAddAssignment(entities);

      case 'changeAssignment':
        return await this.handleChangeAssignment(entities);

      case 'cancelAssignment':
        return await this.handleCancelAssignment(entities);

      case 'dropAssignment':
        return await this.handleDropAssignment(entities);

      case 'grabAssignment':
        return await this.handleGrabAssignment(entities);

      case 'tradeAssignment':
        return await this.handleTradeAssignment(entities);

      // Merchandise & Orders
      case 'orderMerch':
        return await this.handleOrderMerch(entities);

      // Client Intelligence
      case 'checkCovers':
        return await this.handleCheckCovers(entities);

      // General
      case 'greeting':
        return this.handleGreeting();

      case 'thanks':
        return this.handleThanks();

      default:
        return await this.handleUnknown(analysis.input);
    }
  }

  // === HANDLER METHODS ===
  // NOTE: All handler methods now accept userContext from UserProvider
  // This ensures real-time badge/permission updates without caching

  async handleViewSchedule(entities, userContext) {
    if (!userContext || !userContext.authenticated) {
      return {
        success: false,
        message: 'Please log in to view your schedule.',
        requiresAuth: true,
      };
    }

    const assignments = userContext.assignments || [];

    if (assignments.length === 0) {
      return {
        success: true,
        message: "You don't have any upcoming assignments scheduled.",
        data: {assignments: []},
      };
    }

    const nextAssignment = assignments[0];
    const message =
      `Your next shift is at ${
        nextAssignment.locationName || 'Unknown Location'
      } ` +
      `starting at ${this.formatTime(nextAssignment.startTime)}. ` +
      `You have ${assignments.length} total assignments scheduled.`;

    return {
      success: true,
      message,
      data: {assignments},
      actions: [
        {
          type: 'navigate',
          screen: 'Assignments',
        },
      ],
    };
  }

  async handleViewPayout() {
    if (!this.userContext.authenticated) {
      return {
        success: false,
        message: 'Please log in to view your payout information.',
        requiresAuth: true,
      };
    }

    try {
      // Get latest payout info
      const payoutDoc = await firestore
        .collection('payouts')
        .where('userId', '==', this.userContext.userId)
        .orderBy('createdAt', 'desc')
        .limit(1)
        .get();

      if (payoutDoc.empty) {
        return {
          success: true,
          message: "You don't have any payout information yet.",
          data: {balance: 0},
        };
      }

      const payoutData = payoutDoc.docs[0].data;
      const balance = payoutData.balance || 0;
      const lastPayout = payoutData.lastPayoutDate;

      let message = `Your current balance is $${balance.toFixed(2)}.`;
      if (lastPayout) {
        message += ` Your last payout was on ${this.formatDate(lastPayout)}.`;
      }

      return {
        success: true,
        message,
        data: {balance, lastPayout},
        actions: [
          {
            type: 'navigate',
            screen: 'Payouts',
          },
        ],
      };
    } catch (error) {
      return {
        success: false,
        message: "I couldn't retrieve your payout information right now.",
        error: error.message,
      };
    }
  }

  async handleViewRatings() {
    if (!this.userContext.authenticated) {
      return {
        success: false,
        message: 'Please log in to view your ratings.',
        requiresAuth: true,
      };
    }

    const ratings = this.userContext.ratings || {};
    const powerScore = this.userContext.powerScore || 0;

    let message = `Your current PowerScore is ${powerScore}. `;

    if (ratings.overall) {
      const stars = Math.round(ratings.overall / 20); // Convert 0-100 to 1-5 stars
      message += `You have an overall rating of ${stars} stars based on ${
        ratings.totalRatings || 0
      } ratings.`;
    } else {
      message += "You don't have any ratings yet.";
    }

    return {
      success: true,
      message,
      data: {powerScore, ratings},
      actions: [
        {
          type: 'navigate',
          screen: 'Profile',
          params: {tab: 'ratings'},
        },
      ],
    };
  }

  async handleViewLeaderboard() {
    return {
      success: true,
      message:
        'Opening the leaderboard. You can view rankings by PowerScore, ratings, badges, growth, and consistency.',
      actions: [
        {
          type: 'navigate',
          screen: 'Leaderboard',
        },
      ],
    };
  }

  async handleWhatCanIDo() {
    const permissions = this.userContext.permissions || {};

    let capabilities = [
      'View your schedule and assignments',
      'Check your payout balance',
      'View your ratings and PowerScore',
      'Access the leaderboard',
    ];

    if (permissions.canManageTickets) {
      capabilities.push('Create and manage parking tickets');
    }

    if (permissions.canAccessPhoneSystem) {
      capabilities.push('Make calls through Vegas Jack');
    }

    if (permissions.canViewClientData) {
      capabilities.push('View client information');
    }

    const message =
      "Here's what you can do: " +
      capabilities.join(', ') +
      '. Just ask me about any of these features!';

    return {
      success: true,
      message,
      data: {capabilities, permissions},
    };
  }

  async handleExplain(input) {
    // Extract what they want explained
    const topic = input
      .toLowerCase()
      .replace(/explain|what.*is|tell.*about|describe/g, '')
      .trim();

    const explanations = {
      powerscore:
        "PowerScore is your overall performance rating from 0-100. It's calculated from: 40% customer ratings, 25% badges earned, 20% performance metrics, 10% consistency, and 5% growth trend.",
      rating:
        'Ratings come from guests, clients, supervisors, and fellow valets. You can rate colleagues once per month. Ratings affect your PowerScore.',
      leaderboard:
        'The leaderboard shows rankings across different categories: Overall PowerScore, Ratings, Badges, Growth, and Consistency. Top 3 get medals!',
      assignment:
        'Assignments are your scheduled shifts. You can view upcoming assignments, accept new ones, and track your work history.',
      ticket:
        "Tickets track vehicles you're handling. Create a ticket when parking, update status, and mark ready for guest pickup.",
      badge:
        'Badges are certifications you earn. They unlock features and contribute 25% to your PowerScore.',
      'vegas jack':
        'Vegas Jack is our phone system. With proper badges, you can make calls without using your personal number.',
    };

    for (const [key, explanation] of Object.entries(explanations)) {
      if (topic.includes(key)) {
        return {
          success: true,
          message: explanation,
          data: {topic: key},
        };
      }
    }

    return {
      success: true,
      message:
        'I can explain PowerScore, ratings, leaderboard, assignments, tickets, badges, or Vegas Jack. What would you like to know about?',
      requiresResponse: true,
    };
  }

  async handleUnknown(input) {
    // Try to be helpful with suggestions
    const suggestions = [
      'view my schedule',
      'check my ratings',
      'show leaderboard',
      'what can I do',
    ];

    return {
      success: true,
      message: `I didn't quite understand "${input}". You can try asking things like: ${suggestions.join(
        ', ',
      )}`,
      data: {suggestions},
      requiresResponse: true,
    };
  }

  handleGreeting() {
    const name = this.userContext.name || 'there';
    const timeOfDay = this.getTimeOfDay();

    return {
      success: true,
      message: `Good ${timeOfDay}, ${name}! How can I help you today?`,
      requiresResponse: true,
    };
  }

  handleThanks() {
    return {
      success: true,
      message: "You're welcome! Let me know if you need anything else.",
      requiresResponse: false,
    };
  }

  // === UTILITY METHODS ===

  /**
   * Map internal intent names to voice command permission names
   * @param {string} intent - Internal intent from analyzeInput
   * @returns {string|null} - Command name for permission checking
   */
  mapIntentToCommand(intent) {
    const intentCommandMap = {
      // Navigation
      'navigateHome': 'navigate_home',
      'navigateTickets': 'navigate_tickets',
      'navigateWallet': 'navigate_wallet',
      'navigateAssignments': 'navigate_assignments',

      // Schedule & Assignments
      'viewSchedule': 'check_schedule',
      'acceptAssignment': 'view_my_assignments',
      'viewAssignments': 'view_my_assignments',

      // Financial (Operations tier)
      'viewPayout': 'view_my_payouts',
      'requestCashout': 'request_cashout',
      'request1099': 'check_earnings',

      // Financial (Council tier)
      'createInvoice': 'create_invoice',
      'sendInvoice': 'send_invoice',
      'viewInvoices': 'view_all_invoices',
      'processPayouts': 'process_payouts',
      'viewContracts': 'view_contracts',

      // Personal
      'viewStats': 'check_my_stats',
      'viewXP': 'view_my_xp',
      'viewBadges': 'view_my_badges',
      'viewPowerScore': 'check_my_stats',

      // Emergency
      'emergencyAlert': 'emergency_alert',
      'callSupport': 'call_support',

      // Tickets
      'createTicket': 'navigate_tickets',
      'viewTickets': 'navigate_tickets',
    };

    return intentCommandMap[intent] || null;
  }

  formatForVoice(text) {
    return text
      .replace(/\$(\d+)/g, '$1 dollars')
      .replace(/(\d+)%/g, '$1 percent')
      .replace(/PowerScore/g, 'power score')
      .replace(/[^\w\s.,!?-]/g, '')
      .trim();
  }

  formatTime(timestamp) {
    if (!timestamp) {
      return 'unknown time';
    }
    const date = timestamp.toDate ? timestamp.toDate() : new Date(timestamp);
    return date.toLocaleTimeString('en-US', {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    });
  }

  formatDate(timestamp) {
    if (!timestamp) {
      return 'unknown date';
    }
    const date = timestamp.toDate ? timestamp.toDate() : new Date(timestamp);
    return date.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  }

  getTimeOfDay() {
    const hour = new Date().getHours();
    if (hour < 12) {
      return 'morning';
    }
    if (hour < 17) {
      return 'afternoon';
    }
    return 'evening';
  }

  extractTimeEntity(input) {
    // Extract time-related entities
    const timePatterns = {
      today: /\btoday\b/i,
      tomorrow: /\btomorrow\b/i,
      thisWeek: /\bthis\s+week\b/i,
      nextWeek: /\bnext\s+week\b/i,
    };

    for (const [key, pattern] of Object.entries(timePatterns)) {
      if (pattern.test(input)) {
        return key;
      }
    }
    return null;
  }

  extractLocationEntity(input) {
    // Extract location mentions (this would be enhanced with actual location data)
    const locationPattern = /\b(at|in)\s+(\w+(?:\s+\w+)*)/i;
    const match = input.match(locationPattern);
    return match ? match[2] : null;
  }

  extractTicketInfo(input) {
    // Extract vehicle info for tickets
    const colorPattern = /\b(red|blue|black|white|silver|gray|green)\b/i;
    const makePattern = /\b(tesla|toyota|honda|ford|chevy|bmw|mercedes)\b/i;

    return {
      color: input.match(colorPattern)?.[1],
      make: input.match(makePattern)?.[1],
    };
  }

  extractAmountEntity(input) {
    // Extract dollar amounts
    const amountPattern = /\$?(\d+(?:\.\d{2})?)/;
    const match = input.match(amountPattern);
    return match ? parseFloat(match[1]) : null;
  }

  // === ENHANCED ENTITY EXTRACTORS FOR OPERATIONAL COMMANDS ===

  extractPersonEntity(input) {
    // Extract person names (common valet names and generic patterns)
    const namePatterns = [
      /\b(sean|john|mike|david|chris|steve|tom|alex|ryan|kevin|brian|dan|joe|matt|nick)\b/i,
      /\b([A-Z][a-z]+)(?:'s|s)?\b/g, // Capitalized names
    ];

    for (const pattern of namePatterns) {
      const match = input.match(pattern);
      if (match) {
        return match[1] || match[0];
      }
    }
    return null;
  }

  extractClientEntity(input) {
    // Extract client/venue names
    const clientPatterns = [
      /\b(rocco|roco|rocos|roccos)\b/i,
      /\b(black bass|blackbass)\b/i,
      /\b(bcp|bucks county playhouse)\b/i,
      /\b(moxy|renaissance)\b/i,
      /\b(at|for)\s+([\w\s]+?)(?:\s|$)/i, // "at [venue name]"
    ];

    for (const pattern of clientPatterns) {
      const match = input.match(pattern);
      if (match) {
        return match[1] || match[0];
      }
    }
    return null;
  }

  extractActionEntity(input) {
    // Extract action verbs and their objects
    const actionPatterns = {
      email: /\b(email|send.*email|message.*email)\b/i,
      call: /\b(call|phone|dial)\b/i,
      cancel: /\b(cancel|cancelled|remove|delete)\b/i,
      change: /\b(change|modify|update|move|reschedule)\b/i,
      add: /\b(add|create|new|schedule)\b/i,
      notify: /\b(notify|alert|tell|inform|let.*know)\b/i,
    };

    for (const [action, pattern] of Object.entries(actionPatterns)) {
      if (pattern.test(input)) {
        return action;
      }
    }
    return null;
  }

  extractUrgencyEntity(input) {
    // Extract urgency level
    if (/\b(911|emergency|urgent|asap|immediately|now)\b/i.test(input)) {
      return 'emergency';
    }
    if (/\b(soon|quickly|fast|hurry)\b/i.test(input)) {
      return 'high';
    }
    if (/\b(when.*can|whenever|later|eventually)\b/i.test(input)) {
      return 'low';
    }
    return 'normal';
  }

  extractVehicleEntity(input) {
    // Extract vehicle information
    const colorPattern =
      /\b(red|blue|black|white|silver|gray|grey|green|yellow|orange)\b/i;
    const makePattern =
      /\b(tesla|toyota|honda|ford|chevy|bmw|mercedes|audi|lexus|nissan)\b/i;
    const typePattern = /\b(sedan|suv|truck|van|coupe|convertible)\b/i;

    return {
      color: input.match(colorPattern)?.[1],
      make: input.match(makePattern)?.[1],
      type: input.match(typePattern)?.[1],
    };
  }

  extractContactEntity(input) {
    // Extract contact information
    const emailPattern = /\b[\w.-]+@[\w.-]+\.[\w]+\b/;
    const phonePattern = /\b\d{3}[-.]?\d{3}[-.]?\d{4}\b/;

    return {
      email: input.match(emailPattern)?.[0],
      phone: input.match(phonePattern)?.[0],
    };
  }

  // === NEW OPERATIONAL COMMAND HANDLERS ===

  async handleUniversalRequest(input, entities) {
    // Universal "I need this done" processor
    return {
      success: true,
      message: `I understand you need: "${input}". Let me process this request.`,
      requiresConfirmation: true,
      parsedAction: entities.action,
      extractedEntities: entities,
      actions: [
        {
          type: 'show_confirmation',
          command: input,
          confidence: 0.8,
        },
      ],
    };
  }

  async handleEmailCommand(entities) {
    const recipient = entities.client || entities.person || 'recipient';
    const action = entities.action || 'send email';

    return {
      success: true,
      message: `Email ${recipient}? This will be handled by Newman (our communications agent).`,
      requiresConfirmation: true,
      agentRequired: 'newman',
      actions: [
        {
          type: 'confirm_email',
          recipient: recipient,
          urgency: entities.urgency,
        },
      ],
    };
  }

  async handleTextCommand(entities) {
    const recipient = entities.client || entities.person || 'recipient';

    return {
      success: true,
      message: `Send text to ${recipient}? This will be handled by Newman.`,
      requiresConfirmation: true,
      agentRequired: 'newman',
      actions: [
        {
          type: 'confirm_text',
          recipient: recipient,
          urgency: entities.urgency,
        },
      ],
    };
  }

  async handleCallCommand(entities) {
    const recipient = entities.client || entities.person || 'recipient';

    return {
      success: true,
      message: `Call ${recipient}? This will use Vegas Jack (our phone system).`,
      requiresConfirmation: true,
      agentRequired: 'vegas_jack',
      actions: [
        {
          type: 'confirm_call',
          recipient: recipient,
          urgency: entities.urgency,
        },
      ],
    };
  }

  async handleEmergency911(entities) {
    const location = entities.location || entities.client || 'unknown location';

    // Emergency bypasses confirmation!
    return {
      success: true,
      message: `🚨 EMERGENCY PROTOCOL ACTIVATED at ${location}. Alerting qualified valets immediately.`,
      requiresConfirmation: false, // Emergency bypasses confirmation
      urgency: 'emergency',
      agentRequired: 'dispatcher',
      actions: [
        {
          type: 'emergency_dispatch',
          location: location,
          protocol: 'emergency_coverage',
          immediate: true,
        },
      ],
    };
  }

  async handleMissingKey(entities) {
    const location = entities.location || entities.client || 'unknown location';
    const vehicle = entities.vehicle;

    return {
      success: true,
      message: `Missing key protocol at ${location}. Auto-dispatch locksmith and alert team?`,
      requiresConfirmation: true,
      urgency: 'high',
      agentRequired: 'emergency_handler',
      actions: [
        {
          type: 'missing_key_protocol',
          location: location,
          vehicle: vehicle,
        },
      ],
    };
  }

  async handleAddAssignment(entities) {
    const client = entities.client || 'client';
    const person = entities.person || 'valet';
    const time = entities.time || 'time';

    return {
      success: true,
      message: `Add assignment: ${person} at ${client} ${time}? This will be handled by the Dispatcher.`,
      requiresConfirmation: true,
      agentRequired: 'dispatcher',
      actions: [
        {
          type: 'add_assignment',
          valet: person,
          client: client,
          time: time,
        },
      ],
    };
  }

  async handleChangeAssignment(entities) {
    const person = entities.person || 'valet';
    const client = entities.client || 'client';
    const time = entities.time || 'new time';

    return {
      success: true,
      message: `Change ${person}'s ${client} assignment to ${time}? I'll check for conflicts.`,
      requiresConfirmation: true,
      agentRequired: 'dispatcher',
      actions: [
        {
          type: 'change_assignment',
          valet: person,
          client: client,
          newTime: time,
        },
      ],
    };
  }

  async handleCancelAssignment(entities) {
    const person = entities.person || 'valet';
    const client = entities.client || 'assignment';

    return {
      success: true,
      message: `Cancel ${person}'s ${client} assignment? I'll notify all relevant parties.`,
      requiresConfirmation: true,
      agentRequired: 'dispatcher',
      actions: [
        {
          type: 'cancel_assignment',
          valet: person,
          client: client,
        },
      ],
    };
  }

  async handleCheckCovers(entities) {
    const client = entities.client || 'restaurant';
    const time = entities.time || 'tonight';

    return {
      success: true,
      message: `Checking covers at ${client} for ${time}. I'll access OpenTable data if connected.`,
      requiresConfirmation: false,
      agentRequired: 'client_intelligence',
      actions: [
        {
          type: 'check_covers',
          client: client,
          timeframe: time,
        },
      ],
    };
  }

  // === FINANCIAL COMMAND HANDLERS (PERMISSION-GATED) ===

  async handleInstantPayout(entities) {
    // Check permissions first
    if (!this.userContext.permissions.canExecuteInstantPayouts) {
      return {
        success: false,
        message:
          "You don't have permission to execute instant payouts. This requires admin access.",
        voiceResponse: 'Sorry, instant payouts require admin permissions.',
        requiresPermission: 'admin',
      };
    }

    const amount = entities.amount;
    const recipient = entities.person || entities.client;

    if (!amount || !recipient) {
      return {
        success: true,
        message:
          'I need more information. Who should receive the payment and how much?',
        voiceResponse: 'Who should I pay and how much?',
        requiresResponse: true,
        collecting: ['recipient', 'amount'],
      };
    }

    return {
      success: true,
      message: `💰 Instant payout: Send $${amount} to ${recipient}? This will process immediately via Dwolla.`,
      voiceResponse: `Ready to send ${amount} dollars to ${recipient}. Say confirm to proceed.`,
      requiresConfirmation: true,
      urgency: 'high',
      agentRequired: 'marty', // CFO agent handles payouts
      actions: [
        {
          type: 'instant_payout',
          recipient: recipient,
          amount: amount,
          method: 'dwolla',
          reason: entities.reason || 'instant_payout',
        },
      ],
    };
  }

  async handleCreateBonus(entities) {
    // Check permissions
    if (!this.userContext.permissions.canCreateBonus) {
      return {
        success: false,
        message: 'You need manager or admin permissions to create bonuses.',
        voiceResponse: 'Sorry, creating bonuses requires manager permissions.',
        requiresPermission: 'manager',
      };
    }

    const amount = entities.amount;
    const recipient = entities.person;
    const reason = entities.reason || 'performance bonus';

    return {
      success: true,
      message: `Create bonus: $${amount} for ${recipient} (${reason})? This will create a bonus assignment.`,
      voiceResponse: `Creating ${amount} dollar bonus for ${recipient}. Confirm to proceed.`,
      requiresConfirmation: true,
      agentRequired: 'dispatcher',
      actions: [
        {
          type: 'create_bonus_assignment',
          recipient: recipient,
          amount: amount,
          reason: reason,
          client: 'Open Door Valet',
          immediate: true,
        },
      ],
    };
  }

  // === BADGE MANAGEMENT HANDLERS (COUNCIL TIER ONLY) ===

  async handleGrantCouncilBadge(entities) {
    // Check Council permission
    const permissions = await BadgeAuthService.getUserPermissions(this.userContext.userId);
    if (!permissions.hasCouncil) {
      return {
        success: false,
        message: 'Only Council members can grant Council badges.',
        voiceResponse: 'Council badge granting requires Council permissions.',
        permissionDenied: true,
        requiresPermission: 'council',
      };
    }

    const recipient = entities.person || 'valet';

    // Need to look up valet by name
    return {
      success: true,
      message: `Grant Council badge to ${recipient}? This gives FULL ACCESS to all systems and clients.`,
      voiceResponse: `Granting Council access to ${recipient}. This is the highest permission level. Say confirm to proceed.`,
      requiresConfirmation: true,
      urgency: 'high',
      actions: [
        {
          type: 'grant_council_badge',
          recipient: recipient,
          grantedBy: this.userContext.name,
        },
      ],
    };
  }

  async handleGrantFinanceBadge(entities) {
    // Check Council permission
    const permissions = await BadgeAuthService.getUserPermissions(this.userContext.userId);
    if (!permissions.hasCouncil) {
      return {
        success: false,
        message: 'Only Council members can grant Finance badges.',
        voiceResponse: 'Finance badge granting requires Council permissions.',
        permissionDenied: true,
        requiresPermission: 'council',
      };
    }

    const recipient = entities.person || 'valet';
    const client = entities.client || null;
    const scope = client ? 'client' : 'global';

    return {
      success: true,
      message: `Grant Finance badge to ${recipient} for ${client || 'all clients'}? This allows creating invoices, processing payouts, and viewing financials.`,
      voiceResponse: `Granting Finance access to ${recipient} with ${scope} scope. Say confirm to proceed.`,
      requiresConfirmation: true,
      actions: [
        {
          type: 'grant_finance_badge',
          recipient: recipient,
          client: client,
          scope: scope,
          grantedBy: this.userContext.name,
        },
      ],
    };
  }

  async handleGrantInvoiceBadge(entities) {
    // Check Council permission
    const permissions = await BadgeAuthService.getUserPermissions(this.userContext.userId);
    if (!permissions.hasCouncil) {
      return {
        success: false,
        message: 'Only Council members can grant Invoice badges.',
        voiceResponse: 'Invoice badge granting requires Council permissions.',
        permissionDenied: true,
        requiresPermission: 'council',
      };
    }

    const recipient = entities.person || 'valet';
    const client = entities.client || 'client';

    // Invoice badges are always client-scoped
    return {
      success: true,
      message: `Grant Invoice badge to ${recipient} for ${client}? This allows creating and sending invoices for this client only.`,
      voiceResponse: `Granting Invoice access to ${recipient} for ${client}. Say confirm to proceed.`,
      requiresConfirmation: true,
      actions: [
        {
          type: 'grant_invoice_badge',
          recipient: recipient,
          client: client,
          scope: 'client',
          grantedBy: this.userContext.name,
        },
      ],
    };
  }

  async handleSetPosition(entities) {
    // Check Council permission
    const permissions = await BadgeAuthService.getUserPermissions(this.userContext.userId);
    if (!permissions.hasCouncil && !permissions.hasFinance) {
      return {
        success: false,
        message: 'Only Council or Finance members can set positions.',
        voiceResponse: 'Setting positions requires Council or Finance permissions.',
        permissionDenied: true,
        requiresPermission: 'operations',
      };
    }

    const recipient = entities.person || 'valet';
    const client = entities.client || 'client';

    // Extract position from input
    const input = entities.action || '';
    let position = 'Valet';
    if (/supervisor/i.test(input)) {
      position = 'Supervisor';
    } else if (/lead/i.test(input)) {
      position = 'Lead';
    }

    const positionPowers = {
      Supervisor: '8 additional permissions: approve payouts, manage roster, emergency override, reassign tickets',
      Lead: '3 additional permissions: reassign tickets, override parking, call supervisor',
      Valet: 'Basic valet permissions only',
    };

    return {
      success: true,
      message: `Set ${recipient}'s position to ${position} at ${client}? This grants: ${positionPowers[position]}`,
      voiceResponse: `Setting ${recipient} as ${position} at ${client}. Say confirm to proceed.`,
      requiresConfirmation: true,
      actions: [
        {
          type: 'set_position',
          recipient: recipient,
          client: client,
          position: position,
          grantedBy: this.userContext.name,
        },
      ],
    };
  }

  // === ASSIGNMENT MANAGEMENT HANDLERS ===

  async handleDropAssignment(entities) {
    const assignment = entities.assignment || 'current assignment';
    const reason = entities.reason || 'personal';

    return {
      success: true,
      message: `Drop ${assignment}? This will notify dispatch and find coverage.`,
      voiceResponse: `Dropping ${assignment}. I'll find someone to cover.`,
      requiresConfirmation: true,
      agentRequired: 'dispatcher',
      actions: [
        {
          type: 'drop_assignment',
          assignment: assignment,
          reason: reason,
          needsCoverage: true,
        },
      ],
    };
  }

  async handleGrabAssignment(entities) {
    const assignment = entities.assignment || entities.client;
    const time = entities.time || 'available';

    return {
      success: true,
      message: `Grab assignment at ${assignment}? I'll check availability.`,
      voiceResponse: `Checking if ${assignment} is available.`,
      requiresConfirmation: false,
      agentRequired: 'dispatcher',
      actions: [
        {
          type: 'grab_assignment',
          assignment: assignment,
          time: time,
          checkConflicts: true,
        },
      ],
    };
  }

  async handleTradeAssignment(entities) {
    // Check trade permission
    if (!this.userContext.permissions.canTradeAssignments) {
      return {
        success: false,
        message: 'You need trade certification to trade assignments.',
        voiceResponse:
          'Trading requires certification. Check Parkology for requirements.',
        requiresCertification: 'trade_certified',
      };
    }

    const myAssignment = entities.assignment || 'my assignment';
    const theirAssignment = entities.tradeAssignment || 'their assignment';
    const tradePerson = entities.person || 'valet';

    return {
      success: true,
      message: `Trade ${myAssignment} for ${theirAssignment} with ${tradePerson}?`,
      voiceResponse: `Setting up trade with ${tradePerson}. Both parties must confirm.`,
      requiresConfirmation: true,
      requiresBothParties: true,
      agentRequired: 'dispatcher',
      actions: [
        {
          type: 'trade_assignments',
          myAssignment: myAssignment,
          theirAssignment: theirAssignment,
          otherParty: tradePerson,
        },
      ],
    };
  }

  // === MERCHANDISE & ORDERS ===

  async handleOrderMerch(entities) {
    // Check merch ordering permission
    if (!this.userContext.permissions.canOrderMerch) {
      return {
        success: false,
        message: 'You need merch access badge to order merchandise.',
        voiceResponse: 'Merchandise ordering requires special access.',
        requiresBadge: 'merch_access',
      };
    }

    const item = entities.merchItem || 'polo';
    const size = entities.size || 'your size';
    const quantity = entities.quantity || 1;

    return {
      success: true,
      message: `Order ${quantity} ${item} (${size})? This will be deducted from your next payout.`,
      voiceResponse: `Ordering ${quantity} ${item}. Cost will be deducted from earnings.`,
      requiresConfirmation: true,
      agentRequired: 'merchandise',
      actions: [
        {
          type: 'order_merchandise',
          item: item,
          size: size,
          quantity: quantity,
          paymentMethod: 'payroll_deduction',
        },
      ],
    };
  }

  // === ENHANCED ENTITY EXTRACTORS ===

  extractMerchItem(input) {
    const items = {
      polo: /\b(polo|shirt|top)\b/i,
      jacket: /\b(jacket|coat|hoodie)\b/i,
      hat: /\b(hat|cap)\b/i,
      badge: /\b(badge|pin)\b/i,
    };

    for (const [item, pattern] of Object.entries(items)) {
      if (pattern.test(input)) {
        return item;
      }
    }
    return null;
  }

  extractSize(input) {
    const sizePattern = /\b(xs|small|medium|large|xl|xxl|s|m|l)\b/i;
    const match = input.match(sizePattern);
    return match ? match[1].toUpperCase() : null;
  }

  extractQuantity(input) {
    const quantityPattern = /\b(\d+)\s*(polo|shirt|jacket|hat)/i;
    const match = input.match(quantityPattern);
    return match ? parseInt(match[1]) : 1;
  }

  extractAssignmentEntity(input) {
    // Extract assignment references
    const patterns = [
      /\b(my|this|that|current)\s+assignment\b/i,
      /\bassignment\s+at\s+([\w\s]+)\b/i,
      /\b(morning|afternoon|evening|tonight|tomorrow)\s+shift\b/i,
    ];

    for (const pattern of patterns) {
      const match = input.match(pattern);
      if (match) {
        return match[0];
      }
    }
    return null;
  }

  extractReasonEntity(input) {
    // Extract reasons for actions
    const patterns = {
      sick: /\b(sick|ill|unwell|fever)\b/i,
      emergency: /\b(emergency|urgent|family)\b/i,
      conflict: /\b(conflict|double.*book|overlap)\b/i,
      personal: /\b(personal|private)\b/i,
    };

    for (const [reason, pattern] of Object.entries(patterns)) {
      if (pattern.test(input)) {
        return reason;
      }
    }
    return 'unspecified';
  }
}

export default new ODVIntelligenceService();
