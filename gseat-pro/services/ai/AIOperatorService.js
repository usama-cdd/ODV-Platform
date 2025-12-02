/**
 * AIOperatorService - Intelligent phone operator for ODV Platform
 * 
 * Provides context-aware AI assistance for incoming phone calls using:
 * - ODV Brain for context and intelligence
 * - Twilio for call handling and TwiML generation
 * - PTT system for voice interactions
 * - Real-time GSeat Pro data for informed responses
 * 
 * @author ODV Platform Team
 */

import ODVBrainService from '../voice/ODVBrainService';
import ElevenLabsVoiceService from '../voice/ElevenLabsVoiceService';
import PhoneService from '../PhoneService';
import ValetProfileService from '../ValetProfileService';
import Config from 'react-native-config';
import logger from '../../utils/logger/LoggerService';

class AIOperatorService {
  constructor() {
    this.isInitialized = false;
    this.activeOperatorSessions = new Map();
    this.contextCache = new Map();
    this.operatorPersonality = {
      name: 'Opal',
      voice: 'professional-friendly',
      greeting: 'Hello! This is Opal, your AI assistant with Open Door Valet. How can I help you today?'
    };
  }

  /**
   * Initialize the AI Operator system
   */
  async initialize() {
    if (this.isInitialized) return;

    try {
      // Initialize core services
      await ODVBrainService.initialize();
      await ElevenLabsVoiceService.initialize();
      
      this.isInitialized = true;
      logger.info('🤖 AI Operator Service initialized - Opal is ready!');
    } catch (error) {
      logger.error('Error initializing AI Operator Service:', error);
      throw error;
    }
  }

  /**
   * Handle incoming call with AI operator
   * @param {Object} callData - Twilio call data
   * @returns {string} TwiML response for call handling
   */
  async handleIncomingCall(callData) {
    try {
      const { CallSid, From, To, CallStatus } = callData;
      
      logger.info(`📞 AI Operator handling call: ${CallSid} from ${From}`);

      // Create operator session
      const session = await this.createOperatorSession(CallSid, From, To);
      
      // Generate context-aware greeting
      const greeting = await this.generateContextualGreeting(From, session);
      
      // Create TwiML response with AI operator
      const twiml = this.generateOperatorTwiML(greeting, session);
      
      return twiml;
    } catch (error) {
      logger.error('Error in AI operator call handling:', error);
      return this.generateFallbackTwiML();
    }
  }

  /**
   * Create operator session with context
   */
  async createOperatorSession(callSid, fromNumber, toNumber) {
    const session = {
      id: callSid,
      fromNumber,
      toNumber,
      startTime: new Date(),
      context: await this.gatherCallContext(fromNumber),
      conversationHistory: [],
      currentIntent: null,
      transferRequested: false
    };

    this.activeOperatorSessions.set(callSid, session);
    return session;
  }

  /**
   * Gather context for incoming call
   */
  async gatherCallContext(phoneNumber) {
    try {
      // Get customer information
      const customerInfo = await this.findCustomerByPhone(phoneNumber);
      
      // Get recent assignments/tickets
      const recentActivity = await this.getRecentCustomerActivity(customerInfo?.id);
      
      // Get current valet availability
      const valetAvailability = await this.getCurrentValetAvailability();
      
      // Get location status
      const locationStatus = await this.getLocationStatus();

      const context = {
        customer: customerInfo,
        recentActivity,
        valetAvailability,
        locationStatus,
        callReason: 'unknown', // Will be determined during conversation
        urgency: 'normal'
      };

      logger.debug('📋 Call context gathered:', context);
      return context;
    } catch (error) {
      logger.error('Error gathering call context:', error);
      return { customer: null, callReason: 'unknown' };
    }
  }

  /**
   * Generate contextual greeting based on caller
   */
  async generateContextualGreeting(phoneNumber, session) {
    const { context } = session;
    
    if (context.customer) {
      // Returning customer
      const customerName = context.customer.name || 'valued customer';
      
      if (context.recentActivity?.length > 0) {
        const lastActivity = context.recentActivity[0];
        return `Hello ${customerName}! This is Opal from Open Door Valet. I see you have a recent ${lastActivity.type} with us. How can I assist you today?`;
      } else {
        return `Hello ${customerName}! This is Opal from Open Door Valet. It's great to hear from you again. How can I help you today?`;
      }
    } else {
      // New caller
      return `Hello! This is Opal, your AI assistant with Open Door Valet. I'm here to help with all your valet parking needs. How can I assist you today?`;
    }
  }

