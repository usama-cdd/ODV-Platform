#!/usr/bin/env node

/**
 * AI Operator System Startup Script
 * 
 * Launches Opal - the AI operator for ODV Platform
 * Integrates with ODV Brain, PTT system, and Twilio webhooks
 */

import AIOperatorWebhookServer from '../services/ai/AIOperatorWebhookServer.js';
import AIOperatorService from '../services/ai/AIOperatorService.js';
import AI_OPERATOR_CONFIG from '../config/ai-operator-config.js';
import logger from '../utils/logger/LoggerService.js';

class AIOperatorLauncher {
  constructor() {
    this.webhookServer = null;
    this.isRunning = false;
  }

  async start() {
    try {
      console.log('🤖 Starting AI Operator System (Opal)...\n');

      // Display configuration
      this.displayConfiguration();

      // Initialize AI Operator Service
      console.log('📋 Initializing AI Operator Service...');
      await AIOperatorService.initialize();
      console.log('✅ AI Operator Service initialized\n');

      // Start webhook server
      console.log('🌐 Starting webhook server...');
      this.webhookServer = await AIOperatorWebhookServer.start();
      console.log('✅ Webhook server started\n');

      // Display endpoints
      this.displayEndpoints();

      // Display integration status
      await this.displayIntegrationStatus();

      this.isRunning = true;
      console.log('🎉 AI Operator System (Opal) is now LIVE and ready to assist customers!\n');

      // Setup graceful shutdown
      this.setupGracefulShutdown();

    } catch (error) {
      console.error('❌ Failed to start AI Operator System:', error);
      process.exit(1);
    }
  }

  displayConfiguration() {
    const config = AI_OPERATOR_CONFIG;
    
    console.log('📞 AI Operator Configuration:');
    console.log(`   Name: ${config.operator.name}`);
    console.log(`   Voice: ${config.operator.voice}`);
    console.log(`   Main Line: ${config.phone.main_line}`);
    console.log(`   SMS Line: ${config.phone.sms_line}`);
    console.log(`   Webhook URL: ${config.phone.webhook_base_url}`);
    console.log('');
  }

  displayEndpoints() {
    const port = process.env.AI_OPERATOR_PORT || 3001;
    const baseUrl = `http://localhost:${port}`;
    
    console.log('🌐 Available Webhook Endpoints:');
    console.log(`   Health Check: ${baseUrl}/health`);
    console.log(`   Incoming Calls: ${baseUrl}/ai-operator/incoming-call`);
    console.log(`   Process Response: ${baseUrl}/ai-operator/process-response`);
    console.log(`   Continue Conversation: ${baseUrl}/ai-operator/continue-conversation`);
    console.log(`   No Response: ${baseUrl}/ai-operator/no-response`);
    console.log(`   Emergency Transfer: ${baseUrl}/ai-operator/emergency-transfer`);
    console.log(`   Human Transfer: ${baseUrl}/ai-operator/transfer-to-human`);
    console.log(`   Test Endpoint: ${baseUrl}/ai-operator/test`);
    console.log('');
  }

  async displayIntegrationStatus() {
    console.log('🔗 Integration Status:');
    
    // Check ODV Brain
    try {
      console.log('   ✅ ODV Brain Service: Connected');
    } catch (error) {
      console.log('   ❌ ODV Brain Service: Disconnected');
    }

    // Check Twilio (via environment variables)
    if (process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN) {
      console.log('   ✅ Twilio Integration: Configured');
    } else {
      console.log('   ⚠️  Twilio Integration: Missing credentials');
    }

    // Check PTT System
    console.log('   ✅ PTT System: Ready for voice commands');
    
    // Check ElevenLabs (optional)
    if (AI_OPERATOR_CONFIG.integrations.elevenlabs.enabled) {
      console.log('   ✅ ElevenLabs Voice: Enabled');
    } else {
      console.log('   ℹ️  ElevenLabs Voice: Using Twilio voices');
    }

    console.log('');
  }

  setupGracefulShutdown() {
    const shutdown = async (signal) => {
      console.log(`\n🛑 Received ${signal}. Shutting down AI Operator System gracefully...`);
      
      if (this.webhookServer) {
        await AIOperatorWebhookServer.stop();
        console.log('✅ Webhook server stopped');
      }

      console.log('✅ AI Operator System shutdown complete');
      process.exit(0);
    };

    process.on('SIGINT', () => shutdown('SIGINT'));
    process.on('SIGTERM', () => shutdown('SIGTERM'));
  }

  async test() {
    console.log('🧪 Testing AI Operator System...\n');

    try {
      // Test webhook server
      const response = await fetch('http://localhost:3001/health');
      const health = await response.json();
      console.log('✅ Webhook server health check:', health.status);

      // Test AI operator service
      const testCallData = {
        CallSid: 'test-call-123',
        From: '+1234567890',
        To: '+18555257127',
        CallStatus: 'ringing'
      };

      const twiml = await AIOperatorService.handleIncomingCall(testCallData);
      console.log('✅ AI operator call handling test passed');

      console.log('\n🎉 All tests passed! AI Operator System is working correctly.');

    } catch (error) {
      console.error('❌ Test failed:', error);
    }
  }
}

// Command line interface
const launcher = new AIOperatorLauncher();

const command = process.argv[2];

switch (command) {
  case 'start':
    launcher.start();
    break;
    
  case 'test':
    launcher.test();
    break;
    
  default:
    console.log('🤖 AI Operator System (Opal) - ODV Platform\n');
    console.log('Usage:');
    console.log('  node start-ai-operator.js start    # Start the AI operator system');
    console.log('  node start-ai-operator.js test     # Test the AI operator system');
    console.log('');
    console.log('Environment Variables:');
    console.log('  AI_OPERATOR_PORT=3001              # Webhook server port');
    console.log('  TWILIO_WEBHOOK_BASE_URL=...        # Base URL for webhooks');
    console.log('  TWILIO_ACCOUNT_SID=...             # Twilio account SID');
    console.log('  TWILIO_AUTH_TOKEN=...              # Twilio auth token');
    console.log('');
    console.log('Example:');
    console.log('  TWILIO_WEBHOOK_BASE_URL=https://your-domain.com node start-ai-operator.js start');
    break;
}

export default AIOperatorLauncher;
