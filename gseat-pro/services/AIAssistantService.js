// Migrated from Firebase to pure Supabase
/**
 * AI Assistant Service
 * Handles in-app help, chat functionality, and integration with Voice Intelligence
 */

import supabaseService from './supabase/SupabaseService';
import UnifiedAuthService from './UnifiedAuthService';
import ODVIntelligenceService from './ODVIntelligenceService';
import UnifiedAIBrainService from './UnifiedAIBrainService';
import logger from '../utils/logger/LoggerService.js';

class AIAssistantService {
  constructor() {
    this.knowledgeBase = new Map();
    this.conversationHistory = new Map();
    this.initializeKnowledgeBase();
  }

  /**
   * Initialize the knowledge base with common questions and answers
   */
  initializeKnowledgeBase() {
    const kb = [
      {
        keywords: ['check in', 'checkin', 'start work', 'arrive'],
        response:
          "To check in to an assignment:\n\n1. Open your Assignments tab\n2. Tap on your upcoming assignment\n3. When you arrive at the location, tap 'Check In'\n4. Your location will be verified automatically\n\nYou'll get a confirmation when check-in is successful!",
        actions: [
          {
            type: 'navigate',
            screen: 'Assignments',
            label: 'View Assignments',
            icon: 'briefcase',
          },
        ],
        confidence: 0.9,
      },
      {
        keywords: ['earnings', 'money', 'pay', 'wallet', 'tips'],
        response:
          'You can view your earnings in several places:\n\n• **Wallet**: See total balance, tips, and payout history\n• **Work History**: Detailed breakdown of each assignment\n• **Assignments**: Individual assignment earnings\n\nEarnings update in real-time as you complete assignments!',
        actions: [
          {
            type: 'navigate',
            screen: 'WalletHome',
            label: 'Open Wallet',
            icon: 'wallet',
          },
          {
            type: 'navigate',
            screen: 'WorkHistory',
            label: 'Work History',
            icon: 'history',
          },
        ],
        confidence: 0.95,
      },
      {
        keywords: ['time off', 'vacation', 'schedule', 'availability'],
        response:
          "To request time off:\n\n1. Go to your Profile\n2. Tap 'Availability Settings'\n3. Mark dates you're unavailable\n4. Submit the request\n\nYour manager will be notified and you'll get a confirmation. For longer vacations, it's best to also call your manager directly.",
        actions: [
          {
            type: 'navigate',
            screen: 'Availability',
            label: 'Set Availability',
            icon: 'calendar',
          },
          {
            type: 'call',
            number: 'manager',
            label: 'Call Manager',
            icon: 'phone',
          },
        ],
        confidence: 0.85,
      },
      {
        keywords: ['badges', 'certification', 'skills', 'training'],
        response:
          'Badges represent your skills and unlock access to premium clients:\n\n• **Garage Badges**: Access to specific hotel/venue rosters\n• **Skill Badges**: Parking expertise, customer service, etc.\n• **Achievement Badges**: Performance milestones\n\nEarn badges through training, performance, and completing assignments!',
        actions: [
          {
            type: 'navigate',
            screen: 'BadgeExplorer',
            label: 'View Badges',
            icon: 'medal',
          },
          {
            type: 'navigate',
            screen: 'ParkologyDashboard',
            label: 'Training Center',
            icon: 'school',
          },
        ],
        confidence: 0.9,
      },
      {
        keywords: ['incident', 'damage', 'problem', 'report'],
        response:
          "To report an incident or damage:\n\n1. **During Assignment**: Use the 'Report Issue' button in your active assignment\n2. **Take Photos**: Document any damage clearly\n3. **Describe**: Write what happened in detail\n4. **Submit**: The report goes to your manager immediately\n\nFor emergencies, always call 911 first, then report through the app.",
        actions: [
          {
            type: 'navigate',
            screen: 'Assignments',
            label: 'Active Assignment',
            icon: 'alert-circle',
          },
        ],
        confidence: 0.92,
      },
      {
        keywords: ['manager', 'supervisor', 'contact', 'help'],
        response:
          "To contact your manager:\n\n• **Phone**: Use the 'Contact Manager' button in your profile\n• **RealRap**: Send a message through the team channel\n• **Emergency**: Call the main office number\n\nFor non-urgent questions, RealRap is usually fastest. For urgent issues, call directly.",
        actions: [
          {
            type: 'navigate',
            screen: 'RealRap',
            label: 'Team Chat',
            icon: 'chat',
          },
          {
            type: 'call',
            number: 'manager',
            label: 'Call Manager',
            icon: 'phone',
          },
        ],
        confidence: 0.88,
      },
      {
        keywords: ['voice', 'opal', 'commands', 'speak'],
        response:
          "Voice commands with Opal (Voice AI):\n\n• **Emergency**: 'Call 911 at [location]'\n• **Coverage**: 'I need a cover for Friday at Rocco's'\n• **Earnings**: 'What are my earnings this week?'\n• **Schedule**: 'Show me tomorrow's assignments'\n\nJust tap the microphone button and speak naturally!",
        suggestions: [
          'How do I use voice commands?',
          'What can I ask Opal?',
          'Voice command examples',
        ],
        confidence: 0.9,
      },
      {
        keywords: ['parking', 'valet', 'cars', 'vehicles'],
        response:
          "Valet best practices:\n\n• **Inspect**: Always do a walk-around before moving\n• **Document**: Take photos of any existing damage\n• **Drive Safely**: Treat every car like it's your own\n• **Keys**: Keep keys organized and secure\n• **Customer Service**: Greet guests professionally\n\nYour parking skill rating improves with fewer incidents and positive feedback!",
        actions: [
          {
            type: 'navigate',
            screen: 'ParkologyDashboard',
            label: 'Parking Training',
            icon: 'car',
          },
        ],
        confidence: 0.85,
      }
    ];

    kb.forEach((item, index) => {
      this.knowledgeBase.set(index, item);
    });
  }

