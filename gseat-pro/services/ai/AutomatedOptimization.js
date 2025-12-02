// Migrated from Firebase to pure Supabase
/**
 * Automated Optimization Engine
 * Self-improving operational optimization using all AI services
 * Part of Voice Intelligence Command Center Phase 5
 */

import supabaseService from '../supabase/SupabaseService';
import UnifiedAuthService from '../UnifiedAuthService';
import BricksOSService from '../bricksOSService';
import {logVoiceIntent} from '../voice/voiceLoggerService';
import logger from '../../utils/logger/LoggerService.js';

// Import Phase 5 AI Services
import PredictiveAssignmentAI from './PredictiveAssignmentAI';
import ClientBehaviorAnalysis from './ClientBehaviorAnalysis';
import DynamicPricingIntelligence from './DynamicPricingIntelligence';
import PerformancePrediction from './PerformancePrediction';

// Import Phase 4 Intelligence Services
import EmergencyProtocolService from '../emergency/EmergencyProtocolService';
import AssignmentIntelligenceService from '../intelligence/AssignmentIntelligenceService';
import CoverageGapAnalysis from '../intelligence/CoverageGapAnalysis';

class AutomatedOptimization {
  constructor() {
    this.optimizationStrategies = {
      holistic_optimization: {
        name: 'Holistic Business Optimization',
        description: 'Complete optimization across all business dimensions',
        components: [
          'assignments',
          'pricing',
          'performance',
          'coverage',
          'client_satisfaction',
        ],
        frequency: 'daily',
        priority: 'high',
      },
      revenue_optimization: {
        name: 'Revenue Optimization',
        description:
          'Focus on maximizing revenue through pricing and utilization',
        components: ['pricing', 'assignments', 'client_behavior'],
        frequency: 'hourly',
        priority: 'high',
      },
      efficiency_optimization: {
        name: 'Operational Efficiency',
        description: 'Optimize for maximum operational efficiency',
        components: ['assignments', 'performance', 'coverage'],
        frequency: 'continuous',
        priority: 'medium',
      },
      quality_optimization: {
        name: 'Service Quality Enhancement',
        description:
          'Focus on improving service quality and client satisfaction',
        components: ['performance', 'client_behavior', 'assignments'],
        frequency: 'daily',
        priority: 'medium',
      },
      predictive_optimization: {
        name: 'Predictive Optimization',
        description: 'Proactive optimization based on predictions',
        components: ['predictions', 'coverage', 'pricing', 'performance'],
        frequency: 'continuous',
        priority: 'high',
      }
    };

    this.optimizationMetrics = {
      business_impact: {
        revenue_increase: {weight: 0.25, target: 0.15}, // 15% increase target
        cost_reduction: {weight: 0.2, target: 0.1}, // 10% reduction target
        client_satisfaction: {weight: 0.2, target: 0.9}, // 90% satisfaction target
        operational_efficiency: {weight: 0.2, target: 0.85}, // 85% efficiency target
        valet_performance: {weight: 0.15, target: 0.8}, // 80% performance target
      },
      optimization_quality: {
        prediction_accuracy: {weight: 0.3, target: 0.9},
        recommendation_effectiveness: {weight: 0.25, target: 0.85},
        automation_success_rate: {weight: 0.25, target: 0.95},
        system_reliability: {weight: 0.2, target: 0.99},
      },
    };

    this.automationRules = {
      auto_pricing_adjustment: {
        enabled: true,
        conditions: ['demand_surge > 1.5', 'confidence > 0.8'],
        max_adjustment: 0.25, // Max 25% price change
        approval_required: false,
      },
      auto_assignment_optimization: {
        enabled: true,
        conditions: ['conflict_detected', 'alternative_available'],
        max_changes: 5, // Max 5 assignment changes per hour
        approval_required: false,
      },
      auto_coverage_adjustment: {
        enabled: true,
        conditions: ['critical_gap_detected', 'available_valets > 0'],
        max_additional_valets: 3,
        approval_required: true,
      },
      auto_performance_intervention: {
        enabled: true,
        conditions: ['performance_decline > 0.15', 'burnout_risk > 0.7'],
        intervention_types: ['coaching', 'workload_reduction'],
        approval_required: true,
      }
    };

    this.optimizationEngine = {
      running: false,
      lastOptimization: null,
      optimizationHistory: new Map(),
      performanceMetrics: new Map(),
      automationQueue: new Map(),
    };
  }

