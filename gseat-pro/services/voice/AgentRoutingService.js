/**
 * Agent Routing Service
 * Routes voice commands to appropriate AI agents for execution
 * Part of Voice Intelligence Command Center Phase 2.3
 */

import supabaseService from '../supabase/SupabaseService';
import UnifiedAuthService from '../UnifiedAuthService';
import Config from 'react-native-config';
import logger from '../../utils/logger/LoggerService.js';

class AgentRoutingService {
  constructor() {
    this.agentEndpoints = {
      newman: this.getNewmanEndpoint(),
      dispatcher: this.getDispatcherEndpoint(),
      emergency_handler: this.getEmergencyHandlerEndpoint(),
      vegas_jack: this.getVegasJackEndpoint(),
      client_intelligence: this.getClientIntelligenceEndpoint(),
    };
  }

  /**
   * Route command to appropriate agent based on action type
   */
  async routeCommand(command, actionType, actionData) {
    try {
      logger.debug('🚀 Routing command to agent:', {
        actionType,
        command: command.originalInput,
      });

      switch (actionType) {
        case 'confirm_email':
          return await this.routeToNewman('email', command, actionData);

        case 'confirm_text':
          return await this.routeToNewman('text', command, actionData);

        case 'confirm_call':
          return await this.routeToVegasJack('call', command, actionData);

        case 'emergency_dispatch':
          return await this.routeToEmergencyHandler(
            'emergency',
            command,
            actionData,
          );

        case 'add_assignment':
        case 'change_assignment':
        case 'cancel_assignment':
          return await this.routeToDispatcher(actionType, command, actionData);

        case 'missing_key_protocol':
          return await this.routeToEmergencyHandler(
            'missing_key',
            command,
            actionData,
          );

        case 'check_covers':
          return await this.routeToClientIntelligence(
            'covers',
            command,
            actionData,
          );

        default:
          throw new Error(`Unknown action type: ${actionType}`);
      }
    } catch (error) {
      logger.error('❌ Agent routing error:', error);
      return {
        success: false,
        message: 'Failed to route command to agent',
        error: error.message,
      };
    }
  }

