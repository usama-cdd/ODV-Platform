/**
 * ConversationStateManager
 * Manages multi-turn conversations for Voice AI
 *
 * Handles:
 * - Intent disambiguation ("Did you mean X or Y?")
 * - Required entity collection ("Which location?" "What time?")
 * - Conversation context (remembers what user said before)
 * - Confidence-based follow-up questions
 */

import logger from '../../utils/logger/LoggerService';

class ConversationStateManager {
  constructor() {
    // Active conversations by userId
    this.conversations = new Map();

    // Conversation timeout (5 minutes of inactivity = reset)
    this.conversationTimeout = 5 * 60 * 1000;

    // Confidence thresholds
    this.thresholds = {
      highConfidence: 0.85,   // Execute immediately
      mediumConfidence: 0.60, // Ask for confirmation
      lowConfidence: 0.40,    // Ask clarifying question
      // Below 0.40 = "I didn't understand"
    };
  }

  /**
   * Process user input with conversation context
   */
  async processWithContext(userId, transcription, classification) {
    try {
      // Get or create conversation state
      const conversation = this.getConversation(userId);

      // Add new turn to history
      this.addTurn(userId, {
        role: 'user',
        text: transcription,
        classification,
        timestamp: Date.now(),
      });

      // Check if we're waiting for a specific response
      if (conversation.waitingFor) {
        return await this.handleExpectedResponse(userId, transcription, classification);
      }

      // Analyze confidence and decide next action
      const confidence = classification.confidence || 0;

      if (confidence >= this.thresholds.highConfidence) {
        // High confidence - execute immediately
        logger.debug(`✅ High confidence (${confidence}), executing command`);
        return {
          action: 'execute',
          confidence,
          needsFollowUp: false,
        };
      } else if (confidence >= this.thresholds.mediumConfidence) {
        // Medium confidence - confirm before executing
        logger.debug(`⚠️ Medium confidence (${confidence}), asking for confirmation`);
        return await this.requestConfirmation(userId, classification);
      } else if (confidence >= this.thresholds.lowConfidence) {
        // Low confidence - ask clarifying question
        logger.debug(`❓ Low confidence (${confidence}), asking clarifying question`);
        return await this.requestClarification(userId, classification);
      } else {
        // Very low confidence - didn't understand
        logger.debug(`❌ Very low confidence (${confidence}), didn't understand`);
        return {
          action: 'didnt_understand',
          confidence,
          message: this.getDidntUnderstandMessage(conversation),
        };
      }
    } catch (error) {
      logger.error('❌ Error processing with context:', error);
      return {
        action: 'error',
        message: "I'm having trouble processing that. Please try again.",
      };
    }
  }

  /**
   * Request confirmation for medium-confidence commands
   */
  async requestConfirmation(userId, classification) {
    const conversation = this.getConversation(userId);

    // Build confirmation message based on classification
    const confirmationMessage = this.buildConfirmationMessage(classification);

    // Set conversation state to wait for yes/no
    conversation.waitingFor = {
      type: 'confirmation',
      originalClassification: classification,
      question: confirmationMessage,
      timestamp: Date.now(),
    };

    this.addTurn(userId, {
      role: 'assistant',
      text: confirmationMessage,
      timestamp: Date.now(),
    });

    return {
      action: 'request_confirmation',
      message: confirmationMessage,
      classification,
      needsFollowUp: true,
    };
  }

  /**
   * Request clarification for low-confidence commands
   */
  async requestClarification(userId, classification) {
    const conversation = this.getConversation(userId);

    // Determine what's unclear and ask about it
    const clarifyingQuestion = this.buildClarifyingQuestion(classification);

    // Set conversation state to wait for clarification
    conversation.waitingFor = {
      type: 'clarification',
      originalClassification: classification,
      question: clarifyingQuestion,
      timestamp: Date.now(),
    };

    this.addTurn(userId, {
      role: 'assistant',
      text: clarifyingQuestion,
      timestamp: Date.now(),
    });

    return {
      action: 'request_clarification',
      message: clarifyingQuestion,
      classification,
      needsFollowUp: true,
    };
  }

  /**
   * Handle expected response (confirmation or clarification)
   */
  async handleExpectedResponse(userId, transcription, classification) {
    const conversation = this.getConversation(userId);
    const waiting = conversation.waitingFor;

    if (!waiting) {
      return null;
    }

    // Check if response timed out (>2 minutes)
    if (Date.now() - waiting.timestamp > 2 * 60 * 1000) {
      logger.debug('⏰ Conversation timed out, resetting');
      this.clearWaitingState(userId);
      return null;
    }

    if (waiting.type === 'confirmation') {
      return this.handleConfirmationResponse(userId, transcription);
    } else if (waiting.type === 'clarification') {
      return this.handleClarificationResponse(userId, transcription, classification);
    } else if (waiting.type === 'missing_entity') {
      return this.handleMissingEntityResponse(userId, transcription, classification);
    }

    return null;
  }

