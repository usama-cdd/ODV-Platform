// 📂 /valet-pro/services/performanceMonitorService.js
// Performance Monitor Service - Advanced performance tracking and optimization

import {InteractionManager, Dimensions} from 'react-native';
import AdvancedCacheService from './advancedCacheService';
import logger from '../utils/logger/LoggerService.js';

/**
 * Performance Monitor Service - Advanced performance tracking and optimization
 * Provides real-time performance metrics, bottleneck detection, and optimization suggestions
 */
class PerformanceMonitorService {
  constructor() {
    this.metrics = {
      appLaunchTime: null,
      screenTransitions: [],
      apiCalls: [],
      cacheHits: [],
      memoryUsage: [],
      renderTimes: [],
      networkRequests: [],
    };

    this.thresholds = {
      slowApiCall: 3000, // 3 seconds
      slowScreenTransition: 1000, // 1 second
      slowRender: 16.67, // 60fps threshold
      highMemoryUsage: 150 * 1024 * 1024, // 150MB
      lowCacheHitRate: 0.7, // 70%
    };

    this.isMonitoring = false;
    this.performanceWarnings = [];
    this.optimizationSuggestions = [];

    // Start monitoring
    this.startMonitoring();
  }

  /**
   * Start performance monitoring
   */
  startMonitoring() {
    if (this.isMonitoring) {return;}

    this.isMonitoring = true;
    this.metrics.appLaunchTime = Date.now();

    logger.debug('📊 Performance monitoring started');

    // Start periodic monitoring
    this.startPeriodicMonitoring();

    // Monitor interactions
    this.monitorInteractions();
  }

  /**
   * Start periodic performance monitoring
   */
  startPeriodicMonitoring() {
    // Monitor every 30 seconds
    setInterval(() => {
      this.collectSystemMetrics();
      this.analyzePerformance();
    }, 30000);

    // Generate report every 5 minutes
    setInterval(() => {
      this.generatePerformanceReport();
    }, 5 * 60 * 1000);
  }

  /**
   * Monitor user interactions
   */
  monitorInteractions() {
    // This would integrate with React Navigation or gesture systems
    // For now, we'll create a simple interaction tracking system
    logger.debug('👆 Interaction monitoring initialized');
  }

  /**
   * Track API call performance
   */
  trackApiCall(
    endpoint,
    startTime,
    endTime,
    success = true,
    errorDetails = null,
  ) {
    const duration = endTime - startTime;

    const apiCall = {
      endpoint,
      duration,
      success,
      errorDetails,
      timestamp: startTime,
      slow: duration > this.thresholds.slowApiCall,
    };

    this.metrics.apiCalls.push(apiCall);

    // Keep only last 100 API calls
    if (this.metrics.apiCalls.length > 100) {
      this.metrics.apiCalls.shift();
    }

    // Log slow API calls
    if (apiCall.slow) {
      logger.warn(`🐌 Slow API call detected: ${endpoint} took ${duration}ms`);
      this.addPerformanceWarning(`Slow API call: ${endpoint} (${duration}ms)`);
    }

    logger.debug(`📡 API call tracked: ${endpoint} - ${duration}ms ${
        success ? '✅' : '❌'
      }`);
  }

  /**
   * Track screen transition performance
   */
  trackScreenTransition(fromScreen, toScreen, startTime, endTime) {
    const duration = endTime - startTime;

    const transition = {
      fromScreen,
      toScreen,
      duration,
      timestamp: startTime,
      slow: duration > this.thresholds.slowScreenTransition,
    };

    this.metrics.screenTransitions.push(transition);

    // Keep only last 50 transitions
    if (this.metrics.screenTransitions.length > 50) {
      this.metrics.screenTransitions.shift();
    }

    // Log slow transitions
    if (transition.slow) {
      logger.warn(
        `🐌 Slow screen transition: ${fromScreen} → ${toScreen} took ${duration}ms`,
      );
      this.addPerformanceWarning(
        `Slow screen transition: ${fromScreen} → ${toScreen} (${duration}ms)`,
      );
    }

    logger.debug(`📱 Screen transition tracked: ${fromScreen} → ${toScreen} - ${duration}ms`);
  }

  /**
   * Track cache performance
   */
  trackCacheHit(key, hit = true, retrievalTime = 0) {
    const cacheEvent = {
      key,
      hit,
      retrievalTime,
      timestamp: Date.now(),
    };

    this.metrics.cacheHits.push(cacheEvent);

    // Keep only last 200 cache events
    if (this.metrics.cacheHits.length > 200) {
      this.metrics.cacheHits.shift();
    }

    logger.debug(`💾 Cache ${hit ? 'HIT' : 'MISS'}: ${key} - ${retrievalTime}ms`);
  }