  /**
   * Send a message to the AI assistant
   * NOW USES UNIFIED AI BRAIN FIRST, THEN FALLBACK TO KNOWLEDGE BASE
   *
   * @param {string} message - User question/prompt
   * @param {object} user - Authenticated user object
   * @param {object} contextOverrides - Optional context metadata from UI (screen, trigger, etc.)
   */
  async sendMessage(message, user, contextOverrides = {}) {
    try {
      const userId =
        user?.firebaseUser?.uid ||
        user?.firebaseUser?.id ||
        user?.id ||
        contextOverrides?.additionalContext?.userId;

      logger.debug('🧠 AI Assistant: Processing message with Unified Brain:', {
        message,
        userId,
      });

      if (!userId) {
        throw new Error('User not authenticated');
      }

      // Get conversation history
      const history = this.conversationHistory.get(userId) || [];

      // Prepare context for Unified AI Brain
      const screenContext = {
        screen: 'AIAssistantScreen',
        ...contextOverrides.screenContext,
      };

      const enrichedContext = {
        userId,
        user,
        userRole: user.role,
        userBadges: user.badges,
        platform: 'ai_assistant',
        interface: 'chat',
        conversationHistory: history.slice(-10), // Last 5 exchanges
        mode: 'help_assistant',
        screenContext,
        screenData: contextOverrides.screenData || {},
        ...(contextOverrides.additionalContext || {}),
      };

      // 1. TRY UNIFIED AI BRAIN FIRST (Ollama/Mistral)
      logger.debug('🤖 Trying Unified AI Brain for chat response...');
      const brainResponse =
        await UnifiedAIBrainService.processIntelligentRequest(
          message,
          enrichedContext,
        );

      if (brainResponse.success && brainResponse.confidence > 0.6) {
        logger.debug(
          '✅ Unified AI Brain succeeded for chat:',
          brainResponse.source,
        );

        // Add to conversation history
        history.push(
          {role: 'user', content: message, timestamp: new Date()},
          {
            role: 'assistant',
            content: brainResponse.response,
            timestamp: new Date(),
            source: brainResponse.source,
          },
        );
        this.conversationHistory.set(userId, history.slice(-20)); // Keep last 10 exchanges

        // Log the interaction
        await this.logInteraction(userId, message, {
          response: brainResponse.response,
          confidence: brainResponse.confidence,
          source: brainResponse.source,
        });

        return {
          success: true,
          message: brainResponse.response,
          confidence: brainResponse.confidence,
          suggestions: this.extractSuggestions(brainResponse.response),
          actions: this.extractActions(brainResponse.response),
          source: brainResponse.source,
        };
      }

      // 2. FALLBACK: Use knowledge base patterns for reliability
      logger.debug(
        '🔄 AI Brain failed or low confidence, using knowledge base fallback...',
      );

      // Find best matching response from knowledge base
      const response = this.findBestResponse(message);

      // If still no good match, use ODV Intelligence Service
      if (response.confidence < 0.7) {
        const intelligentResponse = await this.getIntelligentResponse(
          message,
          user,
          history,
          contextOverrides,
        );
        if (intelligentResponse.success) {
          return intelligentResponse;
        }
      }

      // Add to conversation history
      history.push(
        {role: 'user', content: message, timestamp: new Date()},
        {
          role: 'assistant',
          content: response.response,
          timestamp: new Date(),
          source: 'knowledge_base',
        },
      );
      this.conversationHistory.set(userId, history.slice(-20)); // Keep last 10 exchanges

      // Log the interaction
      await this.logInteraction(userId, message, {
        ...response,
        source: 'knowledge_base',
      });

      return {
        success: true,
        message: response.response,
        confidence: response.confidence,
        suggestions: response.suggestions || [],
        actions: response.actions || [],
        source: 'knowledge_base',
      };
    } catch (error) {
      logger.error('❌ AI Assistant error:', error);
      return {
        success: false,
        message:
          "I'm sorry, I'm having trouble right now. Please try asking again or contact your manager for immediate help.",
        confidence: 0,
        suggestions: ['Contact manager', 'Try voice command'],
        actions: [
          {
            type: 'call',
            number: 'manager',
            label: 'Call Manager',
            icon: 'phone',
          },
        ],
        source: 'error_fallback',
      };
    }
  }

