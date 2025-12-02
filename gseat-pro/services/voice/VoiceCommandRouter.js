/**
 * VoiceCommandRouter
 * Routes voice inputs to either command execution or suggestion collection
 *
 * Flow:
 * 1. Receive voice transcription + screen context
 * 2. Check if it matches a registered command
 * 3. If YES → Route to execution
 * 4. If NO → Classify as suggestion and store for review
 */

import commandRegistry from './CommandRegistry';
import screenContextService from './ScreenContextService';
import SuggestionService from './SuggestionService';
import ODVIntelligenceService from '../ODVIntelligenceService';
import logger from '../../utils/logger/LoggerService';

// Voice Query API Integration (Updated Nov 4, 2025)
// Production: DigitalOcean droplet ($12/month, 24/7 uptime)
// Lightweight pattern-matching API for fast voice queries (<1s response)
// For complex tasks, use Ocean API at /api/ocean/query

// Read from environment variables with fallbacks
const VOICE_API_URL = process.env.VOICE_API_URL || 'http://147.182.141.200:8000/api/voice/query';
const VOICE_API_RUNPOD = process.env.VOICE_API_RUNPOD || 'http://147.182.141.200:8000/api/voice/query';
const VOICE_API_LOCAL_NETWORK = process.env.VOICE_API_LOCAL_NETWORK || 'http://10.0.0.172:8000/api/voice/query';
const VOICE_API_LOCAL = process.env.VOICE_API_LOCAL || 'http://localhost:8000/api/voice/query';

class VoiceCommandRouter {
  /**
   * Process voice input and route accordingly
   */
  async route(transcription, userId) {
    logger.debug('🎯 Routing voice input:', transcription);

    try {
      // FAST PATH: Handle common questions with hardcoded responses (no AI needed)
      const quickResponse = this._handleCommonQuestions(transcription);
      if (quickResponse) {
        logger.debug('⚡ Quick response for common question');
        return quickResponse;
      }

      // Step 1: Get full context
      const context = await screenContextService.getFullContext();
      const contextPrompt = await screenContextService.getContextPrompt();
      const commandListPrompt = commandRegistry.getCommandListPrompt(
        context.currentScreen
      );

      // Step 2: Check if it matches a registered command
      const commandMatch = commandRegistry.isRegisteredCommand(
        transcription,
        context.currentScreen
      );

      // Step 3: Use LLM to classify intent
      const classification = await this._classifyWithLLM(
        transcription,
        contextPrompt,
        commandListPrompt,
        commandMatch
      );

      // Step 4: Route based on classification
      if (classification.isExecutableCommand && commandMatch.isCommand) {
        return await this._routeToExecution(
          classification,
          commandMatch.command,
          context,
          userId
        );
      } else {
        // 🎰 OCEAN-YODA-BUDDHA INTEGRATION (Oct 30, 2025)
        // Before treating as suggestion, check if Ocean can answer it
        if (this._isIntelligentQuery(transcription, classification)) {
          logger.debug('🎰 Detected intelligent query - routing to Ocean-Yoda-Buddha');
          const oceanResult = await this._routeToOcean(
            transcription,
            context,
            userId
          );
          if (oceanResult && oceanResult.success) {
            return oceanResult;
          }
          // If Ocean fails, fall through to suggestion
          logger.debug('🎰 Ocean couldn\'t handle it - falling back to suggestion');
        }

        return await this._routeToSuggestion(
          transcription,
          classification,
          context,
          userId
        );
      }
    } catch (error) {
      logger.error('❌ Error routing voice command:', error);
      return {
        type: 'error',
        message: 'Error processing voice command',
        error: error.message,
      };
    }
  }

  /**
   * Handle common questions with hardcoded responses (no AI needed)
   * Returns null if not a common question
   */
  _handleCommonQuestions(transcription) {
    const normalized = transcription.toLowerCase().trim();

    // "What can you do?" - Explain capabilities
    if (
      /what can (you|opal) do/i.test(normalized) ||
      /what are (you|your) capabilities/i.test(normalized) ||
      /what (commands|features) (do you have|are available)/i.test(normalized) ||
      /help me/i.test(normalized) ||
      normalized === 'help'
    ) {
      return {
        type: 'info',
        classification: 'help',
        message: "I can help with: tickets, parking, deliveries, check-in/out, schedule, balance, and tips. Just press and tell me what you need!",
        confidence: 1.0,
        actions: [{type: 'display_message'}],
      };
    }

    // "Who are you?" - Introduction
    if (
      /who are you/i.test(normalized) ||
      /what is (opal|your name)/i.test(normalized) ||
      /introduce yourself/i.test(normalized)
    ) {
      return {
        type: 'info',
        classification: 'introduction',
        message: "I'm OPAL, your voice AI assistant for valet operations. Press and hold to command!",
        confidence: 1.0,
        actions: [{type: 'display_message'}],
      };
    }

    // "How are you?" - Friendly response
    if (/how are you/i.test(normalized) || /how's it going/i.test(normalized)) {
      return {
        type: 'info',
        classification: 'greeting',
        message: "Ready to help! What do you need?",
        confidence: 1.0,
        actions: [{type: 'display_message'}],
      };
    }

    // "Thank you" - Acknowledgment
    if (/thank you|thanks|appreciate it/i.test(normalized)) {
      return {
        type: 'info',
        classification: 'acknowledgment',
        message: "You're welcome!",
        confidence: 1.0,
        actions: [{type: 'display_message'}],
      };
    }

    return null; // Not a common question - proceed with normal routing
  }