  /**
   * Track render performance
   */
  trackRenderTime(componentName, renderTime) {
    const render = {
      componentName,
      renderTime,
      timestamp: Date.now(),
      slow: renderTime > this.thresholds.slowRender,
    };

    this.metrics.renderTimes.push(render);

    // Keep only last 100 render times
    if (this.metrics.renderTimes.length > 100) {
      this.metrics.renderTimes.shift();
    }

    // Log slow renders
    if (render.slow) {
      logger.warn(
        `🐌 Slow render detected: ${componentName} took ${renderTime}ms`,
      );
      this.addPerformanceWarning(
        `Slow render: ${componentName} (${renderTime}ms)`,
      );
    }
  }

  /**
   * Track network request performance
   */
  trackNetworkRequest(
    url,
    method,
    startTime,
    endTime,
    success = true,
    size = 0,
  ) {
    const duration = endTime - startTime;

    const request = {
      url,
      method,
      duration,
      success,
      size,
      timestamp: startTime,
      slow: duration > this.thresholds.slowApiCall,
    };

    this.metrics.networkRequests.push(request);

    // Keep only last 100 requests
    if (this.metrics.networkRequests.length > 100) {
      this.metrics.networkRequests.shift();
    }

    logger.debug(`🌐 Network request tracked: ${method} ${url} - ${duration}ms`);
  }

  /**
   * Collect system performance metrics
   */
  collectSystemMetrics() {
    try {
      // Simulate memory usage collection (would use actual memory APIs in production)
      const simulatedMemoryUsage = Math.random() * 200 * 1024 * 1024; // 0-200MB

      const memoryMetric = {
        usage: simulatedMemoryUsage,
        timestamp: Date.now(),
        high: simulatedMemoryUsage > this.thresholds.highMemoryUsage,
      };

      this.metrics.memoryUsage.push(memoryMetric);

      // Keep only last 50 memory readings
      if (this.metrics.memoryUsage.length > 50) {
        this.metrics.memoryUsage.shift();
      }

      // Log high memory usage
      if (memoryMetric.high) {
        logger.warn(
          `🧠 High memory usage detected: ${(
            simulatedMemoryUsage /
            1024 /
            1024
          ).toFixed(1)}MB`,
        );
        this.addPerformanceWarning(
          `High memory usage: ${(simulatedMemoryUsage / 1024 / 1024).toFixed(
            1,
          )}MB`,
        );
      }
    } catch (error) {
      logger.error('❌ Error collecting system metrics:', error);
    }
  }

  /**
   * Analyze performance and generate suggestions
   */
  analyzePerformance() {
    this.optimizationSuggestions = [];

    // Analyze API call performance
    this.analyzeApiPerformance();

    // Analyze cache performance
    this.analyzeCachePerformance();

    // Analyze screen transition performance
    this.analyzeScreenTransitionPerformance();

    // Analyze memory usage
    this.analyzeMemoryUsage();

    logger.debug(`📊 Performance analysis complete: ${this.optimizationSuggestions.length} suggestions generated`);
  }

  /**
   * Analyze API call performance
   */
  analyzeApiPerformance() {
    if (this.metrics.apiCalls.length === 0) {
      return;
    }

    const recentCalls = this.metrics.apiCalls.slice(-20); // Last 20 calls
    const averageDuration =
      recentCalls.reduce((sum, call) => sum + call.duration, 0) /
      recentCalls.length;
    const slowCallsCount = recentCalls.filter(call => call.slow).length;
    const errorRate =
      recentCalls.filter(call => !call.success).length / recentCalls.length;

    if (averageDuration > this.thresholds.slowApiCall * 0.7) {
      this.addOptimizationSuggestion(
        'API Performance',
        `Average API response time is ${averageDuration.toFixed(
          0,
        )}ms. Consider implementing request caching or optimizing backend queries.`,
        'medium',
      );
    }

    if (slowCallsCount > recentCalls.length * 0.3) {
      this.addOptimizationSuggestion(
        'API Performance',
        `${slowCallsCount} of ${recentCalls.length} recent API calls were slow. Consider adding loading states and request batching.`,
        'high',
      );
    }

    if (errorRate > 0.1) {
      this.addOptimizationSuggestion(
        'API Reliability',
        `API error rate is ${(errorRate * 100).toFixed(
          1,
        )}%. Consider improving error handling and retry logic.`,
        'high',
      );
    }
  }

