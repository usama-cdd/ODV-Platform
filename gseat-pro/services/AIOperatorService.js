// services/AIOperatorService.js
// AI-powered call routing and operator service

import { supabase, collection, doc, getDoc, getDocs, addDoc, updateDoc, deleteDoc, onSnapshot } from '../utils/supabase';
import { auth } from '../utils/supabase';
import PhoneAccessService from './PhoneAccessService';
import CustomerService from './CustomerService';
import {AIBrainService} from '../../bricksOS/unified-ai/mobile';
import logger from '../utils/logger/LoggerService.js';

/**
 * AI Operator Service
 * Handles intelligent call routing based on natural language understanding
 */
class AIOperatorService {
  constructor() {
    this.activeCallSessions = new Map();
    this.routingRules = this.initializeRoutingRules();
  }

  /**
   * Initialize routing rules and patterns
   */
  initializeRoutingRules() {
    return {
      patterns: {
        speakToPerson: [
          /speak (?:to|with) (.+)/i,
          /connect me (?:to|with) (.+)/i,
          /is (.+) available/i,
          /can I (?:talk|speak) to (.+)/i,
          /get me (.+)/i,
        ],
        vehicleInquiry: [
          /(?:my )?(?:car|vehicle) (?:at|in) (.+)/i,
          /valet (?:at|for) (.+)/i,
          /parked (?:at|in) (.+)/i,
          /pick up (?:from|at) (.+)/i,
        ],
        lostItem: [
          /lost (.*) in (?:my )?(?:car|vehicle)/i,
          /left (.*) in (?:the )?(?:car|vehicle)/i,
          /forgot (.*)/i,
          /missing (.*)/i,
          /find (?:my )?(.*)/i,
        ],
        emergency: [
          /emergency/i,
          /urgent/i,
          /accident/i,
          /damage(?:d)?/i,
          /hit (?:my )?car/i,
          /problem with (?:my )?(?:car|vehicle)/i,
        ],
        generalInquiry: [
          /hours/i,
          /how much/i,
          /cost/i,
          /price/i,
          /location/i,
          /where/i,
        ],
      },

      responses: {
        greeting:
          "Thank you for calling ODV. I'm your AI assistant. How may I direct your call today?",
        clarification:
          "I'd be happy to help. Can you tell me more about {context}?",
        routing:
          "I'll connect you with {target} right away. One moment please.",
        unavailable:
          "I'm sorry, {person} is not available right now. Would you like me to take a message or connect you with someone else?",
        hold: 'Please hold while I find the best person to help you with {issue}.',
        voicemail:
          "I'll transfer you to {person}'s voicemail. They'll get back to you as soon as possible.",
        fallback:
          'Let me connect you with our customer service team who can better assist you.',
        emergency:
          'I understand this is urgent. Let me connect you with a supervisor immediately.',
      },
    };
  }

  /**
   * Handle incoming call with AI routing
   */
  async handleIncomingCall(callData) {
    const {callSid, fromNumber, toNumber} = callData;

    try {
      // Create call session
      const session = {
        callSid,
        fromNumber,
        toNumber,
        startTime: new Date(),
        transcript: '',
        intent: null,
        routingDecision: null,
      };

      this.activeCallSessions.set(callSid, session);

      // Look up caller history
      const callerHistory = await this.getCallerHistory(fromNumber);
      session.callerHistory = callerHistory;

      // Play greeting
      const greeting = await this.generateGreeting(callerHistory);
      await this.playMessage(callSid, greeting);

      // Start listening for caller input
      const transcript = await this.listenAndTranscribe(callSid);
      session.transcript = transcript;

      // Extract intent and route
      const routing = await this.processAndRoute(session);

      // Execute routing decision
      await this.executeRouting(callSid, routing);

      // Log the interaction
      await this.logInteraction(session);
    } catch (error) {
      logger.error('AI Operator error:', error);
      // Fallback to human operator
      await this.fallbackToHuman(callSid);
    } finally {
      this.activeCallSessions.delete(callSid);
    }
  }