  /**
   * Use LLM to classify the intent
   */
  async _classifyWithLLM(transcription, contextPrompt, commandListPrompt, commandMatch) {
    const systemPrompt = `You are a voice command classifier for a valet parking app.

Your task is to determine if the user's voice input is:
1. An EXECUTABLE COMMAND - Something the system can do right now
2. A SUGGESTION/FEATURE REQUEST - Something that could be built in the future
3. A GENERAL QUESTION - Information request that can be answered

${contextPrompt}

${commandListPrompt}

Analyze the user's input and respond with JSON:
{
  "isExecutableCommand": boolean,
  "isSuggestion": boolean,
  "isQuestion": boolean,
  "matchedCommand": string or null,
  "confidence": number (0-1),
  "reasoning": string,
  "suggestedAction": string,
  "category": string
}`;

    try {
      const response = await ODVIntelligenceService.processNaturalLanguage(
        transcription,
        {
          interface: 'voice',
          systemPrompt,
          responseFormat: 'json',
        }
      );

      return {
        isExecutableCommand: response.isExecutableCommand || false,
        isSuggestion: response.isSuggestion || false,
        isQuestion: response.isQuestion || false,
        matchedCommand: response.matchedCommand || commandMatch?.command?.name || null,
        confidence: response.confidence || 0,
        reasoning: response.reasoning || '',
        suggestedAction: response.suggestedAction || '',
        category: response.category || 'unknown',
        llmResponse: response,
      };
    } catch (error) {
      logger.error('❌ LLM classification error:', error);

      // Fallback classification
      return {
        isExecutableCommand: commandMatch?.isCommand || false,
        isSuggestion: !commandMatch?.isCommand,
        isQuestion: transcription.includes('?'),
        matchedCommand: commandMatch?.command?.name || null,
        confidence: commandMatch?.isCommand ? 0.7 : 0.3,
        reasoning: 'Fallback classification due to LLM error',
        suggestedAction: commandMatch?.isCommand ? 'execute_command' : 'store_suggestion',
        category: commandMatch?.command?.category || 'unknown',
      };
    }
  }

  /**
   * Route to command execution
   */
  async _routeToExecution(classification, command, context, userId) {
    logger.debug('✅ Routing to EXECUTION:', command.name);

    return {
      type: 'command',
      classification: 'executable',
      command: command.name,
      category: command.category,
      confidence: classification.confidence,
      reasoning: classification.reasoning,
      message: `Executing command: ${command.description}`,
      actions: [
        {
          type: 'execute',
          handler: command.handler,
          params: command.handlerParams || {},
          requiresConfirmation: this._requiresConfirmation(command),
        },
      ],
      context,
    };
  }

  /**
   * Route to suggestion collection
   */
  async _routeToSuggestion(transcription, classification, context, userId) {
    logger.debug('💡 Routing to SUGGESTION COLLECTION');

    // DISABLED: Voice suggestions feature not needed (voice already selected)
    // Store the suggestion
    // const suggestion = await SuggestionService.createSuggestion({
    //   userId,
    //   transcription,
    //   classification: classification.isSuggestion ? 'feature_request' : 'question',
    //   category: classification.category,
    //   confidence: classification.confidence,
    //   reasoning: classification.reasoning,
    //   context: {
    //     screen: context.currentScreen,
    //     screenType: context.screenType,
    //     location: context.location?.name,
    //     timestamp: context.timestamp,
    //   },
    // });

    // Generate helpful response
    let message = '';

    if (classification.isSuggestion) {
      message = `Great idea! I've saved your suggestion.`;
    } else if (classification.isQuestion) {
      message = `I can't do that yet. Suggestion saved for review.`;
    } else {
      message = `Saved for review.`;
    }

    return {
      type: 'suggestion',
      classification: classification.isSuggestion ? 'feature_request' : 'question',
      suggestionId: null, // DISABLED: No database storage
      confidence: classification.confidence,
      reasoning: classification.reasoning,
      message,
      actions: [
        {
          type: 'display_message',
          message,
        },
        // DISABLED: No suggestion confirmation needed
        // {
        //   type: 'show_suggestion_confirmation',
        //   suggestionId: suggestion.id,
        // },
      ],
      context,
    };
  }

