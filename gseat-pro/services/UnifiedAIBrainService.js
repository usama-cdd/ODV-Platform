/**
 * Unified AI Brain Service
 * Single source of AI intelligence for the entire ODV Platform
 * Uses Ollama/Mistral models with fallback to pattern matching
 */

import { supabase } from '../utils/supabase.js';
import logger from '../utils/logger/LoggerService.js';

class UnifiedAIBrainService {
  constructor() {
    this.models = {
      primary: 'ollama/mistral:7b', // Main AI model
      fallback: 'pattern-matching', // Reliable fallback
      specialized: {
        voice: 'ollama/mistral:7b',
        chat: 'ollama/mistral:7b',
        analysis: 'ollama/mistral:7b',
      }
    };

    this.sharedContext = new Map();
    this.conversationHistory = new Map();
    this.userProfiles = new Map();

    // DigitalOcean AI Brain endpoints (multiple fallbacks for reliability)
    // PRODUCTION: DigitalOcean droplet ($12/month, 24/7 uptime)
    // Try multiple endpoints in order: HTTPS → HTTP → Local
    this.aiEndpoints = [
      'https://ai.opendoorvalet.com/voice',  // Primary HTTPS endpoint
      'http://147.182.141.200:8000/api/voice/query',  // HTTP fallback (same IP)
      'http://localhost:8000/api/voice/query',  // Local development
    ];

    // Fallback endpoints (if DigitalOcean unavailable)
    this.ollamaEndpoint = 'http://localhost:11434/api/generate';
    this.agentEndpoint = 'http://localhost:3002/ai'; // Agent system bridge

    logger.debug(`🧠 AI Brain endpoints configured: ${this.aiEndpoints.length} available`)

    this.initializeBrain();
  }

  /**
   * Initialize the unified AI brain
   */
  async initializeBrain() {
    try {
      logger.debug('🧠 Initializing Unified AI Brain...');

      // Check Ollama connectivity
      const ollamaStatus = await this.checkOllamaHealth();
      logger.debug('🤖 Ollama status:', ollamaStatus ? 'Connected' : 'Offline');

      // Initialize shared context store
      await this.initializeSharedContext();

      // Load user AI preferences
      await this.loadUserProfiles();

      logger.debug('✅ Unified AI Brain initialized successfully');
    } catch (error) {
      logger.error('❌ Failed to initialize AI Brain:', error);
    }
  }

  /**
   * Main AI processing method - used by all AI services
   */
  async processIntelligentRequest(input, context = {}) {
    try {
      logger.debug('🧠 Processing intelligent request:', {
        input: input.substring(0, 100),
        context: Object.keys(context),
      });

      // Enrich context with shared intelligence
      const enrichedContext = await this.enrichContext(context);

      // Try primary AI model (Ollama/Mistral)
      const primaryResponse = await this.queryPrimaryModel(
        input,
        enrichedContext,
      );

      if (primaryResponse.success) {
        // Store interaction for learning
        await this.storeInteraction(input, primaryResponse, enrichedContext);
        return primaryResponse;
      }

      // Fallback to pattern matching if primary fails
      logger.debug('🔄 Primary AI failed, using fallback...');
      const fallbackResponse = await this.queryFallbackModel(
        input,
        enrichedContext,
      );

      return fallbackResponse;
    } catch (error) {
      logger.error('❌ AI Brain processing error:', error);
      return {
        success: false,
        response:
          "I'm having trouble processing that right now. Please try again.",
        confidence: 0,
        source: 'error_fallback',
      };
    }
  }

  /**
   * Query primary AI model (DigitalOcean AI Brain)
   */
  async queryPrimaryModel(input, context) {
    try {
      // First try DigitalOcean AI Brain (primary endpoint)
      const aiResponse = await this.queryAIBrain(input, context);
      if (aiResponse.success) {
        return aiResponse;
      }

      // Fallback to direct Ollama connection
      const ollamaResponse = await this.queryOllama(input, context);
      if (ollamaResponse.success) {
        return ollamaResponse;
      }

      // Last resort: agent system bridge
      const agentResponse = await this.queryAgentSystem(input, context);
      return agentResponse;
    } catch (error) {
      logger.error('❌ Primary model query failed:', error);
      return {success: false};
    }
  }