  /**
   * Analyze cache performance
   */
  analyzeCachePerformance() {
    if (this.metrics.cacheHits.length === 0) {
      return;
    }

    const recentCacheEvents = this.metrics.cacheHits.slice(-50);
    const hitRate =
      recentCacheEvents.filter(event => event.hit).length /
      recentCacheEvents.length;

    if (hitRate < this.thresholds.lowCacheHitRate) {
      this.addOptimizationSuggestion(
        'Cache Performance',
        `Cache hit rate is ${(hitRate * 100).toFixed(
          1,
        )}%. Consider adjusting cache TTL or preloading critical data.`,
        'medium',
      );
    }

    const averageRetrievalTime =
      recentCacheEvents
        .filter(event => event.hit)
        .reduce((sum, event) => sum + event.retrievalTime, 0) /
      recentCacheEvents.filter(event => event.hit).length;

    if (averageRetrievalTime > 100) {
      this.addOptimizationSuggestion(
        'Cache Performance',
        `Average cache retrieval time is ${averageRetrievalTime.toFixed(
          0,
        )}ms. Consider optimizing data structure or storage method.`,
        'low',
      );
    }
  }

  /**
   * Analyze screen transition performance
   */
  analyzeScreenTransitionPerformance() {
    if (this.metrics.screenTransitions.length === 0) {
      return;
    }

    const recentTransitions = this.metrics.screenTransitions.slice(-10);
    const averageTransitionTime =
      recentTransitions.reduce(
        (sum, transition) => sum + transition.duration,
        0,
      ) / recentTransitions.length;
    const slowTransitionsCount = recentTransitions.filter(
      transition => transition.slow,
    ).length;

    if (averageTransitionTime > this.thresholds.slowScreenTransition * 0.7) {
      this.addOptimizationSuggestion(
        'Navigation Performance',
        `Average screen transition time is ${averageTransitionTime.toFixed(
          0,
        )}ms. Consider lazy loading components or optimizing screen initialization.`,
        'medium',
      );
    }

    if (slowTransitionsCount > recentTransitions.length * 0.3) {
      this.addOptimizationSuggestion(
        'Navigation Performance',
        `${slowTransitionsCount} of ${recentTransitions.length} recent screen transitions were slow. Consider implementing transition animations and reducing initial render complexity.`,
        'high',
      );
    }
  }

  /**
   * Analyze memory usage
   */
  analyzeMemoryUsage() {
    if (this.metrics.memoryUsage.length === 0) {
      return;
    }

    const recentMemoryReadings = this.metrics.memoryUsage.slice(-10);
    const averageMemoryUsage =
      recentMemoryReadings.reduce((sum, reading) => sum + reading.usage, 0) /
      recentMemoryReadings.length;
    const highMemoryCount = recentMemoryReadings.filter(
      reading => reading.high,
    ).length;

    if (averageMemoryUsage > this.thresholds.highMemoryUsage * 0.8) {
      this.addOptimizationSuggestion(
        'Memory Usage',
        `Average memory usage is ${(averageMemoryUsage / 1024 / 1024).toFixed(
          1,
        )}MB. Consider implementing component cleanup and reducing cache size.`,
        'medium',
      );
    }

    if (highMemoryCount > recentMemoryReadings.length * 0.3) {
      this.addOptimizationSuggestion(
        'Memory Usage',
        `High memory usage detected in ${highMemoryCount} of ${recentMemoryReadings.length} recent readings. Consider investigating memory leaks.`,
        'high',
      );
    }
  }

  /**
   * Add performance warning
   */
  addPerformanceWarning(message) {
    const warning = {
      message,
      timestamp: Date.now(),
      id: Date.now() + Math.random(),
    };

    this.performanceWarnings.push(warning);

    // Keep only last 50 warnings
    if (this.performanceWarnings.length > 50) {
      this.performanceWarnings.shift();
    }
  }

  /**
   * Add optimization suggestion
   */
  addOptimizationSuggestion(category, message, priority = 'medium') {
    const suggestion = {
      category,
      message,
      priority,
      timestamp: Date.now(),
      id: Date.now() + Math.random(),
    };

    this.optimizationSuggestions.push(suggestion);
  }

  /**
   * Generate comprehensive performance report
   */
  async generatePerformanceReport() {
    const report = {
      timestamp: Date.now(),
      appUptime: Date.now() - this.metrics.appLaunchTime,
      summary: this.generatePerformanceSummary(),
      warnings: this.performanceWarnings.slice(-10), // Last 10 warnings
      suggestions: this.optimizationSuggestions,
      metrics: this.getMetricsSummary(),
      cacheStats: await AdvancedCacheService.getCacheStats(),
    };

    // Cache the report
    await AdvancedCacheService.getCachedData(
      'performanceReport',
      () => Promise.resolve(report),
      {forceRefresh: true, maxAge: 5 * 60 * 1000}, // 5 minutes
    );

    logger.debug('📊 Performance report generated');

    // Log critical issues
    const criticalSuggestions = this.optimizationSuggestions.filter(
      s => s.priority === 'high',
    );
    if (criticalSuggestions.length > 0) {
      logger.warn(
        `🚨 ${criticalSuggestions.length} critical performance issues detected`,
      );
    }

    return report;
  }

