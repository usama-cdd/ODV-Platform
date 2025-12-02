/**
 * AIOperatorWebhookServer - Webhook server for AI operator interactions
 * 
 * Handles Twilio webhook callbacks for AI operator (Opal) conversations
 * Integrates with ODV Brain and PTT system for context-aware responses
 * 
 * @author ODV Platform Team
 */

import express from 'express';
import bodyParser from 'body-parser';
import AIOperatorService from './AIOperatorService';
import logger from '../../utils/logger/LoggerService';

class AIOperatorWebhookServer {
  constructor() {
    this.app = express();
    this.port = process.env.AI_OPERATOR_PORT || 3001;
    this.setupMiddleware();
    this.setupRoutes();
  }

  setupMiddleware() {
    // Parse URL-encoded bodies (Twilio sends form data)
    this.app.use(bodyParser.urlencoded({ extended: true }));
    this.app.use(bodyParser.json());
    
    // CORS for development
    this.app.use((req, res, next) => {
      res.header('Access-Control-Allow-Origin', '*');
      res.header('Access-Control-Allow-Headers', 'Origin, X-Requested-With, Content-Type, Accept');
      next();
    });

    // Request logging
    this.app.use((req, res, next) => {
      logger.debug(`🌐 ${req.method} ${req.path}`, req.body);
      next();
    });
  }

  setupRoutes() {
    // Health check
    this.app.get('/health', (req, res) => {
      res.json({ status: 'healthy', service: 'AI Operator Webhook Server', timestamp: new Date() });
    });

    // Incoming call handler
    this.app.post('/ai-operator/incoming-call', async (req, res) => {
      try {
        const twiml = await AIOperatorService.handleIncomingCall(req.body);
        res.type('text/xml').send(twiml);
      } catch (error) {
        logger.error('Error handling incoming call:', error);
        res.type('text/xml').send(this.generateErrorTwiML());
      }
    });

    // Process customer response
    this.app.post('/ai-operator/process-response', async (req, res) => {
      try {
        const { CallSid, SpeechResult, Digits } = req.body;
        const twiml = await AIOperatorService.processCustomerResponse(CallSid, SpeechResult, Digits);
        res.type('text/xml').send(twiml);
      } catch (error) {
        logger.error('Error processing customer response:', error);
        res.type('text/xml').send(this.generateErrorTwiML());
      }
    });

    // Continue conversation
    this.app.post('/ai-operator/continue-conversation', async (req, res) => {
      try {
        const { CallSid, SpeechResult, Digits } = req.body;
        const twiml = await AIOperatorService.continueConversation(CallSid, SpeechResult, Digits);
        res.type('text/xml').send(twiml);
      } catch (error) {
        logger.error('Error continuing conversation:', error);
        res.type('text/xml').send(this.generateErrorTwiML());
      }
    });

    // No response handler
    this.app.post('/ai-operator/no-response', (req, res) => {
      const twiml = `
        <Response>
          <Say voice="alice">
            I didn't hear a response. Let me connect you with one of our human operators 
            who can assist you right away.
          </Say>
          <Dial>+18555257127</Dial>
        </Response>
      `;
      res.type('text/xml').send(twiml);
    });

    // Call status updates
    this.app.post('/ai-operator/call-status', async (req, res) => {
      try {
        const { CallSid, CallStatus, CallDuration } = req.body;
        await AIOperatorService.handleCallStatusUpdate(CallSid, CallStatus, CallDuration);
        res.sendStatus(200);
      } catch (error) {
        logger.error('Error handling call status update:', error);
        res.sendStatus(500);
      }
    });

    // Emergency transfer
    this.app.post('/ai-operator/emergency-transfer', (req, res) => {
      const twiml = `
        <Response>
          <Say voice="alice">
            This is an emergency transfer. Connecting you immediately to our emergency response team.
          </Say>
          <Dial>+18555257127</Dial>
        </Response>
      `;
      res.type('text/xml').send(twiml);
    });

    // Human operator transfer
    this.app.post('/ai-operator/transfer-to-human', (req, res) => {
      const twiml = `
        <Response>
          <Say voice="alice">
            Of course! I'm connecting you with one of our human operators now. 
            Please hold for just a moment.
          </Say>
          <Dial>+18555257127</Dial>
        </Response>
      `;
      res.type('text/xml').send(twiml);
    });

    // Feedback collection
    this.app.post('/ai-operator/collect-feedback', async (req, res) => {
      try {
        const { CallSid, Digits } = req.body;
        const twiml = await this.handleFeedbackCollection(CallSid, Digits);
        res.type('text/xml').send(twiml);
      } catch (error) {
        logger.error('Error collecting feedback:', error);
        res.type('text/xml').send(this.generateThankYouTwiML());
      }
    });

    // Test endpoint for development
    this.app.post('/ai-operator/test', (req, res) => {
      const testTwiml = `
        <Response>
          <Say voice="alice">
            This is a test of the AI Operator system. Opal is working correctly!
          </Say>
        </Response>
      `;
      res.type('text/xml').send(testTwiml);
    });
  }

  async handleFeedbackCollection(callSid, digits) {
    const feedbackMap = {
      '1': 'excellent',
      '2': 'good', 
      '3': 'fair',
      '4': 'poor'
    };

    const feedback = feedbackMap[digits] || 'no_response';
    
    // Log feedback for analytics
    logger.info(`📊 AI Operator feedback: ${feedback} for call ${callSid}`);

    return `
      <Response>
        <Say voice="alice">
          Thank you for your feedback! We appreciate you taking the time to help us improve. 
          Have a great day!
        </Say>
        <Hangup/>
      </Response>
    `;
  }

  generateErrorTwiML() {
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

  generateThankYouTwiML() {
    return `
      <Response>
        <Say voice="alice">
          Thank you for calling Open Door Valet! Have a wonderful day!
        </Say>
        <Hangup/>
      </Response>
    `;
  }

  async start() {
    try {
      // Initialize AI Operator Service
      await AIOperatorService.initialize();
      
      // Start the server
      this.server = this.app.listen(this.port, () => {
        logger.info(`🤖 AI Operator Webhook Server running on port ${this.port}`);
        logger.info(`📞 Webhook endpoints available at http://localhost:${this.port}/ai-operator/*`);
      });

      return this.server;
    } catch (error) {
      logger.error('Error starting AI Operator Webhook Server:', error);
      throw error;
    }
  }

  async stop() {
    if (this.server) {
      this.server.close();
      logger.info('🤖 AI Operator Webhook Server stopped');
    }
  }
}

// Create singleton instance
const aiOperatorWebhookServer = new AIOperatorWebhookServer();

export default aiOperatorWebhookServer;
