// Migrated from Firebase to pure Supabase
/**
 * Coverage Gap Analysis Service
 * Detects understaffing situations and provides optimization suggestions
 * Part of Voice Intelligence Command Center Phase 4
 */

import supabaseService from '../supabase/SupabaseService';
import UnifiedAuthService from '../UnifiedAuthService';
import BricksOSService from '../bricksOSService';
import {logVoiceIntent} from '../voice/voiceLoggerService';
import logger from '../../utils/logger/LoggerService.js';

class CoverageGapAnalysis {
  constructor() {
    this.analysisTypes = {
      real_time: {
        name: 'Real-time Coverage Analysis',
        timeframe: 'current',
        updateFrequency: 300000, // 5 minutes
        criticalThreshold: 0.7,
        warningThreshold: 0.85,
      },
      daily_forecast: {
        name: 'Daily Coverage Forecast',
        timeframe: 'next_24_hours',
        updateFrequency: 3600000, // 1 hour
        criticalThreshold: 0.75,
        warningThreshold: 0.9,
      },
      weekly_projection: {
        name: 'Weekly Coverage Projection',
        timeframe: 'next_7_days',
        updateFrequency: 21600000, // 6 hours
        criticalThreshold: 0.8,
        warningThreshold: 0.95,
      },
      event_based: {
        name: 'Event-based Coverage Analysis',
        timeframe: 'event_specific',
        updateFrequency: 1800000, // 30 minutes
        criticalThreshold: 0.6,
        warningThreshold: 0.8,
      }
    };

    this.gapSeverity = {
      critical: {
        threshold: 0.6,
        color: '#FF3333',
        urgency: 'immediate',
        actionRequired: 'emergency_staffing',
      },
      high: {
        threshold: 0.75,
        color: '#FF6633',
        urgency: 'urgent',
        actionRequired: 'additional_staffing',
      },
      medium: {
        threshold: 0.85,
        color: '#FFAA33',
        urgency: 'moderate',
        actionRequired: 'schedule_adjustment',
      },
      low: {
        threshold: 0.95,
        color: '#FFD700',
        urgency: 'advisory',
        actionRequired: 'monitoring',
      }
    };

    this.analysisCache = new Map();
    this.gapHistory = new Map();
    this.activeAlerts = new Map();
  }