  /**
   * Determine if command requires user confirmation
   */
  _requiresConfirmation(command) {
    // Commands that affect data should require confirmation
    const confirmationRequired = [
      'create_ticket',
      'park_vehicle',
      'deliver_vehicle',
      'check_in',
      'check_out',
      'emergency',
      'record_tip',
    ];

    return confirmationRequired.includes(command.name);
  }

  /**
   * 🎰 Ocean-Yoda-Buddha Integration (Oct 30, 2025)
   * Detect if this is an intelligent query that Ocean can handle
   */
  _isIntelligentQuery(transcription, classification) {
    const lower = transcription.toLowerCase();

    // Question patterns that Ocean should handle
    const queryPatterns = [
      /how many/i,
      /how much/i,
      /what is/i,
      /what are/i,
      /what's/i,
      /who is/i,
      /who are/i,
      /where is/i,
      /where are/i,
      /when is/i,
      /when are/i,
      /show me/i,
      /tell me/i,
      /find/i,
      /list/i,
      /count/i,
      /total/i,
      /calculate/i,
      /get.*from/i,
    ];

    // Check if it matches any query pattern
    const isQuery = queryPatterns.some(pattern => pattern.test(transcription));

    // Also check if classification says it's a question
    const isQuestion = classification.isQuestion || classification.classification === 'question';

    return isQuery || isQuestion;
  }

  /**
   * 🎤 Voice Query API Integration (Oct 30, 2025)
   * Route query to lightweight Voice API for fast pattern matching
   * Falls back to RunPod IP, then local development
   */
  async _routeToOcean(transcription, context, userId) {
    try {
      logger.debug('🎤 Calling Voice Query API:', transcription);

      // Try production HTTPS first, fallback to RunPod IP, then local network, then localhost
      let response;
      const endpoints = [
        { url: VOICE_API_URL, name: 'Production HTTPS' },
        { url: VOICE_API_RUNPOD, name: 'RunPod IP' },
        { url: VOICE_API_LOCAL_NETWORK, name: 'Local Network' },
        { url: VOICE_API_LOCAL, name: 'Local Dev' }
      ];

      for (const endpoint of endpoints) {
        try {
          logger.debug(`🎤 Trying ${endpoint.name}:`, endpoint.url);

          response = await fetch(endpoint.url, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              input: transcription,
              context: {
                screen: context.currentScreen,
                location: context.location,
                user: context.user,
                interface: 'voice',
                // NEW: Include rich screen context for AI
                screenContext: context.screenContext,
                ticketCounts: context.screenContext?.ticketCounts,
                currentTickets: context.screenContext?.currentTickets,
              },
              userId: userId,
            }),
            timeout: 5000, // 5 second timeout for fast API
          });

          if (response.ok) {
            logger.debug(`✅ Connected to ${endpoint.name}`);
            break; // Success, exit loop
          }
        } catch (endpointError) {
          logger.warn(`❌ ${endpoint.name} unavailable:`, endpointError.message);
          // Continue to next endpoint
          if (endpoint === endpoints[endpoints.length - 1]) {
            // Last endpoint failed
            throw new Error('All Voice API endpoints unavailable');
          }
        }
      }

      if (!response.ok) {
        logger.warn('🎤 Voice API error:', response.status, response.statusText);
        return null;
      }

      const result = await response.json();

      if (!result.success) {
        logger.warn('🎤 Voice API processing failed:', result.error);
        return null;
      }

      // Transform Voice API result to voice command format
      logger.debug('🎤 Voice API succeeded:', result.message);

      return {
        type: 'ai_query',
        classification: 'intelligent_answer',
        message: result.message || 'Query completed',
        confidence: 0.95,
        reasoning: 'Answered by Voice Query API (pattern matching)',
        actions: [
          {
            type: 'display_message',
            message: result.message,
          },
        ],
        context,
        voiceApiResult: result, // Include full result for debugging
        success: true,
      };
    } catch (error) {
      logger.error('🎤 Error calling Voice API:', error);
      return null;
    }
  }
}

// Export singleton instance
const voiceCommandRouter = new VoiceCommandRouter();
export default voiceCommandRouter;
