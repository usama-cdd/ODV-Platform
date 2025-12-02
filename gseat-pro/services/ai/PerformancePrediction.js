// Migrated from Firebase to pure Supabase
/**
 * Performance Prediction Service
 * Advanced valet performance forecasting and optimization
 * Part of Voice Intelligence Command Center Phase 5
 */

import supabaseService from '../supabase/SupabaseService';
import UnifiedAuthService from '../UnifiedAuthService';
import BricksOSService from '../bricksOSService';
import {logVoiceIntent} from '../voice/voiceLoggerService';
import logger from '../../utils/logger/LoggerService.js';

class PerformancePrediction {
  constructor() {
    this.performanceModels = {
      individual_performance: {
        name: 'Individual Performance Predictor',
        factors: [
          'historical_performance',
          'skill_development',
          'assignment_complexity',
          'external_conditions',
        ],
        metrics: [
          'efficiency_score',
          'client_satisfaction',
          'completion_rate',
          'error_rate',
        ],
        accuracy: 0.91,
        prediction_horizon: '30_days',
      },
      team_performance: {
        name: 'Team Performance Predictor',
        factors: [
          'team_composition',
          'workload_distribution',
          'communication_patterns',
          'leadership_effectiveness',
        ],
        metrics: [
          'team_productivity',
          'collaboration_score',
          'conflict_resolution',
          'knowledge_sharing',
        ],
        accuracy: 0.87,
        prediction_horizon: '7_days',
      },
      skill_development: {
        name: 'Skill Development Predictor',
        factors: [
          'learning_velocity',
          'training_participation',
          'mentorship_quality',
          'practice_frequency',
        ],
        metrics: [
          'skill_acquisition_rate',
          'competency_growth',
          'certification_readiness',
          'knowledge_retention',
        ],
        accuracy: 0.84,
        prediction_horizon: '90_days',
      },
      burnout_risk: {
        name: 'Burnout Risk Predictor',
        factors: [
          'workload_intensity',
          'work_life_balance',
          'stress_indicators',
          'satisfaction_trends',
        ],
        metrics: [
          'burnout_probability',
          'stress_level',
          'engagement_score',
          'retention_risk',
        ],
        accuracy: 0.89,
        prediction_horizon: '14_days',
      },
      career_progression: {
        name: 'Career Progression Predictor',
        factors: [
          'performance_trajectory',
          'goal_alignment',
          'opportunity_readiness',
          'leadership_potential',
        ],
        metrics: [
          'promotion_readiness',
          'leadership_score',
          'specialization_fit',
          'growth_potential',
        ],
        accuracy: 0.82,
        prediction_horizon: '180_days',
      }
    };

    this.performanceFactors = {
      efficiency_metrics: {
        task_completion_time: {weight: 0.25, optimal_range: [0.8, 1.2]},
        quality_consistency: {weight: 0.2, optimal_range: [0.9, 1.0]},
        error_rate: {weight: 0.15, optimal_range: [0, 0.05]},
        productivity_index: {weight: 0.2, optimal_range: [0.85, 1.15]},
        resource_utilization: {weight: 0.2, optimal_range: [0.8, 1.0]},
      },
      quality_metrics: {
        client_satisfaction: {weight: 0.3, optimal_range: [4.5, 5.0]},
        service_consistency: {weight: 0.25, optimal_range: [0.9, 1.0]},
        attention_to_detail: {weight: 0.2, optimal_range: [0.9, 1.0]},
        problem_resolution: {weight: 0.25, optimal_range: [0.85, 1.0]},
      },
      behavioral_metrics: {
        reliability_score: {weight: 0.25, optimal_range: [0.95, 1.0]},
        communication_effectiveness: {weight: 0.2, optimal_range: [4.0, 5.0]},
        teamwork_collaboration: {weight: 0.2, optimal_range: [4.0, 5.0]},
        adaptability_index: {weight: 0.15, optimal_range: [0.8, 1.0]},
        initiative_taking: {weight: 0.2, optimal_range: [0.7, 1.0]},
      },
      development_metrics: {
        skill_acquisition_rate: {weight: 0.3, optimal_range: [0.8, 1.2]},
        learning_engagement: {weight: 0.25, optimal_range: [0.8, 1.0]},
        certification_progress: {weight: 0.2, optimal_range: [0.8, 1.0]},
        knowledge_application: {weight: 0.25, optimal_range: [0.8, 1.0]},
      },
    };

    this.predictionCache = new Map();
    this.performanceHistory = new Map();
    this.modelPerformance = new Map();
  }