  /**
   * Generate personalized greeting based on caller history
   */
  async generateGreeting(callerHistory) {
    if (callerHistory?.isVip) {
      return `Welcome back ${callerHistory.name}. How may I assist you today?`;
    } else if (callerHistory?.lastCallDate) {
      return 'Welcome back to ODV. How can I help you today?';
    }
    return this.routingRules.responses.greeting;
  }

  /**
   * Get caller history from CRM
   */
  async getCallerHistory(phoneNumber) {
    try {
      // Check if customer exists
      const customer = await CustomerService.findByPhone(phoneNumber);
      if (!customer) {
        return null;
      }

      // Get recent interactions
      const recentCalls = await firestore
        .collection('calls')
        .where('phoneNumber', '==', phoneNumber)
        .orderBy('timestamp', 'desc')
        .limit(5)
        .get();

      return {
        customerId: customer.id,
        name: customer.name,
        isVip:
          customer.loyaltyTier === 'platinum' ||
          customer.loyaltyTier === 'gold',
        lastCallDate: recentCalls.docs[0]?.data.timestamp?.toDate(),
        preferredLocations: customer.preferredLocations || [],
        vehicles: customer.vehicles || [],
      };
    } catch (error) {
      logger.error('Error fetching caller history:', error);
      return null;
    }
  }

  /**
   * Process transcript and determine routing
   */
  async processAndRoute(session) {
    const {transcript, callerHistory} = session;

    // Extract intent
    const intent = this.extractIntent(transcript);
    session.intent = intent;

    // Determine routing based on intent
    let routing;

    switch (intent.type) {
      case 'speakToPerson':
        routing = await this.routeToSpecificPerson(intent.entities.personName);
        break;

      case 'vehicleInquiry':
        routing = await this.routeToLocationValet(intent.entities.location);
        break;

      case 'lostItem':
        routing = await this.routeToLostAndFound(intent.entities);
        break;

      case 'emergency':
        routing = await this.routeToSupervisor();
        break;

      case 'generalInquiry':
        routing = await this.routeToAvailableAgent();
        break;

      default:
        routing = await this.routeToAvailableAgent();
    }

    session.routingDecision = routing;
    return routing;
  }

  /**
   * Extract intent from transcript
   */
  extractIntent(transcript) {
    const {patterns} = this.routingRules;

    // Check each pattern category
    for (const [intentType, patternList] of Object.entries(patterns)) {
      for (const pattern of patternList) {
        const match = transcript.match(pattern);
        if (match) {
          return {
            type: intentType,
            confidence: 0.9,
            entities: this.extractEntities(intentType, match),
            rawTranscript: transcript,
          };
        }
      }
    }

    // Default intent if no pattern matches
    return {
      type: 'generalInquiry',
      confidence: 0.5,
      entities: {},
      rawTranscript: transcript,
    };
  }

  /**
   * Extract entities from pattern match
   */
  extractEntities(intentType, match) {
    const entities = {};

    switch (intentType) {
      case 'speakToPerson':
        entities.personName = match[1]?.trim();
        break;
      case 'vehicleInquiry':
        entities.location = match[1]?.trim();
        break;
      case 'lostItem':
        entities.item = match[1]?.trim();
        break;
    }

    return entities;
  }