  /**
   * Route communication commands to Newman
   */
  async routeToNewman(communicationType, command, actionData) {
    try {
      logger.debug('📧 Routing to Newman:', {
        communicationType,
        recipient: actionData.recipient,
      });

      const currentUser = UnifiedAuthService.getCurrentUser();
      const requestData = {
        type: communicationType,
        recipient: actionData.recipient,
        message: command.originalInput,
        sender: currentUser?.firebaseUser?.email || 'unknown',
        urgency: actionData.urgency || 'normal',
        timestamp: new Date().toISOString(),
        voiceCommand: true,
        extractedEntities: command.extractedEntities,
      };

      // For local development, we'll simulate Newman's response
      if (this.isLocalDevelopment()) {
        return await this.simulateNewmanResponse(requestData);
      }

      // In production, this would call the actual Newman agent
      const response = await fetch(this.agentEndpoints.newman, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          action: 'process_communication',
          data: requestData,
        }),
      });

      if (!response.ok) {
        throw new Error(`Newman API error: ${response.status}`);
      }

      const result = await response.json();
      return {
        success: true,
        message: `Newman is processing your ${communicationType} to ${actionData.recipient}`,
        agentResponse: result,
        executedBy: 'newman',
      };
    } catch (error) {
      logger.error('❌ Newman routing error:', error);
      return {
        success: false,
        message: `Failed to send ${communicationType} via Newman`,
        error: error.message,
      };
    }
  }

  /**
   * Route assignment commands to Dispatcher
   */
  async routeToDispatcher(actionType, command, actionData) {
    try {
      logger.debug('📋 Routing to Dispatcher:', {actionType, actionData});

      const currentUser = UnifiedAuthService.getCurrentUser();
      const requestData = {
        action: actionType,
        valet: actionData.valet,
        client: actionData.client,
        time: actionData.time || actionData.newTime,
        requestedBy: currentUser?.firebaseUser?.email || 'unknown',
        voiceCommand: command.originalInput,
        extractedEntities: command.extractedEntities,
        timestamp: new Date().toISOString(),
      };

      // For local development, simulate dispatcher response
      if (this.isLocalDevelopment()) {
        return await this.simulateDispatcherResponse(requestData);
      }

      // In production, call actual Dispatcher agent
      const response = await fetch(this.agentEndpoints.dispatcher, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          action: 'manage_assignment',
          data: requestData,
        }),
      });

      if (!response.ok) {
        throw new Error(`Dispatcher API error: ${response.status}`);
      }

      const result = await response.json();
      return {
        success: true,
        message: `Dispatcher is processing your ${actionType} request`,
        agentResponse: result,
        executedBy: 'dispatcher',
      };
    } catch (error) {
      logger.error('❌ Dispatcher routing error:', error);
      return {
        success: false,
        message: `Failed to process ${actionType} via Dispatcher`,
        error: error.message,
      };
    }
  }

  /**
   * Route emergency commands to Emergency Handler
   */
  async routeToEmergencyHandler(emergencyType, command, actionData) {
    try {
      logger.debug('🚨 Routing to Emergency Handler:', {
        emergencyType,
        location: actionData.location,
      });

      const currentUser = UnifiedAuthService.getCurrentUser();
      const requestData = {
        type: emergencyType,
        location: actionData.location,
        protocol: actionData.protocol || 'emergency_coverage',
        reportedBy: currentUser?.firebaseUser?.email || 'unknown',
        voiceCommand: command.originalInput,
        extractedEntities: command.extractedEntities,
        timestamp: new Date().toISOString(),
        immediate: actionData.immediate || false,
      };

      // Log emergency to Firestore immediately
      await this.logEmergencyProtocol(requestData);

      // For local development, simulate emergency response
      if (this.isLocalDevelopment()) {
        return await this.simulateEmergencyResponse(requestData);
      }

      // In production, call actual Emergency Handler
      const response = await fetch(this.agentEndpoints.emergency_handler, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          action: 'handle_emergency',
          data: requestData,
        }),
      });

      if (!response.ok) {
        throw new Error(`Emergency Handler API error: ${response.status}`);
      }

      const result = await response.json();
      return {
        success: true,
        message: `Emergency protocol activated for ${emergencyType} at ${actionData.location}`,
        agentResponse: result,
        executedBy: 'emergency_handler',
      };
    } catch (error) {
      logger.error('❌ Emergency Handler routing error:', error);
      return {
        success: false,
        message: 'Failed to activate emergency protocol',
        error: error.message,
      };
    }
  }

  /**
   * Route call commands to Vegas Jack
   */
  async routeToVegasJack(actionType, command, actionData) {
    try {
      logger.debug('📞 Routing to Vegas Jack:', {
        actionType,
        recipient: actionData.recipient,
      });

      const currentUser = UnifiedAuthService.getCurrentUser();
      const requestData = {
        type: actionType,
        recipient: actionData.recipient,
        caller: currentUser?.firebaseUser?.email || 'unknown',
        urgency: actionData.urgency || 'normal',
        voiceCommand: command.originalInput,
        extractedEntities: command.extractedEntities,
        timestamp: new Date().toISOString(),
      };

      // For local development, simulate Vegas Jack response
      if (this.isLocalDevelopment()) {
        return await this.simulateVegasJackResponse(requestData);
      }

      // In production, call actual Vegas Jack
      const response = await fetch(this.agentEndpoints.vegas_jack, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          action: 'place_call',
          data: requestData,
        }),
      });

      if (!response.ok) {
        throw new Error(`Vegas Jack API error: ${response.status}`);
      }

      const result = await response.json();
      return {
        success: true,
        message: `Vegas Jack is placing your call to ${actionData.recipient}`,
        agentResponse: result,
        executedBy: 'vegas_jack',
      };
    } catch (error) {
      logger.error('❌ Vegas Jack routing error:', error);
      return {
        success: false,
        message: 'Failed to place call via Vegas Jack',
        error: error.message,
      };
    }
  }

  /**
   * Route client intelligence commands
   */
  async routeToClientIntelligence(queryType, command, actionData) {
    try {
      logger.debug('🔍 Routing to Client Intelligence:', {
        queryType,
        client: actionData.client,
      });

      const requestData = {
        type: queryType,
        client: actionData.client,
        timeframe: actionData.timeframe || 'tonight',
        voiceCommand: command.originalInput,
        extractedEntities: command.extractedEntities,
        timestamp: new Date().toISOString(),
      };

      // For local development, simulate client intelligence response
      if (this.isLocalDevelopment()) {
        return await this.simulateClientIntelligenceResponse(requestData);
      }

      // In production, call actual Client Intelligence agent
      const response = await fetch(this.agentEndpoints.client_intelligence, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          action: 'query_client_data',
          data: requestData,
        }),
      });

      if (!response.ok) {
        throw new Error(`Client Intelligence API error: ${response.status}`);
      }

      const result = await response.json();
      return {
        success: true,
        message: `Client Intelligence is checking ${queryType} for ${actionData.client}`,
        agentResponse: result,
        executedBy: 'client_intelligence',
      };
    } catch (error) {
      logger.error('❌ Client Intelligence routing error:', error);
      return {
        success: false,
        message: 'Failed to query client intelligence',
        error: error.message,
      };
    }
  }

  /**
   * Log emergency protocol to Supabase
   */
  async logEmergencyProtocol(emergencyData) {
    try {
      await supabaseService.create('emergency_protocols', {
        ...emergencyData,
        status: 'activated',
        createdAt: new Date().toISOString(),
      });
      logger.debug('✅ Emergency protocol logged to Supabase');
    } catch (error) {
      logger.error('❌ Failed to log emergency protocol:', error);
    }
  }

  /**
   * Check if we're in local development mode
   */
  isLocalDevelopment() {
    return __DEV__ || process.env.NODE_ENV === 'development';
  }

  /**
   * Simulation methods for local development
   */
  async simulateNewmanResponse(requestData) {
    // Simulate Newman processing time
    await new Promise(resolve => setTimeout(resolve, 1000));

    return {
      success: true,
      message: `[SIMULATION] Newman processed ${requestData.type} to ${requestData.recipient}`,
      simulatedAction: `Would send ${requestData.type} to ${requestData.recipient}`,
      timestamp: new Date().toISOString(),
    };
  }

  async simulateDispatcherResponse(requestData) {
    await new Promise(resolve => setTimeout(resolve, 800));

    return {
      success: true,
      message: `[SIMULATION] Dispatcher processed ${requestData.action}`,
      simulatedAction: `Would ${requestData.action} for ${requestData.valet}`,
      timestamp: new Date().toISOString(),
    };
  }

  async simulateEmergencyResponse(requestData) {
    await new Promise(resolve => setTimeout(resolve, 500)); // Immediate response

    return {
      success: true,
      message: `[SIMULATION] Emergency protocol activated for ${requestData.type}`,
      simulatedAction: `Would dispatch emergency response to ${requestData.location}`,
      timestamp: new Date().toISOString(),
    };
  }

  async simulateVegasJackResponse(requestData) {
    await new Promise(resolve => setTimeout(resolve, 1200));

    return {
      success: true,
      message: `[SIMULATION] Vegas Jack initiated call to ${requestData.recipient}`,
      simulatedAction: `Would place call to ${requestData.recipient}`,
      timestamp: new Date().toISOString(),
    };
  }

  async simulateClientIntelligenceResponse(requestData) {
    await new Promise(resolve => setTimeout(resolve, 600));

    const mockData = {
      covers: Math.floor(Math.random() * 50) + 20,
      reservations: Math.floor(Math.random() * 30) + 10,
      status: 'busy',
    };

    return {
      success: true,
      message: `[SIMULATION] Client Intelligence found ${mockData.covers} covers for ${requestData.client}`,
      simulatedAction: `Would query ${requestData.client} for ${requestData.type}`,
      mockData: mockData,
      timestamp: new Date().toISOString(),
    };
  }

  /**
   * Agent endpoint configuration
   * Using Config for production APK compatibility
   */
  getNewmanEndpoint() {
    if (this.isLocalDevelopment()) {
      return 'http://localhost:8080/api/agent/newman';
    }
    return Config.NEWMAN_ENDPOINT || 'https://agents.odv.com/newman';
  }

  getDispatcherEndpoint() {
    if (this.isLocalDevelopment()) {
      return 'http://localhost:8080/api/agent/dispatcher';
    }
    return (
      Config.DISPATCHER_ENDPOINT || 'https://agents.odv.com/dispatcher'
    );
  }

  getEmergencyHandlerEndpoint() {
    if (this.isLocalDevelopment()) {
      return 'http://localhost:8080/api/agent/emergency';
    }
    return Config.EMERGENCY_ENDPOINT || 'https://agents.odv.com/emergency';
  }

  getVegasJackEndpoint() {
    if (this.isLocalDevelopment()) {
      return 'http://localhost:8080/api/agent/vegas_jack';
    }
    return (
      Config.VEGAS_JACK_ENDPOINT || 'https://agents.odv.com/vegas_jack'
    );
  }

  getClientIntelligenceEndpoint() {
    if (this.isLocalDevelopment()) {
      return 'http://localhost:8080/api/agent/client_intelligence';
    }
    return (
      Config.CLIENT_INTELLIGENCE_ENDPOINT ||
      'https://agents.odv.com/client_intelligence'
    );
  }
}

export default new AgentRoutingService();