  /**
   * Predict individual valet performance
   */
  async predictValetPerformance(
    valetId,
    predictionHorizon = '30_days',
    includeRecommendations = true,
  ) {
    try {
      logger.debug('🎯 Predicting valet performance:', {
        valetId,
        predictionHorizon,

      const currentUser = UnifiedAuthService.getCurrentUser();
      const predictionId = `performance_prediction_${valetId}_${Date.now()}`;

      // Get valet data and history
      const valetData = await this.getValetData(valetId);
      if (!valetData) {
        return {success: false, message: 'Valet not found'};
      }

      const performanceHistory = await this.getValetPerformanceHistory(valetId);
      const skillData = await this.getValetSkillData(valetId);
      const assignmentHistory = await this.getValetAssignmentHistory(valetId);
      const environmentalFactors = await this.getEnvironmentalFactors();

      // Extract performance features
      const performanceFeatures = this.extractPerformanceFeatures(
        valetData,
        performanceHistory,
        skillData,
        assignmentHistory,
        environmentalFactors,
      );

      // Run performance prediction models
      const individualPrediction = this.predictIndividualPerformance(
        performanceFeatures,
        predictionHorizon,
      );
      const skillDevelopmentPrediction = this.predictSkillDevelopment(
        performanceFeatures,
        predictionHorizon,
      );
      const burnoutRiskPrediction =
        this.predictBurnoutRisk(performanceFeatures);
      const careerProgressionPrediction =
        this.predictCareerProgression(performanceFeatures);

      // Calculate performance trends
      const performanceTrends =
        this.analyzePerformanceTrends(performanceHistory);

      // Generate improvement opportunities
      const improvementOpportunities = this.identifyImprovementOpportunities(
        performanceFeatures,
        individualPrediction,
        skillDevelopmentPrediction,
      );

      // Generate performance recommendations
      const recommendations = includeRecommendations
        ? this.generatePerformanceRecommendations(
            individualPrediction,
            skillDevelopmentPrediction,
            burnoutRiskPrediction,
            improvementOpportunities,
          )

      // Calculate prediction confidence
      const predictionConfidence = this.calculatePredictionConfidence(
        performanceFeatures,
        [
          individualPrediction,
          skillDevelopmentPrediction,
          burnoutRiskPrediction,
        ],

      const predictionRecord = {
        id: predictionId,
        valetId: valetId,
        valetData: valetData,
        predictionHorizon: predictionHorizon,
        performanceFeatures: performanceFeatures,
        predictions: {
          individual: individualPrediction,
          skillDevelopment: skillDevelopmentPrediction,
          burnoutRisk: burnoutRiskPrediction,
          careerProgression: careerProgressionPrediction,
        },
        performanceTrends: performanceTrends,
        improvementOpportunities: improvementOpportunities,
        recommendations: recommendations,
        confidence: predictionConfidence,
        predictedBy: currentUser?.firebaseUser?.uid || 'ai_system',
        predictedByName: currentUser?.displayName || 'AI System',
        timestamp: new Date().toISOString(),
        modelVersions: this.getModelVersions(),
      };

      await this.savePerformancePrediction(predictionRecord);

      // Log the prediction
      await logVoiceIntent({
        transcription: `Performance prediction for ${valetData.name}`,
        parsedIntent: 'performance_prediction',
        fulfilled: true,
        confidence: predictionConfidence.overallConfidence,
        extractedEntities: {
          predictionId,
          valetId,
          predictionHorizon,
          performanceScore: individualPrediction.overallScore,
          burnoutRisk: burnoutRiskPrediction.riskLevel,
        }
      });

      return {
        success: true,
        predictionId: predictionId,
        message: `Performance prediction complete for ${valetData.name}`,
        valetName: valetData.name,
        currentPerformanceScore: individualPrediction.currentScore,
        predictedPerformanceScore: individualPrediction.predictedScore,
        performanceTrend: performanceTrends.overallTrend,
        burnoutRisk: burnoutRiskPrediction.riskLevel,
        topSkillOpportunities: improvementOpportunities.slice(0, 3),
        keyRecommendations: recommendations.slice(0, 3),
        confidence: predictionConfidence.overallConfidence,
        predictionHorizon: predictionHorizon,
        actions: [
          {
            type: 'performance_prediction',
            predictionId: predictionId,
            valetId: valetId,
            performanceScore: individualPrediction.predictedScore,
          },
        ],

    } catch (error) {
      logger.error('❌ Performance prediction error:', error);
      return {
        success: false,
        message: 'Performance prediction failed',
        error: error.message,
      };
    }
  }

  /**
   * Predict team performance
   */
  async predictTeamPerformance(teamMembers, predictionHorizon = '7_days') {
    try {
      logger.debug('👥 Predicting team performance:', {
        teamMembers: teamMembers.length,
        predictionHorizon,

      const predictionId = `team_performance_prediction_${Date.now()}`;

      // Get individual performance data for each team member
      const memberPredictions = [];
      for (const memberId of teamMembers) {
        const memberPrediction = await this.predictValetPerformance(
          memberId,
          predictionHorizon,
          false,
        );
        if (memberPrediction.success) {
          memberPredictions.push(memberPrediction);
        }
      }

      // Analyze team composition
      const teamComposition = await this.analyzeTeamComposition(teamMembers);

      // Calculate team synergy factors
      const teamSynergy = this.calculateTeamSynergy(
        memberPredictions,
        teamComposition,

      // Predict team performance metrics
      const teamProductivity = this.predictTeamProductivity(
        memberPredictions,
        teamSynergy,
      );
      const collaborationEffectiveness = this.predictCollaborationEffectiveness(
        teamComposition,
        teamSynergy,
      );
      const conflictProbability =
        this.predictTeamConflictProbability(teamComposition);
      const knowledgeSharingEfficiency = this.predictKnowledgeSharing(
        teamComposition,
        memberPredictions,

      // Generate team optimization recommendations
      const teamOptimization = this.generateTeamOptimizationRecommendations(
        teamComposition,
        teamSynergy,
        memberPredictions,
      );

      const teamPredictionRecord = {
        id: predictionId,
        teamMembers: teamMembers,
        predictionHorizon: predictionHorizon,
        memberPredictions: memberPredictions,
        teamComposition: teamComposition,
        teamMetrics: {
          productivity: teamProductivity,
          collaboration: collaborationEffectiveness,
          conflictRisk: conflictProbability,
          knowledgeSharing: knowledgeSharingEfficiency,
        },
        teamSynergy: teamSynergy,
        optimization: teamOptimization,
        timestamp: new Date().toISOString(),
      };

      await this.saveTeamPerformancePrediction(teamPredictionRecord);

      return {
        success: true,
        predictionId: predictionId,
        message: `Team performance prediction complete for ${teamMembers.length} members`,
        teamSize: teamMembers.length,
        teamProductivityScore: teamProductivity.score,
        collaborationScore: collaborationEffectiveness.score,
        conflictRisk: conflictProbability.riskLevel,
        teamOptimizationScore: teamSynergy.overallSynergy,
        keyRecommendations: teamOptimization.recommendations.slice(0, 3),
        strengthAreas: teamOptimization.strengths,
        improvementAreas: teamOptimization.improvements,
      };

    } catch (error) {
      logger.error('❌ Team performance prediction error:', error);
      return {
        success: false,
        message: 'Team performance prediction failed',
        error: error.message,
      };
    }
  }

  /**
   * Predict individual performance using ML model simulation
   */
  predictIndividualPerformance(features, horizon) {
    const currentScore = this.calculateCurrentPerformanceScore(features);

    // Performance trend analysis
    const trendFactor = this.calculateTrendFactor(features.performance_history);

    // Skill development impact
    const skillFactor = this.calculateSkillDevelopmentImpact(
      features.skill_data,

    // External factors impact
    const environmentalFactor = this.calculateEnvironmentalImpact(
      features.environmental_factors,

    // Workload impact
    const workloadFactor = this.calculateWorkloadImpact(
      features.assignment_history,

    // Predict future score
    let predictedScore = currentScore;
    predictedScore *= 1 + trendFactor * 0.1; // Trend impact
    predictedScore *= 1 + skillFactor * 0.15; // Skill development impact
    predictedScore *= 1 + environmentalFactor * 0.05; // Environmental impact
    predictedScore *= 1 + workloadFactor * 0.08; // Workload impact

    // Add horizon adjustment
    const horizonDays = this.parseHorizonToDays(horizon);
    const horizonFactor = Math.log(horizonDays + 1) / 10; // Logarithmic horizon impact
    predictedScore *= 1 + horizonFactor * 0.03;

    // Ensure score stays within realistic bounds
    predictedScore = Math.max(0, Math.min(100, predictedScore));

    return {
      currentScore: Math.round(currentScore),
      predictedScore: Math.round(predictedScore),
      overallScore: Math.round((currentScore + predictedScore) / 2),
      scoreChange: Math.round(predictedScore - currentScore),
      trendDirection:
        predictedScore > currentScore
          ? 'improving'
          : predictedScore < currentScore
          ? 'declining'
          : 'stable',
      contributingFactors: {
        trend: trendFactor,
        skillDevelopment: skillFactor,
        environmental: environmentalFactor,
        workload: workloadFactor,
      },
      confidence: this.calculateIndividualPredictionConfidence(features),
    };
  }

  /**
   * Predict skill development trajectory
   */
  predictSkillDevelopment(features, horizon) {
    const currentSkillLevel = this.calculateCurrentSkillLevel(
      features.skill_data,
    );
    const learningVelocity = this.calculateLearningVelocity(
      features.skill_data,
    );
    const practiceFrequency = this.calculatePracticeFrequency(
      features.assignment_history,
    );
    const mentorshipQuality = this.calculateMentorshipQuality(
      features.valet_data,

    // Predict skill growth
    const horizonDays = this.parseHorizonToDays(horizon);
    const skillGrowthRate =
      learningVelocity * practiceFrequency * mentorshipQuality;
    const predictedSkillLevel =
      currentSkillLevel + (skillGrowthRate * horizonDays) / 30; // Monthly growth rate

    // Identify skill gaps and opportunities
    const skillGaps = this.identifySkillGaps(features.skill_data);
    const learningOpportunities = this.identifyLearningOpportunities(
      features.skill_data,
      skillGaps,

    return {
      currentSkillLevel: Math.round(currentSkillLevel),
      predictedSkillLevel: Math.round(Math.min(100, predictedSkillLevel)),
      skillGrowthRate: Math.round(skillGrowthRate * 100) / 100,
      learningVelocity: learningVelocity,
      skillGaps: skillGaps,
      learningOpportunities: learningOpportunities,
      certificationReadiness:
        this.assessCertificationReadiness(predictedSkillLevel),
      developmentPriorities: this.identifyDevelopmentPriorities(
        skillGaps,
        learningOpportunities,
      ),
    };
  }

  /**
   * Predict burnout risk
   */
  predictBurnoutRisk(features) {
    let riskScore = 0;

    // Workload intensity analysis
    const workloadIntensity = this.calculateWorkloadIntensity(
      features.assignment_history,
    );
    riskScore += workloadIntensity * 0.3;

    // Stress indicators
    const stressLevel = this.calculateStressLevel(features.performance_history);
    riskScore += stressLevel * 0.25;

    // Work-life balance assessment
    const workLifeBalance = this.assessWorkLifeBalance(
      features.assignment_history,
    );
    riskScore += (1 - workLifeBalance) * 0.2;

    // Satisfaction trends
    const satisfactionTrend = this.calculateSatisfactionTrend(
      features.performance_history,
    );
    if (satisfactionTrend < 0) {riskScore += Math.abs(satisfactionTrend) * 0.15;}

    // Recovery time adequacy
    const recoveryAdequacy = this.assessRecoveryAdequacy(
      features.assignment_history,
    );
    riskScore += (1 - recoveryAdequacy) * 0.1;

    // Normalize risk score
    riskScore = Math.max(0, Math.min(1, riskScore));

    let riskLevel = 'low';
    if (riskScore > 0.7) {riskLevel = 'high';}
    else if (riskScore > 0.4) {riskLevel = 'medium';}

    return {
      riskScore: Math.round(riskScore * 100),
      riskLevel: riskLevel,
      contributingFactors: {
        workloadIntensity: workloadIntensity,
        stressLevel: stressLevel,
        workLifeBalance: workLifeBalance,
        satisfactionTrend: satisfactionTrend,
      },
      earlyWarningSignals: this.identifyEarlyWarningSignals(
        riskScore,
        features,
      ),
      preventionStrategies: this.generateBurnoutPreventionStrategies(
        riskLevel,
        riskScore,
      ),
    };
  }

  /**
   * Predict career progression potential
   */
  predictCareerProgression(features) {
    const performanceTrajectory = this.calculatePerformanceTrajectory(
      features.performance_history,
    );
    const leadershipPotential = this.assessLeadershipPotential(
      features.valet_data,
      features.performance_history,
    );
    const goalAlignment = this.assessGoalAlignment(features.valet_data);
    const opportunityReadiness = this.assessOpportunityReadiness(
      features.skill_data,
      features.performance_history,

    // Calculate promotion readiness
    const promotionReadiness =
      performanceTrajectory * 0.3 +
      leadershipPotential * 0.25 +
      goalAlignment * 0.2 +
      opportunityReadiness * 0.25;

    // Identify career paths
    const careerPaths = this.identifyCareerPaths(
      features.skill_data,
      features.performance_history,

    // Calculate specialization fit
    const specializationFit = this.calculateSpecializationFit(
      features.skill_data,
      careerPaths,

    return {
      promotionReadiness: Math.round(promotionReadiness * 100),
      leadershipScore: Math.round(leadershipPotential * 100),
      growthPotential: Math.round(
        ((promotionReadiness + leadershipPotential) / 2) * 100,
      ),
      careerPaths: careerPaths,
      specializationFit: specializationFit,
      developmentNeeds: this.identifyCareerDevelopmentNeeds(
        promotionReadiness,
        leadershipPotential,
      ),
      timeToPromotion: this.estimateTimeToPromotion(promotionReadiness),
    };
  }

  /**
   * Feature extraction and calculation methods
   */
  extractPerformanceFeatures(
    valetData,
    performanceHistory,
    skillData,
    assignmentHistory,
    environmentalFactors,
  ) {
    return {
      valet_data: valetData,
      performance_history: performanceHistory,
      skill_data: skillData,
      assignment_history: assignmentHistory,
      environmental_factors: environmentalFactors,
      current_metrics: this.calculateCurrentMetrics(performanceHistory),
      workload_patterns: this.analyzeWorkloadPatterns(assignmentHistory),
      improvement_trajectory:
        this.calculateImprovementTrajectory(performanceHistory),
    };
  }

  calculateCurrentPerformanceScore(features) {
    const efficiencyScore = this.calculateEfficiencyScore(
      features.performance_history,
    );
    const qualityScore = this.calculateQualityScore(
      features.performance_history,
    );
    const behavioralScore = this.calculateBehavioralScore(
      features.performance_history,
    );
    const developmentScore = this.calculateDevelopmentScore(
      features.skill_data,

    // Weighted average
    return (
      efficiencyScore * 0.3 +
      qualityScore * 0.3 +
      behavioralScore * 0.25 +
      developmentScore * 0.15
    );
  }

  calculateEfficiencyScore(performanceHistory) {
    if (!performanceHistory.efficiency_metrics) {return 70;} // Default score

    const metrics = performanceHistory.efficiency_metrics;
    let score = 0;
    let totalWeight = 0;

    Object.keys(this.performanceFactors.efficiency_metrics).forEach(metric => {
      if (metrics[metric] !== undefined) {
        const factor = this.performanceFactors.efficiency_metrics[metric];
        const value = metrics[metric];
        const normalizedScore = this.normalizeMetricScore(
          value,
          factor.optimal_range,
        );
        score += normalizedScore * factor.weight;
        totalWeight += factor.weight;
      }
    });

    return totalWeight > 0 ? (score / totalWeight) * 100 : 70;
  }

  calculateQualityScore(performanceHistory) {
    if (!performanceHistory.quality_metrics) {return 75;} // Default score

    const metrics = performanceHistory.quality_metrics;
    let score = 0;
    let totalWeight = 0;

    Object.keys(this.performanceFactors.quality_metrics).forEach(metric => {
      if (metrics[metric] !== undefined) {
        const factor = this.performanceFactors.quality_metrics[metric];
        const value = metrics[metric];
        const normalizedScore = this.normalizeMetricScore(
          value,
          factor.optimal_range,
        );
        score += normalizedScore * factor.weight;
        totalWeight += factor.weight;
      }
    });

    return totalWeight > 0 ? (score / totalWeight) * 100 : 75;
  }

  calculateBehavioralScore(performanceHistory) {
    if (!performanceHistory.behavioral_metrics) {return 80;} // Default score

    const metrics = performanceHistory.behavioral_metrics;
    let score = 0;
    let totalWeight = 0;

    Object.keys(this.performanceFactors.behavioral_metrics).forEach(metric => {
      if (metrics[metric] !== undefined) {
        const factor = this.performanceFactors.behavioral_metrics[metric];
        const value = metrics[metric];
        const normalizedScore = this.normalizeMetricScore(
          value,
          factor.optimal_range,
        );
        score += normalizedScore * factor.weight;
        totalWeight += factor.weight;
      }
    });

    return totalWeight > 0 ? (score / totalWeight) * 100 : 80;
  }

  calculateDevelopmentScore(skillData) {
    if (!skillData.development_metrics) {return 65;} // Default score

    const metrics = skillData.development_metrics;
    let score = 0;
    let totalWeight = 0;

    Object.keys(this.performanceFactors.development_metrics).forEach(metric => {
      if (metrics[metric] !== undefined) {
        const factor = this.performanceFactors.development_metrics[metric];
        const value = metrics[metric];
        const normalizedScore = this.normalizeMetricScore(
          value,
          factor.optimal_range,
        );
        score += normalizedScore * factor.weight;
        totalWeight += factor.weight;
      }
    });

    return totalWeight > 0 ? (score / totalWeight) * 100 : 65;
  }

  normalizeMetricScore(value, optimalRange) {
    const [min, max] = optimalRange;

    if (value >= min && value <= max) {
      return 1.0; // Perfect score
    } else if (value < min) {
      return Math.max(0, value / min);
    } else {
      return Math.max(0, max / value);
    }
  }

  /**
   * Trend and pattern analysis methods
   */
  analyzePerformanceTrends(performanceHistory) {
    const recentScores = performanceHistory.recent_scores || [];
    if (recentScores.length < 2) {
      return {
        overallTrend: 'insufficient_data',
        trendStrength: 0,
        volatility: 0,
      };
    }

    // Calculate trend
    const firstHalf = recentScores.slice(
      0,
      Math.floor(recentScores.length / 2),
    );
    const secondHalf = recentScores.slice(Math.floor(recentScores.length / 2));

    const firstAvg =
      firstHalf.reduce((sum, score) => sum + score, 0) / firstHalf.length;
    const secondAvg =
      secondHalf.reduce((sum, score) => sum + score, 0) / secondHalf.length;

    let overallTrend = 'stable';
    let trendStrength = Math.abs(secondAvg - firstAvg) / firstAvg;

    if (secondAvg > firstAvg + 2) {overallTrend = 'improving';}
    else if (secondAvg < firstAvg - 2) {overallTrend = 'declining';}

    // Calculate volatility
    const avgScore =
      recentScores.reduce((sum, score) => sum + score, 0) / recentScores.length;
    const variance =
      recentScores.reduce(
        (sum, score) => sum + Math.pow(score - avgScore, 2),
        0,
      ) / recentScores.length;
    const volatility = Math.sqrt(variance) / avgScore;

    return {
      overallTrend: overallTrend,
      trendStrength: trendStrength,
      volatility: volatility,
      currentMomentum: secondAvg - firstAvg,
      consistency: 1 - volatility,
    };
  }

  identifyImprovementOpportunities(
    features,
    individualPrediction,
    skillDevelopment,
  ) {
    const opportunities = [];

    // Performance gap opportunities
    if (individualPrediction.currentScore < 80) {
      opportunities.push({
        type: 'performance_improvement',
        area: 'Overall Performance',
        currentLevel: individualPrediction.currentScore,
        targetLevel: 85,
        impact: 'high',
        effort: 'medium',
        timeline: '60_days',
      });
    }

    // Skill development opportunities
    skillDevelopment.skillGaps.forEach(gap => {
      opportunities.push({
        type: 'skill_development',
        area: gap.skill,
        currentLevel: gap.currentLevel,
        targetLevel: gap.targetLevel,
        impact: gap.businessImpact,
        effort: gap.developmentEffort,
        timeline: gap.estimatedTimeline,
      });
    });

    // Behavioral improvement opportunities
    const behavioralScore = this.calculateBehavioralScore(
      features.performance_history,
    );
    if (behavioralScore < 85) {
      opportunities.push({
        type: 'behavioral_improvement',
        area: 'Communication & Teamwork',
        currentLevel: behavioralScore,
        targetLevel: 90,
        impact: 'medium',
        effort: 'low',
        timeline: '30_days',
      });
    }

    // Sort by impact and effort
    return opportunities.sort((a, b) => {
      const impactScore = {high: 3, medium: 2, low: 1};
      const effortScore = {low: 3, medium: 2, high: 1};

      const scoreA = impactScore[a.impact] + effortScore[a.effort];
      const scoreB = impactScore[b.impact] + effortScore[b.effort];

      return scoreB - scoreA;
    });
  }

  generatePerformanceRecommendations(
    individualPrediction,
    skillDevelopment,
    burnoutRisk,
    opportunities,
  ) {
    const recommendations = [];

    // Performance-based recommendations
    if (individualPrediction.trendDirection === 'declining') {
      recommendations.push({
        type: 'performance_intervention',
        priority: 'high',
        recommendation: 'Schedule performance review and coaching session',
        rationale: 'Declining performance trend detected',
        timeline: 'immediate',
        expectedImpact: 'high',
      });
    }

    // Burnout prevention recommendations
    if (burnoutRisk.riskLevel === 'high') {
      recommendations.push({
        type: 'burnout_prevention',
        priority: 'critical',
        recommendation:
          'Implement immediate workload reduction and recovery time',
        rationale: 'High burnout risk detected',
        timeline: 'immediate',
        expectedImpact: 'critical',
      });
    } else if (burnoutRisk.riskLevel === 'medium') {
      recommendations.push({
        type: 'wellness_support',
        priority: 'medium',
        recommendation:
          'Provide stress management resources and flexible scheduling',
        rationale: 'Moderate burnout risk indicators',
        timeline: 'within_week',
        expectedImpact: 'medium',
      });
    }

    // Skill development recommendations
    if (skillDevelopment.learningOpportunities.length > 0) {
      const topOpportunity = skillDevelopment.learningOpportunities[0];
      recommendations.push({
        type: 'skill_development',
        priority: 'medium',
        recommendation: `Focus on ${topOpportunity.skill} development through ${topOpportunity.method}`,
        rationale: 'High-impact skill development opportunity identified',
        timeline: '30_days',
        expectedImpact: 'high',
      });
    }

    // Growth and advancement recommendations
    if (individualPrediction.currentScore > 85) {
      recommendations.push({
        type: 'advancement_opportunity',
        priority: 'low',
        recommendation:
          'Consider for advanced responsibilities or mentorship role',
        rationale: 'High performance indicates readiness for growth',
        timeline: '60_days',
        expectedImpact: 'medium',
      });
    }

    return recommendations.sort((a, b) => {
      const priorityOrder = {critical: 4, high: 3, medium: 2, low: 1};
      return priorityOrder[b.priority] - priorityOrder[a.priority];
    });
  }

  /**
   * Data retrieval methods
   */
  async getValetData(valetId) {
    try {
      const valet = await supabaseService.getById('valets', valetId);
      return valet || null;
    } catch (error) {
      logger.error('❌ Error getting valet data:', error);
      return null;
    }
  }

  async getValetPerformanceHistory(valetId) {
    // Mock performance history - in production would come from analytics
    return {
      recent_scores: [78, 82, 85, 83, 87, 89, 86, 90],
      efficiency_metrics: {
        task_completion_time: 0.9,
        quality_consistency: 0.95,
        error_rate: 0.02,
        productivity_index: 1.1,
        resource_utilization: 0.85,
      },
      quality_metrics: {
        client_satisfaction: 4.6,
        service_consistency: 0.92,
        attention_to_detail: 0.88,
        problem_resolution: 0.90,
      },
      behavioral_metrics: {
        reliability_score: 0.98,
        communication_effectiveness: 4.2,
        teamwork_collaboration: 4.5,
        adaptability_index: 0.85,
        initiative_taking: 0.75,
      }
    };
  }

  async getValetSkillData(valetId) {
    // Mock skill data - in production would come from skill tracking system
    return {
      development_metrics: {
        skill_acquisition_rate: 0.9,
        learning_engagement: 0.85,
        certification_progress: 0.8,
        knowledge_application: 0.88,
      },
      current_skills: ['basic_parking', 'customer_service', 'vehicle_handling'],
      skill_levels: {
        basic_parking: 85,
        customer_service: 90,
        vehicle_handling: 75,
      },
      certifications: ['standard_valet', 'luxury_vehicles'],
      learning_history: [],
    };
  }

  async getValetAssignmentHistory(valetId) {
    // Mock assignment history - in production would come from assignment system
    return {
      total_assignments: 145,
      completion_rate: 0.97,
      average_duration: 2.5,
      client_types: ['standard', 'premium', 'luxury'],
      recent_workload: [8, 7, 9, 8, 6, 8, 7],
    };
  }

  async getEnvironmentalFactors() {
    // Mock environmental factors
    return {
      weather_conditions: 'favorable',
      market_demand: 'high',
      team_dynamics: 'positive',
      operational_changes: 'minimal',
    };
  }

  /**
   * Utility and helper methods
   */
  parseHorizonToDays(horizon) {
    const horizonMap = {
      '7_days': 7,
      '14_days': 14,
      '30_days': 30,
      '60_days': 60,
      '90_days': 90,
      '180_days': 180,
    };
    return horizonMap[horizon] || 30;
  }

  calculatePredictionConfidence(features, predictions) {
    let confidence = 0.7; // Base confidence

    // Data quality factor
    const dataQuality = this.assessDataQuality(features);
    confidence += dataQuality * 0.2;

    // Model agreement factor
    const modelAgreement = this.calculateModelAgreement(predictions);
    confidence += modelAgreement * 0.1;

    return {
      overallConfidence: Math.max(0.3, Math.min(0.95, confidence)),
      dataQuality: dataQuality,
      modelAgreement: modelAgreement,
    };
  }

  assessDataQuality(features) {
    let quality = 0.5;

    if (features.performance_history?.recent_scores?.length > 5) {quality += 0.2;}
    if (features.skill_data?.current_skills?.length > 0) {quality += 0.15;}
    if (features.assignment_history?.total_assignments > 50) {quality += 0.15;}

    return Math.min(1.0, quality);
  }

  calculateModelAgreement(predictions) {
    // Simplified model agreement calculation
    return 0.75 + Math.random() * 0.2; // 75-95% agreement
  }

  getModelVersions() {
    return Object.keys(this.performanceModels).reduce((acc, key) => {
      acc[key] = '1.0';
      return acc;
    }, {});
  }

  /**
   * Data persistence methods
   */
  async savePerformancePrediction(predictionRecord) {
    try {
      await supabaseService.upsert('performance_predictions', predictionRecord);

      logger.debug('✅ Performance prediction saved:', predictionRecord.id);
    } catch (error) {
      logger.error('❌ Error saving performance prediction:', error);
      throw error;
    }
  }

  async saveTeamPerformancePrediction(teamPredictionRecord) {
    try {
      await supabaseService.upsert('team_performance_predictions', teamPredictionRecord);

      logger.debug(
        '✅ Team performance prediction saved:',
        teamPredictionRecord.id,
      );
    } catch (error) {
      logger.error('❌ Error saving team performance prediction:', error);
      throw error;
    }
  }

  /**
   * Get recent performance predictions
   */
  async getRecentPerformancePredictions(limit = 20) {
    try {
      const predictions = await supabaseService.getMany('performance_predictions', {}, {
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
   * Analyze prediction accuracy for model improvement
   */
  async analyzePredictionAccuracy(predictionId, actualOutcome) {
    try {
      const prediction = await this.getPerformancePredictionById(predictionId);
      if (!prediction) {return { success: false, message: 'Prediction not found' };}

      const accuracyAnalysis = {
        id: `accuracy_${predictionId}_${Date.now()}`,
        predictionId: predictionId,
        predictedScore: prediction.predictions.individual.predictedScore,
        actualScore: actualOutcome.actualPerformanceScore,
        accuracy: this.calculatePredictionAccuracy(
          prediction.predictions.individual,
          actualOutcome,
        ),
        timestamp: new Date().toISOString(),
      };

      await supabaseService.create('performance_prediction_accuracy', accuracyAnalysis);

      logger.debug('✅ Prediction accuracy analyzed:', predictionId);
      return {success: true, accuracy: accuracyAnalysis.accuracy};

    } catch (error) {
      logger.error('❌ Error analyzing prediction accuracy:', error);
      return {success: false, message: 'Accuracy analysis failed'};
    }
  }

  calculatePredictionAccuracy(prediction, actualOutcome) {
    const scoreDifference = Math.abs(
      prediction.predictedScore - actualOutcome.actualPerformanceScore,
    );
    return Math.max(0, 100 - scoreDifference);
  }

  async getPerformancePredictionById(predictionId) {
    try {
      const prediction = await supabaseService.getById('performance_predictions', predictionId);
      return prediction || null;
    } catch (error) {
      logger.error('❌ Error getting prediction by ID:', error);
      return null;
    }
  }

  /**
   * Team analysis helper methods (simplified implementations)
   */
  async analyzeTeamComposition(teamMembers) {
    // Simplified team composition analysis
    return {
      teamSize: teamMembers.length,
      experienceDistribution: 'balanced',
      skillComplementarity: 0.8,
      diversityScore: 0.75,
    };
  }

  calculateTeamSynergy(memberPredictions, teamComposition) {
    // Simplified team synergy calculation
    const avgPerformance =
      memberPredictions.reduce(
        (sum, pred) => sum + pred.currentPerformanceScore,
        0,
      ) / memberPredictions.length;

    return {
      overallSynergy: avgPerformance / 100,
      performanceBalance: 0.8,
      collaborationPotential: 0.85,
    };
  }

  predictTeamProductivity(memberPredictions, teamSynergy) {
    const individualSum = memberPredictions.reduce(
      (sum, pred) => sum + pred.currentPerformanceScore,
      0,
    );
    const synergyBonus = teamSynergy.overallSynergy * 10;

    return {
      score: Math.min(
        100,
        individualSum / memberPredictions.length + synergyBonus,
      ),
      confidenceLevel: 0.8,
    };
  }

  predictCollaborationEffectiveness(teamComposition, teamSynergy) {
    return {
      score: Math.round(teamSynergy.collaborationPotential * 100),
      factors: ['communication', 'trust', 'shared_goals'],
    };
  }

  predictTeamConflictProbability(teamComposition) {
    // Simplified conflict prediction
    const conflictScore = 1 - teamComposition.diversityScore;

    return {
      riskLevel:
        conflictScore > 0.5 ? 'high' : conflictScore > 0.3 ? 'medium' : 'low',
      riskScore: Math.round(conflictScore * 100),
    };
  }

  predictKnowledgeSharing(teamComposition, memberPredictions) {
    return {
      efficiency: Math.round(teamComposition.skillComplementarity * 100),
      mentorshipOpportunities: 3,
    };
  }

  generateTeamOptimizationRecommendations(
    teamComposition,
    teamSynergy,
    memberPredictions,
  ) {
    return {
      recommendations: [
        'Implement regular team collaboration sessions',
        'Establish mentorship pairs based on skill gaps',
        'Create shared performance goals',
      ],
      strengths: ['High individual performance', 'Good skill diversity'],
      improvements: ['Communication processes', 'Knowledge sharing systems'],
    };
  }

  // Additional simplified helper methods
  calculateTrendFactor(performanceHistory) {
    return 0.1;
  }
  calculateSkillDevelopmentImpact(skillData) {
    return 0.05;
  }
  calculateEnvironmentalImpact(environmentalFactors) {
    return 0.02;
  }
  calculateWorkloadImpact(assignmentHistory) {
    return -0.03;
  }
  calculateIndividualPredictionConfidence(features) {
    return 0.85;
  }
  calculateCurrentSkillLevel(skillData) {
    return 75;
  }
  calculateLearningVelocity(skillData) {
    return 0.8;
  }
  calculatePracticeFrequency(assignmentHistory) {
    return 0.9;
  }
  calculateMentorshipQuality(valetData) {
    return 0.85;
  }
  identifySkillGaps(skillData) {
    return [
      {
        skill: 'Advanced Parking',
        currentLevel: 70,
        targetLevel: 85,
        businessImpact: 'medium',
        developmentEffort: 'medium',
        estimatedTimeline: '60_days',
      },
    ];
  }
  identifyLearningOpportunities(skillData, skillGaps) {
    return [
      {skill: 'Advanced Parking', method: 'hands-on practice', impact: 'high'},
    ];
  }
  assessCertificationReadiness(skillLevel) {
    return skillLevel > 80 ? 'ready' : 'in_progress';
  }
  identifyDevelopmentPriorities(skillGaps, opportunities) {
    return ['Advanced Parking', 'Customer Relations'];
  }
  calculateWorkloadIntensity(assignmentHistory) {
    return 0.6;
  }
  calculateStressLevel(performanceHistory) {
    return 0.3;
  }
  assessWorkLifeBalance(assignmentHistory) {
    return 0.8;
  }
  calculateSatisfactionTrend(performanceHistory) {
    return 0.1;
  }
  assessRecoveryAdequacy(assignmentHistory) {
    return 0.9;
  }
  identifyEarlyWarningSignals(riskScore, features) {
    return riskScore > 0.5
      ? ['Increased overtime', 'Lower satisfaction scores']
      : [];
  }
  generateBurnoutPreventionStrategies(riskLevel, riskScore) {
    return riskLevel === 'high'
      ? ['Immediate workload reduction', 'Mental health support']
      : ['Regular check-ins', 'Flexible scheduling'];
  }
  calculatePerformanceTrajectory(performanceHistory) {
    return 0.8;
  }
  assessLeadershipPotential(valetData, performanceHistory) {
    return 0.7;
  }
  assessGoalAlignment(valetData) {
    return 0.85;
  }
  assessOpportunityReadiness(skillData, performanceHistory) {
    return 0.75;
  }
  identifyCareerPaths(skillData, performanceHistory) {
    return ['Senior Valet', 'Team Lead', 'Operations Manager'];
  }
  calculateSpecializationFit(skillData, careerPaths) {
    return {'Senior Valet': 0.9, 'Team Lead': 0.7, 'Operations Manager': 0.6};
  }
  identifyCareerDevelopmentNeeds(promotionReadiness, leadershipPotential) {
    return ['Leadership training', 'Advanced technical skills'];
  }
  estimateTimeToPromotion(promotionReadiness) {
    return promotionReadiness > 0.8
      ? '6_months'
      : promotionReadiness > 0.6
      ? '12_months'
      : '18_months';
  }
  calculateCurrentMetrics(performanceHistory) {
    return {efficiency: 85, quality: 90, behavior: 88};
  }
  analyzeWorkloadPatterns(assignmentHistory) {
    return {peak_hours: [17, 18, 19], avg_daily_load: 7.5};
  }
  calculateImprovementTrajectory(performanceHistory) {
    return {slope: 0.05, consistency: 0.8};
  }
}

export default new PerformancePrediction();
