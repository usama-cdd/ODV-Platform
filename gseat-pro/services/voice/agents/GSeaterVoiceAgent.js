/**
 * GSeat Pro Voice Agent
 * Native voice handler for GSeat-specific commands
 *
 * Handles:
 * - Ticket operations (park, deliver, check status)
 * - Quick actions (tip recording, incident reports)
 * - Navigation (show tickets, go to history)
 */

import logger from '../../../utils/logger/LoggerService';
import screenContextService from '../ScreenContextService';
import VoiceCommandEmitter from '../VoiceCommandEmitter';
import LifecycleEngine from '../LifecycleEngine';

class GSeaterVoiceAgent {
  constructor() {
    this.config = {
      enabled: true,
      tier: 'opal',
      personality: 'helpful_valet',

      // Voice command patterns this agent handles
      patterns: [
        /\b(park|parking|parked)\b.*\b(vehicle|car|truck|suv)\b/i,
        /\b(deliver|retrieve|bring|get)\b.*\b(vehicle|car|truck|suv)\b/i,
        /\bcheck\b.*\b(status|ticket|vehicle)\b/i,
        /\bshow\b.*\b(tickets|my tickets|active tickets)\b/i,
        /\b(record|log|add)\b.*\btip\b/i,
        /\b(report|incident|problem|issue)\b/i,
        /\b(go|navigate|show)\b.*\b(home|tickets|history|profile)\b/i,
      ],

      // Example voice commands
      examples: [
        {
          input: "Park a black Tesla Model 3",
          capability: "park_vehicle",
          entities: { action: "park", color: "black", make: "Tesla", model: "Model 3" }
        },
        {
          input: "Deliver ticket 1234",
          capability: "deliver_vehicle",
          entities: { action: "deliver", ticketNumber: "1234" }
        },
        {
          input: "Show my active tickets",
          capability: "view_tickets",
          entities: { scope: "active" }
        },
        {
          input: "Record a $20 tip",
          capability: "record_tip",
          entities: { amount: 20 }
        }
      ]
    };
  }

  /**
   * Check if command matches this agent's patterns
   */
  matches(transcription) {
    return this.config.patterns.some(pattern => pattern.test(transcription));
  }

  /**
   * Main voice command handler
   */
  async handleVoiceCommand(transcription, context) {
    try {
      logger.debug('🎤 GSeaterVoiceAgent processing:', transcription);

      // Check for special screen-specific contexts first
      const screenContext = await screenContextService.getFullContext();
      if (screenContext?.currentScreen === 'parking_location_input') {
        logger.debug('🅿️ Parking location context detected. Emitting transcription.');
        VoiceCommandEmitter.emit('onParkingLocationTranscribed', { transcription });
        return {
          success: true,
          type: 'command',
          message: 'Location captured.',
          requiresConfirmation: false,
          tier: this.config.tier
        };
      }

      // If no special context, proceed with normal intent parsing
      const intent = this.parseIntent(transcription, context);

      logger.debug('🧠 Parsed intent:', intent);

      // Route to appropriate handler
      switch (intent.capability) {
        case 'park_vehicle':
          return await this.handleParkVehicle(intent, context);

        case 'deliver_vehicle':
          return await this.handleDeliverVehicle(intent, context);

        case 'request_vehicle':
          return await this.handleRequestVehicle(intent, context);

        case 'mark_ready':
          return await this.handleMarkReady(intent, context);

        case 'view_tickets':
          return await this.handleViewTickets(intent, context);

        case 'record_tip':
          return await this.handleRecordTip(intent, context);

        case 'navigate':
          return await this.handleNavigate(intent, context);

        default:
          return {
            success: false,
            message: "I didn't understand that command. Try asking about parking, delivering, or viewing tickets.",
            requiresConfirmation: false
          };
      }
    } catch (error) {
      logger.error('❌ GSeater voice handler error:', error);
      return {
        success: false,
        message: "Sorry, I encountered an error processing that command.",
        error: error.message
      };
    }
  }