  /**
   * Generate TwiML for AI operator interaction
   */
  generateOperatorTwiML(greeting, session) {
    // Use Config for production APK compatibility
    const webhookUrl = Config.TWILIO_WEBHOOK_BASE_URL || 'https://your-domain.com/webhooks';
    
    return `
      <Response>
        <Say voice="alice">${greeting}</Say>
        <Gather 
          input="speech dtmf" 
          timeout="10" 
          speechTimeout="auto"
          action="${webhookUrl}/ai-operator/process-response"
          method="POST">
          <Say voice="alice">
            You can tell me what you need, or press 1 for valet service, 
            2 for existing reservations, 3 for locations and hours, 
            or 0 to speak with a human operator.
          </Say>
        </Gather>
        <Redirect>${webhookUrl}/ai-operator/no-response</Redirect>
      </Response>
    `;
  }

  /**
   * Process customer response using AI
   */
  async processCustomerResponse(callSid, speechResult, digits) {
    try {
      const session = this.activeOperatorSessions.get(callSid);
      if (!session) {
        throw new Error('Session not found');
      }

      // Analyze customer intent using ODV Brain
      const intent = await this.analyzeCustomerIntent(speechResult, digits, session);
      
      // Update session with intent
      session.currentIntent = intent;
      session.conversationHistory.push({
        timestamp: new Date(),
        type: 'customer',
        content: speechResult || `Pressed ${digits}`,
        intent
      });

      // Generate appropriate response
      const response = await this.generateIntelligentResponse(intent, session);
      
      return this.createResponseTwiML(response, session);
    } catch (error) {
      logger.error('Error processing customer response:', error);
      return this.generateFallbackTwiML();
    }
  }

  /**
   * Analyze customer intent using AI
   */
  async analyzeCustomerIntent(speechText, digits, session) {
    try {
      // Use ODV Brain for intent analysis
      const brainResponse = await ODVBrainService.processVoiceCommand(
        speechText || `dtmf_${digits}`,
        session.context
      );

      // Map to specific intents
      if (digits) {
        switch (digits) {
          case '1': return { type: 'valet_service', confidence: 1.0 };
          case '2': return { type: 'existing_reservation', confidence: 1.0 };
          case '3': return { type: 'location_info', confidence: 1.0 };
          case '0': return { type: 'human_operator', confidence: 1.0 };
          default: return { type: 'unknown', confidence: 0.5 };
        }
      }

      // Analyze speech for intent
      const intent = this.extractIntentFromSpeech(speechText, brainResponse);
      
      logger.debug('🧠 Customer intent analyzed:', intent);
      return intent;
    } catch (error) {
      logger.error('Error analyzing customer intent:', error);
      return { type: 'unknown', confidence: 0.0 };
    }
  }

  /**
   * Extract intent from speech using AI analysis
   */
  extractIntentFromSpeech(speechText, brainResponse) {
    if (!speechText) return { type: 'unknown', confidence: 0.0 };

    const text = speechText.toLowerCase();
    
    // Valet service requests
    if (text.includes('park') || text.includes('valet') || text.includes('car') || text.includes('vehicle')) {
      return { type: 'valet_service', confidence: 0.9, details: { service: 'parking' } };
    }
    
    // Reservation inquiries
    if (text.includes('reservation') || text.includes('booking') || text.includes('appointment')) {
      return { type: 'existing_reservation', confidence: 0.9 };
    }
    
    // Location/hours
    if (text.includes('location') || text.includes('address') || text.includes('hours') || text.includes('open')) {
      return { type: 'location_info', confidence: 0.9 };
    }
    
    // Emergency/urgent
    if (text.includes('emergency') || text.includes('urgent') || text.includes('help')) {
      return { type: 'emergency', confidence: 0.95, urgency: 'high' };
    }
    
    // Human operator request
    if (text.includes('human') || text.includes('person') || text.includes('operator')) {
      return { type: 'human_operator', confidence: 0.9 };
    }

    return { type: 'general_inquiry', confidence: 0.7, text: speechText };
  }

  /**
   * Generate intelligent response based on intent
   */
  async generateIntelligentResponse(intent, session) {
    const { context } = session;
    
    switch (intent.type) {
      case 'valet_service':
        return await this.handleValetServiceRequest(context, intent);
        
      case 'existing_reservation':
        return await this.handleReservationInquiry(context);
        
      case 'location_info':
        return await this.handleLocationInquiry(context);
        
      case 'emergency':
        return await this.handleEmergencyCall(context);
        
      case 'human_operator':
        return this.handleHumanOperatorRequest();
        
      default:
        return this.handleGeneralInquiry(intent, context);
    }
  }

