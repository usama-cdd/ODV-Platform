// Migrated from Firebase to pure Supabase
/**
 * Predictive Assignment AI Service
 * Machine learning-powered assignment optimization and prediction
 * Part of Voice Intelligence Command Center Phase 5
 */

import supabaseService from '../supabase/SupabaseService';
import UnifiedAuthService from '../UnifiedAuthService';
import BricksOSService from '../bricksOSService';
import {logVoiceIntent} from '../voice/voiceLoggerService';
import logger from '../../utils/logger/LoggerService.js';

class PredictiveAssignmentAI {
  constructor() {
    this.mlModels = {
      optimal_assignment: {
        name: 'Optimal Assignment Predictor',
        version: '1.0',
        accuracy: 0.92,
        trainedOn: 'historical_assignments',
        features: [
          'valet_performance',
          'client_preferences',
          'location_factors',
          'time_patterns',
          'weather_conditions',
        ],
        predictionTypes: [
          'success_probability',
          'completion_time',
          'client_satisfaction',
          'efficiency_score',
        ],
      },
      demand_forecasting: {
        name: 'Demand Forecasting Model',
        version: '1.0',
        accuracy: 0.88,
        trainedOn: 'historical_demand',
        features: [
          'day_of_week',
          'season',
          'events',
          'weather',
          'economic_indicators',
        ],
        predictionTypes: [
          'hourly_demand',
          'peak_periods',
          'capacity_requirements',
          'surge_pricing',
        ],
      },
      valet_performance: {
        name: 'Valet Performance Predictor',
        version: '1.0',
        accuracy: 0.9,
        trainedOn: 'valet_history',
        features: [
          'past_performance',
          'skills',
          'client_feedback',
          'assignment_difficulty',
          'working_conditions',
        ],
        predictionTypes: [
          'performance_score',
          'completion_probability',
          'client_satisfaction',
          'efficiency_rating',
        ],
      },
      client_satisfaction: {
        name: 'Client Satisfaction Predictor',
        version: '1.0',
        accuracy: 0.85,
        trainedOn: 'client_feedback',
        features: [
          'valet_match',
          'service_history',
          'preferences',
          'timing',
          'special_requirements',
        ],
        predictionTypes: [
          'satisfaction_score',
          'repeat_probability',
          'referral_likelihood',
          'premium_willingness',
        ],
      },

    this.optimizationStrategies = {
      maximize_satisfaction: {
        weight_factors: {
          satisfaction: 0.4,
          efficiency: 0.3,
          cost: 0.2,
          time: 0.1,
        },
        target_metric: 'client_satisfaction_score',
      },
      maximize_efficiency: {
        weight_factors: {
          efficiency: 0.4,
          cost: 0.3,
          satisfaction: 0.2,
          time: 0.1,
        },
        target_metric: 'operational_efficiency',
      },
      minimize_cost: {
        weight_factors: {
          cost: 0.4,
          efficiency: 0.3,
          time: 0.2,
          satisfaction: 0.1,
        },
        target_metric: 'cost_optimization',
      },
      balanced_optimization: {
        weight_factors: {
          satisfaction: 0.25,
          efficiency: 0.25,
          cost: 0.25,
          time: 0.25,
        },
        target_metric: 'balanced_score',
      }
    };

    this.predictionCache = new Map();
    this.modelPerformance = new Map();
    this.trainingData = new Map();
  }

  /**
   * Predict optimal assignment using AI
   */
  async predictOptimalAssignment(
    assignmentRequest,
    optimizationStrategy = 'balanced_optimization',
  ) {
    try {
      logger.debug('🤖 AI Predicting optimal assignment:', {
        assignmentRequest,
        optimizationStrategy,

      const currentUser = UnifiedAuthService.getCurrentUser();
      const predictionId = `prediction_${Date.now()}`;

      // Get available valets and their data
      const availableValets = await this.getAvailableValets(assignmentRequest);

      // Get client data and preferences
      const clientData = await this.getClientData(assignmentRequest.clientId);

      // Get historical performance data
      const historicalData = await this.getHistoricalAssignmentData(
        assignmentRequest,

      // Extract features for prediction
      const features = this.extractFeatures(
        assignmentRequest,
        availableValets,
        clientData,
        historicalData,

      // Run ML predictions for each valet
      const valetPredictions = await this.predictValetPerformance(
        availableValets,
        features,

      // Apply optimization strategy
      const optimizedAssignments = this.applyOptimizationStrategy(
        valetPredictions,
        optimizationStrategy,
        assignmentRequest,
      );

      // Calculate confidence scores
      const confidenceAnalysis = this.calculatePredictionConfidence(
        optimizedAssignments,
        features,

      // Generate AI insights
      const aiInsights = this.generateAIInsights(
        optimizedAssignments,
        features,
        historicalData,

      // Save prediction record
      const predictionRecord = {
        id: predictionId,
        assignmentRequest: assignmentRequest,
        strategy: optimizationStrategy,
        features: features,
        predictions: optimizedAssignments,
        confidence: confidenceAnalysis,
        insights: aiInsights,
        predictedBy: currentUser?.firebaseUser?.uid || 'ai_system',
        predictedByName: currentUser?.displayName || 'AI System',
        timestamp: new Date().toISOString(),
        modelVersions: Object.keys(this.mlModels).reduce((acc, key) => {
          acc[key] = this.mlModels[key].version;
          return acc;
        }, {}),
      };

      await this.savePrediction(predictionRecord);

      // Log the AI prediction
      await logVoiceIntent({
        transcription: `AI optimal assignment prediction for ${assignmentRequest.clientId}`,
        parsedIntent: 'ai_assignment_prediction',
        fulfilled: true,
        confidence: confidenceAnalysis.overallConfidence,
        extractedEntities: {
          predictionId,
          strategy: optimizationStrategy,
          topValetId: optimizedAssignments[0]?.valetId,
          confidenceScore: confidenceAnalysis.overallConfidence,
        }
      });

      return {
        success: true,
        predictionId: predictionId,
        message: `AI prediction complete - ${optimizedAssignments.length} optimal assignments found`,
        strategy: optimizationStrategy,
        topRecommendation: optimizedAssignments[0],
        allRecommendations: optimizedAssignments.slice(0, 5), // Top 5
        confidence: confidenceAnalysis,
        insights: aiInsights,
        modelAccuracy: this.getAverageModelAccuracy(),
        actions: [
          {
            type: 'ai_assignment_prediction',
            predictionId: predictionId,
            recommendationsCount: optimizedAssignments.length,
          },
        ],

    } catch (error) {
      logger.error('❌ AI assignment prediction error:', error);
      return {
        success: false,
        message: 'AI assignment prediction failed',
        error: error.message,
      };
    }
  }

  /**
   * Predict demand patterns using ML
   */
  async predictDemandPatterns(timeframe = 'next_7_days', location = null) {
    try {
      logger.debug('📈 AI Predicting demand patterns:', {timeframe, location});

      const predictionId = `demand_prediction_${Date.now()}`;

      // Get historical demand data
      const historicalDemand = await this.getHistoricalDemandData(
        timeframe,
        location,

      // Get external factors
      const externalFactors = await this.getExternalFactors(
        timeframe,
        location,

      // Extract demand features
      const demandFeatures = this.extractDemandFeatures(
        historicalDemand,
        externalFactors,

      // Run demand forecasting model
      const demandForecast = this.runDemandForecastingModel(
        demandFeatures,
        timeframe,

      // Identify peak periods and surge opportunities
      const peakAnalysis = this.analyzePeakPeriods(demandForecast);

      // Calculate capacity requirements
      const capacityRequirements =
        this.calculateCapacityRequirements(demandForecast);

      // Generate demand insights
      const demandInsights = this.generateDemandInsights(
        demandForecast,
        peakAnalysis,
        historicalDemand,

      const predictionRecord = {
        id: predictionId,
        timeframe: timeframe,
        location: location,
        forecast: demandForecast,
        peakAnalysis: peakAnalysis,
        capacityRequirements: capacityRequirements,
        insights: demandInsights,
        confidence: this.mlModels.demand_forecasting.accuracy,
        timestamp: new Date().toISOString(),
      };

      await this.saveDemandPrediction(predictionRecord);

      return {
        success: true,
        predictionId: predictionId,
        message: `Demand forecast complete for ${timeframe}`,
        forecast: demandForecast,
        peakPeriods: peakAnalysis.peakPeriods,
        capacityRequirements: capacityRequirements,
        insights: demandInsights,
        confidence: this.mlModels.demand_forecasting.accuracy,
      };

    } catch (error) {
      logger.error('❌ Demand prediction error:', error);
      return {
        success: false,
        message: 'Demand prediction failed',
        error: error.message,
      };
    }
  }

  /**
   * Predict valet performance for specific assignment
   */
  async predictValetPerformance(valets, assignmentFeatures) {
    const predictions = [];

    for (const valet of valets) {
      // Extract valet-specific features
      const valetFeatures = {
        ...assignmentFeatures,
        valet_experience: valet.experience || 0,
        valet_power_score: valet.powerScore || 0,
        valet_badges: valet.badges || [],
        valet_performance_history: await this.getValetPerformanceHistory(
          valet.id,
        ),
        valet_client_familiarity: await this.getClientFamiliarity(
          valet.id,
          assignmentFeatures.client_id,
        ),

      // Run performance prediction model
      const performancePrediction =
        this.runPerformancePredictionModel(valetFeatures);

      // Calculate success probability
      const successProbability = this.calculateSuccessProbability(
        valetFeatures,
        performancePrediction,

      // Estimate completion time
      const estimatedCompletionTime = this.estimateCompletionTime(
        valetFeatures,
        performancePrediction,

      // Predict client satisfaction
      const satisfactionPrediction =
        this.predictClientSatisfaction(valetFeatures);

      predictions.push({
        valetId: valet.id,
        valetName: valet.name,
        valet: valet,
        performanceScore: performancePrediction.score,
        successProbability: successProbability,
        estimatedCompletionTime: estimatedCompletionTime,
        predictedSatisfaction: satisfactionPrediction,
        confidenceLevel: performancePrediction.confidence,
        riskFactors: performancePrediction.riskFactors,
        strengthFactors: performancePrediction.strengthFactors,
      });
    }

    return predictions;
  }

  /**
   * Apply optimization strategy to predictions
   */
  applyOptimizationStrategy(valetPredictions, strategy, assignmentRequest) {
    const strategyConfig = this.optimizationStrategies[strategy];

    const optimizedPredictions = valetPredictions.map(prediction => {
      // Calculate weighted score based on strategy
      const weightedScore =
        prediction.predictedSatisfaction *
          strategyConfig.weight_factors.satisfaction +
        prediction.performanceScore * strategyConfig.weight_factors.efficiency +
        this.calculateCostScore(prediction, assignmentRequest) *
          strategyConfig.weight_factors.cost +
        this.calculateTimeScore(prediction, assignmentRequest) *
          strategyConfig.weight_factors.time;

      return {
        ...prediction,
        optimizationScore: weightedScore,
        strategy: strategy,
        reasoning: this.generateOptimizationReasoning(prediction, strategy),
      };
    });

    // Sort by optimization score
    return optimizedPredictions.sort(
      (a, b) => b.optimizationScore - a.optimizationScore,
    );
  }

  /**
   * ML Model Simulation (In production, these would be real ML models)
   */
  runPerformancePredictionModel(features) {
    // Simulate ML model prediction
    const baseScore = 70;

    // Experience factor
    const experienceBonus = Math.min(features.valet_experience * 2, 20);

    // Power score factor
    const powerScoreBonus = (features.valet_power_score - 50) * 0.3;

    // Badge matching factor
    const badgeBonus = features.valet_badges.length * 3;

    // Client familiarity factor
    const familiarityBonus = features.valet_client_familiarity ? 15 : 0;

    // Assignment difficulty factor
    const difficultyPenalty = features.assignment_difficulty * 5;

    const score = Math.max(
      0,
      Math.min(
        100,
        baseScore +
          experienceBonus +
          powerScoreBonus +
          badgeBonus +
          familiarityBonus -
          difficultyPenalty,
      ),

    // Add some randomness to simulate real ML prediction variance
    const variance = (Math.random() - 0.5) * 10;
    const finalScore = Math.max(0, Math.min(100, score + variance));

    return {
      score: finalScore,
      confidence: 0.8 + Math.random() * 0.15, // 80-95% confidence
      riskFactors: this.identifyRiskFactors(features),
      strengthFactors: this.identifyStrengthFactors(features),
    };
  }

  runDemandForecastingModel(features, timeframe) {
    const forecast = [];
    const baseDemand = 10; // Base hourly demand

    // Generate forecast based on timeframe
    let periods = 24; // Default 24 hours
    if (timeframe === 'next_7_days') {periods = 168;} // 7 * 24
    if (timeframe === 'next_30_days') {periods = 720;} // 30 * 24

    for (let i = 0; i < periods; i++) {
      const hour = i % 24;
      const dayOfWeek = Math.floor(i / 24) % 7;

      // Time-based demand patterns
      let demandMultiplier = 1;

      // Peak hours (lunch and dinner)
      if (hour >= 11 && hour <= 14) {demandMultiplier = 1.5;} // Lunch
      if (hour >= 17 && hour <= 22) {demandMultiplier = 2.0;} // Dinner
      if (hour >= 23 || hour <= 6) {demandMultiplier = 0.3;} // Late night

      // Weekend multiplier
      if (dayOfWeek === 5 || dayOfWeek === 6) {demandMultiplier *= 1.3;} // Fri/Sat

      // Weather factor (simulated)
      const weatherFactor = 0.8 + Math.random() * 0.4; // 80-120%

      // Special events factor (simulated)
      const eventFactor = Math.random() > 0.9 ? 1.5 : 1; // 10% chance of special event

      const predictedDemand =
        baseDemand * demandMultiplier * weatherFactor * eventFactor;

      forecast.push({
        period: i,
        hour: hour,
        dayOfWeek: dayOfWeek,
        predictedDemand: Math.round(predictedDemand),
        confidence: 0.85 + Math.random() * 0.1,
        factors: {
          timeMultiplier: demandMultiplier,
          weatherFactor: weatherFactor,
          eventFactor: eventFactor,
        }
      });
    }

    return forecast;
  }

  /**
   * Feature extraction methods
   */
  extractFeatures(assignmentRequest, valets, clientData, historicalData) {
    return {
      // Assignment features
      assignment_type: assignmentRequest.type || 'standard',
      assignment_duration: this.calculateDuration(
        assignmentRequest.startTime,
        assignmentRequest.endTime,
      ),
      assignment_location: assignmentRequest.location,
      assignment_time_of_day: new Date(assignmentRequest.startTime).getHours(),
      assignment_day_of_week: new Date(assignmentRequest.startTime).getDay(),
      assignment_difficulty: this.assessAssignmentDifficulty(
        assignmentRequest,
        clientData,

      // Client features
      client_id: assignmentRequest.clientId,
      client_type: clientData?.clientType || 'standard',
      client_preferences: clientData?.preferences || {},
      client_history: historicalData.clientHistory,
      client_satisfaction_avg: this.calculateAverageClientSatisfaction(
        clientData?.id,

      // Environmental features
      weather_conditions: this.getCurrentWeather(assignmentRequest.location),
      traffic_conditions: this.getCurrentTraffic(assignmentRequest.location),
      special_events: this.getSpecialEvents(
        assignmentRequest.startTime,
        assignmentRequest.location,

      // Historical features
      similar_assignments: historicalData.similarAssignments,
      seasonal_patterns: historicalData.seasonalPatterns,
      performance_trends: historicalData.performanceTrends,
    };
  }

  extractDemandFeatures(historicalDemand, externalFactors) {
    return {
      // Historical patterns
      weekly_patterns: this.analyzeWeeklyPatterns(historicalDemand),
      seasonal_trends: this.analyzeSeasonalTrends(historicalDemand),
      holiday_effects: this.analyzeHolidayEffects(historicalDemand),

      // External factors
      weather_forecast: externalFactors.weather,
      economic_indicators: externalFactors.economic,
      local_events: externalFactors.events,

      // Market factors
      competitor_activity: externalFactors.competitors,
      pricing_changes: externalFactors.pricing,
      marketing_campaigns: externalFactors.marketing,
    };
  }

  /**
   * Utility and calculation methods
   */
  calculateSuccessProbability(features, performancePrediction) {
    const baseProb = 0.8; // 80% base success rate
    const performanceMultiplier = performancePrediction.score / 100;
    const experienceBonus = Math.min(features.valet_experience * 0.01, 0.1); // Max 10% bonus
    const familiarityBonus = features.valet_client_familiarity ? 0.05 : 0;

    return Math.min(
      0.99,
      baseProb * performanceMultiplier + experienceBonus + familiarityBonus,
    );
  }

  estimateCompletionTime(features, performancePrediction) {
    const baseDuration = features.assignment_duration;
    const efficiencyFactor = performancePrediction.score / 100;
    const experienceFactor =
      1 - Math.min(features.valet_experience * 0.01, 0.2); // Max 20% reduction

    return baseDuration * efficiencyFactor * experienceFactor;
  }

  predictClientSatisfaction(features) {
    const baseScore = 7.5; // Out of 10
    const performanceBonus = (features.valet_power_score - 50) * 0.02; // Power score influence
    const familiarityBonus = features.valet_client_familiarity ? 1 : 0;
    const badgeBonus = features.valet_badges.length * 0.1;

    return Math.max(
      1,
      Math.min(
        10,
        baseScore + performanceBonus + familiarityBonus + badgeBonus,
      ),
    );
  }

  calculateCostScore(prediction, assignmentRequest) {
    // Simulate cost calculation (higher performance valets might cost more)
    const baseCost = 50; // Base assignment cost
    const performanceCost = prediction.performanceScore * 0.5;
    const experienceCost = prediction.valet.experience * 2;

    const totalCost = baseCost + performanceCost + experienceCost;

    // Return inverse cost score (lower cost = higher score)
    return Math.max(0, 100 - totalCost / 10);
  }

  calculateTimeScore(prediction, assignmentRequest) {
    // Faster completion = higher score
    const standardTime = this.calculateDuration(
      assignmentRequest.startTime,
      assignmentRequest.endTime,
    );
    const estimatedTime = prediction.estimatedCompletionTime;

    const timeEfficiency = standardTime / estimatedTime;
    return Math.min(100, timeEfficiency * 50);
  }

  /**
   * Data retrieval methods
   */
  async getAvailableValets(assignmentRequest) {
    try {
      const valets = await supabaseService.getMany('valets', {
        status: 'active',
        availability: 'available'
      });

      return valets || [];
    } catch (error) {
      logger.error('❌ Error getting available valets:', error);
      return [];
    }
  }

  async getClientData(clientId) {
    try {
      const client = await supabaseService.getById('clients', clientId);
      return client || null;
    } catch (error) {
      logger.error('❌ Error getting client data:', error);
      return null;
    }
  }

  async getHistoricalAssignmentData(assignmentRequest) {
    // Return mock historical data
    return {
      similarAssignments: [],
      clientHistory: [],
      seasonalPatterns: {},
      performanceTrends: {},
    };
  }

  async getValetPerformanceHistory(valetId) {
    // Return mock performance history
    return {
      averageRating: 4.5,
      completionRate: 0.95,
      clientSatisfaction: 4.7,
      assignmentCount: 150,
    };
  }

  async getClientFamiliarity(valetId, clientId) {
    // Return mock familiarity data
    return Math.random() > 0.7; // 30% chance of familiarity
  }

  /**
   * Helper methods for ML simulation
   */
  identifyRiskFactors(features) {
    const risks = [];

    if (features.valet_experience < 6) {risks.push('Low experience level');}
    if (features.valet_power_score < 60)
      {risks.push('Below average power score');}
    if (features.assignment_difficulty > 7)
      {risks.push('High difficulty assignment');}
    if (!features.valet_client_familiarity) {risks.push('Unfamiliar client');}

    return risks;
  }

  identifyStrengthFactors(features) {
    const strengths = [];

    if (features.valet_experience > 24) {strengths.push('Highly experienced');}
    if (features.valet_power_score > 80) {strengths.push('High power score');}
    if (features.valet_badges.length > 5)
      {strengths.push('Multiple certifications');}
    if (features.valet_client_familiarity) {strengths.push('Client familiarity');}

    return strengths;
  }

  calculateDuration(startTime, endTime) {
    return (new Date(endTime) - new Date(startTime)) / (1000 * 60 * 60); // Hours
  }

  assessAssignmentDifficulty(assignmentRequest, clientData) {
    let difficulty = 5; // Base difficulty (1-10 scale)

    if (clientData?.clientType === 'luxury') {difficulty += 2;}
    if (assignmentRequest.specialRequirements) {difficulty += 1;}
    if (new Date(assignmentRequest.startTime).getHours() > 22) {difficulty += 1;} // Late night

    return Math.min(10, difficulty);
  }

  getCurrentWeather(location) {
    // Mock weather data
    const conditions = ['sunny', 'cloudy', 'rainy', 'snowy'];
    return conditions[Math.floor(Math.random() * conditions.length)];
  }

  getCurrentTraffic(location) {
    // Mock traffic data
    return ['light', 'moderate', 'heavy'][Math.floor(Math.random() * 3)];
  }

  getSpecialEvents(dateTime, location) {
    // Mock special events
    return Math.random() > 0.8
      ? ['concert', 'sports_game', 'conference'][Math.floor(Math.random() * 3)]
      : null;
  }

  calculateAverageClientSatisfaction(clientId) {
    // Mock client satisfaction
    return 4.2 + Math.random() * 1.3; // 4.2-5.5 range
  }

  generateOptimizationReasoning(prediction, strategy) {
    const reasons = [];

    switch (strategy) {
      case 'maximize_satisfaction':
        if (prediction.predictedSatisfaction > 8)
          {reasons.push('High predicted client satisfaction');}
        if (prediction.valet.clientFamiliarity)
          {reasons.push('Previous positive client relationship');}
        break;

      case 'maximize_efficiency':
        if (prediction.performanceScore > 85)
          {reasons.push('High performance score');}
        if (prediction.estimatedCompletionTime < prediction.valet.averageTime)
          {reasons.push('Faster than average completion');}
        break;

      case 'minimize_cost':
        if (prediction.valet.hourlyRate < 25)
          {reasons.push('Cost-effective hourly rate');}
        if (prediction.successProbability > 0.9)
          {reasons.push('Low risk of complications');}
        break;
    }

    return reasons;
  }

  getAverageModelAccuracy() {
    const accuracies = Object.values(this.mlModels).map(
      model => model.accuracy,
    );
    return accuracies.reduce((sum, acc) => sum + acc, 0) / accuracies.length;
  }

  /**
   * Analytics and insights generation
   */
  calculatePredictionConfidence(predictions, features) {
    const confidenceLevels = predictions.map(p => p.confidenceLevel);
    const avgConfidence =
      confidenceLevels.reduce((sum, conf) => sum + conf, 0) /
      confidenceLevels.length;

    return {
      overallConfidence: avgConfidence,
      highConfidencePredictions: predictions.filter(
        p => p.confidenceLevel > 0.8,
      ).length,
      predictionSpread:
        Math.max(...predictions.map(p => p.optimizationScore)) -
        Math.min(...predictions.map(p => p.optimizationScore)),
      modelAgreement: this.calculateModelAgreement(predictions),
    };
  }

  calculateModelAgreement(predictions) {
    // Simulate model agreement calculation
    return 0.75 + Math.random() * 0.2; // 75-95% agreement
  }

  generateAIInsights(predictions, features, historicalData) {
    const insights = [];

    const topPrediction = predictions[0];

    // Performance insights
    if (topPrediction.performanceScore > 90) {
      insights.push({
        type: 'performance',
        message: 'Exceptional valet match identified',
        confidence: 'high',
        impact: 'positive',
      });
    }

    // Risk insights
    if (topPrediction.riskFactors.length > 2) {
      insights.push({
        type: 'risk',
        message: 'Multiple risk factors detected - consider alternatives',
        confidence: 'medium',
        impact: 'caution',
      });
    }

    // Optimization insights
    const scoreDifference =
      predictions[0].optimizationScore - predictions[1]?.optimizationScore;
    if (scoreDifference < 5) {
      insights.push({
        type: 'optimization',
        message:
          'Multiple viable options available - consider secondary factors',
        confidence: 'medium',
        impact: 'neutral',
      });
    }

    return insights;
  }

  generateDemandInsights(forecast, peakAnalysis, historicalData) {
    const insights = [];

    // Peak period insights
    if (peakAnalysis.peakPeriods.length > 5) {
      insights.push({
        type: 'capacity',
        message: 'High number of peak periods - consider flexible staffing',
        confidence: 'high',
      });
    }

    // Trend insights
    const avgDemand =
      forecast.reduce((sum, f) => sum + f.predictedDemand, 0) / forecast.length;
    if (avgDemand > 15) {
      insights.push({
        type: 'growth',
        message: 'Above-average demand predicted - opportunity for expansion',
        confidence: 'medium',
      });
    }

    return insights;
  }

  analyzePeakPeriods(forecast) {
    const avgDemand =
      forecast.reduce((sum, f) => sum + f.predictedDemand, 0) / forecast.length;
    const threshold = avgDemand * 1.5;

    const peakPeriods = forecast.filter(f => f.predictedDemand > threshold);

    return {
      peakPeriods: peakPeriods,
      peakThreshold: threshold,
      totalPeakHours: peakPeriods.length,
      maxDemand: Math.max(...forecast.map(f => f.predictedDemand)),
      surgeOpportunities: peakPeriods.filter(
        p => p.predictedDemand > avgDemand * 2,
      ),
    };
  }

  calculateCapacityRequirements(forecast) {
    const maxDemand = Math.max(...forecast.map(f => f.predictedDemand));
    const avgDemand =
      forecast.reduce((sum, f) => sum + f.predictedDemand, 0) / forecast.length;

    return {
      minimumCapacity: Math.ceil(avgDemand * 0.8),
      optimalCapacity: Math.ceil(avgDemand),
      peakCapacity: Math.ceil(maxDemand),
      flexibilityBuffer: Math.ceil(maxDemand - avgDemand),
      utilizationRate: avgDemand / maxDemand,
    };
  }

  /**
   * Data persistence methods
   */
  async savePrediction(predictionRecord) {
    try {
      await supabaseService.upsert('ai_assignment_predictions', predictionRecord);

      logger.debug('✅ AI prediction saved:', predictionRecord.id);
    } catch (error) {
      logger.error('❌ Error saving prediction:', error);
      throw error;
    }
  }

  async saveDemandPrediction(predictionRecord) {
    try {
      await supabaseService.upsert('ai_demand_predictions', predictionRecord);

      logger.debug('✅ Demand prediction saved:', predictionRecord.id);
    } catch (error) {
      logger.error('❌ Error saving demand prediction:', error);
      throw error;
    }
  }

  /**
   * Get recent predictions for analysis
   */
  async getRecentPredictions(limit = 20) {
    try {
      const predictions = await supabaseService.getMany('ai_assignment_predictions', {}, {
        orderBy: { column: 'timestamp', ascending: false },
        limit: limit
      });

      return predictions || [];
    } catch (error) {
      logger.error('❌ Error getting recent predictions:', error);
      return [];
    }
  }

  /**
   * Analyze prediction accuracy (for model improvement)
   */
  async analyzePredictionAccuracy(predictionId, actualOutcome) {
    try {
      const prediction = await this.getPredictionById(predictionId);
      if (!prediction) {return { success: false, message: 'Prediction not found' };}

      const accuracyAnalysis = {
        id: `accuracy_${predictionId}_${Date.now()}`,
        predictionId: predictionId,
        predictedScore: prediction.topRecommendation.optimizationScore,
        actualOutcome: actualOutcome,
        accuracy: this.calculateAccuracy(
          prediction.topRecommendation,
          actualOutcome,
        ),
        timestamp: new Date().toISOString(),
      };

      await supabaseService.create('ai_prediction_accuracy', accuracyAnalysis);

      logger.debug('✅ Prediction accuracy analyzed:', predictionId);
      return {success: true, accuracy: accuracyAnalysis.accuracy};
    } catch (error) {
      logger.error('❌ Error analyzing prediction accuracy:', error);
      return {success: false, message: 'Accuracy analysis failed'};
    }
  }

  calculateAccuracy(prediction, actualOutcome) {
    // Compare predicted vs actual scores
    const scoreDifference = Math.abs(
      prediction.optimizationScore - actualOutcome.actualScore,
    );
    return Math.max(0, 100 - scoreDifference);
  }

  async getPredictionById(predictionId) {
    try {
      const prediction = await supabaseService.getById('ai_assignment_predictions', predictionId);
      return prediction || null;
    } catch (error) {
      logger.error('❌ Error getting prediction by ID:', error);
      return null;
    }
  }
}

export default new PredictiveAssignmentAI();