  /**
   * Find the best response from knowledge base
   */
  findBestResponse(message) {
    const messageLower = message.toLowerCase();
    let bestMatch = null;
    let highestScore = 0;

    for (const [id, item] of this.knowledgeBase) {
      let score = 0;
      const keywordMatches = item.keywords.filter(keyword =>
        messageLower.includes(keyword.toLowerCase()),
      ).length;

      if (keywordMatches > 0) {
        score = (keywordMatches / item.keywords.length) * item.confidence;

        if (score > highestScore) {
          highestScore = score;
          bestMatch = item;
        }
      }
    }

    if (bestMatch && highestScore > 0.5) {
      return {
        response: bestMatch.response,
        confidence: highestScore,
        suggestions: bestMatch.suggestions,
        actions: bestMatch.actions,
      };
    }

    // Default response for unmatched queries
    return {
      response:
        "I'd be happy to help! Here are some things I can assist you with:\n\n• How to check in and out of assignments\n• Finding your earnings and payment info\n• Requesting time off or changing availability\n• Learning about badges and training\n• Reporting incidents or getting help\n• Using voice commands\n\nWhat specific question do you have?",
      confidence: 0.6,
      suggestions: [
        'How do I check in?',
        'Where are my earnings?',
        'How do I get badges?',
        'How do I report an incident?',
      ],
      actions: [],
    };
  }

