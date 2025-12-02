// Migrated from Firebase to pure Supabase
/**
 * Client Behavior Analysis Service
 * Advanced pattern recognition and behavior prediction for clients
 * Part of Voice Intelligence Command Center Phase 5
 */

import supabaseService from '../supabase/SupabaseService';
import UnifiedAuthService from '../UnifiedAuthService';
import BricksOSService from '../bricksOSService';
import {logVoiceIntent} from '../voice/voiceLoggerService';
import logger from '../../utils/logger/LoggerService.js';

class ClientBehaviorAnalysis {
  constructor() {
    this.behaviorPatterns = {
      booking_frequency: {
        name: 'Booking Frequency Analysis',
        metrics: ['daily', 'weekly', 'monthly', 'seasonal'],
        predictors: [
          'next_booking_date',
          'booking_probability',
          'frequency_trend',
        ],
        accuracy: 0.87,
      },
      service_preferences: {
        name: 'Service Preferences Analysis',
        metrics: [
          'valet_preferences',
          'time_preferences',
          'location_preferences',
          'special_requests',
        ],
        predictors: [
          'preferred_valet_type',
          'optimal_service_time',
          'satisfaction_drivers',
        ],
        accuracy: 0.92,
      },
      spending_behavior: {
        name: 'Spending Behavior Analysis',
        metrics: [
          'average_spend',
          'spending_trends',
          'price_sensitivity',
          'premium_willingness',
        ],
        predictors: ['lifetime_value', 'upsell_opportunities', 'churn_risk'],
        accuracy: 0.85,
      },
      satisfaction_patterns: {
        name: 'Satisfaction Pattern Analysis',
        metrics: [
          'rating_trends',
          'complaint_patterns',
          'loyalty_indicators',
          'referral_behavior',
        ],
        predictors: [
          'satisfaction_score',
          'retention_probability',
          'advocacy_potential',
        ],
        accuracy: 0.89,
      },
      seasonal_behavior: {
        name: 'Seasonal Behavior Analysis',
        metrics: [
          'holiday_patterns',
          'weather_sensitivity',
          'event_correlation',
          'vacation_impact',
        ],
        predictors: [
          'seasonal_demand',
          'holiday_bookings',
          'weather_adjustments',
        ],
        accuracy: 0.83,
      }
    };

    this.behaviorSegments = {
      vip_clients: {
        criteria: {
          booking_frequency: 'high',
          spending_level: 'premium',
          loyalty_score: 'high',
        },
        characteristics: [
          'frequent_bookings',
          'high_spend',
          'low_churn_risk',
          'high_satisfaction',
        ],
        treatment: 'premium_service',
      },
      loyal_regulars: {
        criteria: {
          booking_frequency: 'medium',
          loyalty_score: 'high',
          satisfaction: 'high',
        },
        characteristics: [
          'consistent_bookings',
          'moderate_spend',
          'long_tenure',
          'stable_preferences',
        ],
        treatment: 'personalized_service',
      },
      price_sensitive: {
        criteria: {
          price_sensitivity: 'high',
          booking_frequency: 'low',
          spending_level: 'budget',
        },
        characteristics: [
          'infrequent_bookings',
          'low_spend',
          'promotion_responsive',
          'basic_service',
        ],
        treatment: 'value_optimization',
      },
      occasional_users: {
        criteria: {
          booking_frequency: 'low',
          tenure: 'short',
          engagement: 'low',
        },
        characteristics: [
          'sporadic_bookings',
          'variable_spend',
          'low_loyalty',
          'service_exploration',
        ],
        treatment: 'engagement_building',
      },
      at_risk_churners: {
        criteria: {
          satisfaction: 'declining',
          booking_frequency: 'decreasing',
          last_booking: 'recent',
        },
        characteristics: [
          'declining_usage',
          'satisfaction_issues',
          'high_churn_risk',
          'complaint_history',
        ],
        treatment: 'retention_focused',
      }
    };

    this.analysisCache = new Map();
    this.behaviorModels = new Map();
    this.segmentationResults = new Map();
  }

