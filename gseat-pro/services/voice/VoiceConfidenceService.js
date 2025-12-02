/**
 * VoiceConfidenceService
 * Learns user patterns and builds confidence in command execution
 * Decides when to ask for approval vs auto-execute
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import logger from '../../utils/logger/LoggerService.js';

const STORAGE_KEY = 'opal_confidence_patterns';
const AUTO_EXECUTE_THRESHOLD = 90; // Confidence score needed to skip approval
const INITIAL_CONFIDENCE = 50; // Starting confidence for new patterns

class VoiceConfidenceService {
  constructor() {
    this.patterns = {}; // In-memory cache
    this.initialized = false;
  }

  /**
   * Initialize service and load patterns from storage
   */
  async initialize() {
    if (this.initialized) return;

    try {
      const stored = await AsyncStorage.getItem(STORAGE_KEY);
      if (stored) {
        this.patterns = JSON.parse(stored);
        logger.info(`📊 Loaded ${Object.keys(this.patterns).length} confidence patterns`);
      } else {
        this.patterns = {};
        logger.info('📊 Initialized empty confidence patterns');
      }
      this.initialized = true;
    } catch (error) {
      logger.error('Failed to load confidence patterns:', error);
      this.patterns = {};
      this.initialized = true;
    }
  }

  /**
   * Generate pattern key from command and context
   */
  generatePatternKey(command, context = {}) {
    const {screen, recentEntities, timeOfDay} = context;

    // Create a unique key based on command + context
    const keyParts = [
      command.type || command.command || 'unknown',
      screen || 'any_screen',
    ];

    // Add recent entities if available (e.g., location, client)
    if (recentEntities?.location) {
      keyParts.push(`loc_${recentEntities.location}`);
    }

    return keyParts.join('::');
  }

  /**
   * Get confidence score for a command pattern
   */
  getConfidence(command, context = {}) {
    const patternKey = this.generatePatternKey(command, context);
    const pattern = this.patterns[patternKey];

    if (!pattern) {
      return {
        score: INITIAL_CONFIDENCE,
        shouldAutoExecute: false,
        isNewPattern: true,
        patternKey,
      };
    }

    const score = pattern.confidenceScore || INITIAL_CONFIDENCE;
    const shouldAutoExecute = score >= AUTO_EXECUTE_THRESHOLD;

    return {
      score,
      shouldAutoExecute,
      isNewPattern: false,
      patternKey,
      successRate: pattern.successCount / (pattern.totalCount || 1),
      lastUsed: pattern.lastUsed,
    };
  }

  /**
   * Record user feedback (thumbs up/down)
   */
  async recordFeedback(patternKey, wasCorrect, commandData = {}) {
    try {
      // Get or create pattern
      let pattern = this.patterns[patternKey] || {
        patternKey,
        confidenceScore: INITIAL_CONFIDENCE,
        successCount: 0,
        failureCount: 0,
        totalCount: 0,
        created: new Date().toISOString(),
        commandType: commandData.type || 'unknown',
      };

      // Update counts
      pattern.totalCount += 1;
      if (wasCorrect) {
        pattern.successCount += 1;
        // Thumbs up: increase confidence
        pattern.confidenceScore = Math.min(100, pattern.confidenceScore + 5);
        logger.debug(`👍 Pattern confidence increased: ${pattern.confidenceScore}`);
      } else {
        pattern.failureCount += 1;
        // Thumbs down: decrease confidence
        pattern.confidenceScore = Math.max(0, pattern.confidenceScore - 10);
        logger.debug(`👎 Pattern confidence decreased: ${pattern.confidenceScore}`);
      }

      // Update metadata
      pattern.lastUsed = new Date().toISOString();
      pattern.lastFeedback = wasCorrect ? 'positive' : 'negative';

      // Save to cache and storage
      this.patterns[patternKey] = pattern;
      await this.savePatterns();

      logger.info(`📊 Feedback recorded for ${patternKey}: ${wasCorrect ? 'CORRECT' : 'INCORRECT'}`);

      return pattern;
    } catch (error) {
      logger.error('Failed to record feedback:', error);
      return null;
    }
  }

  /**
   * Increase confidence for successful pattern match (without explicit feedback)
   */
  async recordSuccessfulMatch(patternKey, commandData = {}) {
    try {
      let pattern = this.patterns[patternKey] || {
        patternKey,
        confidenceScore: INITIAL_CONFIDENCE,
        successCount: 0,
        failureCount: 0,
        totalCount: 0,
        created: new Date().toISOString(),
        commandType: commandData.type || 'unknown',
      };

      // Small confidence boost for pattern match
      pattern.confidenceScore = Math.min(100, pattern.confidenceScore + 2);
      pattern.lastUsed = new Date().toISOString();

      this.patterns[patternKey] = pattern;
      await this.savePatterns();

      logger.debug(`✨ Pattern match confidence: ${pattern.confidenceScore}`);

      return pattern;
    } catch (error) {
      logger.error('Failed to record pattern match:', error);
      return null;
    }
  }

  /**
   * Infer missing parameters from context
   */
  inferParameters(command, context = {}) {
    const {screen, recentEntities, currentLocation, timeOfDay} = context;
    const inferred = {};
    const inferenceConfidence = {};

    // Infer location from context
    if (!command.location_id && recentEntities?.location) {
      inferred.location_id = recentEntities.location.id;
      inferred.location_name = recentEntities.location.name;
      inferenceConfidence.location = 80; // High confidence if recently used
    } else if (!command.location_id && currentLocation) {
      inferred.location_id = currentLocation.id;
      inferred.location_name = currentLocation.name;
      inferenceConfidence.location = 60; // Medium confidence from GPS
    }

    // Infer date from common patterns
    if (!command.date) {
      // Default to tomorrow for assignments (common pattern)
      if (command.type === 'add_assignment') {
        const tomorrow = new Date();
        tomorrow.setDate(tomorrow.getDate() + 1);
        inferred.date = tomorrow.toISOString().split('T')[0];
        inferenceConfidence.date = 70; // Medium-high confidence
      }
    }

    // Infer time based on time of day
    if (!command.time && command.type === 'add_assignment') {
      const hour = new Date().getHours();
      if (hour >= 12 && hour < 17) {
        // Afternoon: default to 3pm
        inferred.time = '15:00';
        inferenceConfidence.time = 60;
      } else if (hour >= 17) {
        // Evening: default to next day 9am
        inferred.time = '09:00';
        inferenceConfidence.time = 50;
      }
    }

    // Calculate overall inference confidence
    const avgConfidence = Object.values(inferenceConfidence).reduce((sum, val) => sum + val, 0) /
                          (Object.keys(inferenceConfidence).length || 1);

    return {
      inferred,
      confidence: avgConfidence,
      inferredFields: Object.keys(inferred),
    };
  }

  /**
   * Analyze command and decide if approval is needed
   */
  analyzeCommand(command, context = {}) {
    // Get confidence for this pattern
    const confidenceResult = this.getConfidence(command, context);

    // Infer missing parameters
    const inference = this.inferParameters(command, context);

    // Merge inferred params with command
    const enhancedCommand = {
      ...command,
      ...inference.inferred,
    };

    // Check if all required params are present
    const requiredParams = this.getRequiredParams(command.type || command.command);
    const missingParams = requiredParams.filter(param => !enhancedCommand[param]);

    // Decide if we need approval
    const needsApproval =
      confidenceResult.score < AUTO_EXECUTE_THRESHOLD || // Low confidence
      missingParams.length > 0 || // Missing required params
      inference.confidence < 70; // Low inference confidence

    return {
      enhancedCommand,
      needsApproval,
      confidence: confidenceResult.score,
      shouldAutoExecute: confidenceResult.shouldAutoExecute && missingParams.length === 0,
      missingParams,
      inferredParams: inference.inferredFields,
      inferenceConfidence: inference.confidence,
      patternKey: confidenceResult.patternKey,
    };
  }

  /**
   * Get required parameters for command type
   */
  getRequiredParams(commandType) {
    const requirements = {
      add_assignment: ['location_id', 'date'],
      change_assignment: ['assignment_id'],
      cancel_assignment: ['assignment_id'],
      confirm_email: ['recipient', 'message'],
      confirm_text: ['phone', 'message'],
      confirm_call: ['phone'],
      navigate: ['screen'],
    };

    return requirements[commandType] || [];
  }

  /**
   * Save patterns to persistent storage
   */
  async savePatterns() {
    try {
      await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(this.patterns));
    } catch (error) {
      logger.error('Failed to save confidence patterns:', error);
    }
  }

  /**
   * Get statistics about learning progress
   */
  getStatistics() {
    const patterns = Object.values(this.patterns);
    const autoExecutePatterns = patterns.filter(p => p.confidenceScore >= AUTO_EXECUTE_THRESHOLD);

    return {
      totalPatterns: patterns.length,
      autoExecutePatterns: autoExecutePatterns.length,
      averageConfidence: patterns.reduce((sum, p) => sum + p.confidenceScore, 0) / (patterns.length || 1),
      totalExecutions: patterns.reduce((sum, p) => sum + p.totalCount, 0),
      successRate: patterns.reduce((sum, p) => sum + p.successCount, 0) /
                   patterns.reduce((sum, p) => sum + p.totalCount, 0) || 0,
    };
  }

  /**
   * Reset learning data (for testing or fresh start)
   */
  async reset() {
    this.patterns = {};
    await AsyncStorage.removeItem(STORAGE_KEY);
    logger.info('🔄 Confidence patterns reset');
  }
}

// Export singleton instance
export default new VoiceConfidenceService();
