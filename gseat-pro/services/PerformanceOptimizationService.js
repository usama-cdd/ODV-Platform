import {AppState, DeviceEventEmitter, InteractionManager} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import logger from '../utils/logger/LoggerService.js';

/**
 * Performance Optimization Service
 * Handles app startup optimization, lazy loading, memory management, and battery optimization
 */
class PerformanceOptimizationService {
  constructor() {
    this.appStartTime = Date.now();
    this.isInitialized = false;
    this.lazyComponents = new Map();
    this.preloadedData = new Map();
    this.memoryWarningListeners = new Set();
    this.backgroundTasks = new Map();

    // Performance metrics
    this.metrics = {
      startupTime: 0,
      memoryUsage: 0,
      batteryOptimized: false,
      componentsLoaded: 0,
      backgroundTasksActive: 0,
    };

    this.initialize();
  }

  /**
   * Initialize performance optimization
   */
  async initialize() {
    if (this.isInitialized) {
      return;
    }

    try {
      // Record startup completion
      this.recordStartupComplete();

      // Set up memory warning listeners
      this.setupMemoryWarningHandlers();

      // Initialize battery optimization
      this.optimizeBatteryUsage();

      // Preload critical data
      this.preloadCriticalData();

      // Setup background task management
      this.setupBackgroundTaskManagement();

      this.isInitialized = true;
      logger.debug('⚡ Performance optimization initialized');
    } catch (error) {
      logger.error('Error initializing performance service:', error);
    }
  }

  /**
   * Record app startup completion time
   */
  recordStartupComplete() {
    InteractionManager.runAfterInteractions(() => {
      this.metrics.startupTime = Date.now() - this.appStartTime;
      logger.debug(`🚀 App startup completed in ${this.metrics.startupTime}ms`);

      // Store startup time for trend analysis
      this.storeStartupMetric(this.metrics.startupTime);
    });
  }

  /**
   * Store startup metrics for analysis
   */
  async storeStartupMetric(startupTime) {
    try {
      const key = '@gseat_startup_metrics';
      const existingMetrics = await AsyncStorage.getItem(key);
      const metrics = existingMetrics ? JSON.parse(existingMetrics) : [];

      // Keep only last 50 startup times
      metrics.push({
        timestamp: Date.now(),
        startupTime,
        date: new Date().toISOString(),
      });

      if (metrics.length > 50) {
        metrics.splice(0, metrics.length - 50);
      }

      await AsyncStorage.setItem(key, JSON.stringify(metrics));
    } catch (error) {
      logger.error('Error storing startup metric:', error);
    }
  }

  /**
   * Get startup performance analytics
   */
  async getStartupAnalytics() {
    try {
      const key = '@gseat_startup_metrics';
      const data = await AsyncStorage.getItem(key);
      if (!data) {
        return null;
      }

      const metrics = JSON.parse(data);
      if (metrics.length === 0) {
        return null;
      }

      const times = metrics.map(m => m.startupTime);
      const average = times.reduce((a, b) => a + b, 0) / times.length;
      const min = Math.min(...times);
      const max = Math.max(...times);

      return {
        totalSamples: metrics.length,
        averageStartupTime: Math.round(average),
        fastestStartup: min,
        slowestStartup: max,
        lastStartup: metrics[metrics.length - 1],
        trend: this.calculateTrend(metrics),
      };
    } catch (error) {
      logger.error('Error getting startup analytics:', error);
      return null;
    }
  }

  /**
   * Calculate startup time trend
   */
  calculateTrend(metrics) {
    if (metrics.length < 5) {
      return 'insufficient_data';
    }

    const recent = metrics.slice(-5).map(m => m.startupTime);
    const older = metrics.slice(-10, -5).map(m => m.startupTime);

    if (older.length === 0) {
      return 'insufficient_data';
    }

    const recentAvg = recent.reduce((a, b) => a + b, 0) / recent.length;
    const olderAvg = older.reduce((a, b) => a + b, 0) / older.length;

    if (recentAvg < olderAvg * 0.95) {
      return 'improving';
    }
    if (recentAvg > olderAvg * 1.05) {
      return 'degrading';
    }
    return 'stable';
  }

  /**
   * Setup memory warning handlers
   */
  setupMemoryWarningHandlers() {
    // Listen for memory warnings
    DeviceEventEmitter.addListener('memoryWarning', () => {
      logger.warn('⚠️ Memory warning received - clearing caches');
      this.handleMemoryWarning();
    });

    // Monitor app state changes for cleanup opportunities
    AppState.addEventListener('change', nextAppState => {
      if (nextAppState === 'background') {
        this.handleAppBackground();
      } else if (nextAppState === 'active') {
        this.handleAppForeground();
      }
    });
  }