  /**
   * Handle yes/no confirmation response
   */
  handleConfirmationResponse(userId, transcription) {
    const normalized = transcription.toLowerCase().trim();
    const conversation = this.getConversation(userId);
    const waiting = conversation.waitingFor;

    // Check for yes/affirmative
    if (/\b(yes|yeah|yep|sure|okay|ok|confirm|do it|go ahead)\b/i.test(normalized)) {
      logger.debug('✅ User confirmed, executing command');
      const originalClassification = waiting.originalClassification;
      this.clearWaitingState(userId);

      return {
        action: 'execute',
        confidence: 1.0, // User confirmed, high confidence now
        classification: originalClassification,
        needsFollowUp: false,
      };
    }

    // Check for no/negative
    if (/\b(no|nope|cancel|never mind|stop|don't)\b/i.test(normalized)) {
      logger.debug('❌ User cancelled, not executing');
      this.clearWaitingState(userId);

      return {
        action: 'cancelled',
        message: "Okay, I won't do that. How can I help you instead?",
        needsFollowUp: false,
      };
    }

    // Unclear response - ask again
    return {
      action: 'request_confirmation',
      message: "I didn't catch that. Please say 'yes' to confirm or 'no' to cancel.",
      needsFollowUp: true,
    };
  }

  /**
   * Handle clarification response
   */
  handleClarificationResponse(userId, transcription, classification) {
    const conversation = this.getConversation(userId);
    const waiting = conversation.waitingFor;

    // Merge new info with original classification
    const mergedClassification = {
      ...waiting.originalClassification,
      ...classification,
      confidence: Math.max(
        waiting.originalClassification.confidence || 0,
        classification.confidence || 0
      ) + 0.2, // Boost confidence since user provided more info
    };

    this.clearWaitingState(userId);

    // Check if we have enough info now
    if (mergedClassification.confidence >= this.thresholds.mediumConfidence) {
      logger.debug('✅ Got clarification, confidence improved');
      return {
        action: 'execute',
        confidence: mergedClassification.confidence,
        classification: mergedClassification,
        needsFollowUp: false,
      };
    } else {
      // Still not enough - ask another question
      logger.debug('⚠️ Still unclear after clarification');
      return this.requestClarification(userId, mergedClassification);
    }
  }

  /**
   * Handle missing entity collection
   */
  handleMissingEntityResponse(userId, transcription, classification) {
    const conversation = this.getConversation(userId);
    const waiting = conversation.waitingFor;
    const entityName = waiting.entityName;
    const entityValue = this.extractEntity(transcription, entityName);

    if (entityValue) {
      // Got the entity! Add it to original classification
      const updatedClassification = {
        ...waiting.originalClassification,
        entities: {
          ...waiting.originalClassification.entities,
          [entityName]: entityValue,
        },
        confidence: (waiting.originalClassification.confidence || 0) + 0.15,
      };

      this.clearWaitingState(userId);

      // Check if we need more entities
      const stillMissing = this.getMissingRequiredEntities(updatedClassification);
      if (stillMissing.length > 0) {
        return this.requestMissingEntity(userId, updatedClassification, stillMissing[0]);
      }

      // All entities collected - execute!
      return {
        action: 'execute',
        confidence: updatedClassification.confidence,
        classification: updatedClassification,
        needsFollowUp: false,
      };
    } else {
      // Didn't get the entity - ask again
      return {
        action: 'request_entity',
        message: `I still need to know ${entityName}. ${waiting.question}`,
        needsFollowUp: true,
      };
    }
  }

  /**
   * Request missing required entity
   */
  requestMissingEntity(userId, classification, entityName) {
    const conversation = this.getConversation(userId);
    const question = this.buildEntityQuestion(entityName, classification);

    conversation.waitingFor = {
      type: 'missing_entity',
      entityName,
      originalClassification: classification,
      question,
      timestamp: Date.now(),
    };

    this.addTurn(userId, {
      role: 'assistant',
      text: question,
      timestamp: Date.now(),
    });

    return {
      action: 'request_entity',
      message: question,
      entityName,
      needsFollowUp: true,
    };
  }

  /**
   * Build confirmation message
   */
  buildConfirmationMessage(classification) {
    const { matchedCommand, entities } = classification;

    if (matchedCommand === 'create_ticket') {
      const vehicle = entities?.vehicle || {};
      return `Create a ticket for a ${vehicle.color || ''} ${vehicle.make || 'vehicle'}?`;
    }

    if (matchedCommand === 'park_vehicle') {
      return `Mark this vehicle as parked?`;
    }

    if (matchedCommand === 'deliver_vehicle') {
      return `Deliver this vehicle now?`;
    }

    if (matchedCommand === 'check_in') {
      return `Check in to your current assignment?`;
    }

    // Generic confirmation
    return `Did you want to ${matchedCommand?.replace(/_/g, ' ')}?`;
  }

  /**
   * Build clarifying question based on ambiguous classification
   */
  buildClarifyingQuestion(classification) {
    const { matchedCommand, entities, category } = classification;

    // If multiple possible commands, ask which one
    if (classification.possibleCommands?.length > 1) {
      const commands = classification.possibleCommands.slice(0, 3);
      return `Did you want to ${commands.join(', or ')}?`;
    }

    // If category is clear but command is not
    if (category === 'ticket' && !matchedCommand) {
      return `What would you like to do with tickets? Create, view, or update?`;
    }

    if (category === 'assignment' && !matchedCommand) {
      return `What would you like to do with assignments? Check in, check out, or view schedule?`;
    }

    // Generic clarification
    return `I'm not sure what you want to do. Can you rephrase that?`;
  }

  /**
   * Build entity-specific question
   */
  buildEntityQuestion(entityName, classification) {
    const questions = {
      location: "Which location are you at?",
      client: "Which client is this for?",
      time: "What time?",
      vehicle: "What vehicle? Tell me the color and make.",
      amount: "How much?",
      person: "Who is this for?",
    };

    return questions[entityName] || `I need to know: ${entityName}`;
  }

  /**
   * Extract entity from transcription
   */
  extractEntity(transcription, entityName) {
    // This would use the same entity extractors from ODVIntelligenceService
    // For now, return null and let the main service handle it
    return null;
  }

  /**
   * Get missing required entities for a command
   */
  getMissingRequiredEntities(classification) {
    const { matchedCommand, entities } = classification;

    // Define required entities for each command
    const requiredEntities = {
      create_ticket: ['vehicle'],
      park_vehicle: ['location'],
      deliver_vehicle: [],
      check_in: ['location'],
      instant_payout: ['amount', 'person'],
      grant_badge: ['person', 'badge_type'],
    };

    const required = requiredEntities[matchedCommand] || [];
    return required.filter(entity => !entities?.[entity]);
  }

  /**
   * Build "didn't understand" message with context
   */
  getDidntUnderstandMessage(conversation) {
    const recentHistory = conversation.history.slice(-3);

    if (recentHistory.length > 1) {
      return "I'm not sure I understood that. Could you rephrase, or say 'help' to see what I can do?";
    }

    return "I didn't quite catch that. Try saying things like 'create a ticket' or 'check my schedule'.";
  }

  /**
   * Get or create conversation state
   */
  getConversation(userId) {
    if (!this.conversations.has(userId)) {
      this.conversations.set(userId, {
        userId,
        history: [],
        waitingFor: null,
        startedAt: Date.now(),
        lastActivity: Date.now(),
      });
    }

    const conversation = this.conversations.get(userId);
    conversation.lastActivity = Date.now();
    return conversation;
  }

  /**
   * Add turn to conversation history
   */
  addTurn(userId, turn) {
    const conversation = this.getConversation(userId);
    conversation.history.push(turn);

    // Keep last 10 turns only
    if (conversation.history.length > 10) {
      conversation.history = conversation.history.slice(-10);
    }
  }

  /**
   * Clear waiting state
   */
  clearWaitingState(userId) {
    const conversation = this.getConversation(userId);
    conversation.waitingFor = null;
  }

  /**
   * Reset conversation
   */
  resetConversation(userId) {
    this.conversations.delete(userId);
    logger.debug(`🔄 Reset conversation for user ${userId}`);
  }

  /**
   * Get conversation context summary for AI
   */
  getContextSummary(userId) {
    const conversation = this.getConversation(userId);

    return {
      turns: conversation.history.length,
      recentMessages: conversation.history.slice(-3).map(t => ({
        role: t.role,
        text: t.text,
      })),
      waitingFor: conversation.waitingFor?.type || null,
      conversationAge: Date.now() - conversation.startedAt,
    };
  }

  /**
   * Cleanup old conversations (call periodically)
   */
  cleanup() {
    const now = Date.now();
    let cleaned = 0;

    for (const [userId, conversation] of this.conversations.entries()) {
      if (now - conversation.lastActivity > this.conversationTimeout) {
        this.conversations.delete(userId);
        cleaned++;
      }
    }

    if (cleaned > 0) {
      logger.debug(`🧹 Cleaned up ${cleaned} old conversations`);
    }
  }
}

// Export singleton
const conversationStateManager = new ConversationStateManager();

// Cleanup old conversations every 5 minutes
setInterval(() => conversationStateManager.cleanup(), 5 * 60 * 1000);

export default conversationStateManager;
