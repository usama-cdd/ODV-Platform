// Migrated from Firebase to pure Supabase
import AsyncStorage from '@react-native-async-storage/async-storage';
import supabaseService from './supabase/SupabaseService';
import logger from '../utils/logger/LoggerService.js';

/**
 * FieldOperationsTelemetryService - Performance and analytics tracking for field operations
 *
 * Tracks:
 * - Check-in/out success rates and performance
 * - Voice command effectiveness
 * - Assignment completion metrics
 * - Field operation workflow efficiency
 * - Error rates and failure patterns
 * - User behavior and interaction patterns
 */
class FieldOperationsTelemetryService {
  constructor() {
    this.isInitialized = false;
    this.currentValet = null;
    this.telemetryQueue = [];
    this.batchSize = 10;

    // Performance thresholds
    this.thresholds = {
      checkInTime: 30000, // 30 seconds
      voiceResponseTime: 5000, // 5 seconds
      assignmentAcceptanceTime: 60000, // 1 minute
      networkTimeout: 10000, // 10 seconds
    };

    // Telemetry categories
    this.categories = {
      CHECK_IN: 'check_in_operations',
      CHECK_OUT: 'check_out_operations',
      VOICE_COMMANDS: 'voice_command_usage',
      ASSIGNMENTS: 'assignment_operations',
      NETWORK: 'network_performance',
      UI_INTERACTIONS: 'ui_interactions',
      ERRORS: 'error_tracking',
    };
  }

  /**
   * Initialize telemetry service
   */
  async initialize(valetId) {
    try {
      this.currentValet = valetId;

      logger.debug('📊 Initializing FieldOperationsTelemetryService...');

      // Load cached telemetry data
      await this.loadCachedTelemetry();

      // Set up periodic batch upload
      this.startPeriodicUpload();

      this.isInitialized = true;
      logger.debug('✅ FieldOperationsTelemetryService initialized');
      return true;
    } catch (error) {
      logger.error(
        '❌ Error initializing FieldOperationsTelemetryService:',
        error,
      );
      return false;
    }
  }

  /**
   * Track check-in operation performance
   */
  async trackCheckInOperation(valetId, assignmentId, operationData) {
    try {
      const telemetryData = {
        category: this.categories.CHECK_IN,
        valet_id: valetId,
        assignment_id: assignmentId,
        timestamp: Date.now(),
        session_id: this.generateSessionId(),
        operation: 'check_in',
        data: {
          ...operationData,
          duration: operationData.endTime - operationData.startTime,
          success: operationData.success || false,
          method: operationData.method || 'manual', // manual, voice, nfc, qr
          location: operationData.location,
          network_latency: operationData.networkLatency,
          retry_count: operationData.retryCount || 0,
          error_code: operationData.errorCode,
          device_info: await this.getDeviceInfo(),
        },
      };

      // Immediate performance analysis
      const performanceAnalysis = this.analyzeCheckInPerformance(telemetryData);
      telemetryData.analysis = performanceAnalysis;

      await this.queueTelemetryData(telemetryData);

      // Alert for performance issues
      if (performanceAnalysis.hasIssues) {
        this.handlePerformanceAlert(performanceAnalysis);
      }

      logger.debug('📊 Check-in operation tracked:', {
        success: operationData.success,
        duration: telemetryData.data.duration,
        method: operationData.method,
      });
    } catch (error) {
      logger.error('❌ Error tracking check-in operation:', error);
    }
  }