  /**
   * Route to specific person by name
   */
  async routeToSpecificPerson(personName) {
    try {
      // Search for users matching the name
      const nameParts = personName.toLowerCase().split(' ');

      // Query users
      let query = firestore.collection('users');

      // Search by display name or individual name parts
      const potentialMatches = await query.get();

      const matches = potentialMatches.docs.filter(doc => {
        const userData = doc.data;
        const displayName = (userData.displayName || '').toLowerCase();
        const firstName = (userData.firstName || '').toLowerCase();
        const lastName = (userData.lastName || '').toLowerCase();

        return nameParts.some(
          part =>
            displayName.includes(part) ||
            firstName.includes(part) ||
            lastName.includes(part),
        );
      });

      if (matches.length === 0) {
        return {
          action: 'notFound',
          message: `I couldn't find anyone named ${personName}. Let me connect you with customer service.`,
          fallback: 'customerService',
        };
      }

      if (matches.length === 1) {
        const user = matches[0].data;
        const availability = await this.checkUserAvailability(matches[0].id);

        if (availability.status === 'available') {
          return {
            action: 'transfer',
            target: user.phoneNumber || matches[0].id,
            targetName: user.displayName,
            message: `I'll connect you with ${user.displayName} right away.`,
          };
        } else {
          return {
            action: 'unavailable',
            target: matches[0].id,
            targetName: user.displayName,
            message: `${user.displayName} is currently ${availability.status}. Would you like to leave a message?`,
            alternativeAction: 'voicemail',
          };
        }
      }

      // Multiple matches - need clarification
      return {
        action: 'clarify',
        matches: matches.map(m => ({
          id: m.id,
          name: m.data.displayName,
          department: m.data.department,
        })),
        message: `I found ${matches.length} people with that name. Can you be more specific?`,
      };
    } catch (error) {
      logger.error('Error routing to person:', error);
      return {
        action: 'error',
        fallback: 'customerService',
      };
    }
  }

  /**
   * Route to valet at specific location
   */
  async routeToLocationValet(location) {
    try {
      // Find client by location name
      const clientsSnapshot = await firestore
        .collection('clients')
        .where('name', '==', location)
        .get();

      if (clientsSnapshot.empty) {
        // Try fuzzy match
        const allClients = await firestore.collection('clients').get();
        const fuzzyMatch = allClients.docs.find(doc =>
          doc.data.name?.toLowerCase().includes(location.toLowerCase()),
        );

        if (!fuzzyMatch) {
          return {
            action: 'notFound',
            message:
              "I couldn't find that location. Let me connect you with customer service.",
            fallback: 'customerService',
          };
        }
      }

      const clientId = clientsSnapshot.docs[0]?.id || fuzzyMatch.id;

      // Find active valets at this location
      const activeValets = await this.getActiveValetsAtLocation(clientId);

      if (activeValets.length === 0) {
        return {
          action: 'noActiveStaff',
          message: `I don't see any active valets at ${location} right now. Let me connect you with a supervisor.`,
          fallback: 'supervisor',
        };
      }

      // Select best available valet
      const selectedValet = await this.selectBestValet(activeValets);

      return {
        action: 'transfer',
        target: selectedValet.id,
        targetName: selectedValet.displayName,
        message: `I'll connect you with ${selectedValet.displayName} at ${location}.`,
      };
    } catch (error) {
      logger.error('Error routing to location:', error);
      return {
        action: 'error',
        fallback: 'customerService',
      };
    }
  }

  /**
   * Route to lost and found specialist
   */
  async routeToLostAndFound(entities) {
    try {
      // Find users with lost and found badge
      const specialists = await firestore
        .collection('users')
        .where('badges', 'array-contains', 'lost_and_found_specialist')
        .get();

      const availableSpecialists = [];

      for (const doc of specialists.docs) {
        const availability = await this.checkUserAvailability(doc.id);
        if (availability.status === 'available') {
          availableSpecialists.push({
            id: doc.id,
            ...doc.data,
            availability,
          });
        }
      }

      if (availableSpecialists.length === 0) {
        return {
          action: 'queue',
          queue: 'lostAndFound',
          priority: 'high',
          message:
            'All our lost and found specialists are busy. Please hold and someone will be with you shortly.',
          context: entities,
        };
      }

      const selected = availableSpecialists[0];

      return {
        action: 'transfer',
        target: selected.id,
        targetName: selected.displayName,
        message: `I'll connect you with ${selected.displayName} from our lost and found team.`,
        context: entities,
      };
    } catch (error) {
      logger.error('Error routing to lost and found:', error);
      return {
        action: 'error',
        fallback: 'customerService',
      };
    }
  }