  /**
   * Handle memory warnings
   */
  async handleMemoryWarning() {
    try {
      // Clear preloaded data cache
      this.preloadedData.clear();

      // Clear lazy component cache for non-critical components
      const criticalComponents = [
        'HomeScreen',
        'AuthScreen',
        'AssignmentsScreen',
      ];
      for (const [key, component] of this.lazyComponents.entries()) {
        if (!criticalComponents.includes(key)) {
          this.lazyComponents.delete(key);
        }
      }

      // Notify listeners
      this.memoryWarningListeners.forEach(listener => {
        try {
          listener();
        } catch (error) {
          logger.error('Error in memory warning listener:', error);
        }
      });

      logger.debug('🧹 Memory cleanup completed');
    } catch (error) {
      logger.error('Error handling memory warning:', error);
    }
  }

  /**
   * Handle app going to background
   */
  handleAppBackground() {
    logger.debug('📱 App backgrounded - optimizing for battery');

    // Reduce location tracking frequency
    this.optimizeBackgroundLocationTracking();

    // Pause non-essential background tasks
    this.pauseNonEssentialTasks();

    // Clear large cached data
    this.clearNonEssentialCaches();
  }

  /**
   * Handle app coming to foreground
   */
  handleAppForeground() {
    logger.debug('📱 App foregrounded - resuming full functionality');

    // Resume normal location tracking
    this.resumeNormalLocationTracking();

    // Resume background tasks
    this.resumeBackgroundTasks();

    // Preload data that might be needed
    this.preloadCriticalData();
  }

  /**
   * Optimize battery usage
   */
  optimizeBatteryUsage() {
    // Configure location services for battery optimization
    this.configureLocationOptimization();

    // Set up intelligent sync intervals
    this.configureSyncOptimization();

    // Optimize network requests
    this.optimizeNetworkRequests();

    this.metrics.batteryOptimized = true;
    logger.debug('🔋 Battery optimization configured');
  }

  /**
   * Configure location optimization
   */
  configureLocationOptimization() {
    // This would integrate with GeofencingService
    const optimizedLocationConfig = {
      foregroundInterval: 10000, // 10 seconds when active
      backgroundInterval: 60000, // 1 minute when backgrounded
      stationaryRadius: 20, // Stop updates when stationary
      distanceFilter: 10, // Only update every 10 meters
      desiredAccuracy: 'balanced', // Balance accuracy vs battery
    };

    // Store config for use by location services
    this.locationConfig = optimizedLocationConfig;
  }

  /**
   * Configure sync optimization
   */
  configureSyncOptimization() {
    this.syncConfig = {
      criticalData: 30000, // 30 seconds for critical data
      normalData: 300000, // 5 minutes for normal data
      backgroundData: 1800000, // 30 minutes for background data
      wifiOnly: false, // Allow cellular sync
      batchSize: 10, // Batch operations
    };
  }

  /**
   * Optimize network requests
   */
  optimizeNetworkRequests() {
    // Configure request batching, caching, compression
    this.networkConfig = {
      enableBatching: true,
      batchInterval: 5000, // 5 second batching
      enableCompression: true,
      cacheTimeout: 300000, // 5 minute cache
      retryAttempts: 3,
      retryDelay: 2000,
    };
  }

  /**
   * Lazy load component
   */
  lazyLoadComponent(componentName, loadFunction) {
    if (this.lazyComponents.has(componentName)) {
      return Promise.resolve(this.lazyComponents.get(componentName));
    }

    logger.debug(`🔄 Lazy loading component: ${componentName}`);

    return new Promise((resolve, reject) => {
      InteractionManager.runAfterInteractions(async () => {
        try {
          const component = await loadFunction();
          this.lazyComponents.set(componentName, component);
          this.metrics.componentsLoaded++;

          logger.debug(`✅ Component loaded: ${componentName}`);
          resolve(component);
        } catch (error) {
          logger.error(`❌ Error loading component ${componentName}:`, error);
          reject(error);
        }
      });
    });
  }

  /**
   * Preload critical data
   */
  async preloadCriticalData() {
    try {
      const criticalDataKeys = [
        'user_profile',
        'active_assignments',
        'voice_channels',
        'emergency_contacts',
      ];

      const preloadPromises = criticalDataKeys.map(key =>
        this.preloadDataItem(key).catch(error => {
          logger.warn(`Failed to preload ${key}:`, error);
          return null;
        }),
      );

      await Promise.allSettled(preloadPromises);
      logger.debug('📋 Critical data preloading completed');
    } catch (error) {
      logger.error('Error preloading critical data:', error);
    }
  }

  /**
   * Preload individual data item
   */
  async preloadDataItem(key) {
    if (this.preloadedData.has(key)) {
      return this.preloadedData.get(key);
    }

    // This would integrate with your data services
    const data = await this.fetchDataItem(key);

    if (data) {
      this.preloadedData.set(key, {
        data,
        timestamp: Date.now(),
        ttl: 300000, // 5 minutes
      });
    }

    return data;
  }

  /**
   * Fetch data item (placeholder - integrate with real services)
   */
  async fetchDataItem(key) {
    // This would call your actual data services
    logger.debug(`Fetching data for: ${key}`);
    return null;
  }