  /**
   * Track check-out operation performance
   */
  async trackCheckOutOperation(valetId, assignmentId, operationData) {
    try {
      const telemetryData = {
        category: this.categories.CHECK_OUT,
        valet_id: valetId,
        assignment_id: assignmentId,
        timestamp: Date.now(),
        session_id: this.generateSessionId(),
        operation: 'check_out',
        data: {
          ...operationData,
          duration: operationData.endTime - operationData.startTime,
          success: operationData.success || false,
          total_shift_duration: operationData.totalShiftDuration,
          tickets_processed: operationData.ticketsProcessed || 0,
          tip_amount: operationData.tipAmount || 0,
          method: operationData.method || 'manual',
          network_latency: operationData.networkLatency,
          retry_count: operationData.retryCount || 0,
          error_code: operationData.errorCode,
          device_info: await this.getDeviceInfo(),
        },
      };

      const performanceAnalysis =
        this.analyzeCheckOutPerformance(telemetryData);
      telemetryData.analysis = performanceAnalysis;

      await this.queueTelemetryData(telemetryData);

      logger.debug('📊 Check-out operation tracked:', {
        success: operationData.success,
        duration: telemetryData.data.duration,
        ticketsProcessed: operationData.ticketsProcessed,
      });
    } catch (error) {
      logger.error('❌ Error tracking check-out operation:', error);
    }
  }

  /**
   * Track voice command usage and effectiveness
   */
  async trackVoiceCommand(command, result, operationData = {}) {
    try {
      const telemetryData = {
        category: this.categories.VOICE_COMMANDS,
        valet_id: this.currentValet,
        timestamp: Date.now(),
        session_id: this.generateSessionId(),
        operation: 'voice_command',
        data: {
          command: command.toLowerCase(),
          command_type: result.commandType,
          success: result.success,
          response_time: operationData.responseTime,
          recognition_accuracy: operationData.recognitionAccuracy,
          mode: operationData.mode || 'voice', // voice, logic, opal
          audio_quality: operationData.audioQuality,
          background_noise: operationData.backgroundNoise,
          retry_count: operationData.retryCount || 0,
          error_type: result.error,
          follow_up_action: operationData.followUpAction,
          device_info: await this.getDeviceInfo(),
        },
      };

      const voiceAnalysis = this.analyzeVoiceCommandPerformance(telemetryData);
      telemetryData.analysis = voiceAnalysis;

      await this.queueTelemetryData(telemetryData);

      // Track command patterns for AI improvement
      await this.trackCommandPatterns(command, result);

      logger.debug('📊 Voice command tracked:', {
        command: result.commandType,
        success: result.success,
        responseTime: operationData.responseTime,
      });
    } catch (error) {
      logger.error('❌ Error tracking voice command:', error);
    }
  }

  /**
   * Track assignment operation performance
   */
  async trackAssignmentOperation(operation, assignmentData, operationData) {
    try {
      const telemetryData = {
        category: this.categories.ASSIGNMENTS,
        valet_id: this.currentValet,
        assignment_id: assignmentData.id,
        timestamp: Date.now(),
        session_id: this.generateSessionId(),
        operation,
        data: {
          ...operationData,
          assignment_type: assignmentData.type,
          client_id: assignmentData.clientId,
          duration: operationData.endTime - operationData.startTime,
          success: operationData.success,
          acceptance_method: operationData.method, // push, voice, manual
          response_time: operationData.responseTime,
          decision_factors: operationData.decisionFactors,
          network_latency: operationData.networkLatency,
          device_info: await this.getDeviceInfo(),
        },
      };

      await this.queueTelemetryData(telemetryData);

      logger.debug('📊 Assignment operation tracked:', {
        operation,
        assignmentId: assignmentData.id,
        success: operationData.success,
      });
    } catch (error) {
      logger.error('❌ Error tracking assignment operation:', error);
    }
  }

  /**
   * Track network performance and connectivity
   */
  async trackNetworkPerformance(operation, networkData) {
    try {
      const telemetryData = {
        category: this.categories.NETWORK,
        valet_id: this.currentValet,
        timestamp: Date.now(),
        session_id: this.generateSessionId(),
        operation,
        data: {
          latency: networkData.latency,
          bandwidth: networkData.bandwidth,
          connection_type: networkData.connectionType, // wifi, cellular, unknown
          signal_strength: networkData.signalStrength,
          success: networkData.success,
          error_type: networkData.errorType,
          retry_count: networkData.retryCount || 0,
          data_transferred: networkData.dataTransferred,
          request_duration: networkData.requestDuration,
          endpoint: networkData.endpoint,
          device_info: await this.getDeviceInfo(),
        },
      };

      await this.queueTelemetryData(telemetryData);

      // Track network issues for infrastructure optimization
      if (
        !networkData.success ||
        networkData.latency > this.thresholds.networkTimeout
      ) {
        await this.trackNetworkIssue(telemetryData);
      }
    } catch (error) {
      logger.error('❌ Error tracking network performance:', error);
    }
  }