  /**
   * Get intelligent response using ODV Intelligence Service
   */
  async getIntelligentResponse(
    message,
    user,
    history,
    contextOverrides = {},
  ) {
    try {
      // Prepare context for intelligent processing
      const screenContext = {
        screen: 'AIAssistantScreen',
        ...contextOverrides.screenContext,
      };

      const userId =
        user?.firebaseUser?.uid ||
        user?.firebaseUser?.id ||
        user?.id ||
        contextOverrides?.additionalContext?.userId ||
        contextOverrides?.screenData?.userId;

      const context = {
        userId,
        userRole: user.role,
        userBadges: user.badges || [],
        conversationHistory: history.slice(-6), // Last 3 exchanges
        timestamp: new Date().toISOString(),
        screenContext,
        screenData: contextOverrides.screenData || {},
        ...(contextOverrides.additionalContext || {}),
      };

      // Use Voice Intelligence for natural language processing
      const result = await ODVIntelligenceService.processVoiceInput(
        message,
        context,
        'help_mode',
      );

      if (result.success && result.response) {
        return {
          success: true,
          message: result.response,
          confidence: result.confidence || 0.8,
          suggestions: result.suggestions || [],
          actions: this.convertToActions(result.actions || []),
        };
      }

      return {success: false};
    } catch (error) {
      logger.error('❌ Intelligent response error:', error);
      return {success: false};
    }
  }

  /**
   * Convert intelligence service actions to assistant actions
   */
  convertToActions(actions) {
    return actions.map(action => {
      switch (action.type) {
        case 'navigate_to_assignments':
          return {
            type: 'navigate',
            screen: 'Assignments',
            label: 'View Assignments',
            icon: 'briefcase',
          };
        case 'navigate_to_wallet':
          return {
            type: 'navigate',
            screen: 'WalletHome',
            label: 'Open Wallet',
            icon: 'wallet',
          };
        case 'navigate_to_badges':
          return {
            type: 'navigate',
            screen: 'BadgeExplorer',
            label: 'View Badges',
            icon: 'medal',
          };
        case 'contact_manager':
          return {
            type: 'call',
            number: 'manager',
            label: 'Call Manager',
            icon: 'phone',
          };
        default:
          return action;
      }
    });
  }

  /**
   * Process voice input
   * Uses Unified Voice Intelligence (connected to same brain)
   */
  async processVoiceInput() {
    try {
      logger.debug(
        '🎤 Processing voice input for AI Assistant (Unified Brain)',
      );

      // Integration with existing Voice Intelligence system (now uses unified brain)
      const result = await ODVIntelligenceService.startVoiceRecording();

      if (result.success && result.transcription) {
        return {
          success: true,
          transcription: result.transcription,
          confidence: result.confidence || 0.8,
          source: result.source || 'voice_intelligence',
        };
      }

      return {
        success: false,
        message: 'Voice input failed',
        source: 'voice_error',
      };
    } catch (error) {
      logger.error('❌ Voice input error:', error);
      return {
        success: false,
        message: 'Voice input not available',
        source: 'voice_unavailable',
      };
    }
  }

  /**
   * Get help suggestions based on user context
   */
  getContextualSuggestions(user) {
    const suggestions = [];

    // Role-based suggestions
    if (user.role === 'valet') {
      suggestions.push(
        'How do I check in to my assignment?',
        'Where can I see my earnings?',
        'How do I report an incident?',
      );
    }

    // Badge-based suggestions
    if (!user.badges || user.badges.length === 0) {
      suggestions.push('How do I earn my first badge?');
    }

    // Add general suggestions
    suggestions.push(
      'How do I request time off?',
      'How do I contact my manager?',
      'What voice commands can I use?',
    );

    return suggestions.slice(0, 6); // Return top 6
  }

  /**
   * Log interaction for analytics
   */
  async logInteraction(userId, question, response) {
    try {
      await firestore
        .collection('ai_assistant_interactions')
        .add({
          userId,
          question,
          response: response.response,
          confidence: response.confidence,
          timestamp: new Date().toISOString(),
          resolved: response.confidence > 0.7,
        });
    } catch (error) {
      logger.error('Error logging interaction:', error);
    }
  }