  /**
   * Analyze coverage gaps for a specific timeframe
   */
  async analyzeCoverageGaps(analysisType = 'real_time', location = null) {
    try {
      logger.debug('📊 Analyzing coverage gaps:', {analysisType, location});

      const currentUser = UnifiedAuthService.getCurrentUser();
      const analysisId = `coverage_${analysisType}_${Date.now()}`;

      // Get current assignments and availability
      const assignments = await this.getAssignments(analysisType, location);
      const availableValets = await this.getAvailableValets(location);
      const demandForecast = await this.getDemandForecast(
        analysisType,
        location,

      // Calculate coverage metrics
      const coverageMetrics = this.calculateCoverageMetrics(
        assignments,
        availableValets,
        demandForecast,
      );

      // Identify gaps
      const gaps = this.identifyGaps(coverageMetrics, analysisType);

      // Generate suggestions
      const suggestions = this.generateGapSuggestions(
        gaps,
        availableValets,
        demandForecast,

      // Calculate risk assessment
      const riskAssessment = this.calculateRiskAssessment(
        gaps,
        coverageMetrics,

      // Create analysis record
      const analysisRecord = {
        id: analysisId,
        type: analysisType,
        location: location,
        timestamp: new Date().toISOString(),
        coverageMetrics: coverageMetrics,
        gaps: gaps,
        suggestions: suggestions,
        riskAssessment: riskAssessment,
        analyzedBy: currentUser?.firebaseUser?.uid || 'system',
        analyzedByName: currentUser?.displayName || 'System',
        status: 'completed',
      };

      // Save analysis
      await this.saveAnalysis(analysisRecord);

      // Check for critical gaps and create alerts
      const criticalGaps = gaps.filter(gap => gap.severity === 'critical');
      if (criticalGaps.length > 0) {
        await this.createCriticalGapAlerts(criticalGaps, analysisRecord);
      }

      // Log the analysis
      await logVoiceIntent({
        transcription: `Coverage gap analysis for ${analysisType}`,
        parsedIntent: 'coverage_gap_analysis',
        fulfilled: true,
        confidence: 0.95,
        extractedEntities: {
          analysisType,
          location,
          gapsFound: gaps.length,
          criticalGaps: criticalGaps.length,
        }
      });

      return {
        success: true,
        analysisId: analysisId,
        message: `Coverage gap analysis complete - ${gaps.length} gaps identified`,
        coverageMetrics: coverageMetrics,
        gaps: gaps,
        suggestions: suggestions,
        riskAssessment: riskAssessment,
        criticalGaps: criticalGaps.length,
        actions: [
          {
            type: 'coverage_gap_analysis',
            analysisId: analysisId,
            gapsFound: gaps.length,
            criticalGaps: criticalGaps.length,
          },
        ],

    } catch (error) {
      logger.error('❌ Coverage gap analysis error:', error);
      return {
        success: false,
        message: 'Coverage gap analysis failed',
        error: error.message,
      };
    }
  }

  /**
   * Calculate coverage metrics
   */
  calculateCoverageMetrics(assignments, availableValets, demandForecast) {
    const metrics = {
      totalDemand: 0,
      totalSupply: 0,
      coverageRatio: 0,
      hourlyBreakdown: [],
      locationBreakdown: {},
      skillGaps: [],
      utilizationRate: 0,
    };

    // Calculate total demand from forecast
    metrics.totalDemand = demandForecast.reduce(
      (sum, period) => sum + period.demand,
      0,

    // Calculate total supply from assignments and available valets
    metrics.totalSupply = assignments.length + availableValets.length;

    // Calculate coverage ratio
    metrics.coverageRatio =
      metrics.totalSupply > 0
        ? Math.min(1, metrics.totalSupply / metrics.totalDemand)
        : 0;

    // Hourly breakdown
    const hourlyDemand = {};
    const hourlySupply = {};

    demandForecast.forEach(period => {
      const hour = new Date(period.timestamp).getHours();
      hourlyDemand[hour] = (hourlyDemand[hour] || 0) + period.demand;
    });

    assignments.forEach(assignment => {
      const startHour = new Date(assignment.startTime).getHours();
      const endHour = new Date(assignment.endTime).getHours();

      for (let hour = startHour; hour <= endHour; hour++) {
        hourlySupply[hour] = (hourlySupply[hour] || 0) + 1;
      }
    });

    // Create hourly breakdown
    for (let hour = 0; hour < 24; hour++) {
      const demand = hourlyDemand[hour] || 0;
      const supply = hourlySupply[hour] || 0;

      metrics.hourlyBreakdown.push({
        hour: hour,
        demand: demand,
        supply: supply,
        coverage: demand > 0 ? Math.min(1, supply / demand) : 1,
        gap: Math.max(0, demand - supply),
      });
    }

    // Location breakdown
    const locationDemand = {};
    const locationSupply = {};

    demandForecast.forEach(period => {
      const location = period.location || 'unknown';
      locationDemand[location] =
        (locationDemand[location] || 0) + period.demand;
    });

    assignments.forEach(assignment => {
      const location = assignment.location || 'unknown';
      locationSupply[location] = (locationSupply[location] || 0) + 1;
    });

    Object.keys(locationDemand).forEach(location => {
      const demand = locationDemand[location] || 0;
      const supply = locationSupply[location] || 0;

      metrics.locationBreakdown[location] = {
        demand: demand,
        supply: supply,
        coverage: demand > 0 ? Math.min(1, supply / demand) : 1,
        gap: Math.max(0, demand - supply),
      };
    });

    // Skill gaps analysis
    const requiredSkills = this.extractRequiredSkills(demandForecast);
    const availableSkills = this.extractAvailableSkills(
      assignments,
      availableValets,

    requiredSkills.forEach(skill => {
      const required = skill.count;
      const available = availableSkills[skill.name] || 0;

      if (available < required) {
        metrics.skillGaps.push({
          skill: skill.name,
          required: required,
          available: available,
          gap: required - available,
        });
      }
    });

    // Utilization rate
    const totalCapacity = availableValets.length * 8; // 8 hours per valet
    const totalAssigned = assignments.reduce((sum, assignment) => {
      const duration =
        (new Date(assignment.endTime) - new Date(assignment.startTime)) /
        (1000 * 60 * 60);
      return sum + duration;
    }, 0);

    metrics.utilizationRate =
      totalCapacity > 0 ? totalAssigned / totalCapacity : 0;

    return metrics;
  }

  /**
   * Identify coverage gaps
   */
  identifyGaps(coverageMetrics, analysisType) {
    const gaps = [];
    const thresholds = this.analysisTypes[analysisType];

    // Overall coverage gap
    if (coverageMetrics.coverageRatio < thresholds.criticalThreshold) {
      gaps.push({
        type: 'overall_coverage',
        severity: 'critical',
        title: 'Critical Coverage Shortage',
        description: `Overall coverage at ${(
          coverageMetrics.coverageRatio * 100
        ).toFixed(1)}%`,
        impact: 'high',
        location: 'all',
        timeframe: 'immediate',
        metrics: {
          currentCoverage: coverageMetrics.coverageRatio,
          requiredCoverage: thresholds.criticalThreshold,
          shortfall:
            thresholds.criticalThreshold - coverageMetrics.coverageRatio,
        },
      });
    } else if (coverageMetrics.coverageRatio < thresholds.warningThreshold) {
      gaps.push({
        type: 'overall_coverage',
        severity: 'high',
        title: 'Coverage Warning',
        description: `Overall coverage at ${(
          coverageMetrics.coverageRatio * 100
        ).toFixed(1)}%`,
        impact: 'medium',
        location: 'all',
        timeframe: 'immediate',
        metrics: {
          currentCoverage: coverageMetrics.coverageRatio,
          requiredCoverage: thresholds.warningThreshold,
          shortfall:
            thresholds.warningThreshold - coverageMetrics.coverageRatio,
        },
      });
    }

    // Hourly gaps
    coverageMetrics.hourlyBreakdown.forEach(hour => {
      if (hour.coverage < thresholds.criticalThreshold) {
        gaps.push({
          type: 'hourly_coverage',
          severity: hour.coverage < 0.5 ? 'critical' : 'high',
          title: `${hour.hour}:00 Coverage Gap`,
          description: `${(hour.coverage * 100).toFixed(1)}% coverage at ${
            hour.hour
          }:00`,
          impact: 'high',
          location: 'all',
          timeframe: `${hour.hour}:00`,
          metrics: {
            hour: hour.hour,
            demand: hour.demand,
            supply: hour.supply,
            gap: hour.gap,
          }
        });
      }
    });

    // Location gaps
    Object.entries(coverageMetrics.locationBreakdown).forEach(
      ([location, data]) => {
        if (data.coverage < thresholds.criticalThreshold) {
          gaps.push({
            type: 'location_coverage',
            severity: data.coverage < 0.5 ? 'critical' : 'high',
            title: `${location} Coverage Gap`,
            description: `${(data.coverage * 100).toFixed(
              1,
            )}% coverage at ${location}`,
            impact: 'medium',
            location: location,
            timeframe: 'immediate',
            metrics: {
              demand: data.demand,
              supply: data.supply,
              gap: data.gap,
            },
          });
        }
      },

    // Skill gaps
    coverageMetrics.skillGaps.forEach(skillGap => {
      gaps.push({
        type: 'skill_coverage',
        severity: skillGap.gap > 3 ? 'critical' : 'medium',
        title: `${skillGap.skill} Skill Gap`,
        description: `Need ${skillGap.gap} more ${skillGap.skill} certified valets`,
        impact: 'medium',
        location: 'all',
        timeframe: 'immediate',
        metrics: skillGap,
      });
    });

    return gaps;
  }

  /**
   * Generate suggestions for covering gaps
   */
  generateGapSuggestions(gaps, availableValets, demandForecast) {
    const suggestions = [];

    gaps.forEach(gap => {
      switch (gap.type) {
        case 'overall_coverage':
          if (gap.severity === 'critical') {
            suggestions.push({
              type: 'emergency_staffing',
              priority: 'immediate',
              title: 'Activate Emergency Staffing Protocol',
              description: 'Call in additional valets immediately',
              estimatedImpact: 'high',
              implementationTime: '30 minutes',
              actions: [
                'Contact on-call valets',
                'Activate backup staff',
                'Consider overtime incentives',
              ]
            });
          } else {
            suggestions.push({
              type: 'schedule_adjustment',
              priority: 'urgent',
              title: 'Adjust Current Schedules',
              description: 'Extend shifts or reassign valets',
              estimatedImpact: 'medium',
              implementationTime: '1 hour',
              actions: [
                'Extend current shifts',
                'Reassign from less critical locations',
                'Split assignments',
              ]
            });
          }
          break;

        case 'hourly_coverage':
          suggestions.push({
            type: 'time_shift_adjustment',
            priority: 'urgent',
            title: `Boost ${gap.timeframe} Coverage`,
            description: `Add ${gap.metrics.gap} valets during ${gap.timeframe}`,
            estimatedImpact: 'high',
            implementationTime: '2 hours',
            actions: [
              `Schedule additional valets for ${gap.timeframe}`,
              'Overlap shifts during peak hours',
              'Provide peak hour incentives',
            ]
          });
          break;

        case 'location_coverage':
          suggestions.push({
            type: 'location_reallocation',
            priority: 'urgent',
            title: `Reallocate to ${gap.location}`,
            description: `Move ${gap.metrics.gap} valets to ${gap.location}`,
            estimatedImpact: 'medium',
            implementationTime: '1 hour',
            actions: [
              `Reassign valets to ${gap.location}`,
              'Coordinate with other locations',
              'Adjust travel time buffers',
            ]
          });
          break;

        case 'skill_coverage':
          suggestions.push({
            type: 'skill_development',
            priority: 'moderate',
            title: `Develop ${gap.metrics.skill} Skills`,
            description: `Train ${gap.metrics.gap} valets in ${gap.metrics.skill}`,
            estimatedImpact: 'medium',
            implementationTime: '1-2 weeks',
            actions: [
              'Identify candidates for training',
              'Schedule certification courses',
              'Provide temporary skilled coverage',
            ]
          });
          break;
      }
    });

    // General optimization suggestions
    if (availableValets.length > 0) {
      suggestions.push({
        type: 'resource_optimization',
        priority: 'moderate',
        title: 'Optimize Available Resources',
        description: `Deploy ${availableValets.length} available valets strategically`,
        estimatedImpact: 'medium',
        implementationTime: '30 minutes',
        actions: [
          'Deploy available valets to high-gap areas',
          'Coordinate with assignment dispatcher',
          'Monitor coverage improvements',
        ]
      });
    }

    return suggestions;
  }

  /**
   * Calculate risk assessment
   */
  calculateRiskAssessment(gaps, coverageMetrics) {
    const riskFactors = {
      criticalGaps: gaps.filter(g => g.severity === 'critical').length,
      highGaps: gaps.filter(g => g.severity === 'high').length,
      overallCoverage: coverageMetrics.coverageRatio,
      utilizationRate: coverageMetrics.utilizationRate,
      skillGaps: coverageMetrics.skillGaps.length,
    };

    // Calculate risk score (0-100)
    let riskScore = 0;

    // Critical gaps heavily weight the score
    riskScore += riskFactors.criticalGaps * 30;

    // High gaps contribute significantly
    riskScore += riskFactors.highGaps * 15;

    // Overall coverage impacts base risk
    riskScore += (1 - riskFactors.overallCoverage) * 40;

    // High utilization increases risk
    if (riskFactors.utilizationRate > 0.9) {
      riskScore += 10;
    }

    // Skill gaps contribute to risk
    riskScore += riskFactors.skillGaps * 5;

    riskScore = Math.min(100, riskScore);

    const riskLevel =
      riskScore > 70 ? 'high' : riskScore > 40 ? 'medium' : 'low';

    return {
      riskScore: riskScore,
      riskLevel: riskLevel,
      riskFactors: riskFactors,
      recommendations: this.generateRiskRecommendations(riskLevel, riskFactors),
    };
  }

  /**
   * Generate risk-based recommendations
   */
  generateRiskRecommendations(riskLevel, riskFactors) {
    const recommendations = [];

    switch (riskLevel) {
      case 'high':
        recommendations.push(
          'Implement immediate emergency staffing protocols',
          'Monitor coverage every 15 minutes',
          'Prepare backup contingency plans',
          'Alert management of critical situation',
        );
        break;

      case 'medium':
        recommendations.push(
          'Adjust staffing schedules within 2 hours',
          'Monitor coverage every 30 minutes',
          'Prepare on-call staff for potential activation',
          'Review demand forecasting accuracy',
        );
        break;

      case 'low':
        recommendations.push(
          'Continue normal operations',
          'Monitor coverage hourly',
          'Maintain standard backup procedures',
          'Use for training optimization opportunities',
        );
        break;
    }

    return recommendations;
  }

  /**
   * Create critical gap alerts
   */
  async createCriticalGapAlerts(criticalGaps, analysisRecord) {
    try {
      const alerts = criticalGaps.map(gap => ({
        id: `alert_${gap.type}_${Date.now()}`,
        type: 'critical_coverage_gap',
        severity: 'critical',
        title: gap.title,
        description: gap.description,
        location: gap.location,
        timeframe: gap.timeframe,
        analysisId: analysisRecord.id,
        timestamp: new Date().toISOString(),
        status: 'active',
        actions: gap.metrics,
      }));

      // Save alerts to Supabase
      const alertPromises = alerts.map(alert =>
        supabaseService.create('coverage_gap_alerts', alert),
      );

      await Promise.all(alertPromises);

      logger.debug('🚨 Critical gap alerts created:', alerts.length);

      return alerts;
    } catch (error) {
      logger.error('❌ Error creating critical gap alerts:', error);
      throw error;
    }
  }

  /**
   * Utility methods
   */
  async getAssignments(analysisType, location) {
    try {
      const now = new Date();
      let startTime, endTime;

      switch (analysisType) {
        case 'real_time':
          startTime = new Date(now.getTime() - 60 * 60 * 1000); // 1 hour ago
          endTime = new Date(now.getTime() + 60 * 60 * 1000); // 1 hour from now
          break;
        case 'daily_forecast':
          startTime = now;
          endTime = new Date(now.getTime() + 24 * 60 * 60 * 1000); // 24 hours
          break;
        case 'weekly_projection':
          startTime = now;
          endTime = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000); // 7 days
          break;
        default:
          startTime = now;
          endTime = new Date(now.getTime() + 4 * 60 * 60 * 1000); // 4 hours
      }

      const filters = {
        startTime_gte: startTime.toISOString(),
        startTime_lte: endTime.toISOString(),
      };

      if (location) {
        filters.location = location;
      }

      return await supabaseService.getMany('assignments', filters);
    } catch (error) {
      logger.error('❌ Error getting assignments:', error);
      return [];
    }
  }

  async getAvailableValets(location) {
    try {
      const filters = {
        status: 'active',
        availability: 'available',
      };

      if (location) {
        filters.baseLocation = location;
      }

      return await supabaseService.getMany('valets', filters);
    } catch (error) {
      logger.error('❌ Error getting available valets:', error);
      return [];
    }
  }

  async getDemandForecast(analysisType, location) {
    // For now, generate mock demand data
    // In production, this would come from ML models or historical data

    const forecast = [];
    const now = new Date();
    let periods = 24; // hours

    switch (analysisType) {
      case 'real_time':
        periods = 4;
        break;
      case 'daily_forecast':
        periods = 24;
        break;
      case 'weekly_projection':
        periods = 168; // 7 days * 24 hours
        break;
    }

    for (let i = 0; i < periods; i++) {
      const timestamp = new Date(now.getTime() + i * 60 * 60 * 1000);
      const hour = timestamp.getHours();

      // Generate demand based on typical patterns
      let baseDemand = 2;
      if (hour >= 11 && hour <= 14) {baseDemand = 4;} // Lunch
      if (hour >= 17 && hour <= 22) {baseDemand = 6;} // Dinner
      if (hour >= 23 || hour <= 6) {baseDemand = 1;} // Late night

      forecast.push({
        timestamp: timestamp.toISOString(),
        location: location || 'downtown',
        demand: baseDemand + Math.floor(Math.random() * 3),
        confidence: 0.7 + Math.random() * 0.3,
      });
    }

    return forecast;
  }

  extractRequiredSkills(demandForecast) {
    // Extract skills from demand forecast
    // This is a simplified version - in production, this would be more sophisticated

    const skills = [
      {name: 'luxury_vehicle_certified', count: 2},
      {name: 'standard_parking', count: 5},
      {name: 'urban_parking_expert', count: 3},
      {name: 'event_specialist', count: 1},
    ];

    return skills;
  }

  extractAvailableSkills(assignments, availableValets) {
    const skills = {};

    [...assignments, ...availableValets].forEach(person => {
      const badges = person.badges || [];
      badges.forEach(badge => {
        skills[badge] = (skills[badge] || 0) + 1;
      });
    });

    return skills;
  }

  async saveAnalysis(analysisRecord) {
    try {
      await supabaseService.upsert('coverage_gap_analyses', analysisRecord, analysisRecord.id);

      logger.debug('✅ Coverage gap analysis saved:', analysisRecord.id);
    } catch (error) {
      logger.error('❌ Error saving analysis:', error);
      throw error;
    }
  }

  /**
   * Get recent coverage analyses
   */
  async getRecentAnalyses(limit = 10) {
    try {
      return await supabaseService.getMany('coverage_gap_analyses', {}, {
        orderBy: 'timestamp',
        order: 'desc',
        limit: limit,
      });
    } catch (error) {
      logger.error('❌ Error getting recent analyses:', error);
      return [];
    }
  }

  /**
   * Get active coverage alerts
   */
  async getActiveCoverageAlerts() {
    try {
      return await supabaseService.getMany('coverage_gap_alerts', { status: 'active' }, {
        orderBy: 'timestamp',
        order: 'desc',
        limit: 20,
      });
    } catch (error) {
      logger.error('❌ Error getting active alerts:', error);
      return [];
    }
  }

  /**
   * Resolve coverage alert
   */
  async resolveCoverageAlert(alertId, resolution) {
    try {
      await supabaseService.update('coverage_gap_alerts', alertId, {
        status: 'resolved',
        resolution: resolution,
        resolvedAt: new Date().toISOString(),
      });

      logger.debug('✅ Coverage alert resolved:', alertId);
      return {success: true, message: 'Alert resolved successfully'};
    } catch (error) {
      logger.error('❌ Error resolving alert:', error);
      return {success: false, message: 'Failed to resolve alert'};
    }
  }
}

export default new CoverageGapAnalysis();