  /**
   * Track UI interaction performance
   */
  async trackUIInteraction(screen, interaction, performanceData) {
    try {
      const telemetryData = {
        category: this.categories.UI_INTERACTIONS,
        valet_id: this.currentValet,
        timestamp: Date.now(),
        session_id: this.generateSessionId(),
        operation: 'ui_interaction',
        data: {
          screen,
          interaction,
          render_time: performanceData.renderTime,
          response_time: performanceData.responseTime,
          success: performanceData.success,
          error_type: performanceData.errorType,
          user_flow: performanceData.userFlow,
          touch_accuracy: performanceData.touchAccuracy,
          device_info: await this.getDeviceInfo(),
        },
      };

      await this.queueTelemetryData(telemetryData);
    } catch (error) {
      logger.error('❌ Error tracking UI interaction:', error);
    }
  }

  /**
   * Track errors and failures for debugging
   */
  async trackError(errorType, errorData, context = {}) {
    try {
      const telemetryData = {
        category: this.categories.ERRORS,
        valet_id: this.currentValet,
        timestamp: Date.now(),
        session_id: this.generateSessionId(),
        operation: 'error_tracking',
        data: {
          error_type: errorType,
          error_message: errorData.message,
          error_stack: errorData.stack,
          error_code: errorData.code,
          context,
          user_action: context.userAction,
          screen_name: context.screen,
          network_state: context.networkState,
          device_info: await this.getDeviceInfo(),
          app_version: context.appVersion,
          severity: this.categorizeErrorSeverity(errorType, errorData),
        },
      };

      await this.queueTelemetryData(telemetryData);

      // Immediate handling for critical errors
      if (telemetryData.data.severity === 'critical') {
        await this.handleCriticalError(telemetryData);
      }
    } catch (error) {
      logger.error('❌ Error tracking error (meta-error):', error);
    }
  }

  /**
   * Analyze check-in performance for immediate feedback
   */
  analyzeCheckInPerformance(telemetryData) {
    const {data} = telemetryData;
    const analysis = {
      hasIssues: false,
      performanceScore: 100,
      issues: [],
      recommendations: [],
    };

    // Duration analysis
    if (data.duration > this.thresholds.checkInTime) {
      analysis.hasIssues = true;
      analysis.performanceScore -= 20;
      analysis.issues.push('slow_check_in');
      analysis.recommendations.push(
        'Consider using voice commands for faster check-in',
      );
    }

    // Network latency analysis
    if (data.networkLatency > this.thresholds.networkTimeout) {
      analysis.hasIssues = true;
      analysis.performanceScore -= 15;
      analysis.issues.push('network_latency');
      analysis.recommendations.push('Check network connection quality');
    }

    // Retry analysis
    if (data.retryCount > 0) {
      analysis.hasIssues = true;
      analysis.performanceScore -= data.retryCount * 10;
      analysis.issues.push('multiple_retries');
      analysis.recommendations.push('Improve check-in process reliability');
    }

    // Success rate impact
    if (!data.success) {
      analysis.performanceScore = 0;
      analysis.issues.push('check_in_failure');
      analysis.recommendations.push(
        'Contact technical support if issues persist',
      );
    }

    return analysis;
  }

