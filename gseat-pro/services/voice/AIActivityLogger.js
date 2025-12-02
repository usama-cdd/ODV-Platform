/**
 * AIActivityLogger
 * Logs all AI actions for analytics, learning, and auditing
 */

import logger from '../../utils/logger/LoggerService.js';

class AIActivityLogger {
  constructor() {
    this.logs = [];
    this.maxLogs = 1000; // Keep last 1000 logs in memory
  }

  /**
   * Log an AI action
   * @param {Object} activity - Activity data
   * @param {string} activity.action - Action name (e.g., 'park_vehicle')
   * @param {string} activity.agent - AI agent name (e.g., 'opal', 'gseat-voice-agent')
   * @param {string} activity.userId - User ID
   * @param {number} activity.confidence - Confidence score (0-100)
   * @param {string} activity.patternKey - Pattern key for learning
   * @param {Array} activity.inferredParams - Parameters inferred from context
   * @param {string} activity.userFeedback - 'positive' | 'negative' | null
   * @param {number} activity.executionTime - Execution time in ms
   * @param {boolean} activity.success - Whether action succeeded
   * @param {Object} activity.result - Result data
   */
  async log(activity) {
    const logEntry = {
      actionId: `ai_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      ...activity,
      timestamp: new Date().toISOString(),
    };

    // Add to in-memory logs
    this.logs.push(logEntry);

    // Trim logs if exceeding max
    if (this.logs.length > this.maxLogs) {
      this.logs = this.logs.slice(-this.maxLogs);
    }

    // Log to console for debugging
    logger.debug('🤖 AI Activity:', {
      action: logEntry.action,
      agent: logEntry.agent,
      confidence: logEntry.confidence,
      success: logEntry.success,
    });

    // TODO: Send to Supabase for persistent storage
    // await supabase.from('ai_activity_log').insert(logEntry);

    return logEntry;
  }

  /**
   * Get recent AI actions
   * @param {number} limit - Number of recent actions to return
   */
  getRecent(limit = 10) {
    return this.logs.slice(-limit).reverse();
  }

  /**
   * Get actions by user
   * @param {string} userId - User ID
   */
  getByUser(userId) {
    return this.logs.filter(log => log.userId === userId);
  }

  /**
   * Get actions by agent
   * @param {string} agent - Agent name
   */
  getByAgent(agent) {
    return this.logs.filter(log => log.agent === agent);
  }

  /**
   * Get statistics
   */
  getStatistics() {
    const total = this.logs.length;
    const successful = this.logs.filter(log => log.success).length;
    const avgConfidence = this.logs.reduce((sum, log) => sum + (log.confidence || 0), 0) / (total || 1);
    const positiveFeedback = this.logs.filter(log => log.userFeedback === 'positive').length;
    const negativeFeedback = this.logs.filter(log => log.userFeedback === 'negative').length;

    return {
      totalActions: total,
      successRate: total > 0 ? (successful / total) * 100 : 0,
      averageConfidence: avgConfidence,
      feedbackStats: {
        positive: positiveFeedback,
        negative: negativeFeedback,
        ratio: negativeFeedback > 0 ? positiveFeedback / negativeFeedback : positiveFeedback,
      },
    };
  }

  /**
   * Clear all logs
   */
  clear() {
    this.logs = [];
    logger.info('🔄 AI activity logs cleared');
  }
}

// Export singleton instance
export default new AIActivityLogger();