  /**
   * Route to supervisor for emergencies
   */
  async routeToSupervisor() {
    try {
      // Find available supervisors
      const supervisors = await firestore
        .collection('users')
        .where('badges', 'array-contains', 'phone_supervisor')
        .get();

      for (const doc of supervisors.docs) {
        const availability = await this.checkUserAvailability(doc.id);
        if (availability.status === 'available') {
          return {
            action: 'transfer',
            target: doc.id,
            targetName: doc.data.displayName,
            priority: 'urgent',
            message:
              'I understand this is urgent. Let me connect you with a supervisor immediately.',
          };
        }
      }

      // No supervisor available - escalate
      return {
        action: 'escalate',
        priority: 'urgent',
        message:
          'This is being treated as an emergency. Please stay on the line.',
        notification: 'emergency',
      };
    } catch (error) {
      logger.error('Error routing to supervisor:', error);
      return {
        action: 'escalate',
        priority: 'urgent',
      };
    }
  }

  /**
   * Route to any available agent
   */
  async routeToAvailableAgent() {
    try {
      // Find available agents with phone access
      const agents = await firestore
        .collection('users')
        .where('badges', 'array-contains', 'company_main_line_8446381283')
        .get();

      const availableAgents = [];

      for (const doc of agents.docs) {
        const availability = await this.checkUserAvailability(doc.id);
        if (availability.status === 'available') {
          availableAgents.push({
            id: doc.id,
            ...doc.data,
            availability,
            load: availability.currentCalls || 0,
          });
        }
      }

      if (availableAgents.length === 0) {
        return {
          action: 'queue',
          queue: 'general',
          priority: 'normal',
          message:
            'All our agents are currently busy. Please hold and someone will be with you shortly.',
        };
      }

      // Select agent with lowest load
      availableAgents.sort((a, b) => a.load - b.load);
      const selected = availableAgents[0];

      return {
        action: 'transfer',
        target: selected.id,
        targetName: selected.displayName,
        message: `I'll connect you with ${selected.displayName}.`,
      };
    } catch (error) {
      logger.error('Error routing to available agent:', error);
      return {
        action: 'queue',
        queue: 'general',
        priority: 'normal',
      };
    }
  }

  /**
   * Check user availability
   */
  async checkUserAvailability(userId) {
    try {
      const userDoc = await firestore.collection('users').doc(userId).get();

      if (!userDoc.exists) {
        return {status: 'offline'};
      }

      const userData = userDoc.data;
      const phoneAvailability = userData.phoneAvailability || {};

      // Check if status is recent (within 5 minutes)
      const lastUpdated = phoneAvailability.lastUpdated?.toDate();
      const isRecent = lastUpdated && new Date() - lastUpdated < 5 * 60 * 1000;

      if (!isRecent) {
        return {status: 'offline'};
      }

      return {
        status: phoneAvailability.status || 'offline',
        currentCalls: phoneAvailability.currentCalls || 0,
        preferredRouting: phoneAvailability.preferredRouting || 'direct',
      };
    } catch (error) {
      logger.error('Error checking availability:', error);
      return {status: 'offline'};
    }
  }