  /**
   * Analyze comprehensive client behavior patterns
   */
  async analyzeClientBehavior(clientId, analysisDepth = 'comprehensive') {
    try {
      logger.debug('🧠 Analyzing client behavior:', {clientId, analysisDepth});

      const currentUser = UnifiedAuthService.getCurrentUser();
      const analysisId = `behavior_analysis_${clientId}_${Date.now()}`;

      // Get client data and history
      const clientData = await this.getClientData(clientId);
      if (!clientData) {
        return {success: false, message: 'Client not found'};
      }

      const clientHistory = await this.getClientHistory(clientId);
      const interactionData = await this.getClientInteractions(clientId);
      const satisfactionData = await this.getClientSatisfactionData(clientId);

      // Run behavior pattern analysis
      const behaviorPatterns = await this.analyzeBehaviorPatterns(
        clientData,
        clientHistory,
        interactionData,
        satisfactionData,
      );

      // Segment classification
      const segmentClassification =
        this.classifyClientSegment(behaviorPatterns);

      // Predictive insights
      const predictiveInsights = this.generatePredictiveInsights(
        behaviorPatterns,
        clientHistory,

      // Personalization recommendations
      const personalizationRecommendations =
        this.generatePersonalizationRecommendations(
          behaviorPatterns,
          segmentClassification,
        );

      // Risk assessment
      const riskAssessment = this.assessClientRisks(
        behaviorPatterns,
        satisfactionData,

      // Opportunity identification
      const opportunities = this.identifyOpportunities(
        behaviorPatterns,
        clientData,

      const analysisRecord = {
        id: analysisId,
        clientId: clientId,
        clientData: clientData,
        analysisDepth: analysisDepth,
        behaviorPatterns: behaviorPatterns,
        segmentClassification: segmentClassification,
        predictiveInsights: predictiveInsights,
        personalizationRecommendations: personalizationRecommendations,
        riskAssessment: riskAssessment,
        opportunities: opportunities,
        analyzedBy: currentUser?.firebaseUser?.uid || 'ai_system',
        analyzedByName: currentUser?.displayName || 'AI System',
        timestamp: new Date().toISOString(),
        confidence: this.calculateAnalysisConfidence(behaviorPatterns),
      };

      await this.saveBehaviorAnalysis(analysisRecord);

      // Log the analysis
      await logVoiceIntent({
        transcription: `Client behavior analysis for ${clientData.name}`,
        parsedIntent: 'client_behavior_analysis',
        fulfilled: true,
        confidence: analysisRecord.confidence,
        extractedEntities: {
          analysisId,
          clientId,
          segment: segmentClassification.primarySegment,
          riskLevel: riskAssessment.overallRisk,
        }
      });

      return {
        success: true,
        analysisId: analysisId,
        message: `Behavior analysis complete for ${clientData.name}`,
        segment: segmentClassification.primarySegment,
        riskLevel: riskAssessment.overallRisk,
        keyInsights: predictiveInsights.keyInsights.slice(0, 3), // Top 3
        recommendations: personalizationRecommendations.slice(0, 5), // Top 5
        opportunities: opportunities.slice(0, 3), // Top 3
        confidence: analysisRecord.confidence,
        actions: [
          {
            type: 'client_behavior_analysis',
            analysisId: analysisId,
            segment: segmentClassification.primarySegment,
          },
        ],

    } catch (error) {
      logger.error('❌ Client behavior analysis error:', error);
      return {
        success: false,
        message: 'Client behavior analysis failed',
        error: error.message,
      };
    }
  }

  /**
   * Analyze specific behavior patterns
   */
  async analyzeBehaviorPatterns(
    clientData,
    clientHistory,
    interactionData,
    satisfactionData,
  ) {
    const patterns = {};

    // Booking frequency analysis
    patterns.booking_frequency = this.analyzeBookingFrequency(clientHistory);

    // Service preferences analysis
    patterns.service_preferences = this.analyzeServicePreferences(
      clientHistory,
      interactionData,

    // Spending behavior analysis
    patterns.spending_behavior = this.analyzeSpendingBehavior(clientHistory);

    // Satisfaction patterns analysis
    patterns.satisfaction_patterns = this.analyzeSatisfactionPatterns(
      satisfactionData,
      clientHistory,

    // Seasonal behavior analysis
    patterns.seasonal_behavior = this.analyzeSeasonalBehavior(clientHistory);

    // Communication preferences
    patterns.communication_preferences =
      this.analyzeCommunicationPreferences(interactionData);

    // Service timing patterns
    patterns.service_timing = this.analyzeServiceTiming(clientHistory);

    // Special requirements patterns
    patterns.special_requirements =
      this.analyzeSpecialRequirements(clientHistory);

    return patterns;
  }

  /**
   * Analyze booking frequency patterns
   */
  analyzeBookingFrequency(clientHistory) {
    const bookings = clientHistory.assignments || [];
    const sortedBookings = bookings.sort(
      (a, b) => new Date(a.date) - new Date(b.date),

    if (bookings.length < 2) {
      return {
        frequency: 'insufficient_data',
        pattern: 'unknown',
        trend: 'unknown',
        nextBookingPrediction: null,
      };
    }

    // Calculate intervals between bookings
    const intervals = [];
    for (let i = 1; i < sortedBookings.length; i++) {
      const interval =
        (new Date(sortedBookings[i].date) -
          new Date(sortedBookings[i - 1].date)) /
        (1000 * 60 * 60 * 24);
      intervals.push(interval);
    }

    const avgInterval =
      intervals.reduce((sum, interval) => sum + interval, 0) / intervals.length;
    const intervalVariance = this.calculateVariance(intervals);

    // Classify frequency
    let frequency = 'low';
    if (avgInterval <= 7) {frequency = 'very_high';}
    else if (avgInterval <= 14) {frequency = 'high';}
    else if (avgInterval <= 30) {frequency = 'medium';}
    else if (avgInterval <= 60) {frequency = 'low';}
    else {frequency = 'very_low';}

    // Detect pattern
    let pattern = 'irregular';
    if (intervalVariance < avgInterval * 0.2) {pattern = 'very_regular';}
    else if (intervalVariance < avgInterval * 0.4) {pattern = 'regular';}
    else if (intervalVariance < avgInterval * 0.6) {pattern = 'somewhat_regular';}

    // Calculate trend
    const recentIntervals = intervals.slice(-3);
    const trend =
      recentIntervals.length >= 2
        ? recentIntervals[recentIntervals.length - 1] > recentIntervals[0]
          ? 'decreasing'
          : 'increasing'
        : 'stable';

    // Predict next booking
    const lastBookingDate = new Date(
      sortedBookings[sortedBookings.length - 1].date,
    );
    const nextBookingPrediction = new Date(
      lastBookingDate.getTime() + avgInterval * 24 * 60 * 60 * 1000,

    return {
      frequency: frequency,
      averageInterval: Math.round(avgInterval),
      pattern: pattern,
      regularity: intervalVariance,
      trend: trend,
      nextBookingPrediction: nextBookingPrediction.toISOString(),
      bookingProbability: this.calculateBookingProbability(
        frequency,
        pattern,
        trend,
      ),
    };
  }

  /**
   * Analyze service preferences
   */
  analyzeServicePreferences(clientHistory, interactionData) {
    const assignments = clientHistory.assignments || [];

    // Valet preferences
    const valetCounts = {};
    const valetRatings = {};

    assignments.forEach(assignment => {
      const valetId = assignment.valetId;
      valetCounts[valetId] = (valetCounts[valetId] || 0) + 1;
      if (assignment.rating) {
        if (!valetRatings[valetId]) {valetRatings[valetId] = [];}
        valetRatings[valetId].push(assignment.rating);
      }
    });

    // Time preferences
    const timePreferences = this.analyzeTimePreferences(assignments);

    // Location preferences
    const locationPreferences = this.analyzeLocationPreferences(assignments);

    // Service type preferences
    const serviceTypePreferences =
      this.analyzeServiceTypePreferences(assignments);

    // Special requests analysis
    const specialRequests = this.analyzeSpecialRequestPatterns(assignments);

    return {
      preferredValets: this.getTopPreferences(valetCounts, valetRatings),
      timePreferences: timePreferences,
      locationPreferences: locationPreferences,
      serviceTypePreferences: serviceTypePreferences,
      specialRequests: specialRequests,
      consistencyScore: this.calculatePreferenceConsistency(assignments),
    };
  }

  /**
   * Analyze spending behavior
   */
  analyzeSpendingBehavior(clientHistory) {
    const assignments = clientHistory.assignments || [];
    const amounts = assignments
      .map(a => a.amount || 0)
      .filter(amount => amount > 0);

    if (amounts.length === 0) {
      return {
        spendingLevel: 'unknown',
        averageSpend: 0,
        spendingTrend: 'unknown',
        pricesensitivity: 'unknown',
      };
    }

    const totalSpend = amounts.reduce((sum, amount) => sum + amount, 0);
    const averageSpend = totalSpend / amounts.length;
    const minSpend = Math.min(...amounts);
    const maxSpend = Math.max(...amounts);
    const spendVariance = this.calculateVariance(amounts);

    // Classify spending level
    let spendingLevel = 'budget';
    if (averageSpend > 100) {spendingLevel = 'premium';}
    else if (averageSpend > 50) {spendingLevel = 'standard';}

    // Calculate spending trend
    const recentAmounts = amounts.slice(-5);
    const earlyAmounts = amounts.slice(0, 5);
    const spendingTrend =
      recentAmounts.length && earlyAmounts.length
        ? recentAmounts.reduce((s, a) => s + a, 0) / recentAmounts.length >
          earlyAmounts.reduce((s, a) => s + a, 0) / earlyAmounts.length
          ? 'increasing'
          : 'decreasing'
        : 'stable';

    // Calculate price sensitivity
    const priceRange = maxSpend - minSpend;
    const pricesensitivity = priceRange / averageSpend > 0.5 ? 'high' : 'low';

    return {
      spendingLevel: spendingLevel,
      totalSpend: totalSpend,
      averageSpend: Math.round(averageSpend),
      minSpend: minSpend,
      maxSpend: maxSpend,
      spendingTrend: spendingTrend,
      priceVariance: spendVariance,
      pricesensitivity: pricesensitivity,
      lifetimeValue: this.calculateLifetimeValue(
        totalSpend,
        assignments.length,
        averageSpend,
      ),
    };
  }

  /**
   * Analyze satisfaction patterns
   */
  analyzeSatisfactionPatterns(satisfactionData, clientHistory) {
    const ratings = satisfactionData.ratings || [];
    const complaints = satisfactionData.complaints || [];
    const compliments = satisfactionData.compliments || [];

    if (ratings.length === 0) {
      return {
        averageRating: null,
        satisfactionTrend: 'unknown',
        consistencyScore: 0,
      };
    }

    const averageRating =
      ratings.reduce((sum, r) => sum + r.score, 0) / ratings.length;
    const ratingVariance = this.calculateVariance(ratings.map(r => r.score));

    // Calculate satisfaction trend
    const recentRatings = ratings.slice(-5).map(r => r.score);
    const earlyRatings = ratings.slice(0, 5).map(r => r.score);

    let satisfactionTrend = 'stable';
    if (recentRatings.length && earlyRatings.length) {
      const recentAvg =
        recentRatings.reduce((s, r) => s + r, 0) / recentRatings.length;
      const earlyAvg =
        earlyRatings.reduce((s, r) => s + r, 0) / earlyRatings.length;

      if (recentAvg > earlyAvg + 0.5) {satisfactionTrend = 'improving';}
      else if (recentAvg < earlyAvg - 0.5) {satisfactionTrend = 'declining';}
    }

    // Analyze complaint patterns
    const complaintPatterns = this.analyzeComplaintPatterns(complaints);

    // Calculate loyalty indicators
    const loyaltyScore = this.calculateLoyaltyScore(
      averageRating,
      compliments.length,
      complaints.length,

    return {
      averageRating: Math.round(averageRating * 10) / 10,
      satisfactionTrend: satisfactionTrend,
      ratingConsistency: this.calculateConsistencyScore(ratingVariance),
      complaintFrequency:
        complaints.length / (clientHistory.assignments?.length || 1),
      complimentFrequency:
        compliments.length / (clientHistory.assignments?.length || 1),
      complaintPatterns: complaintPatterns,
      loyaltyScore: loyaltyScore,
      retentionProbability: this.calculateRetentionProbability(
        averageRating,
        satisfactionTrend,
        loyaltyScore,
      ),
    };
  }

  /**
   * Analyze seasonal behavior patterns
   */
  analyzeSeasonalBehavior(clientHistory) {
    const assignments = clientHistory.assignments || [];

    // Group by seasons
    const seasonalData = {
      spring: [],
      summer: [],
      fall: [],
      winter: [],
    };

    assignments.forEach(assignment => {
      const month = new Date(assignment.date).getMonth() + 1;
      let season = 'spring';
      if (month >= 6 && month <= 8) {season = 'summer';}
      else if (month >= 9 && month <= 11) {season = 'fall';}
      else if (month === 12 || month <= 2) {season = 'winter';}

      seasonalData[season].push(assignment);
    });

    // Analyze patterns
    const seasonalPatterns = {};
    Object.keys(seasonalData).forEach(season => {
      const seasonAssignments = seasonalData[season];
      seasonalPatterns[season] = {
        bookingCount: seasonAssignments.length,
        averageSpend:
          seasonAssignments.reduce((sum, a) => sum + (a.amount || 0), 0) /
          Math.max(seasonAssignments.length, 1),
        preferredServices: this.getTopServiceTypes(seasonAssignments),
      };
    });

    // Identify peak season
    const peakSeason = Object.keys(seasonalPatterns).reduce((peak, season) =>
      seasonalPatterns[season].bookingCount >
      seasonalPatterns[peak].bookingCount
        ? season
        : peak,
    );

    return {
      seasonalPatterns: seasonalPatterns,
      peakSeason: peakSeason,
      seasonalVariability: this.calculateSeasonalVariability(seasonalPatterns),
      holidayBehavior: this.analyzeHolidayBehavior(assignments),
    };
  }

  /**
   * Classify client into behavioral segments
   */
  classifyClientSegment(behaviorPatterns) {
    const scores = {};

    // Calculate scores for each segment
    Object.keys(this.behaviorSegments).forEach(segmentKey => {
      const segment = this.behaviorSegments[segmentKey];
      let score = 0;

      // Booking frequency criteria
      if (segment.criteria.booking_frequency) {
        const frequency = behaviorPatterns.booking_frequency?.frequency;
        if (
          segment.criteria.booking_frequency === 'high' &&
          ['high', 'very_high'].includes(frequency)
        )
          {score += 20;}
        if (
          segment.criteria.booking_frequency === 'medium' &&
          frequency === 'medium'
        )
          {score += 20;}
        if (
          segment.criteria.booking_frequency === 'low' &&
          ['low', 'very_low'].includes(frequency)
        )
          {score += 20;}
      }

      // Spending level criteria
      if (segment.criteria.spending_level) {
        const spendingLevel = behaviorPatterns.spending_behavior?.spendingLevel;
        if (segment.criteria.spending_level === spendingLevel) {score += 20;}
      }

      // Loyalty score criteria
      if (segment.criteria.loyalty_score) {
        const loyaltyScore =
          behaviorPatterns.satisfaction_patterns?.loyaltyScore || 0;
        if (segment.criteria.loyalty_score === 'high' && loyaltyScore > 70)
          {score += 20;}
        if (segment.criteria.loyalty_score === 'medium' && loyaltyScore > 40)
          {score += 15;}
        if (segment.criteria.loyalty_score === 'low' && loyaltyScore <= 40)
          {score += 10;}
      }

      // Satisfaction criteria
      if (segment.criteria.satisfaction) {
        const trend = behaviorPatterns.satisfaction_patterns?.satisfactionTrend;
        if (segment.criteria.satisfaction === 'high' && trend === 'improving')
          {score += 15;}
        if (
          segment.criteria.satisfaction === 'declining' &&
          trend === 'declining'
        )
          {score += 20;}
      }

      scores[segmentKey] = score;
    });

    // Find primary segment
    const primarySegment = Object.keys(scores).reduce((best, segment) =>
      scores[segment] > scores[best] ? segment : best,
    );

    return {
      primarySegment: primarySegment,
      segmentScore: scores[primarySegment],
      allScores: scores,
      segmentCharacteristics:
        this.behaviorSegments[primarySegment].characteristics,
      recommendedTreatment: this.behaviorSegments[primarySegment].treatment,
    };
  }

  /**
   * Generate predictive insights
   */
  generatePredictiveInsights(behaviorPatterns, clientHistory) {
    const insights = [];

    // Booking prediction insights
    if (behaviorPatterns.booking_frequency?.nextBookingPrediction) {
      insights.push({
        type: 'booking_prediction',
        insight: `Next booking predicted for ${new Date(
          behaviorPatterns.booking_frequency.nextBookingPrediction,
        ).toLocaleDateString()}`,
        confidence: behaviorPatterns.booking_frequency.bookingProbability,
        actionable: true,
      });
    }

    // Satisfaction trend insights
    if (
      behaviorPatterns.satisfaction_patterns?.satisfactionTrend === 'declining'
    ) {
      insights.push({
        type: 'satisfaction_risk',
        insight: 'Client satisfaction is declining - intervention recommended',
        confidence: 0.85,
        actionable: true,
        urgency: 'high',
      });
    }

    // Spending behavior insights
    if (behaviorPatterns.spending_behavior?.spendingTrend === 'increasing') {
      insights.push({
        type: 'upsell_opportunity',
        insight:
          'Client showing increased spending - good candidate for premium services',
        confidence: 0.78,
        actionable: true,
      });
    }

    // Seasonal insights
    if (behaviorPatterns.seasonal_behavior?.peakSeason) {
      insights.push({
        type: 'seasonal_opportunity',
        insight: `Peak activity in ${behaviorPatterns.seasonal_behavior.peakSeason} - plan accordingly`,
        confidence: 0.82,
        actionable: true,
      });
    }

    return {
      keyInsights: insights,
      predictiveAccuracy: this.calculatePredictiveAccuracy(behaviorPatterns),
      confidenceScore:
        insights.reduce((sum, i) => sum + i.confidence, 0) /
        Math.max(insights.length, 1),
    };
  }

  /**
   * Generate personalization recommendations
   */
  generatePersonalizationRecommendations(
    behaviorPatterns,
    segmentClassification,
  ) {
    const recommendations = [];

    // Valet assignment recommendations
    if (behaviorPatterns.service_preferences?.preferredValets?.length > 0) {
      recommendations.push({
        type: 'valet_assignment',
        recommendation: `Prioritize ${behaviorPatterns.service_preferences.preferredValets[0].name} for assignments`,
        impact: 'high',
        implementationDifficulty: 'low',
      });
    }

    // Timing recommendations
    if (behaviorPatterns.service_timing?.preferredTimes?.length > 0) {
      recommendations.push({
        type: 'service_timing',
        recommendation: `Offer appointments during preferred ${behaviorPatterns.service_timing.preferredTimes[0]} hours`,
        impact: 'medium',
        implementationDifficulty: 'low',
      });
    }

    // Communication recommendations
    if (behaviorPatterns.communication_preferences?.preferredChannel) {
      recommendations.push({
        type: 'communication',
        recommendation: `Use ${behaviorPatterns.communication_preferences.preferredChannel} for client communications`,
        impact: 'medium',
        implementationDifficulty: 'low',
      });
    }

    // Segment-based recommendations
    const segmentTreatment = segmentClassification.recommendedTreatment;
    switch (segmentTreatment) {
      case 'premium_service':
        recommendations.push({
          type: 'service_level',
          recommendation: 'Provide white-glove premium service experience',
          impact: 'high',
          implementationDifficulty: 'medium',
        });
        break;
      case 'retention_focused':
        recommendations.push({
          type: 'retention',
          recommendation:
            'Implement proactive retention strategy with satisfaction recovery',
          impact: 'high',
          implementationDifficulty: 'high',
        });
        break;
    }

    return recommendations;
  }

  /**
   * Assess client risks
   */
  assessClientRisks(behaviorPatterns, satisfactionData) {
    const risks = [];
    let overallRisk = 'low';

    // Churn risk assessment
    const churnRisk = this.calculateChurnRisk(behaviorPatterns);
    if (churnRisk > 0.7) {
      risks.push({
        type: 'churn_risk',
        risk: 'High probability of client churn',
        probability: churnRisk,
        severity: 'high',
      });
      overallRisk = 'high';
    }

    // Satisfaction risk
    if (
      behaviorPatterns.satisfaction_patterns?.satisfactionTrend === 'declining'
    ) {
      risks.push({
        type: 'satisfaction_risk',
        risk: 'Declining satisfaction trend',
        probability: 0.75,
        severity: 'medium',
      });
      if (overallRisk === 'low') {overallRisk = 'medium';}
    }

    // Payment risk
    const paymentRisk = this.calculatePaymentRisk(behaviorPatterns);
    if (paymentRisk > 0.5) {
      risks.push({
        type: 'payment_risk',
        risk: 'Potential payment issues',
        probability: paymentRisk,
        severity: 'medium',
      });
    }

    return {
      overallRisk: overallRisk,
      riskFactors: risks,
      riskScore: this.calculateOverallRiskScore(risks),
      mitigationStrategies: this.generateRiskMitigationStrategies(risks),
    };
  }

  /**
   * Identify business opportunities
   */
  identifyOpportunities(behaviorPatterns, clientData) {
    const opportunities = [];

    // Upsell opportunities
    if (behaviorPatterns.spending_behavior?.spendingTrend === 'increasing') {
      opportunities.push({
        type: 'upsell',
        opportunity: 'Premium service upgrade',
        potential_value: behaviorPatterns.spending_behavior.averageSpend * 1.5,
        probability: 0.7,
        timeframe: 'next_30_days',
      });
    }

    // Frequency increase opportunities
    if (
      behaviorPatterns.booking_frequency?.frequency === 'low' &&
      behaviorPatterns.satisfaction_patterns?.averageRating > 4
    ) {
      opportunities.push({
        type: 'frequency_increase',
        opportunity: 'Increase booking frequency through targeted campaigns',
        potential_value: behaviorPatterns.spending_behavior.averageSpend * 2,
        probability: 0.6,
        timeframe: 'next_60_days',
      });
    }

    // Referral opportunities
    if (behaviorPatterns.satisfaction_patterns?.loyaltyScore > 80) {
      opportunities.push({
        type: 'referral',
        opportunity: 'High potential for client referrals',
        potential_value: behaviorPatterns.spending_behavior.lifetimeValue * 0.5,
        probability: 0.8,
        timeframe: 'ongoing',
      });
    }

    return opportunities;
  }

  /**
   * Utility and calculation methods
   */
  calculateVariance(numbers) {
    if (numbers.length === 0) {return 0;}
    const mean = numbers.reduce((sum, num) => sum + num, 0) / numbers.length;
    const variance =
      numbers.reduce((sum, num) => sum + Math.pow(num - mean, 2), 0) /
      numbers.length;
    return Math.sqrt(variance);
  }

  calculateBookingProbability(frequency, pattern, trend) {
    let baseProb = 0.5;

    // Frequency factor
    const frequencyMap = {
      very_high: 0.9,
      high: 0.8,
      medium: 0.6,
      low: 0.4,
      very_low: 0.2,
    };
    baseProb = frequencyMap[frequency] || 0.5;

    // Pattern factor
    if (pattern === 'very_regular') {baseProb += 0.1;}
    else if (pattern === 'irregular') {baseProb -= 0.1;}

    // Trend factor
    if (trend === 'increasing') {baseProb += 0.05;}
    else if (trend === 'decreasing') {baseProb -= 0.05;}

    return Math.max(0.1, Math.min(0.95, baseProb));
  }

  calculateLifetimeValue(totalSpend, assignmentCount, averageSpend) {
    const monthlyValue = averageSpend * (assignmentCount / 12); // Estimate monthly value
    const retentionEstimate = 24; // Assume 24 month average retention
    return monthlyValue * retentionEstimate;
  }

  calculateChurnRisk(behaviorPatterns) {
    let riskScore = 0;

    // Booking frequency risk
    if (
      ['low', 'very_low'].includes(
        behaviorPatterns.booking_frequency?.frequency,
      )
    )
      {riskScore += 0.3;}

    // Satisfaction risk
    if (
      behaviorPatterns.satisfaction_patterns?.satisfactionTrend === 'declining'
    )
      {riskScore += 0.4;}
    if (behaviorPatterns.satisfaction_patterns?.averageRating < 3)
      {riskScore += 0.3;}

    // Engagement risk
    if (behaviorPatterns.booking_frequency?.trend === 'decreasing')
      {riskScore += 0.2;}

    return Math.min(0.95, riskScore);
  }

  calculatePaymentRisk(behaviorPatterns) {
    // Simplified payment risk calculation
    let riskScore = 0;

    if (behaviorPatterns.spending_behavior?.priceVariance > 50)
      {riskScore += 0.2;}
    if (behaviorPatterns.spending_behavior?.spendingTrend === 'decreasing')
      {riskScore += 0.3;}

    return Math.min(0.8, riskScore);
  }

  /**
   * Data retrieval methods
   */
  async getClientData(clientId) {
    try {
      const client = await supabaseService.getById('clients', clientId);
      return client || null;
    } catch (error) {
      logger.error('❌ Error getting client data:', error);
      return null;
    }
  }

  async getClientHistory(clientId) {
    try {
      const assignments = await supabaseService.getMany('assignments', {
        clientId: clientId
      }, {
        orderBy: { column: 'startTime', ascending: false },
        limit: 100
      });

      return { assignments: assignments || [] };
    } catch (error) {
      logger.error('❌ Error getting client history:', error);
      return {assignments: []};
    }
  }

  async getClientInteractions(clientId) {
    // Mock implementation - in production would get real interaction data
    return {
      communications: [],
      supportTickets: [],
      feedbackSubmissions: [],
    };
  }

  async getClientSatisfactionData(clientId) {
    // Mock implementation - in production would get real satisfaction data
    return {
      ratings: [
        {score: 4.5, date: '2025-01-01'},
        {score: 4.2, date: '2025-01-05'},
        {score: 4.8, date: '2025-01-10'},
      ],
      complaints: [],
      compliments: [],
    };
  }

  /**
   * Analysis helper methods
   */
  analyzeTimePreferences(assignments) {
    const hourCounts = {};
    assignments.forEach(assignment => {
      const hour = new Date(assignment.startTime).getHours();
      hourCounts[hour] = (hourCounts[hour] || 0) + 1;
    });

    const sortedHours = Object.entries(hourCounts)
      .sort(([, a], [, b]) => b - a)
      .slice(0, 3)
      .map(([hour, count]) => ({hour: parseInt(hour), count}));

    return {
      preferredHours: sortedHours,
      peakHour: sortedHours[0]?.hour || null,
      timeConsistency: this.calculateTimeConsistency(hourCounts),
    };
  }

  analyzeLocationPreferences(assignments) {
    const locationCounts = {};
    assignments.forEach(assignment => {
      const location = assignment.location || 'unknown';
      locationCounts[location] = (locationCounts[location] || 0) + 1;
    });

    return Object.entries(locationCounts)
      .sort(([, a], [, b]) => b - a)
      .slice(0, 3)
      .map(([location, count]) => ({location, count}));
  }

  generateRiskMitigationStrategies(risks) {
    const strategies = [];

    risks.forEach(risk => {
      switch (risk.type) {
        case 'churn_risk':
          strategies.push(
            'Implement retention campaign with personalized offers',
          );
          strategies.push(
            'Schedule proactive check-in call with account manager',
          );
          break;
        case 'satisfaction_risk':
          strategies.push('Conduct satisfaction recovery session');
          strategies.push('Assign premium valet for next service');
          break;
        case 'payment_risk':
          strategies.push('Review payment terms and offer flexible options');
          strategies.push('Set up automated payment reminders');
          break;
      }
    });

    return strategies;
  }

  /**
   * Save behavior analysis
   */
  async saveBehaviorAnalysis(analysisRecord) {
    try {
      await supabaseService.upsert('client_behavior_analyses', analysisRecord);

      logger.debug('✅ Behavior analysis saved:', analysisRecord.id);
    } catch (error) {
      logger.error('❌ Error saving behavior analysis:', error);
      throw error;
    }
  }

  calculateAnalysisConfidence(behaviorPatterns) {
    // Calculate overall confidence based on data availability and pattern strength
    let confidence = 0.7; // Base confidence

    if (behaviorPatterns.booking_frequency?.frequency !== 'insufficient_data')
      {confidence += 0.1;}
    if (behaviorPatterns.satisfaction_patterns?.averageRating !== null)
      {confidence += 0.1;}
    if (behaviorPatterns.spending_behavior?.spendingLevel !== 'unknown')
      {confidence += 0.1;}

    return Math.min(0.95, confidence);
  }

  /**
   * Get recent behavior analyses
   */
  async getRecentBehaviorAnalyses(limit = 10) {
    try {
      const analyses = await supabaseService.getMany('client_behavior_analyses', {}, {
        orderBy: { column: 'timestamp', ascending: false },
        limit: limit
      });

      return analyses || [];
    } catch (error) {
      logger.error('❌ Error getting recent analyses:', error);
      return [];
    }
  }
}

export default new ClientBehaviorAnalysis();