  /**
   * Get preloaded data
   */
  getPreloadedData(key) {
    const cached = this.preloadedData.get(key);

    if (!cached) {
      return null;
    }

    // Check if expired
    if (Date.now() - cached.timestamp > cached.ttl) {
      this.preloadedData.delete(key);
      return null;
    }

    return cached.data;
  }

  /**
   * Setup background task management
   */
  setupBackgroundTaskManagement() {
    this.backgroundTaskConfig = {
      maxConcurrentTasks: 3,
      taskTimeout: 30000,
      priorityQueue: ['emergency', 'sync', 'cache', 'analytics'],
    };
  }

  /**
   * Add background task
   */
  addBackgroundTask(taskId, taskFunction, priority = 'normal') {
    if (
      this.backgroundTasks.size >= this.backgroundTaskConfig.maxConcurrentTasks
    ) {
      logger.warn(`Background task queue full, skipping: ${taskId}`);
      return false;
    }

    const task = {
      id: taskId,
      function: taskFunction,
      priority,
      startTime: Date.now(),
    };

    this.backgroundTasks.set(taskId, task);
    this.metrics.backgroundTasksActive++;

    // Execute with timeout
    const timeoutId = setTimeout(() => {
      this.cancelBackgroundTask(taskId, 'timeout');
    }, this.backgroundTaskConfig.taskTimeout);

    taskFunction()
      .then(() => {
        clearTimeout(timeoutId);
        this.completeBackgroundTask(taskId);
      })
      .catch(error => {
        clearTimeout(timeoutId);
        this.failBackgroundTask(taskId, error);
      });

    return true;
  }

  /**
   * Complete background task
   */
  completeBackgroundTask(taskId) {
    if (this.backgroundTasks.has(taskId)) {
      this.backgroundTasks.delete(taskId);
      this.metrics.backgroundTasksActive--;
      logger.debug(`✅ Background task completed: ${taskId}`);
    }
  }

  /**
   * Fail background task
   */
  failBackgroundTask(taskId, error) {
    if (this.backgroundTasks.has(taskId)) {
      this.backgroundTasks.delete(taskId);
      this.metrics.backgroundTasksActive--;
      logger.error(`❌ Background task failed: ${taskId}`, error);
    }
  }

  /**
   * Cancel background task
   */
  cancelBackgroundTask(taskId, reason = 'cancelled') {
    if (this.backgroundTasks.has(taskId)) {
      this.backgroundTasks.delete(taskId);
      this.metrics.backgroundTasksActive--;
      logger.debug(`⏹️ Background task cancelled: ${taskId} (${reason})`);
    }
  }

  /**
   * Optimize background location tracking
   */
  optimizeBackgroundLocationTracking() {
    // This would integrate with GeofencingService
    logger.debug('🗺️ Optimizing location tracking for background');
  }

  /**
   * Resume normal location tracking
   */
  resumeNormalLocationTracking() {
    logger.debug('🗺️ Resuming normal location tracking');
  }

  /**
   * Pause non-essential tasks
   */
  pauseNonEssentialTasks() {
    const nonEssentialTasks = Array.from(this.backgroundTasks.keys()).filter(
      taskId => !taskId.includes('emergency') && !taskId.includes('critical'),
    );

    nonEssentialTasks.forEach(taskId => {
      this.cancelBackgroundTask(taskId, 'backgrounded');
    });
  }

  /**
   * Resume background tasks
   */
  resumeBackgroundTasks() {
    // Resume critical background operations
    this.preloadCriticalData();
  }

  /**
   * Clear non-essential caches
   */
  clearNonEssentialCaches() {
    const essentialKeys = ['user_profile', 'emergency_contacts'];

    for (const [key, data] of this.preloadedData.entries()) {
      if (!essentialKeys.includes(key)) {
        this.preloadedData.delete(key);
      }
    }
  }

  /**
   * Add memory warning listener
   */
  addMemoryWarningListener(listener) {
    this.memoryWarningListeners.add(listener);
    return () => this.memoryWarningListeners.delete(listener);
  }

  /**
   * Get performance metrics
   */
  getMetrics() {
    return {
      ...this.metrics,
      preloadedDataSize: this.preloadedData.size,
      lazyComponentsLoaded: this.lazyComponents.size,
      backgroundTasksActive: this.backgroundTasks.size,
      memoryWarningListeners: this.memoryWarningListeners.size,
    };
  }

  /**
   * Get configuration
   */
  getConfig() {
    return {
      location: this.locationConfig,
      sync: this.syncConfig,
      network: this.networkConfig,
      backgroundTasks: this.backgroundTaskConfig,
    };
  }

  /**
   * Cleanup service
   */
  cleanup() {
    this.backgroundTasks.clear();
    this.preloadedData.clear();
    this.lazyComponents.clear();
    this.memoryWarningListeners.clear();
    logger.debug('🧹 Performance optimization service cleaned up');
  }
}

// Export singleton instance
export default new PerformanceOptimizationService();