  /**
   * Analyze check-out performance
   */
  analyzeCheckOutPerformance(telemetryData) {
    const {data} = telemetryData;
    const analysis = {
      hasIssues: false,
      performanceScore: 100,
      productivity: {
        ticketsPerHour:
          data.totalShiftDuration > 0
            ? data.ticketsProcessed / (data.totalShiftDuration / 3600000)
            : 0,
        averageTipPerTicket:
          data.ticketsProcessed > 0
            ? data.tipAmount / data.ticketsProcessed
            : 0,
      },
      issues: [],
      recommendations: [],
    };

    // Check-out duration
    if (data.duration > this.thresholds.checkInTime) {
      analysis.hasIssues = true;
      analysis.issues.push('slow_check_out');
      analysis.recommendations.push('Prepare check-out information in advance');
    }

    // Productivity analysis
    if (analysis.productivity.ticketsPerHour < 3) {
      analysis.recommendations.push(
        'Review efficient ticket processing techniques',
      );
    }

    return analysis;
  }

  /**
   * Analyze voice command performance
   */
  analyzeVoiceCommandPerformance(telemetryData) {
    const {data} = telemetryData;
    const analysis = {
      hasIssues: false,
      performanceScore: 100,
      issues: [],
      recommendations: [],
    };

    // Response time analysis
    if (data.responseTime > this.thresholds.voiceResponseTime) {
      analysis.hasIssues = true;
      analysis.issues.push('slow_voice_response');
      analysis.recommendations.push(
        'Check microphone quality and background noise',
      );
    }

    // Recognition accuracy
    if (data.recognitionAccuracy && data.recognitionAccuracy < 0.8) {
      analysis.hasIssues = true;
      analysis.issues.push('poor_recognition');
      analysis.recommendations.push(
        'Speak clearly and reduce background noise',
      );
    }

    // Audio quality issues
    if (data.backgroundNoise && data.backgroundNoise > 0.7) {
      analysis.recommendations.push(
        'Find quieter environment for voice commands',
      );
    }

    return analysis;
  }

  /**
   * Generate performance reports
   */
  async generatePerformanceReport(timeframe = '7d') {
    try {
      const telemetryData = await this.getTelemetryData(timeframe);

      const report = {
        timeframe,
        generated: Date.now(),
        valetId: this.currentValet,
        metrics: {
          checkInSuccess: this.calculateSuccessRate(
            telemetryData,
            this.categories.CHECK_IN,
          ),
          checkOutSuccess: this.calculateSuccessRate(
            telemetryData,
            this.categories.CHECK_OUT,
          ),
          voiceCommandSuccess: this.calculateSuccessRate(
            telemetryData,
            this.categories.VOICE_COMMANDS,
          ),
          averageCheckInTime: this.calculateAverageTime(
            telemetryData,
            this.categories.CHECK_IN,
          ),
          averageCheckOutTime: this.calculateAverageTime(
            telemetryData,
            this.categories.CHECK_OUT,
          ),
          networkReliability: this.calculateNetworkReliability(telemetryData),
          errorRate: this.calculateErrorRate(telemetryData),
          productivityMetrics: await this.calculateProductivityMetrics(
            telemetryData,
          ),
        },
        trends: this.analyzeTrends(telemetryData),
        recommendations: this.generateRecommendations(telemetryData),
      };

      return report;
    } catch (error) {
      logger.error('❌ Error generating performance report:', error);
      return null;
    }
  }

  /**
   * Queue telemetry data for batch upload
   */
  async queueTelemetryData(telemetryData) {
    try {
      this.telemetryQueue.push(telemetryData);

      // Cache locally
      await this.cacheTelemetryData(telemetryData);

      // Upload if batch size reached
      if (this.telemetryQueue.length >= this.batchSize) {
        await this.uploadTelemetryBatch();
      }
    } catch (error) {
      logger.error('❌ Error queuing telemetry data:', error);
    }
  }

  /**
   * Upload telemetry batch to Supabase
   */
  async uploadTelemetryBatch() {
    try {
      if (this.telemetryQueue.length === 0) {
        return;
      }

      const batchData = [...this.telemetryQueue];

      // Upload each telemetry record
      for (const telemetryData of batchData) {
        await supabaseService.create('telemetry', {
          ...telemetryData,
          upload_timestamp: new Date().toISOString(),
        });
      }

      // Clear uploaded data from queue
      this.telemetryQueue = this.telemetryQueue.slice(batchData.length);

      logger.debug(`📊 Uploaded ${batchData.length} telemetry records`);
    } catch (error) {
      logger.error('❌ Error uploading telemetry batch:', error);
      // Keep data in queue for retry
    }
  }