  /**
   * Query DigitalOcean AI Brain (PRIMARY METHOD)
   * Tries multiple endpoints with fallback for reliability
   */
  async queryAIBrain(input, context) {
    const userId = context.userId || context.user?.firebaseUser?.uid;

    const payload = {
      text: input,
      userId: userId,
      context: {
        timestamp: new Date().toISOString(),
        interface: 'voice',
        platform: 'gseat-pro',
        userRole: context.userRole,
        location: context.location,
        screenContext: context.screenContext,
        screenData: context.screenData,
      },
    };

    // Try each endpoint in order until one succeeds
    for (let i = 0; i < this.aiEndpoints.length; i++) {
      const endpoint = this.aiEndpoints[i];

      try {
        logger.debug(`🤖 Trying AI Brain endpoint ${i + 1}/${this.aiEndpoints.length}:`, endpoint,'<<<=====');

        const controller = new AbortController();
        console.log('controller', controller);
        console.log('payload', payload);
        const timeoutId = setTimeout(() => controller.abort(), 3000); // 3s timeout per endpoint

        const response = await fetch(endpoint, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Accept': 'application/json',
          },
          body: JSON.stringify(payload),
          signal: controller.signal,
        });

        // console.log('response=======>>>>>>', response);
        clearTimeout(timeoutId);
        if (!response.ok) {
          logger.warn(`⚠️ Endpoint ${i + 1} returned ${response.status}, trying next...`);
          continue;  // Try next endpoint
        }

        const data = await response.json();

        if (data.success) {
          logger.debug(`✅ AI Brain responded successfully via endpoint ${i + 1}`);
          return {
            success: true,
            response: data.response,
            confidence: 0.95,
            source: `digitalocean_ai_brain_${i + 1}`,
            actions: data.actions_taken,
            navigation: data.navigation,
            ui_updates: data.ui_updates,
            data: data.data,
            agents: data.agents_involved,
          };
        }

      } catch (error) {
        logger.warn(`⚠️ Endpoint ${i + 1} failed:`, error.message);

        // If this is the last endpoint, proceed to offline mode
        if (i === this.aiEndpoints.length - 1) {
          logger.info('📡 Network unavailable - switching to offline intelligence mode');
        }
        // Otherwise, continue to next endpoint
      }
    }

    // All endpoints failed - return offline fallback
    logger.info('✅ Offline mode activated - using pattern matching intelligence');
    return this.getOfflineFallback(input, context);
  }

  /**
   * Offline fallback - provides intelligent responses without network
   * Uses pattern matching to understand common voice commands
   */
  getOfflineFallback(input, context) {
    const lowerInput = input.toLowerCase();

    logger.debug('🧠 Offline intelligence processing:', input.substring(0, 50));

    // Pattern matching for common queries
    if (lowerInput.includes('hello') || lowerInput.includes('hi') || lowerInput.includes('hey')) {
      return {
        success: true,
        response: "Hey! I'm Opal. Network is offline right now, but I can still help you navigate the app.",
        confidence: 0.8,
        source: 'offline_pattern_match',
      };
    }

    if (lowerInput.includes('help') || lowerInput.includes('what can you do')) {
      return {
        success: true,
        response: "I can help you navigate to assignments, equipment, wallet, and other screens. Just tell me where you want to go!",
        confidence: 0.8,
        source: 'offline_pattern_match',
      };
    }

    // Navigation commands
    if (lowerInput.includes('assignment') || lowerInput.includes('schedule')) {
      return {
        success: true,
        response: "Opening your assignments.",
        confidence: 0.85,
        source: 'offline_pattern_match',
        actions: [{type: 'navigate', screen: 'Assignments'}],
      };
    }

    if (lowerInput.includes('wallet') || lowerInput.includes('pay') || lowerInput.includes('money') || lowerInput.includes('earning')) {
      return {
        success: true,
        response: "Opening your wallet.",
        confidence: 0.85,
        source: 'offline_pattern_match',
        actions: [{type: 'navigate', screen: 'WalletHome'}],
      };
    }

    if (lowerInput.includes('equipment') || lowerInput.includes('gear') || lowerInput.includes('request')) {
      return {
        success: true,
        response: "Opening equipment section.",
        confidence: 0.85,
        source: 'offline_pattern_match',
        actions: [{type: 'navigate', screen: 'Equipment'}],
      };
    }

    if (lowerInput.includes('home') || lowerInput.includes('main')) {
      return {
        success: true,
        response: "Going home.",
        confidence: 0.85,
        source: 'offline_pattern_match',
        actions: [{type: 'navigate', screen: 'HomeScreen'}],
      };
    }

    if (lowerInput.includes('profile') || lowerInput.includes('account')) {
      return {
        success: true,
        response: "Opening your profile.",
        confidence: 0.85,
        source: 'offline_pattern_match',
        actions: [{type: 'navigate', screen: 'Profile'}],
      };
    }

    // Default fallback
    return {
      success: true,
      response: "I'm working offline right now. I can help you navigate to different screens. Try saying 'Go to assignments' or 'Show wallet'.",
      confidence: 0.5,
      source: 'offline_default',
    };
  }

  /**
   * Direct Ollama API query
   */
  async queryOllama(input, context) {
    try {
      const prompt = this.buildUnifiedPrompt(input, context);

      const response = await fetch(this.ollamaEndpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: this.models.primary,
          prompt: prompt,
          stream: false,
          options: {
            temperature: 0.7,
            top_p: 0.9,
            max_tokens: 500,
          }
        }),
        timeout: 10000,
      });

      if (!response.ok) {
        throw new Error(`Ollama API error: ${response.status}`);
      }

      const data = await response.json();

      return {
        success: true,
        response: data.response,
        confidence: 0.9,
        source: 'ollama_direct',
        model: this.models.primary,
        tokens: data.eval_count || 0,
      };
    } catch (error) {
      logger.error('❌ Ollama direct query failed:', error);
      return {success: false};
    }
  }

  /**
   * Query through agent system bridge
   */
  async queryAgentSystem(input, context) {
    try {
      const response = await fetch(this.agentEndpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          query: input,
          context: context,
          source: 'unified_brain',
          model: this.models.primary,
        }),
        timeout: 15000,
      });

      if (!response.ok) {
        throw new Error(`Agent system error: ${response.status}`);
      }

      const data = await response.json();

      return {
        success: true,
        response: data.response,
        confidence: data.confidence || 0.8,
        source: 'agent_system',
        model: data.model || this.models.primary,
        reasoning: data.reasoning,
      };
    } catch (error) {
      logger.error('❌ Agent system query failed:', error);
      return {success: false};
    }
  }

  /**
   * Fallback pattern matching (for reliability)
   */
  async queryFallbackModel(input, context) {
    try {
      const patterns = {
        // Voice commands
        emergency: /\b(emergency|911|help|urgent)\b/i,
        coverage: /\b(cover|coverage|need someone|replacement)\b/i,
        earnings: /\b(earnings|money|pay|wallet|tips)\b/i,
        schedule: /\b(schedule|assignment|tomorrow|today)\b/i,

        // General queries
        checkin: /\b(check in|arrive|start work)\b/i,
        badges: /\b(badge|certification|skill|training)\b/i,
        incident: /\b(incident|damage|problem|report)\b/i,
        manager: /\b(manager|supervisor|contact|help)\b/i,
      };

      const responses = {
        emergency:
          "I'm connecting you to emergency services. Please also call 911 directly if this is urgent.",
        coverage:
          "I'll help you find coverage. Let me check available valets in your area and notify your manager.",
        earnings:
          "You can view your earnings in the Wallet section. I'll also show you recent payment details.",
        schedule:
          'Let me pull up your upcoming assignments and schedule details.',
        checkin:
          "To check in: Go to Assignments → Tap your assignment → Tap 'Check In' when you arrive.",
        badges:
          'Badges represent your skills and certifications. You can view and earn more in the Parkology section.',
        incident:
          "To report an incident: Use 'Report Issue' in your active assignment and take photos of any damage.",
        manager:
          "You can contact your manager through RealRap or use the 'Contact Manager' button in your profile.",
      };

      // Find matching pattern
      for (const [key, pattern] of Object.entries(patterns)) {
        if (pattern.test(input)) {
          return {
            success: true,
            response: responses[key],
            confidence: 0.7,
            source: 'pattern_fallback',
            pattern: key,
          };
        }
      }

      // Default fallback response
      return {
        success: true,
        response:
          "I understand you need help. Can you please be more specific about what you'd like assistance with? I can help with assignments, earnings, badges, reporting issues, or contacting your manager.",
        confidence: 0.5,
        source: 'default_fallback',
      };
    } catch (error) {
      logger.error('❌ Fallback query failed:', error);
      return {
        success: false,
        response:
          "I'm sorry, I'm having trouble right now. Please try again or contact your manager.",
        confidence: 0,
      };
    }
  }

  /**
   * Build unified prompt for AI models
   */
  buildUnifiedPrompt(input, context) {
    const systemPrompt = `You are the ODV Platform AI Assistant - a helpful, professional valet management AI.

Platform Context:
- User Role: ${context.userRole || 'valet'}
- Platform: ${context.platform || 'mobile'}
- Current Location: ${context.location || 'unknown'}
- User Badges: ${context.userBadges?.join(', ') || 'none'}

Capabilities:
- Answer questions about valet operations
- Help with app navigation and features
- Provide assignment and earning information
- Assist with reporting and communication
- Explain policies and procedures

Guidelines:
- Be concise and helpful
- Focus on practical, actionable advice
- Use professional but friendly tone
- Reference specific app features when relevant
- Always prioritize safety and proper procedures

Previous Context: ${JSON.stringify(
      context.conversationHistory?.slice(-3) || [],
    )}

User Query: ${input}

Response:`;

    return systemPrompt;
  }

  /**
   * Enrich context with shared intelligence
   */
  async enrichContext(context) {
    try {
      const userId = context.userId || context.user?.firebaseUser?.uid;

      // Get shared context for user
      const sharedContext = this.sharedContext.get(userId) || {};

      // Get conversation history
      const conversationHistory = this.conversationHistory.get(userId) || [];

      // Get user profile
      const userProfile = this.userProfiles.get(userId) || {};

      return {
        ...context,
        ...sharedContext,
        conversationHistory: conversationHistory.slice(-10), // Last 5 exchanges
        userProfile,
        timestamp: new Date().toISOString(),
        platform: 'gseat-pro',
      };
    } catch (error) {
      logger.error('❌ Context enrichment failed:', error);
      return context;
    }
  }

  /**
   * Store interaction for learning
   */
  async storeInteraction(input, response, context) {
    try {
      const userId = context.userId || context.user?.firebaseUser?.uid;

      if (!userId) {return;}

      // Store in conversation history
      const history = this.conversationHistory.get(userId) || [];
      history.push(
        {role: 'user', content: input, timestamp: new Date()},
        {
          role: 'assistant',
          content: response.response,
          timestamp: new Date(),
          source: response.source,
        },
      );
      this.conversationHistory.set(userId, history.slice(-20)); // Keep last 10 exchanges

      // Store in shared context
      const shared = this.sharedContext.get(userId) || {};
      shared.lastInteraction = new Date();
      shared.interactionCount = (shared.interactionCount || 0) + 1;
      shared.preferredModelSource = response.source;
      this.sharedContext.set(userId, shared);

      // Store in Supabase for persistence
      if (supabase && userId) {
        await supabase.from('ai_interactions').insert({
          user_id: userId,
          input,
          response: response.response,
          source: response.source,
          confidence: response.confidence,
          context: {
            platform: context.platform,
            userRole: context.userRole,
          },
          timestamp: new Date().toISOString(),
        });
      }
    } catch (error) {
      logger.error('❌ Failed to store interaction:', error);
    }
  }

  /**
   * Check Ollama health
   */
  async checkOllamaHealth() {
    try {
      const response = await fetch('http://localhost:11434/api/tags', {
        method: 'GET',
        timeout: 5000,
      });
      return response.ok;
    } catch (error) {
      logger.debug(
        'Ollama not available locally, will use agent system bridge',
      );
      return false;
    }
  }

  /**
   * Initialize shared context store
   * TODO: Re-enable when AI agency features are built (post-MVP)
   */
  async initializeSharedContext() {
    logger.debug('📚 Shared context disabled (not part of MVP)');
    // Stubbed out - will use Supabase realtime when AI agency launches
  }

  /**
   * Load user AI preferences
   */
  async loadUserProfiles() {
    try {
      // This would load user-specific AI preferences
      // For now, we'll use defaults
      logger.debug('👤 User AI profiles loaded');
    } catch (error) {
      logger.error('❌ Failed to load user profiles:', error);
    }
  }

  /**
   * Get AI brain status
   */
  getStatus() {
    return {
      primaryModel: this.models.primary,
      ollamaConnected: this.checkOllamaHealth(),
      activeUsers: this.sharedContext.size,
      totalInteractions: Array.from(this.sharedContext.values()).reduce(
        (sum, context) => sum + (context.interactionCount || 0),
        0,
      ),
    };
  }

  /**
   * Clear user context (privacy)
   */
  clearUserContext(userId) {
    this.conversationHistory.delete(userId);
    this.sharedContext.delete(userId);
    this.userProfiles.delete(userId);
  }
}

export default new UnifiedAIBrainService();