  /**
   * Parse voice command into structured intent
   * Enhanced with lifecycle-aware confidence scoring
   */
  parseIntent(transcription, context = {}) {
    const lowerText = transcription.toLowerCase();
    let baseIntent = null;

    // Check for parking
    if (/\b(park|parking)\b/i.test(transcription)) {
      baseIntent = {
        capability: 'park_vehicle',
        action: 'park_vehicle',
        lifecycle: 'ticket',
        entities: this.extractVehicleDetails(transcription),
        confidence: 0.8,
        requiresConfirmation: true
      };
    }

    // Check for delivery
    else if (/\b(deliver|retrieve|bring|get)\b.*\b(vehicle|car|ticket)\b/i.test(transcription)) {
      baseIntent = {
        capability: 'deliver_vehicle',
        action: 'deliver_vehicle',
        lifecycle: 'ticket',
        entities: this.extractTicketNumber(transcription),
        confidence: 0.8,
        requiresConfirmation: true
      };
    }

    // Check for request vehicle
    else if (/\b(request|need|want)\b.*\b(vehicle|car)\b/i.test(transcription)) {
      baseIntent = {
        capability: 'request_vehicle',
        action: 'request_vehicle',
        lifecycle: 'ticket',
        entities: this.extractTicketNumber(transcription),
        confidence: 0.8,
        requiresConfirmation: true
      };
    }

    // Check for mark ready
    else if (/\b(ready|mark ready|vehicle ready)\b/i.test(transcription)) {
      baseIntent = {
        capability: 'mark_ready',
        action: 'mark_ready',
        lifecycle: 'ticket',
        entities: this.extractTicketNumber(transcription),
        confidence: 0.8,
        requiresConfirmation: true
      };
    }

    // Check for view tickets
    else if (/\bshow\b.*\btickets\b/i.test(transcription) || /\bmy tickets\b/i.test(transcription)) {
      baseIntent = {
        capability: 'view_tickets',
        entities: { scope: lowerText.includes('active') ? 'active' : 'all' },
        confidence: 0.9,
        requiresConfirmation: false
      };
    }

    // Check for tip recording
    else if (/\b(record|log|add)\b.*\btip\b/i.test(transcription)) {
      baseIntent = {
        capability: 'record_tip',
        entities: this.extractTipAmount(transcription),
        confidence: 0.8,
        requiresConfirmation: true
      };
    }

    // Check for navigation
    else if (/\b(go|navigate|show)\b.*\b(home|tickets|history|profile)\b/i.test(transcription)) {
      baseIntent = {
        capability: 'navigate',
        entities: this.extractDestination(transcription),
        confidence: 0.9,
        requiresConfirmation: false
      };
    }

    // Unknown command
    else {
      return {
        capability: 'unknown',
        entities: {},
        confidence: 0,
        requiresConfirmation: false
      };
    }

    // Enhance confidence based on lifecycle validity (if applicable)
    if (baseIntent.lifecycle && baseIntent.action) {
      const currentState = context.screenContext?.currentTicket?.status || 'intake';
      const enhancedConfidence = LifecycleEngine.enhanceConfidence(
        baseIntent.lifecycle,
        currentState,
        baseIntent.action,
        baseIntent.confidence * 100
      );
      baseIntent.confidence = enhancedConfidence / 100;
      baseIntent.lifecycleEnhanced = true;

      logger.debug(`🔄 Lifecycle confidence enhancement: ${(baseIntent.confidence * 100).toFixed(0)}% (state: ${currentState}, action: ${baseIntent.action})`);
    }

    return baseIntent;
  }

  /**
   * Extract vehicle details from transcription
   */
  extractVehicleDetails(transcription) {
    const colorMatch = transcription.match(/\b(black|white|red|blue|silver|gray|grey|green|yellow|orange)\b/i);
    const makeMatch = transcription.match(/\b(tesla|toyota|honda|ford|chevrolet|bmw|mercedes|audi|lexus|nissan|mazda|subaru|volkswagen|porsche|ferrari|lamborghini)\b/i);
    const modelMatch = transcription.match(/\b(model [a-z0-9]+|camry|corolla|civic|accord|f-150|silverado|3 series|c-class|a4|rx|altima|cx-5|outback|911)\b/i);

    return {
      color: colorMatch ? colorMatch[1] : null,
      make: makeMatch ? makeMatch[1] : null,
      model: modelMatch ? modelMatch[1] : null
    };
  }