  /**
   * Generate performance summary
   */
  generatePerformanceSummary() {
    const now = Date.now();
    const last5Minutes = now - 5 * 60 * 1000;

    // Filter recent metrics
    const recentApiCalls = this.metrics.apiCalls.filter(
      call => call.timestamp > last5Minutes,
    );
    const recentTransitions = this.metrics.screenTransitions.filter(
      t => t.timestamp > last5Minutes,
    );
    const recentCacheEvents = this.metrics.cacheHits.filter(event => event.timestamp > last5Minutes,
);

return {
      apiCalls: {
        total: recentApiCalls.length,
        averageDuration:
          recentApiCalls.length > 0
            ? recentApiCalls.reduce((sum, call) => sum + call.duration, 0) /
              recentApiCalls.length
            : 0,
        errorRate:
          recentApiCalls.length > 0
            ? recentApiCalls.filter(call => !call.success).length /
              recentApiCalls.length
            : 0,
      },
      navigation: {
        transitions: recentTransitions.length,
        averageDuration:
          recentTransitions.length > 0
            ? recentTransitions.reduce((sum, t) => sum + t.duration, 0) /
              recentTransitions.length
            : 0,
      },
      cache: {
        events: recentCacheEvents.length,
        hitRate:
          recentCacheEvents.length > 0
            ? recentCacheEvents.filter(event => event.hit).length /
              recentCacheEvents.length
            : 0,
      },
      warnings: this.performanceWarnings.filter(w => w.timestamp > last5Minutes)
        .length,
      criticalSuggestions: this.optimizationSuggestions.filter(
        s => s.priority === 'high',
      ).length,
    };
  }

  /**
   * Get metrics summary
   */
  getMetricsSummary() {
    return {
      apiCallsTracked: this.metrics.apiCalls.length,
      screenTransitionsTracked: this.metrics.screenTransitions.length,
      cacheEventsTracked: this.metrics.cacheHits.length,
      renderTimesTracked: this.metrics.renderTimes.length,
      memoryReadings: this.metrics.memoryUsage.length,
      networkRequestsTracked: this.metrics.networkRequests.length,
      totalWarnings: this.performanceWarnings.length,
      totalSuggestions: this.optimizationSuggestions.length,
    };
  }

  /**
   * Get current performance status
   */
  getCurrentPerformanceStatus() {
    const criticalIssues = this.optimizationSuggestions.filter(
      s => s.priority === 'high',
    ).length;
    const recentWarnings = this.performanceWarnings.filter(
      w => Date.now() - w.timestamp < 5 * 60 * 1000, // Last 5 minutes
    ).length;

    let status = 'excellent';
    if (criticalIssues > 0 || recentWarnings > 5) {
      status = 'poor';
    } else if (this.optimizationSuggestions.length > 3 || recentWarnings > 2) {
      status = 'fair';
    } else if (this.optimizationSuggestions.length > 1 || recentWarnings > 0) {
      status = 'good';
    }

    return {
      status,
      criticalIssues,
      recentWarnings,
      totalSuggestions: this.optimizationSuggestions.length,
      isMonitoring: this.isMonitoring,
      uptime: Date.now() - this.metrics.appLaunchTime,
    };
  }

  /**
   * Clear old performance data
   */
  clearOldData() {
    const cutoffTime = Date.now() - 24 * 60 * 60 * 1000; // 24 hours ago

    this.metrics.apiCalls = this.metrics.apiCalls.filter(
      call => call.timestamp > cutoffTime,
    );
    this.metrics.screenTransitions = this.metrics.screenTransitions.filter(
      t => t.timestamp > cutoffTime,
    );
    this.metrics.cacheHits = this.metrics.cacheHits.filter(
      event => event.timestamp > cutoffTime,
    );
    this.metrics.renderTimes = this.metrics.renderTimes.filter(
      render => render.timestamp > cutoffTime,
    );
    this.metrics.memoryUsage = this.metrics.memoryUsage.filter(
      reading => reading.timestamp > cutoffTime,
    );
    this.performanceWarnings = this.performanceWarnings.filter(
      warning => warning.timestamp > cutoffTime,

    logger.debug('🧹 Cleared old performance data');
  }

  /**
   * Stop monitoring
   */
  stopMonitoring() {
    this.isMonitoring = false;
    logger.debug('⏹️ Performance monitoring stopped');
  }

  /**
   * Reset all metrics
   */
  resetMetrics() {
    this.metrics = {
      appLaunchTime: Date.now(),
      screenTransitions: [],
      apiCalls: [],
      cacheHits: [],
      memoryUsage: [],
      renderTimes: [],
      networkRequests: [],
    };

    this.performanceWarnings = [];
    this.optimizationSuggestions = [];

    logger.debug('🔄 Performance metrics reset');
  }
}

// Export singleton instance
const performanceMonitorService = new PerformanceMonitorService();
export default performanceMonitorService;