  /**
   * Handle valet service requests
   */
  async handleValetServiceRequest(context, intent) {
    const availability = context.valetAvailability;
    
    if (availability.available > 0) {
      return {
        message: `Great! I can help you with valet service. We currently have ${availability.available} valets available. What location do you need service at, and when would you like your vehicle picked up?`,
        action: 'gather_service_details',
        nextStep: 'collect_location_and_time'
      };
    } else {
      const nextAvailable = availability.nextAvailableTime;
      return {
        message: `I'd be happy to help with valet service. Our next available slot is at ${nextAvailable}. Would you like me to book that for you, or would you prefer a different time?`,
        action: 'offer_alternative_time',
        nextStep: 'confirm_booking'
      };
    }
  }

  /**
   * Handle reservation inquiries
   */
  async handleReservationInquiry(context) {
    if (context.customer && context.recentActivity?.length > 0) {
      const recent = context.recentActivity[0];
      return {
        message: `I found your recent ${recent.type} scheduled for ${recent.scheduledTime} at ${recent.location}. The status is ${recent.status}. Would you like to modify this reservation or check on something specific?`,
        action: 'reservation_details',
        nextStep: 'handle_reservation_action'
      };
    } else {
      return {
        message: `I'd be happy to help you check on a reservation. Could you please provide your phone number or confirmation number so I can look up your booking?`,
        action: 'gather_reservation_info',
        nextStep: 'lookup_reservation'
      };
    }
  }

  /**
   * Handle location inquiries
   */
  async handleLocationInquiry(context) {
    const locations = context.locationStatus;
    const activeLocations = locations.filter(loc => loc.isActive);
    
    return {
      message: `We currently serve ${activeLocations.length} locations. Our main locations include ${activeLocations.slice(0, 3).map(loc => loc.name).join(', ')}. Which location are you interested in, or would you like me to find the closest one to you?`,
      action: 'provide_location_info',
      nextStep: 'specific_location_details'
    };
  }

  /**
   * Handle emergency calls
   */
  async handleEmergencyCall(context) {
    // Immediately escalate to human operator
    return {
      message: `I understand this is urgent. I'm connecting you directly to our emergency response team right now. Please hold for just a moment.`,
      action: 'emergency_transfer',
      nextStep: 'transfer_to_human',
      priority: 'immediate'
    };
  }

  /**
   * Create TwiML response based on AI response
   */
  createResponseTwiML(response, session) {
    // Use Config for production APK compatibility
    const webhookUrl = Config.TWILIO_WEBHOOK_BASE_URL || 'https://your-domain.com/webhooks';
    
    if (response.action === 'emergency_transfer' || response.action === 'transfer_to_human') {
      return `
        <Response>
          <Say voice="alice">${response.message}</Say>
          <Dial>+18555257127</Dial>
        </Response>
      `;
    }

    return `
      <Response>
        <Say voice="alice">${response.message}</Say>
        <Gather 
          input="speech dtmf" 
          timeout="15" 
          speechTimeout="auto"
          action="${webhookUrl}/ai-operator/continue-conversation"
          method="POST">
          <Say voice="alice">Please tell me more, or press 0 if you'd like to speak with a human operator.</Say>
        </Gather>
        <Redirect>${webhookUrl}/ai-operator/no-response</Redirect>
      </Response>
    `;
  }

  /**
   * Generate fallback TwiML for errors
   */
  generateFallbackTwiML() {
    return `
      <Response>
        <Say voice="alice">
          I apologize, but I'm experiencing some technical difficulties. 
          Let me connect you with one of our human operators who can assist you right away.
        </Say>
        <Dial>+18555257127</Dial>
      </Response>
    `;
  }

  // Helper methods for data retrieval
  async findCustomerByPhone(phoneNumber) {
    // Implementation would query customer database
    return null; // Placeholder
  }

  async getRecentCustomerActivity(customerId) {
    // Implementation would query recent assignments/tickets
    return []; // Placeholder
  }

  async getCurrentValetAvailability() {
    // Implementation would check current valet status
    return { available: 3, total: 8, nextAvailableTime: '2:30 PM' }; // Placeholder
  }

  async getLocationStatus() {
    // Implementation would get current location status
    return [
      { name: 'Tesla Supercharger Downtown', isActive: true },
      { name: 'Tesla Supercharger Airport', isActive: true },
      { name: 'Tesla Supercharger Mall', isActive: false }
    ]; // Placeholder
  }
}

// Create singleton instance
const aiOperatorService = new AIOperatorService();

export default aiOperatorService;