  /**
   * Extract ticket number from transcription
   */
  extractTicketNumber(transcription) {
    const ticketMatch = transcription.match(/\b(ticket|number|#)?\s*(\d{3,6})\b/i);
    return {
      ticketNumber: ticketMatch ? ticketMatch[2] : null
    };
  }

  /**
   * Extract tip amount from transcription
   */
  extractTipAmount(transcription) {
    const amountMatch = transcription.match(/\$?\s*(\d+(?:\.\d{2})?)\b/i);
    return {
      amount: amountMatch ? parseFloat(amountMatch[1]) : null
    };
  }

  /**
   * Extract navigation destination from transcription
   */
  extractDestination(transcription) {
    const destMatch = transcription.match(/\b(home|tickets|history|profile)\b/i);
    return {
      destination: destMatch ? destMatch[1].toLowerCase() : 'home'
    };
  }

  /**
   * Handle park vehicle commands
   */
  async handleParkVehicle(intent, context) {
    const { color, make, model } = intent.entities;

    // Get current ticket state from context
    const currentTicket = context.screenContext?.currentTicket;
    const currentState = currentTicket?.status || 'intake';

    // Validate action against lifecycle
    const validation = LifecycleEngine.validateAction(
      'ticket',
      currentState,
      'park_vehicle'
    );

    if (!validation.valid) {
      logger.warn('❌ Invalid park_vehicle action:', validation);
      return {
        success: false,
        message: validation.reason,
        suggestion: validation.suggestion,
        currentState: currentState,
        requiresConfirmation: false
      };
    }

    // Build vehicle description
    const vehicleDesc = [color, make, model].filter(Boolean).join(' ') || 'vehicle';

    return {
      success: true,
      type: 'command',
      message: `Ready to park ${vehicleDesc}. Please confirm to create the ticket.`,
      requiresConfirmation: true,
      actions: [{
        type: 'park_vehicle',
        vehicleDetails: intent.entities,
        requiresConfirmation: true
      }],
      tier: this.config.tier,
      lifecycleValidated: true,
      targetState: validation.targetState
    };
  }

  /**
   * Handle deliver vehicle commands
   */
  async handleDeliverVehicle(intent, context) {
    const { ticketNumber } = intent.entities;

    if (!ticketNumber) {
      return {
        success: false,
        message: "I couldn't find a ticket number. Please say the ticket number you want to deliver.",
        requiresConfirmation: false
      };
    }

    // Get current ticket state from context
    const currentTicket = context.screenContext?.currentTicket;
    const currentState = currentTicket?.status || 'ready';

    // Validate action against lifecycle
    const validation = LifecycleEngine.validateAction(
      'ticket',
      currentState,
      'deliver_vehicle'
    );

    if (!validation.valid) {
      logger.warn('❌ Invalid deliver_vehicle action:', validation);
      return {
        success: false,
        message: validation.reason,
        suggestion: validation.suggestion,
        currentState: currentState,
        requiresConfirmation: false
      };
    }

    return {
      success: true,
      type: 'command',
      message: `Ready to deliver ticket ${ticketNumber}. Please confirm.`,
      requiresConfirmation: true,
      actions: [{
        type: 'deliver_vehicle',
        ticketNumber: ticketNumber,
        requiresConfirmation: true
      }],
      tier: this.config.tier,
      lifecycleValidated: true,
      targetState: validation.targetState
    };
  }

  /**
   * Handle request vehicle commands
   */
  async handleRequestVehicle(intent, context) {
    const { ticketNumber } = intent.entities;

    if (!ticketNumber) {
      return {
        success: false,
        message: "I couldn't find a ticket number. Please say the ticket number you want to request.",
        requiresConfirmation: false
      };
    }

    // Get current ticket state from context
    const currentTicket = context.screenContext?.currentTicket;
    const currentState = currentTicket?.status || 'parked';

    // Validate action against lifecycle
    const validation = LifecycleEngine.validateAction(
      'ticket',
      currentState,
      'request_vehicle'
    );

    if (!validation.valid) {
      logger.warn('❌ Invalid request_vehicle action:', validation);
      return {
        success: false,
        message: validation.reason,
        suggestion: validation.suggestion,
        currentState: currentState,
        requiresConfirmation: false
      };
    }

    return {
      success: true,
      type: 'command',
      message: `Ready to request ticket ${ticketNumber}. Please confirm.`,
      requiresConfirmation: true,
      actions: [{
        type: 'request_vehicle',
        ticketNumber: ticketNumber,
        requiresConfirmation: true
      }],
      tier: this.config.tier,
      lifecycleValidated: true,
      targetState: validation.targetState
    };
  }

  /**
   * Handle mark ready commands
   */
  async handleMarkReady(intent, context) {
    const { ticketNumber } = intent.entities;

    if (!ticketNumber) {
      return {
        success: false,
        message: "I couldn't find a ticket number. Please say the ticket number that's ready.",
        requiresConfirmation: false
      };
    }

    // Get current ticket state from context
    const currentTicket = context.screenContext?.currentTicket;
    const currentState = currentTicket?.status || 'requested';

    // Validate action against lifecycle
    const validation = LifecycleEngine.validateAction(
      'ticket',
      currentState,
      'mark_ready'
    );

    if (!validation.valid) {
      logger.warn('❌ Invalid mark_ready action:', validation);
      return {
        success: false,
        message: validation.reason,
        suggestion: validation.suggestion,
        currentState: currentState,
        requiresConfirmation: false
      };
    }

    return {
      success: true,
      type: 'command',
      message: `Ready to mark ticket ${ticketNumber} as ready. Please confirm.`,
      requiresConfirmation: true,
      actions: [{
        type: 'mark_ready',
        ticketNumber: ticketNumber,
        requiresConfirmation: true
      }],
      tier: this.config.tier,
      lifecycleValidated: true,
      targetState: validation.targetState
    };
  }

  /**
   * Handle view tickets commands
   */
  async handleViewTickets(intent, context) {
    const { scope } = intent.entities;

    return {
      success: true,
      type: 'command',
      message: `Showing your ${scope} tickets.`,
      requiresConfirmation: false,
      actions: [{
        type: 'navigate',
        screen: 'TicketList',
        params: { filter: scope }
      }],
      tier: this.config.tier
    };
  }

  /**
   * Handle record tip commands
   */
  async handleRecordTip(intent, context) {
    const { amount } = intent.entities;

    if (!amount) {
      return {
        success: false,
        message: "I couldn't find a tip amount. Please say the dollar amount.",
        requiresConfirmation: false
      };
    }

    return {
      success: true,
      type: 'command',
      message: `Recording a $${amount.toFixed(2)} tip. Please confirm.`,
      requiresConfirmation: true,
      actions: [{
        type: 'record_tip',
        amount: amount,
        requiresConfirmation: true
      }],
      tier: this.config.tier
    };
  }

  /**
   * Handle navigation commands
   */
  async handleNavigate(intent, context) {
    const { destination } = intent.entities;

    const screenMap = {
      'home': 'Home',
      'tickets': 'TicketList',
      'history': 'TicketHistory',
      'profile': 'Profile'
    };

    const screen = screenMap[destination] || 'Home';

    return {
      success: true,
      type: 'command',
      message: `Navigating to ${destination}.`,
      requiresConfirmation: false,
      actions: [{
        type: 'navigate',
        screen: screen
      }],
      tier: this.config.tier
    };
  }
}

// Export singleton instance
const gSeaterVoiceAgent = new GSeaterVoiceAgent();
export default gSeaterVoiceAgent;