  /**
   * Run comprehensive automated optimization
   */
  async runAutomatedOptimization(
    strategy = 'holistic_optimization',
    forceRun = false,
  ) {
    try {
      logger.debug('🚀 Running automated optimization:', {strategy, forceRun});

      if (this.optimizationEngine.running && !forceRun) {
        return {
          success: false,
          message: 'Optimization already running',
        };
      }

      const currentUser = UnifiedAuthService.getCurrentUser();
      const optimizationId = `optimization_${strategy}_${Date.now()}`;

      this.optimizationEngine.running = true;
      this.optimizationEngine.lastOptimization = new Date().toISOString();

      // Get current system state
      const systemState = await this.analyzeCurrentSystemState();

      // Run strategy-specific optimization
      const strategyConfig = this.optimizationStrategies[strategy];
      const optimizationResults = await this.executeOptimizationStrategy(
        strategyConfig,
        systemState,
        optimizationId,
      );

      // Apply automated improvements
      const automationResults = await this.applyAutomatedImprovements(
        optimizationResults,
        systemState,
      );

      // Calculate optimization impact
      const impactAssessment = this.calculateOptimizationImpact(
        systemState,
        optimizationResults,
        automationResults,
      );

      // Generate optimization insights
      const optimizationInsights = this.generateOptimizationInsights(
        optimizationResults,
        impactAssessment,
        systemState,
      );

      // Update system learning
      await this.updateSystemLearning(optimizationResults, impactAssessment);

      // Create optimization record
      const optimizationRecord = {
        id: optimizationId,
        strategy: strategy,
        strategyConfig: strategyConfig,
        systemState: systemState,
        optimizationResults: optimizationResults,
        automationResults: automationResults,
        impactAssessment: impactAssessment,
        insights: optimizationInsights,
        triggeredBy: currentUser?.firebaseUser?.uid || 'automated_system',
        triggeredByName: currentUser?.displayName || 'Automated System',
        timestamp: new Date().toISOString(),
        duration: this.calculateOptimizationDuration(),
        status: 'completed',
      };

      await this.saveOptimizationRecord(optimizationRecord);

      this.optimizationEngine.running = false;

      // Log the optimization
      await logVoiceIntent({
        transcription: `Automated optimization completed using ${strategy}`,
        parsedIntent: 'automated_optimization',
        fulfilled: true,
        confidence: impactAssessment.confidence,
        extractedEntities: {
          optimizationId,
          strategy,
          improvementsApplied: automationResults.improvementsApplied,
          impactScore: impactAssessment.overallImpact,
        }
      });

      return {
        success: true,
        optimizationId: optimizationId,
        message: `Automated optimization completed using ${strategy} strategy`,
        strategy: strategy,
        improvementsApplied: automationResults.improvementsApplied,
        impactScore: impactAssessment.overallImpact,
        keyInsights: optimizationInsights.keyInsights.slice(0, 3),
        automatedActions: automationResults.automatedActions.slice(0, 5),
        manualRecommendations: optimizationResults.manualRecommendations.slice(
          0,
          3,
        ),
        nextOptimization: this.calculateNextOptimizationTime(strategy),
        actions: [
          {
            type: 'automated_optimization',
            optimizationId: optimizationId,
            strategy: strategy,
            impact: impactAssessment.overallImpact,
          },
        ],

    } catch (error) {
      this.optimizationEngine.running = false;
      logger.error('❌ Automated optimization error:', error);
      return {
        success: false,
        message: 'Automated optimization failed',
        error: error.message,
      };
    }
  }

  /**
   * Analyze current system state
   */
  async analyzeCurrentSystemState() {
    logger.debug('📊 Analyzing current system state...');

    // Get current operational metrics
    const assignments = await this.getCurrentAssignments();
    const valetPerformance = await this.getSystemPerformanceMetrics();
    const clientSatisfaction = await this.getClientSatisfactionMetrics();
    const revenueMetrics = await this.getRevenueMetrics();
    const coverageStatus = await this.getCoverageStatus();
    const systemHealth = await this.getSystemHealthMetrics();

    // Calculate system efficiency
    const systemEfficiency = this.calculateSystemEfficiency(
      assignments,
      valetPerformance,
      coverageStatus,
    );

    // Identify current pain points
    const painPoints = this.identifySystemPainPoints(
      assignments,
      valetPerformance,
      clientSatisfaction,
      coverageStatus,
    );

    // Assess optimization opportunities
    const opportunities = this.assessOptimizationOpportunities(
      assignments,
      valetPerformance,
      revenueMetrics,
      clientSatisfaction,
    );

    return {
      timestamp: new Date().toISOString(),
      assignments: assignments,
      valetPerformance: valetPerformance,
      clientSatisfaction: clientSatisfaction,
      revenueMetrics: revenueMetrics,
      coverageStatus: coverageStatus,
      systemHealth: systemHealth,
      systemEfficiency: systemEfficiency,
      painPoints: painPoints,
      opportunities: opportunities,
      overallScore: this.calculateOverallSystemScore(
        systemEfficiency,
        painPoints,
        opportunities,
      ),
    };
  }

  /**
   * Execute optimization strategy
   */
  async executeOptimizationStrategy(
    strategyConfig,
    systemState,
    optimizationId,
  ) {
    logger.debug('⚙️ Executing optimization strategy:', strategyConfig.name);

    const optimizationResults = {
      assignments: null,
      pricing: null,
      performance: null,
      coverage: null,
      clientBehavior: null,
      predictions: null,
      automatedRecommendations: [],
      manualRecommendations: [],
      confidenceScores: {},
    };

    // Run component-specific optimizations based on strategy
    for (const component of strategyConfig.components) {
      switch (component) {
        case 'assignments':
          optimizationResults.assignments = await this.optimizeAssignments(
            systemState,
          );
          break;
        case 'pricing':
          optimizationResults.pricing = await this.optimizePricing(systemState);
          break;
        case 'performance':
          optimizationResults.performance = await this.optimizePerformance(
            systemState,
          );
          break;
        case 'coverage':
          optimizationResults.coverage = await this.optimizeCoverage(
            systemState,
          );
          break;
        case 'client_behavior':
          optimizationResults.clientBehavior =
            await this.optimizeClientExperience(systemState);
          break;
        case 'predictions':
          optimizationResults.predictions =
            await this.generatePredictiveOptimizations(systemState);
          break;
      }
    }

    // Consolidate recommendations
    this.consolidateRecommendations(optimizationResults, strategyConfig);

    return optimizationResults;
  }

  /**
   * Optimize assignments using AI
   */
  async optimizeAssignments(systemState) {
    try {
      const optimizations = [];

      // Check for assignment conflicts
      const currentAssignments = systemState.assignments.active || [];

      for (const assignment of currentAssignments) {
        const conflictAnalysis =
          await AssignmentIntelligenceService.analyzeAssignmentRequest({
            valetId: assignment.valetId,
            clientId: assignment.clientId,
            startTime: assignment.startTime,
            endTime: assignment.endTime,
            location: assignment.location,
          });

        if (conflictAnalysis.success && conflictAnalysis.conflicts.length > 0) {
          // Generate AI-powered optimal assignment
          const optimalAssignment =
            await PredictiveAssignmentAI.predictOptimalAssignment({
              clientId: assignment.clientId,
              startTime: assignment.startTime,
              endTime: assignment.endTime,
              location: assignment.location,
              serviceType: assignment.serviceType,
            });

          if (optimalAssignment.success) {
            optimizations.push({
              type: 'assignment_optimization',
              originalAssignment: assignment,
              conflicts: conflictAnalysis.conflicts,
              recommendedAssignment: optimalAssignment.topRecommendation,
              confidence: optimalAssignment.confidence,
              expectedImprovement: this.calculateAssignmentImprovement(
                assignment,
                optimalAssignment.topRecommendation,
              ),
            });
          }
        }
      }

      return {
        optimizations: optimizations,
        totalConflictsFound: optimizations.length,
        automationRecommendations: optimizations.filter(
          opt => opt.confidence > 0.8,
        ),
        manualReviewRequired: optimizations.filter(
          opt => opt.confidence <= 0.8,
        ),

    } catch (error) {
      logger.error('❌ Assignment optimization error:', error);
      return {optimizations: [], error: error.message};
    }
  }

  /**
   * Optimize pricing using dynamic intelligence
   */
  async optimizePricing(systemState) {
    try {
      const pricingOptimizations = [];

      // Get active service requests
      const serviceRequests = systemState.assignments.pending || [];

      for (const request of serviceRequests) {
        const pricingAnalysis =
          await DynamicPricingIntelligence.calculateDynamicPricing({
            serviceType: request.serviceType,
            clientId: request.clientId,
            location: request.location,
            timeSlot: request.startTime,
          });

        if (pricingAnalysis.success) {
          const currentPrice = request.price || 50; // Default price
          const optimizedPrice = pricingAnalysis.optimizedPrice;
          const priceChange = optimizedPrice - currentPrice;

          if (Math.abs(priceChange) > 2) {
            // Only suggest changes > $2
            pricingOptimizations.push({
              type: 'pricing_optimization',
              serviceRequest: request,
              currentPrice: currentPrice,
              optimizedPrice: optimizedPrice,
              priceChange: priceChange,
              priceChangePercentage: pricingAnalysis.priceChange,
              confidence: pricingAnalysis.confidence,
              reasoning: pricingAnalysis.keyFactors,
            });
          }
        }
      }

      return {
        optimizations: pricingOptimizations,
        totalPriceAdjustments: pricingOptimizations.length,
        revenueImpact: this.calculateRevenueImpact(pricingOptimizations),
        automationRecommendations: pricingOptimizations.filter(
          opt =>
            opt.confidence > 0.8 && Math.abs(opt.priceChangePercentage) <= 15,
        ),
      };
    } catch (error) {
      logger.error('❌ Pricing optimization error:', error);
      return {optimizations: [], error: error.message};
    }
  }

  /**
   * Optimize performance using predictions
   */
  async optimizePerformance(systemState) {
    try {
      const performanceOptimizations = [];

      // Get active valets
      const activeValets = systemState.valetPerformance.valets || [];

      for (const valet of activeValets) {
        const performancePrediction =
          await PerformancePrediction.predictValetPerformance(
            valet.id,
            '30_days',
          );

        if (performancePrediction.success) {
          // Check for performance issues or opportunities
          if (
            performancePrediction.burnoutRisk === 'high' ||
            performancePrediction.performanceTrend === 'declining'

            performanceOptimizations.push({
              type: 'performance_intervention',
              valet: valet,
              currentScore: performancePrediction.currentPerformanceScore,
              predictedScore: performancePrediction.predictedPerformanceScore,
              burnoutRisk: performancePrediction.burnoutRisk,
              recommendations: performancePrediction.keyRecommendations,
              urgency:
                performancePrediction.burnoutRisk === 'high'
                  ? 'immediate'
                  : 'moderate',
            });
          } else if (performancePrediction.currentPerformanceScore > 85) {
            // High performers - advancement opportunities
            performanceOptimizations.push({
              type: 'advancement_opportunity',
              valet: valet,
              currentScore: performancePrediction.currentPerformanceScore,
              opportunities: performancePrediction.topSkillOpportunities,
              recommendations: [
                'Consider for leadership role',
                'Advanced training opportunities',
              ],
            });
          }
        }
      }

      return {
        optimizations: performanceOptimizations,
        interventionsRequired: performanceOptimizations.filter(
          opt => opt.type === 'performance_intervention',
        ).length,
        advancementOpportunities: performanceOptimizations.filter(
          opt => opt.type === 'advancement_opportunity',
        ).length,
        automationRecommendations: performanceOptimizations.filter(
          opt => opt.urgency === 'immediate',
        ),

    } catch (error) {
      logger.error('❌ Performance optimization error:', error);
      return {optimizations: [], error: error.message};
    }
  }

  /**
   * Optimize coverage using gap analysis
   */
  async optimizeCoverage(systemState) {
    try {
      const coverageAnalysis = await CoverageGapAnalysis.analyzeCoverageGaps(
        'real_time',

      if (coverageAnalysis.success) {
        const optimizations = [];

        // Process critical gaps
        const criticalGaps = coverageAnalysis.gaps.filter(
          gap => gap.severity === 'critical',

        criticalGaps.forEach(gap => {
          optimizations.push({
            type: 'critical_coverage_gap',
            gap: gap,
            suggestions: coverageAnalysis.suggestions.filter(
              s => s.type === 'emergency_staffing',
            ),
            automationPossible: gap.type === 'hourly_coverage', // Can auto-adjust hourly coverage
            manualReviewRequired: gap.type === 'overall_coverage', // Overall coverage needs manual review
          });
        });

        return {
          optimizations: optimizations,
          totalGaps: coverageAnalysis.gaps.length,
          criticalGaps: criticalGaps.length,
          riskScore: coverageAnalysis.riskAssessment.riskScore,
          automationRecommendations: optimizations.filter(
            opt => opt.automationPossible,
          ),
        };

      return {optimizations: [], totalGaps: 0};

    } catch (error) {
      logger.error('❌ Coverage optimization error:', error);
      return {optimizations: [], error: error.message};
    }
  }

  /**
   * Optimize client experience using behavior analysis
   */
  async optimizeClientExperience(systemState) {
    try {
      const clientOptimizations = [];

      // Get recent client interactions
      const recentClients =
        systemState.clientSatisfaction.recentInteractions || [];

      for (const client of recentClients.slice(0, 5)) {
        // Analyze top 5 recent clients
        const behaviorAnalysis =
          await ClientBehaviorAnalysis.analyzeClientBehavior(client.id);

        if (behaviorAnalysis.success) {
          // Check for at-risk clients
          if (
            behaviorAnalysis.riskLevel === 'high' ||
            behaviorAnalysis.segment === 'at_risk_churners'
          ) {
            clientOptimizations.push({
              type: 'client_retention',
              client: client,
              riskLevel: behaviorAnalysis.riskLevel,
              segment: behaviorAnalysis.segment,
              recommendations: behaviorAnalysis.recommendations,
              urgency: 'high',
            });
          }

          // Check for upsell opportunities
          if (
            behaviorAnalysis.opportunities &&
            behaviorAnalysis.opportunities.length > 0
          ) {
            behaviorAnalysis.opportunities.forEach(opportunity => {
              if (
                opportunity.type === 'upsell' &&
                opportunity.probability > 0.7
              ) {
                clientOptimizations.push({
                  type: 'upsell_opportunity',
                  client: client,
                  opportunity: opportunity,
                  recommendations: [
                    'Offer premium services',
                    'Personalized service package',
                  ],
                });
              }
            });
          }
        }
      }

      return {
        optimizations: clientOptimizations,
        retentionRequired: clientOptimizations.filter(
          opt => opt.type === 'client_retention',
        ).length,
        upsellOpportunities: clientOptimizations.filter(
          opt => opt.type === 'upsell_opportunity',
        ).length,
        automationRecommendations: clientOptimizations.filter(
          opt => opt.urgency === 'high',
        ),

    } catch (error) {
      logger.error('❌ Client experience optimization error:', error);
      return {optimizations: [], error: error.message};
    }
  }

  /**
   * Generate predictive optimizations
   */
  async generatePredictiveOptimizations(systemState) {
    try {
      const predictiveOptimizations = [];

      // Predict demand patterns for tomorrow
      const demandPrediction =
        await PredictiveAssignmentAI.predictDemandPatterns('next_24_hours');

      if (demandPrediction.success) {
        // Identify peak periods requiring optimization
        const peakPeriods = demandPrediction.peakPeriods || [];

        peakPeriods.forEach(period => {
          predictiveOptimizations.push({
            type: 'demand_prediction',
            period: period,
            expectedDemand: period.predictedDemand,
            currentCapacity: systemState.coverageStatus.capacity,
            capacityGap:
              period.predictedDemand - systemState.coverageStatus.capacity,
            recommendations:
              period.predictedDemand > systemState.coverageStatus.capacity
                ? ['Increase staffing', 'Implement surge pricing']
                : ['Optimize efficiency', 'Consider promotional pricing'],
          });
        });
      }

      return {
        optimizations: predictiveOptimizations,
        demandForecast: demandPrediction.forecast || [],
        capacityAdjustmentsNeeded: predictiveOptimizations.filter(
          opt => opt.capacityGap > 0,
        ).length,
        automationRecommendations: predictiveOptimizations.filter(
          opt => Math.abs(opt.capacityGap) <= 2,
        ),

    } catch (error) {
      logger.error('❌ Predictive optimization error:', error);
      return {optimizations: [], error: error.message};
    }
  }

  /**
   * Apply automated improvements based on optimization results
   */
  async applyAutomatedImprovements(optimizationResults, systemState) {
    logger.debug('🤖 Applying automated improvements...');

    const automationResults = {
      improvementsApplied: 0,
      automatedActions: [],
      manualReviewRequired: [],
      errors: [],
    };

    // Apply assignment optimizations
    if (optimizationResults.assignments?.automationRecommendations) {
      for (const recommendation of optimizationResults.assignments
        .automationRecommendations) {
        if (this.automationRules.auto_assignment_optimization.enabled) {
          try {
            await this.applyAssignmentOptimization(recommendation);
            automationResults.automatedActions.push({
              type: 'assignment_updated',
              recommendation: recommendation,
              timestamp: new Date().toISOString(),
            });
            automationResults.improvementsApplied++;
          } catch (error) {
            automationResults.errors.push({
              type: 'assignment_optimization_error',
              error: error.message,
            });
          }
        }
      }
    }

    // Apply pricing optimizations
    if (optimizationResults.pricing?.automationRecommendations) {
      for (const recommendation of optimizationResults.pricing
        .automationRecommendations) {
        if (
          this.automationRules.auto_pricing_adjustment.enabled &&
          Math.abs(recommendation.priceChangePercentage) <=
            this.automationRules.auto_pricing_adjustment.max_adjustment * 100
        ) {
          try {
            await this.applyPricingOptimization(recommendation);
            automationResults.automatedActions.push({
              type: 'price_updated',
              recommendation: recommendation,
              timestamp: new Date().toISOString(),
            });
            automationResults.improvementsApplied++;
          } catch (error) {
            automationResults.errors.push({
              type: 'pricing_optimization_error',
              error: error.message,
            });
          }
        }
      }
    }

    // Apply coverage optimizations
    if (optimizationResults.coverage?.automationRecommendations) {
      for (const recommendation of optimizationResults.coverage
        .automationRecommendations) {
        if (this.automationRules.auto_coverage_adjustment.enabled) {
          // Coverage adjustments typically require approval
          automationResults.manualReviewRequired.push({
            type: 'coverage_adjustment',
            recommendation: recommendation,
            reason: 'Requires management approval',
          });
        }
      }
    }

    // Apply performance interventions
    if (optimizationResults.performance?.automationRecommendations) {
      for (const recommendation of optimizationResults.performance
        .automationRecommendations) {
        if (this.automationRules.auto_performance_intervention.enabled) {
          // Performance interventions typically require approval
          automationResults.manualReviewRequired.push({
            type: 'performance_intervention',
            recommendation: recommendation,
            reason: 'Requires HR/Management approval',
          });
        }
      }
    }

    return automationResults;
  }

  /**
   * Calculate optimization impact
   */
  calculateOptimizationImpact(
    systemState,
    optimizationResults,
    automationResults,
  ) {
    let totalImpact = 0;
    let confidence = 0.7;

    const impactAreas = {
      revenue: 0,
      efficiency: 0,
      satisfaction: 0,
      cost_reduction: 0,
    };

    // Calculate revenue impact from pricing optimizations
    if (optimizationResults.pricing?.revenueImpact) {
      impactAreas.revenue = optimizationResults.pricing.revenueImpact;
      totalImpact += impactAreas.revenue * 0.3; // 30% weight
    }

    // Calculate efficiency impact from assignment optimizations
    if (optimizationResults.assignments?.optimizations) {
      const efficiencyGain =
        optimizationResults.assignments.optimizations.length * 0.05; // 5% per optimization
      impactAreas.efficiency = efficiencyGain;
      totalImpact += efficiencyGain * 0.25; // 25% weight
    }

    // Calculate satisfaction impact from client optimizations
    if (optimizationResults.clientBehavior?.optimizations) {
      const satisfactionGain =
        optimizationResults.clientBehavior.optimizations.length * 0.03; // 3% per optimization
      impactAreas.satisfaction = satisfactionGain;
      totalImpact += satisfactionGain * 0.25; // 25% weight
    }

    // Calculate cost reduction from coverage optimizations
    if (optimizationResults.coverage?.optimizations) {
      const costReduction =
        optimizationResults.coverage.optimizations.length * 0.02; // 2% per optimization
      impactAreas.cost_reduction = costReduction;
      totalImpact += costReduction * 0.2; // 20% weight
    }

    // Adjust confidence based on automation success
    if (automationResults.improvementsApplied > 0) {
      confidence += 0.1;
    }
    if (automationResults.errors.length > 0) {
      confidence -= 0.05 * automationResults.errors.length;
    }

    return {
      overallImpact: Math.max(0, Math.min(1, totalImpact)),
      impactAreas: impactAreas,
      confidence: Math.max(0.3, Math.min(0.95, confidence)),
      estimatedROI: this.calculateEstimatedROI(impactAreas),
      timeToRealization: this.estimateTimeToRealization(optimizationResults),
    };
  }

  /**
   * Generate optimization insights
   */
  generateOptimizationInsights(
    optimizationResults,
    impactAssessment,
    systemState,
  ) {
    const insights = [];

    // Revenue insights
    if (impactAssessment.impactAreas.revenue > 0.05) {
      insights.push({
        type: 'revenue_opportunity',
        message: `Pricing optimizations could increase revenue by ${(
          impactAssessment.impactAreas.revenue * 100
        ).toFixed(1)}%`,
        confidence: 'high',
        impact: 'high',
      });
    }

    // Efficiency insights
    if (optimizationResults.assignments?.totalConflictsFound > 0) {
      insights.push({
        type: 'efficiency_improvement',
        message: `${optimizationResults.assignments.totalConflictsFound} assignment conflicts identified for optimization`,
        confidence: 'medium',
        impact: 'medium',
      });
    }

    // Performance insights
    if (optimizationResults.performance?.interventionsRequired > 0) {
      insights.push({
        type: 'performance_concern',
        message: `${optimizationResults.performance.interventionsRequired} valets require performance intervention`,
        confidence: 'high',
        impact: 'high',
        urgency: 'immediate',
      });
    }

    // Coverage insights
    if (optimizationResults.coverage?.criticalGaps > 0) {
      insights.push({
        type: 'coverage_risk',
        message: `${optimizationResults.coverage.criticalGaps} critical coverage gaps detected`,
        confidence: 'high',
        impact: 'critical',
        urgency: 'immediate',
      });
    }

    return {
      keyInsights: insights,
      overallScore: impactAssessment.overallImpact,
      confidence: impactAssessment.confidence,
      recommendations: this.generateActionableRecommendations(
        insights,
        optimizationResults,
      ),
    };
  }

  /**
   * Helper methods for optimization applications
   */
  async applyAssignmentOptimization(recommendation) {
    // Simulate assignment optimization application
    logger.debug('📋 Applying assignment optimization:', recommendation.type);

    // In production, this would update the actual assignment
    const optimizationRecord = {
      id: `assignment_opt_${Date.now()}`,
      type: recommendation.type,
      originalAssignment: recommendation.originalAssignment,
      optimizedAssignment: recommendation.recommendedAssignment,
      appliedAt: new Date().toISOString(),
      confidence: recommendation.confidence,
    };

    await supabaseService.create('assignment_optimizations', optimizationRecord);
  }

  async applyPricingOptimization(recommendation) {
    // Simulate pricing optimization application
    logger.debug('💰 Applying pricing optimization:', recommendation.type);

    // In production, this would update the actual pricing
    const pricingRecord = {
      id: `pricing_opt_${Date.now()}`,
      type: recommendation.type,
      serviceRequest: recommendation.serviceRequest,
      oldPrice: recommendation.currentPrice,
      newPrice: recommendation.optimizedPrice,
      appliedAt: new Date().toISOString(),
      confidence: recommendation.confidence,
    };

    await supabaseService.create('pricing_optimizations', pricingRecord);
  }

  /**
   * System state analysis helper methods
   */
  async getCurrentAssignments() {
    // Mock current assignments data
    return {
      active: [
        {
          id: '1',
          valetId: 'valet_001',
          clientId: 'client_001',
          startTime: '2025-01-11T18:00:00Z',
          endTime: '2025-01-11T23:00:00Z',
        },
        {
          id: '2',
          valetId: 'valet_002',
          clientId: 'client_002',
          startTime: '2025-01-11T19:00:00Z',
          endTime: '2025-01-12T01:00:00Z',
        },
      ],
      pending: [
        {
          id: '3',
          clientId: 'client_003',
          startTime: '2025-01-12T12:00:00Z',
          serviceType: 'standard',
          price: 50,
        },
      ],
      total: 3,
    };
  }

  async getSystemPerformanceMetrics() {
    return {
      averageScore: 82,
      valets: [
        {id: 'valet_001', score: 85, trend: 'stable'},
        {id: 'valet_002', score: 78, trend: 'declining'},
      ],
      efficiency: 0.87,
    };
  }

  async getClientSatisfactionMetrics() {
    return {
      averageRating: 4.3,
      totalRatings: 150,
      recentInteractions: [
        {id: 'client_001', lastRating: 4.5, trend: 'stable'},
        {id: 'client_002', lastRating: 3.8, trend: 'declining'},
      ],
    };
  }

  async getRevenueMetrics() {
    return {
      dailyRevenue: 2500,
      monthlyRevenue: 45000,
      averageTransaction: 65,
      revenueGrowth: 0.08,
    };
  }

  async getCoverageStatus() {
    return {
      capacity: 15,
      utilization: 0.82,
      gaps: 2,
      efficiency: 0.89,
    };
  }

  async getSystemHealthMetrics() {
    return {
      uptime: 0.998,
      responseTime: 120, // ms
      errorRate: 0.001,
      performance: 0.95,
    };
  }

  /**
   * Calculation helper methods
   */
  calculateSystemEfficiency(assignments, performance, coverage) {
    const assignmentEfficiency =
      assignments.active.length / Math.max(assignments.total, 1);
    const performanceEfficiency = performance.efficiency || 0.8;
    const coverageEfficiency = coverage.efficiency || 0.8;

    return (
      (assignmentEfficiency + performanceEfficiency + coverageEfficiency) / 3
    );
  }

  identifySystemPainPoints(assignments, performance, satisfaction, coverage) {
    const painPoints = [];

    if (performance.averageScore < 80) {
      painPoints.push({
        type: 'performance',
        severity: 'high',
        message: 'Low average performance score',
      });

    if (satisfaction.averageRating < 4.0) {
      painPoints.push({
        type: 'satisfaction',
        severity: 'high',
        message: 'Low client satisfaction',
      });

    if (coverage.gaps > 3) {
      painPoints.push({
        type: 'coverage',
        severity: 'medium',
        message: 'Multiple coverage gaps',
      });
    }

    return painPoints;
  }

  assessOptimizationOpportunities(
    assignments,
    performance,
    revenue,
    satisfaction,
  ) {
    const opportunities = [];

    if (revenue.revenueGrowth < 0.05) {
      opportunities.push({
        type: 'revenue',
        potential: 'high',
        description: 'Revenue growth below 5%',
      });
    }

    if (performance.efficiency < 0.9) {
      opportunities.push({
        type: 'efficiency',
        potential: 'medium',
        description: 'Performance efficiency can be improved',
      });
    }

    return opportunities;
  }

  calculateOverallSystemScore(efficiency, painPoints, opportunities) {
    let score = efficiency * 100;

    // Deduct for pain points
    painPoints.forEach(point => {
      score -= point.severity === 'high' ? 15 : 10;
    });

    // Add for opportunities (potential to improve)
    opportunities.forEach(opp => {
      score += opp.potential === 'high' ? 5 : 3;
    });

    return Math.max(0, Math.min(100, score));
  }

  calculateAssignmentImprovement(original, optimized) {
    // Simplified improvement calculation
    return {
      satisfactionImprovement: 0.1,
      efficiencyImprovement: 0.05,
      conflictReduction: 1,
    };
  }

  calculateRevenueImpact(pricingOptimizations) {
    return (
      pricingOptimizations.reduce((sum, opt) => sum + opt.priceChange, 0) / 1000
    ); // Convert to percentage
  }

  calculateEstimatedROI(impactAreas) {
    const totalBenefit =
      (impactAreas.revenue + impactAreas.cost_reduction) * 100000; // Assume $100k base
    const implementationCost = 5000; // Assume $5k implementation cost

    return (totalBenefit - implementationCost) / implementationCost;
  }

  estimateTimeToRealization(optimizationResults) {
    // Estimate based on automation vs manual changes
    let totalChanges = 0;
    let automatedChanges = 0;

    Object.values(optimizationResults).forEach(result => {
      if (result?.automationRecommendations) {
        automatedChanges += result.automationRecommendations.length;
      }
      if (result?.optimizations) {
        totalChanges += result.optimizations.length;
      }
    });

    const automationRatio =
      totalChanges > 0 ? automatedChanges / totalChanges : 0;

    if (automationRatio > 0.8) {return '1-2 days';}
    else if (automationRatio > 0.5) {return '3-5 days';}
    else {return '1-2 weeks';}
  }

  generateActionableRecommendations(insights, optimizationResults) {
    const recommendations = [];

    insights.forEach(insight => {
      switch (insight.type) {
        case 'revenue_opportunity':
          recommendations.push(
            'Implement dynamic pricing adjustments immediately',
          );
          break;
        case 'efficiency_improvement':
          recommendations.push('Review and optimize assignment algorithms');
          break;
        case 'performance_concern':
          recommendations.push('Schedule performance review meetings');
          break;
        case 'coverage_risk':
          recommendations.push('Implement emergency staffing protocols');
          break;
      }
    });

    return recommendations;
  }

  calculateNextOptimizationTime(strategy) {
    const strategyConfig = this.optimizationStrategies[strategy];
    const now = new Date();

    switch (strategyConfig.frequency) {
      case 'continuous':
        return new Date(now.getTime() + 15 * 60 * 1000).toISOString(); // 15 minutes
      case 'hourly':
        return new Date(now.getTime() + 60 * 60 * 1000).toISOString(); // 1 hour
      case 'daily':
        return new Date(now.getTime() + 24 * 60 * 60 * 1000).toISOString(); // 1 day
      default:
        return new Date(now.getTime() + 4 * 60 * 60 * 1000).toISOString(); // 4 hours
    }
  }

  calculateOptimizationDuration() {
    // Simulate optimization duration
    return Math.round(Math.random() * 300 + 60); // 60-360 seconds
  }

  consolidateRecommendations(optimizationResults, strategyConfig) {
    // Consolidate all automated and manual recommendations
    Object.values(optimizationResults).forEach(result => {
      if (result?.automationRecommendations) {
        optimizationResults.automatedRecommendations.push(
          ...result.automationRecommendations,
        );
      }
      if (result?.manualReviewRequired) {
        optimizationResults.manualRecommendations.push(
          ...result.manualReviewRequired,
        );
      }
    });
  }

  /**
   * System learning and improvement
   */
  async updateSystemLearning(optimizationResults, impactAssessment) {
    // Update machine learning models based on optimization results
    const learningRecord = {
      id: `learning_${Date.now()}`,
      timestamp: new Date().toISOString(),
      optimizationStrategy: optimizationResults.strategy,
      impactAchieved: impactAssessment.overallImpact,
      confidence: impactAssessment.confidence,
      successfulAutomations:
        optimizationResults.automatedRecommendations?.length || 0,
      manualInterventions:
        optimizationResults.manualRecommendations?.length || 0,
    };

    await supabaseService.create('optimization_learning', learningRecord);

    logger.debug('🧠 System learning updated with optimization results');
  }

  /**
   * Data persistence
   */
  async saveOptimizationRecord(optimizationRecord) {
    try {
      await supabaseService.upsert('automated_optimizations', optimizationRecord);

      logger.debug('✅ Optimization record saved:', optimizationRecord.id);
    } catch (error) {
      logger.error('❌ Error saving optimization record:', error);
      throw error;
    }
  }

  /**
   * Get recent optimization history
   */
  async getOptimizationHistory(limit = 20) {
    try {
      const optimizations = await supabaseService.getMany('automated_optimizations', {}, {
        orderBy: { column: 'timestamp', ascending: false },
        limit: limit
      });

      return optimizations || [];
    } catch (error) {
      logger.error('❌ Error getting optimization history:', error);
      return [];
    }
  }

  /**
   * Get optimization performance analytics
   */
  async getOptimizationAnalytics(timeframe = 'last_7_days') {
    try {
      const now = new Date();
      let startTime;

      switch (timeframe) {
        case 'last_24_hours':
          startTime = new Date(now.getTime() - 24 * 60 * 60 * 1000);
          break;
        case 'last_7_days':
          startTime = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
          break;
        case 'last_30_days':
          startTime = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
          break;
        default:
          startTime = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
      }

      // Use custom filter for timestamp comparison
      const allOptimizations = await supabaseService.getMany('automated_optimizations', {}, {
        orderBy: { column: 'timestamp', ascending: false }
      });

      const optimizations = (allOptimizations || []).filter(opt =>
        new Date(opt.timestamp) >= startTime
      );

      const analytics = {
        totalOptimizations: optimizations.length,
        averageImpact: this.calculateAverageImpact(optimizations),
        automationRate: this.calculateAutomationRate(optimizations),
        strategyEffectiveness: this.analyzeStrategyEffectiveness(optimizations),
        performanceTrends: this.analyzePerformanceTrends(optimizations),
      };

      return {
        success: true,
        timeframe: timeframe,
        analytics: analytics,
      };

    } catch (error) {
      logger.error('❌ Error getting optimization analytics:', error);
      return {
        success: false,
        message: 'Optimization analytics failed',
        error: error.message,
      };
    }
  }

  calculateAverageImpact(optimizations) {
    if (optimizations.length === 0) {return 0;}

    const totalImpact = optimizations.reduce(
      (sum, opt) => sum + (opt.impactAssessment?.overallImpact || 0),
      0,

    return totalImpact / optimizations.length;
  }

  calculateAutomationRate(optimizations) {
    if (optimizations.length === 0) {return 0;}

    const totalAutomations = optimizations.reduce(
      (sum, opt) => sum + (opt.automationResults?.improvementsApplied || 0),
      0,

    const totalRecommendations = optimizations.reduce(
      (sum, opt) =>
        sum + (opt.optimizationResults?.automatedRecommendations?.length || 0),
      0,

    return totalRecommendations > 0
      ? totalAutomations / totalRecommendations
      : 0;
  }

  analyzeStrategyEffectiveness(optimizations) {
    const strategyResults = {};

    optimizations.forEach(opt => {
      const strategy = opt.strategy;
      if (!strategyResults[strategy]) {
        strategyResults[strategy] = {count: 0, totalImpact: 0};
      }

      strategyResults[strategy].count++;
      strategyResults[strategy].totalImpact +=
        opt.impactAssessment?.overallImpact || 0;
    });

    // Calculate average impact per strategy
    Object.keys(strategyResults).forEach(strategy => {
      const data = strategyResults[strategy];
      data.averageImpact = data.totalImpact / data.count;
    });

    return strategyResults;
  }

  analyzePerformanceTrends(optimizations) {
    // Simplified trend analysis
    const recent = optimizations.slice(-5);
    const earlier = optimizations.slice(0, 5);

    const recentAvg =
      recent.reduce(
        (sum, opt) => sum + (opt.impactAssessment?.overallImpact || 0),
        0,
      ) / Math.max(recent.length, 1);

    const earlierAvg =
      earlier.reduce(
        (sum, opt) => sum + (opt.impactAssessment?.overallImpact || 0),
        0,
      ) / Math.max(earlier.length, 1);

    return {
      trend: recentAvg > earlierAvg ? 'improving' : 'stable',
      recentAverage: recentAvg,
      changePercent:
        earlierAvg > 0 ? ((recentAvg - earlierAvg) / earlierAvg) * 100 : 0,
    };
  }
}

export default new AutomatedOptimization();
