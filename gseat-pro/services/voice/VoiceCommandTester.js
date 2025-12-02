/**
 * Voice Command Tester
 * Test suite for Voice Intelligence Command Center Phase 2.3
 * Validates end-to-end voice command processing and agent routing
 */

import ODVIntelligenceService from '../ODVIntelligenceService';
import AgentRoutingService from './AgentRoutingService';
import {logVoiceIntent} from './voiceLoggerService';
import logger from '../../utils/logger/LoggerService.js';

class VoiceCommandTester {
  constructor() {
    this.testResults = [];
    this.testSuite = [
      // Communication Commands
      {
        name: 'Email Command',
        input: "email rocco's valet cancelled saturday",
        expectedIntent: 'emailCommand',
        expectedAgent: 'newman',
        expectedAction: 'confirm_email',
      },
      {
        name: 'Text Command',
        input: 'text all valets about schedule change',
        expectedIntent: 'textCommand',
        expectedAgent: 'newman',
        expectedAction: 'confirm_text',
      },
      {
        name: 'Call Command',
        input: 'call john about missing key',
        expectedIntent: 'callCommand',
        expectedAgent: 'vegas_jack',
        expectedAction: 'confirm_call',
      },

      // Emergency Commands
      {
        name: 'Emergency 911',
        input: '911 at BCP',
        expectedIntent: 'emergency911',
        expectedAgent: 'emergency_handler',
        expectedAction: 'emergency_dispatch',
        bypassConfirmation: true,
      },
      {
        name: 'Missing Key Protocol',
        input: 'missing key protocol at renaissance',
        expectedIntent: 'missingKey',
        expectedAgent: 'emergency_handler',
        expectedAction: 'missing_key_protocol',
      },

      // Assignment Management
      {
        name: 'Add Assignment',
        input: 'add sean to saturday shift',
        expectedIntent: 'addAssignment',
        expectedAgent: 'dispatcher',
        expectedAction: 'add_assignment',
      },
      {
        name: 'Change Assignment',
        input: "change mike's assignment to sunday",
        expectedIntent: 'changeAssignment',
        expectedAgent: 'dispatcher',
        expectedAction: 'change_assignment',
      },
      {
        name: 'Cancel Assignment',
        input: "cancel john's weekend shift",
        expectedIntent: 'cancelAssignment',
        expectedAgent: 'dispatcher',
        expectedAction: 'cancel_assignment',
      },

      // Client Intelligence
      {
        name: 'Check Covers',
        input: "check covers at rocco's tonight",
        expectedIntent: 'checkCovers',
        expectedAgent: 'client_intelligence',
        expectedAction: 'check_covers',
      },

      // General Commands
      {
        name: 'View Schedule',
        input: 'view my schedule',
        expectedIntent: 'viewSchedule',
        expectedAgent: null,
        expectedAction: 'navigate',
      },
      {
        name: 'Check Ratings',
        input: 'check my ratings',
        expectedIntent: 'viewRatings',
        expectedAgent: null,
        expectedAction: 'navigate',
      }
    ];
  }