  /**
   * Get interaction history for a user
   */
  async getInteractionHistory(userId, limit = 50) {
    try {
      const snapshot = await firestore
        .collection('ai_assistant_interactions')
        .where('userId', '==', userId)
        .orderBy('timestamp', 'desc')
        .limit(limit)
        .get();

      return snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data,
      }));
    } catch (error) {
      logger.error('Error getting interaction history:', error);
      return [];
    }
  }

  /**
   * Extract suggestions from AI response
   */
  extractSuggestions(response) {
    // Look for suggestions in AI response
    const suggestionsMatch = response.match(
      /(?:suggestions?|try asking|you (?:can|might)|related topics?):\s*(.+)/i,
    );
    if (suggestionsMatch) {
      return suggestionsMatch[1]
        .split(/[,;]/)
        .map(s => s.trim())
        .slice(0, 3);
    }

    // Generate contextual suggestions based on response content
    if (response.toLowerCase().includes('assignment')) {
      return [
        'View my assignments',
        'Check assignment details',
        'Assignment help',
      ];
    }
    if (
      response.toLowerCase().includes('earning') ||
      response.toLowerCase().includes('pay')
    ) {
      return ['View earnings', 'Check wallet', 'Payment history'];
    }
    if (response.toLowerCase().includes('badge')) {
      return ['View badges', 'Badge requirements', 'Training center'];
    }

    return ['What can you help me with?', 'How do I...', 'Tell me about...'];
  }

  /**
   * Extract action buttons from AI response
   */
  extractActions(response) {
    const actions = [];

    // Look for navigation suggestions
    if (response.toLowerCase().includes('assignment')) {
      actions.push({
        type: 'navigate',
        screen: 'Assignments',
        label: 'View Assignments',
        icon: 'briefcase',
      });
    }
    if (
      response.toLowerCase().includes('wallet') ||
      response.toLowerCase().includes('earning')
    ) {
      actions.push({
        type: 'navigate',
        screen: 'WalletHome',
        label: 'Open Wallet',
        icon: 'wallet',
      });
    }
    if (response.toLowerCase().includes('badge')) {
      actions.push({
        type: 'navigate',
        screen: 'BadgeExplorer',
        label: 'View Badges',
        icon: 'medal',
      });
    }
    if (
      response.toLowerCase().includes('manager') ||
      response.toLowerCase().includes('contact')
    ) {
      actions.push({
        type: 'call',
        number: 'manager',
        label: 'Call Manager',
        icon: 'phone',
      });
    }
    if (
      response.toLowerCase().includes('training') ||
      response.toLowerCase().includes('parkology')
    ) {
      actions.push({
        type: 'navigate',
        screen: 'ParkologyDashboard',
        label: 'Training Center',
        icon: 'school',
      });
    }

    return actions.slice(0, 2); // Limit to 2 actions for UI
  }

  /**
   * Clear conversation history for a user
   */
  clearConversationHistory(userId) {
    this.conversationHistory.delete(userId);
  }

  /**
   * Get common questions analytics
   */
  async getCommonQuestions(timeRange = '7d') {
    try {
      const startDate = new Date();
      startDate.setDate(startDate.getDate() - parseInt(timeRange));

      const snapshot = await firestore
        .collection('ai_assistant_interactions')
        .where('timestamp', '>=', supabaseService.Timestamp.fromDate(startDate))
        .get();

      const questionCounts = {};
      snapshot.docs.forEach(doc => {
        const question = doc.data.question.toLowerCase();
        questionCounts[question] = (questionCounts[question] || 0) + 1;
      });

      return Object.entries(questionCounts)
        .sort(([, a], [, b]) => b - a)
        .slice(0, 10)
        .map(([question, count]) => ({question, count}));
    } catch (error) {
      logger.error('Error getting common questions:', error);
      return [];
    }
  }
}

export default new AIAssistantService();