  /**
   * Utility methods
   */
  generateSessionId() {
    return `${this.currentValet}_${Date.now()}_${Math.random()
      .toString(36)
      .substr(2, 9)}`;
  }

  async getDeviceInfo() {
    // This would integrate with device info service
    return {
      platform: 'react-native',
      timestamp: Date.now(),
    };
  }

  categorizeErrorSeverity(errorType, errorData) {
    const criticalErrors = [
      'auth_failure',
      'data_corruption',
      'payment_failure',
    ];
    const highErrors = ['network_failure', 'check_in_failure', 'sync_failure'];

    if (criticalErrors.includes(errorType)) {
      return 'critical';
    }
    if (highErrors.includes(errorType)) {
      return 'high';
    }
    return 'medium';
  }

  async handlePerformanceAlert(performanceAnalysis) {
    if (performanceAnalysis.performanceScore < 50) {
      logger.warn('⚠️ Performance issue detected:', performanceAnalysis);
      // Could trigger user notification or support ticket
    }
  }

  async handleCriticalError(telemetryData) {
    logger.error('🚨 Critical error detected:', telemetryData);
    // Could trigger immediate support notification
  }

  startPeriodicUpload() {
    // Upload telemetry data every 5 minutes
    setInterval(async () => {
      if (this.telemetryQueue.length > 0) {
        await this.uploadTelemetryBatch();
      }
    }, 5 * 60 * 1000);
  }

  async loadCachedTelemetry() {
    try {
      const cached = await AsyncStorage.getItem('@telemetry_cache');
      if (cached) {
        const cachedData = JSON.parse(cached);
        this.telemetryQueue.push(...cachedData);
      }
    } catch (error) {
      logger.error('❌ Error loading cached telemetry:', error);
    }
  }

  async cacheTelemetryData(telemetryData) {
    try {
      const cached = (await AsyncStorage.getItem('@telemetry_cache')) || '[]';
      const cachedData = JSON.parse(cached);
      cachedData.push(telemetryData);

      // Keep only last 100 records in cache
      const trimmedData = cachedData.slice(-100);
      await AsyncStorage.setItem(
        '@telemetry_cache',
        JSON.stringify(trimmedData),
      );
    } catch (error) {
      logger.error('❌ Error caching telemetry data:', error);
    }
  }

  // Additional utility methods for calculations would go here...
  calculateSuccessRate(telemetryData, category) {
    const categoryData = telemetryData.filter(d => d.category === category);
    if (categoryData.length === 0) {
      return 0;
    }

    const successfulOperations = categoryData.filter(
      d => d.data.success,
    ).length;
    return (successfulOperations / categoryData.length) * 100;
  }

  calculateAverageTime(telemetryData, category) {
    const categoryData = telemetryData.filter(
      d => d.category === category && d.data.success,
    );
    if (categoryData.length === 0) {
      return 0;
    }

    const totalTime = categoryData.reduce(
      (sum, d) => sum + (d.data.duration || 0),
      0,
    );
    return totalTime / categoryData.length;
  }

  calculateNetworkReliability(telemetryData) {
    const networkData = telemetryData.filter(
      d => d.category === this.categories.NETWORK,
    );
    return this.calculateSuccessRate(networkData, this.categories.NETWORK);
  }

  calculateErrorRate(telemetryData) {
    const errorData = telemetryData.filter(
      d => d.category === this.categories.ERRORS,
    );
    const totalOperations = telemetryData.length;
    return totalOperations > 0 ? (errorData.length / totalOperations) * 100 : 0;
  }
}

// Export singleton instance
const fieldOperationsTelemetryService = new FieldOperationsTelemetryService();
export default fieldOperationsTelemetryService;