  /**
   * Run all voice command tests
   */
  async runAllTests() {
    logger.debug('🧪 Starting Voice Command Test Suite...');

    this.testResults = [];

    for (const test of this.testSuite) {
      try {
        const result = await this.runSingleTest(test);
        this.testResults.push(result);

        logger.debug(
          `${result.passed ? '✅' : '❌'} ${test.name}: ${result.message}`,

        // Add delay between tests
        await new Promise(resolve => setTimeout(resolve, 500));
      } catch (error) {
        logger.error(`❌ Test ${test.name} failed with error:`, error);
        this.testResults.push({
          testName: test.name,
          passed: false,
          message: `Error: ${error.message}`,
          error: error,
        });
      }
    }

    return this.generateTestReport();
  }

  /**
   * Run a single test case
   */
  async runSingleTest(testCase) {
    const {
      name,
      input,
      expectedIntent,
      expectedAgent,
      expectedAction,
      bypassConfirmation,
    } = testCase;

    try {
      // Phase 1: Process natural language input
      const voiceResponse = await ODVIntelligenceService.processNaturalLanguage(
        input,
        {interface: 'voice'},
      );

      // Validate intent recognition
      if (voiceResponse.intent !== expectedIntent) {
        return {
          testName: name,
          passed: false,
          message: `Intent mismatch: expected ${expectedIntent}, got ${voiceResponse.intent}`,
          voiceResponse,
        };
      }

      // Validate confirmation requirement
      if (bypassConfirmation && voiceResponse.requiresConfirmation) {
        return {
          testName: name,
          passed: false,
          message: 'Emergency command should bypass confirmation',
          voiceResponse,
        };
      }

      // Phase 2: Test agent routing (if command requires confirmation)
      if (voiceResponse.requiresConfirmation || expectedAgent) {
        const actions = voiceResponse.actions || [];
        const relevantAction = actions.find(a => a.type === expectedAction);

        if (!relevantAction && expectedAction !== 'navigate') {
          return {
            testName: name,
            passed: false,
            message: `Expected action ${expectedAction} not found`,
            voiceResponse,
          };
        }

        // Test agent routing
        if (expectedAgent && relevantAction) {
          const routingResult = await AgentRoutingService.routeCommand(
            {
              originalInput: input,
              extractedEntities: voiceResponse.extractedEntities || {},
            },
            relevantAction.type,
            relevantAction,
          );

          if (!routingResult.success) {
            return {
              testName: name,
              passed: false,
              message: `Agent routing failed: ${routingResult.message}`,
              voiceResponse,
              routingResult,
            };
          }

          // Validate agent was called
          if (routingResult.executedBy !== expectedAgent) {
            return {
              testName: name,
              passed: false,
              message: `Agent mismatch: expected ${expectedAgent}, got ${routingResult.executedBy}`,
              voiceResponse,
              routingResult,
            };
          }
        }
      }

      // Phase 3: Test logging
      await logVoiceIntent({
        transcription: input,
        parsedIntent: voiceResponse.intent,
        fulfilled: true,
        confidence: voiceResponse.confidence,
        extractedEntities: voiceResponse.extractedEntities,
      });

      return {
        testName: name,
        passed: true,
        message: 'All validations passed',
        voiceResponse,
      };
    } catch (error) {
      return {
        testName: name,
        passed: false,
        message: `Exception: ${error.message}`,
        error,
      };
    }
  }

  /**
   * Generate comprehensive test report
   */
  generateTestReport() {
    const totalTests = this.testResults.length;
    const passedTests = this.testResults.filter(r => r.passed).length;
    const failedTests = totalTests - passedTests;
    const successRate = ((passedTests / totalTests) * 100).toFixed(1);

    const report = {
      summary: {
        total: totalTests,
        passed: passedTests,
        failed: failedTests,
        successRate: `${successRate}%`,
      },
      results: this.testResults,
      timestamp: new Date().toISOString(),
    };

    logger.debug('\n📊 Voice Command Test Report:');
    logger.debug(`Total Tests: ${totalTests}`);
    logger.debug(`Passed: ${passedTests} ✅`);
    logger.debug(`Failed: ${failedTests} ❌`);
    logger.debug(`Success Rate: ${successRate}%`);

    if (failedTests > 0) {
      logger.debug('\n❌ Failed Tests:');
      this.testResults
        .filter(r => !r.passed)
        .forEach(r => logger.debug(`  - ${r.testName}: ${r.message}`));
    }

    return report;
  }

  /**
   * Test specific command interactively
   */
  async testCommand(input) {
    logger.debug(`🎤 Testing command: "${input}"`);

    try {
      // Process command
      const voiceResponse = await ODVIntelligenceService.processNaturalLanguage(
        input,
        {interface: 'voice'},
      );

      logger.debug('📝 Voice Response:', {
        intent: voiceResponse.intent,
        confidence: voiceResponse.confidence,
        requiresConfirmation: voiceResponse.requiresConfirmation,
        extractedEntities: voiceResponse.extractedEntities,
        actions: voiceResponse.actions,
      });

      // If has actions, test routing
      if (voiceResponse.actions && voiceResponse.actions.length > 0) {
        const action = voiceResponse.actions[0];

        if (action.type !== 'navigate') {
          logger.debug('🚀 Testing agent routing...');

          const routingResult = await AgentRoutingService.routeCommand(
            {
              originalInput: input,
              extractedEntities: voiceResponse.extractedEntities || {},
            },
            action.type,
            action,
          );

          logger.debug('🤖 Agent Response:', {
            success: routingResult.success,
            message: routingResult.message,
            executedBy: routingResult.executedBy,
            agentResponse: routingResult.agentResponse,
          });
        }
      }

      return voiceResponse;
    } catch (error) {
      logger.error('❌ Test failed:', error);
      throw error;
    }
  }

  /**
   * Performance test - measure response times
   */
  async runPerformanceTest() {
    const testCommands = [
      "email rocco's valet cancelled",
      '911 at BCP',
      'check covers tonight',
      'view my schedule',
    ];

    logger.debug('⚡ Running Performance Test...');

    const results = [];

    for (const command of testCommands) {
      const startTime = Date.now();

      try {
        await ODVIntelligenceService.processNaturalLanguage(command, {
          interface: 'voice',
        });

        const endTime = Date.now();
        const duration = endTime - startTime;

        results.push({
          command,
          duration,
          success: true,
        });

        logger.debug(`✅ "${command}": ${duration}ms`);
      } catch (error) {
        const endTime = Date.now();
        const duration = endTime - startTime;

        results.push({
          command,
          duration,
          success: false,
          error: error.message,
        });

        logger.debug(`❌ "${command}": ${duration}ms (failed)`);
      }
    }

    const averageTime =
      results.reduce((sum, r) => sum + r.duration, 0) / results.length;

    logger.debug('\n📊 Performance Results:');
    logger.debug(`Average Response Time: ${averageTime.toFixed(0)}ms`);
    logger.debug(`Target: <2000ms ${averageTime < 2000 ? '✅' : '❌'}`);

    return results;
  }
}

export default new VoiceCommandTester();