  /**
   * Get active valets at location
   */
  async getActiveValetsAtLocation(clientId) {
    try {
      // Get current active assignments at location
      const now = new Date();
      const assignmentsSnapshot = await firestore
        .collection('assignments')
        .where('client_id', '==', clientId)
        .where('status', '==', 'active')
        .where('start_time', '<=', now)
        .where('end_time', '>=', now)
        .get();

      const valetIds = assignmentsSnapshot.docs.map(doc => doc.data.valet_id);

      if (valetIds.length === 0) {
        return [];
      }

      // Get valet details
      const valetsSnapshot = await firestore
        .collection('users')
        .where(firestore.FieldPath.documentId(), 'in', valetIds)
        .get();

      return valetsSnapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data,
      }));
    } catch (error) {
      logger.error('Error getting active valets:', error);
      return [];
    }
  }

  /**
   * Select best valet based on availability and performance
   */
  async selectBestValet(valets) {
    // For now, return first available
    // TODO: Implement sophisticated selection based on:
    // - Current call load
    // - Performance metrics
    // - Specializations
    // - Customer history

    for (const valet of valets) {
      const availability = await this.checkUserAvailability(valet.id);
      if (availability.status === 'available') {
        return valet;
      }
    }

    // Return first valet if none available
    return valets[0];
  }

  /**
   * Execute routing decision
   */
  async executeRouting(callSid, routing) {
    try {
      switch (routing.action) {
        case 'transfer':
          await this.transferCall(callSid, routing.target, routing.context);
          break;

        case 'queue':
          await this.addToQueue(callSid, routing);
          break;

        case 'voicemail':
          await this.transferToVoicemail(callSid, routing.target);
          break;

        case 'clarify':
          await this.requestClarification(callSid, routing);
          break;

        case 'escalate':
          await this.escalateCall(callSid, routing);
          break;

        default:
          await this.fallbackToHuman(callSid);
      }
    } catch (error) {
      logger.error('Error executing routing:', error);
      await this.fallbackToHuman(callSid);
    }
  }

  /**
   * Transfer call to target
   */
  async transferCall(callSid, targetId, context) {
    // In production, this would use Twilio's call transfer API
    logger.debug(`Transferring call ${callSid} to ${targetId}`, context);

    // Update call record
    await firestore.collection('calls').doc(callSid).update({
      transferredTo: targetId,
      transferContext: context,
      transferTime: new Date().toISOString(),
    });
  }

  /**
   * Add call to queue
   */
  async addToQueue(callSid, routing) {
    const queueEntry = {
      callSid,
      queue: routing.queue,
      priority: routing.priority,
      context: routing.context,
      enteredQueue: new Date().toISOString(),
      estimatedWait: await this.estimateWaitTime(routing.queue),
    };

    await firestore.collection('call_queue').add(queueEntry);

    // Play hold message
    await this.playMessage(callSid, routing.message);
  }

  /**
   * Estimate wait time for queue
   */
  async estimateWaitTime(queue) {
    try {
      // Get current queue depth
      const queueSnapshot = await firestore
        .collection('call_queue')
        .where('queue', '==', queue)
        .where('status', '==', 'waiting')
        .get();

      const queueDepth = queueSnapshot.size;

      // Get average handling time
      const recentCalls = await firestore
        .collection('calls')
        .where('queue', '==', queue)
        .where('completedAt', '>=', new Date(Date.now() - 3600000)) // Last hour
        .get();

      let avgHandlingTime = 180; // Default 3 minutes

      if (recentCalls.size > 0) {
        const totalTime = recentCalls.docs.reduce((sum, doc) => {
          const data = doc.data;
          return sum + (data.duration || 0);
        }, 0);
        avgHandlingTime = totalTime / recentCalls.size;
      }

      return queueDepth * avgHandlingTime;
    } catch (error) {
      logger.error('Error estimating wait time:', error);
      return 300; // Default 5 minutes
    }
  }

  /**
   * Fallback to human operator
   */
  async fallbackToHuman(callSid) {
    await this.routeToAvailableAgent();
  }

  /**
   * Log interaction for analytics
   */
  async logInteraction(session) {
    try {
      await firestore
        .collection('ai_operator_logs')
        .add({
          callSid: session.callSid,
          fromNumber: session.fromNumber,
          timestamp: new Date().toISOString(),
          duration: new Date() - session.startTime,
          transcript: session.transcript,
          intent: session.intent,
          routingDecision: session.routingDecision,
          callerHistory: session.callerHistory,
        });
    } catch (error) {
      logger.error('Error logging interaction:', error);
    }
  }

  /**
   * Listen and transcribe caller input
   * In production, this would use Twilio's speech recognition
   */
  async listenAndTranscribe(callSid) {
    // Placeholder - would integrate with Twilio Gather with Speech
    return 'I need to speak with John from the morning shift';
  }

  /**
   * Play message to caller
   * In production, this would use Twilio's TTS
   */
  async playMessage(callSid, message) {
    logger.debug(`Playing to ${callSid}: ${message}`);
  }
}

export default new AIOperatorService();
