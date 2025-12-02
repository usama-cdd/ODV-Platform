/**
 * Dynamic Pricing Intelligence Service
 * Real-time pricing optimization based on demand, market conditions, and client behavior
 * Part of Voice Intelligence Command Center Phase 5
 */

import supabaseService from '../supabase/SupabaseService';
import UnifiedAuthService from '../UnifiedAuthService';
import BricksOSService from '../bricksOSService';
import {logVoiceIntent} from '../voice/voiceLoggerService';
import logger from '../../utils/logger/LoggerService.js';

class DynamicPricingIntelligence {
  constructor() {
    this.pricingModels = {
      demand_based: {
        name: 'Demand-Based Pricing',
        factors: [
          'current_demand',
          'supply_availability',
          'time_of_day',
          'day_of_week',
        ],
        multiplier_range: [0.8, 2.5],
        priority: 0.4,
      },
      client_value_based: {
        name: 'Client Value-Based Pricing',
        factors: [
          'client_segment',
          'lifetime_value',
          'price_sensitivity',
          'loyalty_score',
        ],
        multiplier_range: [0.7, 3.0],
        priority: 0.3,
      },
      competition_based: {
        name: 'Competition-Based Pricing',
        factors: [
          'competitor_prices',
          'market_position',
          'service_differentiation',
        ],
        multiplier_range: [0.9, 1.8],
        priority: 0.2,
      },
      cost_plus: {
        name: 'Cost-Plus Pricing',
        factors: [
          'operational_costs',
          'valet_wages',
          'overhead_costs',
          'target_margin',
        ],
        multiplier_range: [1.0, 1.5],
        priority: 0.1,
      }
    };

    this.pricingStrategies = {
      maximize_revenue: {
        description: 'Optimize for maximum revenue generation',
        weight_factors: {demand: 0.4, value: 0.3, competition: 0.2, cost: 0.1},
        risk_tolerance: 'medium',
      },
      maximize_utilization: {
        description: 'Optimize for maximum capacity utilization',
        weight_factors: {demand: 0.5, cost: 0.3, value: 0.1, competition: 0.1},
        risk_tolerance: 'low',
      },
      maximize_profit: {
        description: 'Optimize for maximum profit margins',
        weight_factors: {cost: 0.4, value: 0.3, demand: 0.2, competition: 0.1},
        risk_tolerance: 'medium',
      },
      market_penetration: {
        description: 'Aggressive pricing for market share growth',
        weight_factors: {competition: 0.4, demand: 0.3, cost: 0.2, value: 0.1},
        risk_tolerance: 'high',
      },
      premium_positioning: {
        description: 'Premium pricing for high-value services',
        weight_factors: {value: 0.5, competition: 0.3, demand: 0.1, cost: 0.1},
        risk_tolerance: 'low',
      }
    };

    this.marketConditions = {
      surge_multipliers: {
        very_high_demand: 2.0,
        high_demand: 1.5,
        normal_demand: 1.0,
        low_demand: 0.8,
        very_low_demand: 0.6,
      },
      time_multipliers: {
        peak_hours: 1.3,
        business_hours: 1.0,
        off_hours: 0.8,
        late_night: 1.2,
      },
      special_events: {
        major_event: 1.8,
        minor_event: 1.3,
        holiday: 1.4,
        weather_impact: 1.2,
      },
    };

    this.pricingCache = new Map();
    this.competitorData = new Map();
    this.demandForecasts = new Map();
  }

  /**
   * Calculate dynamic pricing for a service request
   */
  async calculateDynamicPricing(pricingRequest, strategy = 'maximize_revenue') {
    try {
      logger.debug('💰 Calculating dynamic pricing:', {
        pricingRequest,
        strategy,

      const currentUser = UnifiedAuthService.getCurrentUser();
      const pricingId = `pricing_${Date.now()}`;

      // Get base pricing information
      const basePricing = await this.getBasePricing(pricingRequest);

      // Analyze current market conditions
      const marketConditions = await this.analyzeMarketConditions(
        pricingRequest,

      // Get client-specific pricing factors
      const clientFactors = await this.getClientPricingFactors(
        pricingRequest.clientId,

      // Get competitor pricing data
      const competitorPricing = await this.getCompetitorPricing(pricingRequest);

      // Calculate demand-based pricing
      const demandPricing = this.calculateDemandBasedPricing(
        pricingRequest,
        marketConditions,

      // Calculate value-based pricing
      const valuePricing = this.calculateValueBasedPricing(
        clientFactors,
        pricingRequest,

      // Calculate competition-based pricing
      const competitionPricing = this.calculateCompetitionBasedPricing(
        competitorPricing,
        pricingRequest,

      // Calculate cost-plus pricing
      const costPlusPricing = this.calculateCostPlusPricing(
        pricingRequest,
        marketConditions,

      // Apply pricing strategy
      const optimizedPricing = this.applyPricingStrategy(
        {demandPricing, valuePricing, competitionPricing, costPlusPricing},
        strategy,
        basePricing,
      );

      // Calculate pricing confidence and risk assessment
      const pricingAnalysis = this.analyzePricingConfidence(
        optimizedPricing,
        marketConditions,

      // Generate pricing insights
      const pricingInsights = this.generatePricingInsights(
        optimizedPricing,
        marketConditions,
        clientFactors,
        competitorPricing,
      );

      // Create pricing record
      const pricingRecord = {
        id: pricingId,
        pricingRequest: pricingRequest,
        strategy: strategy,
        basePricing: basePricing,
        marketConditions: marketConditions,
        clientFactors: clientFactors,
        competitorPricing: competitorPricing,
        pricingBreakdown: {
          demandPricing,
          valuePricing,
          competitionPricing,
          costPlusPricing,
        },
        optimizedPricing: optimizedPricing,
        pricingAnalysis: pricingAnalysis,
        insights: pricingInsights,
        calculatedBy: currentUser?.firebaseUser?.uid || 'ai_system',
        calculatedByName: currentUser?.displayName || 'AI System',
        timestamp: new Date().toISOString(),
        expiresAt: new Date(Date.now() + 30 * 60 * 1000).toISOString(), // 30 minutes
      };

      await this.savePricingCalculation(pricingRecord);

      // Log the pricing calculation
      await logVoiceIntent({
        transcription: `Dynamic pricing calculated for ${pricingRequest.serviceType}`,
        parsedIntent: 'dynamic_pricing_calculation',
        fulfilled: true,
        confidence: pricingAnalysis.confidence,
        extractedEntities: {
          pricingId,
          strategy,
          basePrice: basePricing.basePrice,
          optimizedPrice: optimizedPricing.finalPrice,
          priceChange: optimizedPricing.priceChangePercentage,
        }
      });

      return {
        success: true,
        pricingId: pricingId,
        message: `Dynamic pricing calculated using ${strategy} strategy`,
        basePrice: basePricing.basePrice,
        optimizedPrice: optimizedPricing.finalPrice,
        priceChange: optimizedPricing.priceChangePercentage,
        confidence: pricingAnalysis.confidence,
        riskLevel: pricingAnalysis.riskLevel,
        keyFactors: pricingInsights.keyFactors.slice(0, 3),
        recommendations: pricingInsights.recommendations.slice(0, 3),
        expiresAt: pricingRecord.expiresAt,
        actions: [
          {
            type: 'dynamic_pricing_calculation',
            pricingId: pricingId,
            strategy: strategy,
            priceOptimization: optimizedPricing.priceChangePercentage,
          },
        ],

    } catch (error) {
      logger.error('❌ Dynamic pricing calculation error:', error);
      return {
        success: false,
        message: 'Dynamic pricing calculation failed',
        error: error.message,
      };
    }
  }

  /**
   * Analyze real-time market conditions
   */
  async analyzeMarketConditions(pricingRequest) {
    try {
      const currentTime = new Date();
      const hour = currentTime.getHours();
      const dayOfWeek = currentTime.getDay();

      // Analyze current demand
      const currentDemand = await this.getCurrentDemand(
        pricingRequest.location,
        currentTime,

      // Analyze supply availability
      const supplyAvailability = await this.getSupplyAvailability(
        pricingRequest.location,
        currentTime,

      // Check for special events
      const specialEvents = await this.getSpecialEvents(
        pricingRequest.location,
        currentTime,

      // Weather impact analysis
      const weatherImpact = await this.getWeatherImpact(
        pricingRequest.location,

      // Calculate demand-supply ratio
      const demandSupplyRatio = currentDemand / Math.max(supplyAvailability, 1);

      // Determine demand level
      let demandLevel = 'normal_demand';
      if (demandSupplyRatio > 2.0) {demandLevel = 'very_high_demand';}
      else if (demandSupplyRatio > 1.5) {demandLevel = 'high_demand';}
      else if (demandSupplyRatio < 0.5) {demandLevel = 'low_demand';}
      else if (demandSupplyRatio < 0.3) {demandLevel = 'very_low_demand';}

      // Determine time period
      let timePeriod = 'business_hours';
      if ((hour >= 17 && hour <= 20) || (hour >= 11 && hour <= 14))
        {timePeriod = 'peak_hours';}
      else if (hour >= 22 || hour <= 6) {timePeriod = 'late_night';}
      else if (hour < 9 || hour > 18) {timePeriod = 'off_hours';}

      return {
        timestamp: currentTime.toISOString(),
        demandLevel: demandLevel,
        demandSupplyRatio: demandSupplyRatio,
        currentDemand: currentDemand,
        supplyAvailability: supplyAvailability,
        timePeriod: timePeriod,
        dayOfWeek: dayOfWeek,
        specialEvents: specialEvents,
        weatherImpact: weatherImpact,
        surgeMultiplier: this.marketConditions.surge_multipliers[demandLevel],
        timeMultiplier: this.marketConditions.time_multipliers[timePeriod],
      };
    } catch (error) {
      logger.error('❌ Error analyzing market conditions:', error);
      return this.getDefaultMarketConditions();
    }
  }

  /**
   * Calculate demand-based pricing
   */
  calculateDemandBasedPricing(pricingRequest, marketConditions) {
    const baseMultiplier = 1.0;

    // Apply surge multiplier
    let surgeMultiplier = marketConditions.surgeMultiplier || 1.0;

    // Apply time multiplier
    const timeMultiplier = marketConditions.timeMultiplier || 1.0;

    // Special events multiplier
    let eventMultiplier = 1.0;
    if (
      marketConditions.specialEvents &&
      marketConditions.specialEvents.length > 0
    ) {
      const eventType = marketConditions.specialEvents[0].type;
      eventMultiplier = this.marketConditions.special_events[eventType] || 1.0;
    }

    // Weather impact multiplier
    const weatherMultiplier = marketConditions.weatherImpact?.impact || 1.0;

    // Combined demand multiplier
    const totalMultiplier =
      surgeMultiplier * timeMultiplier * eventMultiplier * weatherMultiplier;

    // Cap multiplier within range
    const cappedMultiplier = Math.max(
      this.pricingModels.demand_based.multiplier_range[0],
      Math.min(
        this.pricingModels.demand_based.multiplier_range[1],
        totalMultiplier,
      ),

    return {
      multiplier: cappedMultiplier,
      factors: {
        surge: surgeMultiplier,
        time: timeMultiplier,
        events: eventMultiplier,
        weather: weatherMultiplier,
      },
      rationale: this.generateDemandPricingRationale(marketConditions),
    };
  }

  /**
   * Calculate value-based pricing
   */
  calculateValueBasedPricing(clientFactors, pricingRequest) {
    let valueMultiplier = 1.0;

    // Client segment factor
    const segmentMultipliers = {
      vip_clients: 1.5,
      loyal_regulars: 1.2,
      price_sensitive: 0.8,
      occasional_users: 1.0,
      at_risk_churners: 0.9,
    };

    const segmentMultiplier = segmentMultipliers[clientFactors.segment] || 1.0;

    // Lifetime value factor
    const lifetimeValueMultiplier =
      clientFactors.lifetimeValue > 5000
        ? 1.3
        : clientFactors.lifetimeValue > 2000
        ? 1.1
        : 1.0;

    // Price sensitivity factor
    const priceSensitivityMultiplier =
      clientFactors.priceSensitivity === 'low'
        ? 1.2
        : clientFactors.priceSensitivity === 'high'
        ? 0.8
        : 1.0;

    // Loyalty score factor
    const loyaltyMultiplier =
      clientFactors.loyaltyScore > 80
        ? 1.15
        : clientFactors.loyaltyScore < 40
        ? 0.9
        : 1.0;

    valueMultiplier =
      segmentMultiplier *
      lifetimeValueMultiplier *
      priceSensitivityMultiplier *
      loyaltyMultiplier;

    // Cap multiplier within range
    const cappedMultiplier = Math.max(
      this.pricingModels.client_value_based.multiplier_range[0],
      Math.min(
        this.pricingModels.client_value_based.multiplier_range[1],
        valueMultiplier,
      ),

    return {
      multiplier: cappedMultiplier,
      factors: {
        segment: segmentMultiplier,
        lifetimeValue: lifetimeValueMultiplier,
        priceSensitivity: priceSensitivityMultiplier,
        loyalty: loyaltyMultiplier,
      },
      rationale: this.generateValuePricingRationale(clientFactors),
    };
  }

  /**
   * Calculate competition-based pricing
   */
  calculateCompetitionBasedPricing(competitorPricing, pricingRequest) {
    if (!competitorPricing || competitorPricing.length === 0) {
      return {
        multiplier: 1.0,
        factors: {competition: 'no_data'},
        rationale: 'No competitor pricing data available',
      };
    }

    const averageCompetitorPrice =
      competitorPricing.reduce((sum, comp) => sum + comp.price, 0) /
      competitorPricing.length;
    const lowestCompetitorPrice = Math.min(
      ...competitorPricing.map(comp => comp.price),
    );
    const highestCompetitorPrice = Math.max(
      ...competitorPricing.map(comp => comp.price),

    // Position relative to competition
    const basePriceEstimate = 50; // Base price estimate

    let positioningMultiplier = 1.0;

    // If we want to be competitive but not lowest
    const targetPosition = averageCompetitorPrice * 0.95; // Slightly below average
    positioningMultiplier = targetPosition / basePriceEstimate;

    // Cap multiplier within range
    const cappedMultiplier = Math.max(
      this.pricingModels.competition_based.multiplier_range[0],
      Math.min(
        this.pricingModels.competition_based.multiplier_range[1],
        positioningMultiplier,
      ),

    return {
      multiplier: cappedMultiplier,
      factors: {
        averageCompetitor: averageCompetitorPrice,
        lowestCompetitor: lowestCompetitorPrice,
        targetPosition: targetPosition,
      },
      rationale: this.generateCompetitionPricingRationale(competitorPricing),
    };
  }

  /**
   * Calculate cost-plus pricing
   */
  calculateCostPlusPricing(pricingRequest, marketConditions) {
    // Calculate operational costs
    const baseCost = 30; // Base operational cost
    const valetWage = 15; // Per hour valet wage
    const overheadCost = 10; // Overhead allocation
    const equipmentCost = 5; // Equipment and insurance

    const totalCost = baseCost + valetWage + overheadCost + equipmentCost;

    // Target margin (varies by market conditions)
    let targetMargin = 0.25; // 25% margin
    if (marketConditions.demandLevel === 'very_high_demand')
      {targetMargin = 0.35;}
    else if (marketConditions.demandLevel === 'very_low_demand')
      {targetMargin = 0.15;}

    const costPlusPrice = totalCost * (1 + targetMargin);
    const basePriceEstimate = 50; // Base price estimate
    const costPlusMultiplier = costPlusPrice / basePriceEstimate;

    // Cap multiplier within range
    const cappedMultiplier = Math.max(
      this.pricingModels.cost_plus.multiplier_range[0],
      Math.min(
        this.pricingModels.cost_plus.multiplier_range[1],
        costPlusMultiplier,
      ),

    return {
      multiplier: cappedMultiplier,
      factors: {
        totalCost: totalCost,
        targetMargin: targetMargin,
        costPlusPrice: costPlusPrice,
      },
      rationale: this.generateCostPlusPricingRationale(totalCost, targetMargin),
    };
  }

  /**
   * Apply pricing strategy to combine different pricing models
   */
  applyPricingStrategy(pricingComponents, strategy, basePricing) {
    const strategyConfig = this.pricingStrategies[strategy];
    const weights = strategyConfig.weight_factors;

    // Calculate weighted multiplier
    const weightedMultiplier =
      pricingComponents.demandPricing.multiplier * weights.demand +
      pricingComponents.valuePricing.multiplier * weights.value +
      pricingComponents.competitionPricing.multiplier * weights.competition +
      pricingComponents.costPlusPricing.multiplier * weights.cost;

    // Apply strategy-specific adjustments
    let finalMultiplier = weightedMultiplier;

    switch (strategy) {
      case 'market_penetration':
        finalMultiplier *= 0.9; // Aggressive pricing
        break;
      case 'premium_positioning':
        finalMultiplier *= 1.1; // Premium pricing
        break;
      case 'maximize_utilization':
        if (pricingComponents.demandPricing.factors.surge < 1.0) {
          finalMultiplier *= 0.85; // Lower prices during low demand
        }
        break;
    }

    // Calculate final price
    const finalPrice = Math.round(basePricing.basePrice * finalMultiplier);
    const priceChange = finalPrice - basePricing.basePrice;
    const priceChangePercentage = (
      (priceChange / basePricing.basePrice) *
      100
    ).toFixed(1);

    return {
      strategy: strategy,
      weightedMultiplier: weightedMultiplier,
      finalMultiplier: finalMultiplier,
      finalPrice: finalPrice,
      priceChange: priceChange,
      priceChangePercentage: parseFloat(priceChangePercentage),
      componentWeights: weights,
      strategyRationale: this.generateStrategyRationale(
        strategy,
        pricingComponents,
      ),
    };
  }

  /**
   * Analyze pricing confidence and risk
   */
  analyzePricingConfidence(optimizedPricing, marketConditions) {
    let confidence = 0.7; // Base confidence

    // Market data quality
    if (marketConditions.currentDemand > 0) {confidence += 0.1;}
    if (marketConditions.supplyAvailability > 0) {confidence += 0.1;}

    // Price change magnitude (lower confidence for extreme changes)
    const priceChangeAbs = Math.abs(optimizedPricing.priceChangePercentage);
    if (priceChangeAbs < 10) {confidence += 0.1;}
    else if (priceChangeAbs > 50) {confidence -= 0.2;}

    // Risk assessment
    let riskLevel = 'medium';
    if (priceChangeAbs > 30) {riskLevel = 'high';}
    else if (priceChangeAbs < 10) {riskLevel = 'low';}

    return {
      confidence: Math.max(0.3, Math.min(0.95, confidence)),
      riskLevel: riskLevel,
      priceVolatility: priceChangeAbs,
      marketDataQuality: this.assessMarketDataQuality(marketConditions),
    };
  }

  /**
   * Generate pricing insights and recommendations
   */
  generatePricingInsights(
    optimizedPricing,
    marketConditions,
    clientFactors,
    competitorPricing,
  ) {
    const insights = [];
    const recommendations = [];

    // Price change insights
    if (optimizedPricing.priceChangePercentage > 20) {
      insights.push({
        type: 'price_increase',
        message: `Significant price increase recommended (${optimizedPricing.priceChangePercentage}%)`,
        factor: 'market_conditions',
        impact: 'high',
      });
      recommendations.push(
        'Consider gradual price increase to minimize client shock',
      );
    } else if (optimizedPricing.priceChangePercentage < -15) {
      insights.push({
        type: 'price_decrease',
        message: `Price reduction recommended (${Math.abs(
          optimizedPricing.priceChangePercentage,
        )}%)`,
        factor: 'market_conditions',
        impact: 'medium',
      });
      recommendations.push(
        'Leverage price reduction for promotional campaigns',
      );
    }

    // Demand insights
    if (marketConditions.demandLevel === 'very_high_demand') {
      insights.push({
        type: 'high_demand',
        message: 'Peak demand period - surge pricing in effect',
        factor: 'demand_supply',
        impact: 'high',
      });
      recommendations.push('Maximize revenue with surge pricing');
    }

    // Client-specific insights
    if (clientFactors.segment === 'price_sensitive') {
      insights.push({
        type: 'price_sensitivity',
        message: 'Client is price-sensitive - consider value proposition',
        factor: 'client_behavior',
        impact: 'medium',
      });
      recommendations.push(
        'Emphasize value and service quality in communications',
      );

    // Key factors summary
    const keyFactors = [
      {
        factor: 'Demand Level',
        value: marketConditions.demandLevel,
        impact: 'high',
      },
      {
        factor: 'Client Segment',
        value: clientFactors.segment,
        impact: 'medium',
      },
      {
        factor: 'Time Period',
        value: marketConditions.timePeriod,
        impact: 'medium',
      },

    return {
      insights: insights,
      recommendations: recommendations,
      keyFactors: keyFactors,
      summary: this.generatePricingSummary(optimizedPricing, marketConditions),
    };
  }

  /**
   * Data retrieval and calculation helper methods
   */
  async getBasePricing(pricingRequest) {
    // Return mock base pricing - in production would come from pricing database
    return {
      serviceType: pricingRequest.serviceType,
      basePrice: 50,
      currency: 'USD',
      pricingTier: 'standard',
      lastUpdated: new Date().toISOString(),
    };
  }

  async getCurrentDemand(location, time) {
    // Mock demand calculation - in production would use real demand data
    const hour = time.getHours();
    let baseDemand = 10;

    // Peak hours have higher demand
    if ((hour >= 17 && hour <= 20) || (hour >= 11 && hour <= 14)) {
      baseDemand = 25;
    } else if (hour >= 22 || hour <= 6) {
      baseDemand = 5;
    }

    // Add random variance
    return baseDemand + Math.floor(Math.random() * 10);
  }

  async getSupplyAvailability(location, time) {
    // Mock supply calculation - in production would query available valets
    return 8 + Math.floor(Math.random() * 5); // 8-12 available valets
  }

  async getClientPricingFactors(clientId) {
    // Mock client factors - in production would come from client behavior analysis
    return {
      segment: 'loyal_regulars',
      lifetimeValue: 3500,
      priceSensitivity: 'medium',
      loyaltyScore: 72,
      averageSpend: 65,
      bookingFrequency: 'medium',
    };
  }

  async getCompetitorPricing(pricingRequest) {
    // Mock competitor data - in production would come from market intelligence
    return [
      {competitor: 'ValetCorp', price: 55, service: 'standard'},
      {competitor: 'ParkMaster', price: 48, service: 'basic'},
      {competitor: 'LuxValet', price: 75, service: 'premium'},
    ];
  }

  async getSpecialEvents(location, time) {
    // Mock events data - in production would integrate with events APIs
    if (Math.random() > 0.8) {
      return [{type: 'minor_event', name: 'Local Conference', impact: 1.2}];
    }
    return [];
  }

  async getWeatherImpact(location) {
    // Mock weather data - in production would integrate with weather APIs
    const conditions = ['sunny', 'rainy', 'snowy'];
    const condition = conditions[Math.floor(Math.random() * conditions.length)];

    const impact =
      condition === 'rainy' ? 1.15 : condition === 'snowy' ? 1.25 : 1.0;
    return {condition, impact};
  }

  /**
   * Rationale generation methods
   */
  generateDemandPricingRationale(marketConditions) {
    const factors = [];
    if (marketConditions.surgeMultiplier > 1.2)
      {factors.push('High demand surge');}
    if (marketConditions.timeMultiplier > 1.1) {factors.push('Peak time period');}
    if (marketConditions.specialEvents?.length > 0)
      {factors.push('Special events impact');}

    return factors.length > 0
      ? `Demand pricing: ${factors.join(', ')}`
      : 'Standard demand conditions';
  }

  generateValuePricingRationale(clientFactors) {
    const factors = [];
    if (clientFactors.segment === 'vip_clients')
      {factors.push('VIP client premium');}
    if (clientFactors.loyaltyScore > 80) {factors.push('High loyalty bonus');}
    if (clientFactors.priceSensitivity === 'low')
      {factors.push('Low price sensitivity');}

    return factors.length > 0
      ? `Value pricing: ${factors.join(', ')}`
      : 'Standard value positioning';
  }

  generateCompetitionPricingRationale(competitorPricing) {
    const avgPrice =
      competitorPricing.reduce((sum, comp) => sum + comp.price, 0) /
      competitorPricing.length;
    return `Competitive positioning: ${
      competitorPricing.length
    } competitors, avg $${avgPrice.toFixed(0)}`;
  }

  generateCostPlusPricingRationale(totalCost, targetMargin) {
    return `Cost-plus pricing: $${totalCost.toFixed(0)} cost + ${(
      targetMargin * 100
    ).toFixed(0)}% margin`;
  }

  generateStrategyRationale(strategy, pricingComponents) {
    const strategyDescriptions = {
      maximize_revenue: 'Optimized for maximum revenue generation',
      maximize_utilization: 'Optimized for capacity utilization',
      maximize_profit: 'Optimized for profit margins',
      market_penetration: 'Aggressive pricing for market share',
      premium_positioning: 'Premium pricing strategy',
    };

    return strategyDescriptions[strategy] || 'Balanced pricing optimization';
  }

  generatePricingSummary(optimizedPricing, marketConditions) {
    let summary = `${optimizedPricing.strategy} strategy applied. `;

    if (optimizedPricing.priceChangePercentage > 0) {
      summary += `Price increased by ${optimizedPricing.priceChangePercentage}% `;
    } else if (optimizedPricing.priceChangePercentage < 0) {
      summary += `Price reduced by ${Math.abs(
        optimizedPricing.priceChangePercentage,
      )}% `;
    } else {
      summary += 'Price maintained at current level ';
    }

    summary += `due to ${marketConditions.demandLevel.replace(
      '_',
      ' ',
    )} market conditions.`;

    return summary;
  }

  /**
   * Utility methods
   */
  getDefaultMarketConditions() {
    return {
      timestamp: new Date().toISOString(),
      demandLevel: 'normal_demand',
      demandSupplyRatio: 1.0,
      currentDemand: 10,
      supplyAvailability: 10,
      timePeriod: 'business_hours',
      dayOfWeek: new Date().getDay(),
      specialEvents: [],
      weatherImpact: {condition: 'sunny', impact: 1.0},
      surgeMultiplier: 1.0,
      timeMultiplier: 1.0,
    };
  }

  assessMarketDataQuality(marketConditions) {
    let quality = 'good';

      marketConditions.currentDemand === 0 ||
      marketConditions.supplyAvailability === 0
    ) {
      quality = 'poor';
    } else if (
      !marketConditions.weatherImpact ||
      !marketConditions.timePeriod
    ) {
      quality = 'fair';
    }

    return quality;
  }

  /**
   * Data persistence methods
   */
  async savePricingCalculation(pricingRecord) {
    try {
      await supabaseService.upsert('dynamic_pricing_calculations', pricingRecord);

      logger.debug('✅ Pricing calculation saved:', pricingRecord.id);
    } catch (error) {
      logger.error('❌ Error saving pricing calculation:', error);
      throw error;
    }
  }

  /**
   * Get recent pricing calculations
   */
  async getRecentPricingCalculations(limit = 20) {
    try {
      const calculations = await supabaseService.getMany('dynamic_pricing_calculations', {}, {
        orderBy: { column: 'timestamp', ascending: false },
        limit: limit
      });

      return calculations || [];
    } catch (error) {
      logger.error('❌ Error getting recent pricing calculations:', error);
      return [];
    }
  }

  /**
   * Analyze pricing performance
   */
  async analyzePricingPerformance(timeframe = 'last_7_days') {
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
      const allCalculations = await supabaseService.getMany('dynamic_pricing_calculations', {}, {
        orderBy: { column: 'timestamp', ascending: false }
      });

      const calculations = (allCalculations || []).filter(calc =>
        new Date(calc.timestamp) >= startTime
      );

      // Analyze pricing performance
      const performance = {
        totalCalculations: calculations.length,
        averagePriceChange: this.calculateAveragePriceChange(calculations),
        strategyBreakdown: this.analyzeStrategyUsage(calculations),
        confidenceDistribution:
          this.analyzeConfidenceDistribution(calculations),
        revenueImpact: this.estimateRevenueImpact(calculations),
      };

      return {
        success: true,
        timeframe: timeframe,
        performance: performance,
        trends: this.identifyPricingTrends(calculations),
      };

    } catch (error) {
      logger.error('❌ Error analyzing pricing performance:', error);
      return {
        success: false,
        message: 'Pricing performance analysis failed',
        error: error.message,
      };
    }
  }

  calculateAveragePriceChange(calculations) {
    if (calculations.length === 0) {return 0;}

    const priceChanges = calculations.map(
      calc => calc.optimizedPricing?.priceChangePercentage || 0,
    );
    return (
      priceChanges.reduce((sum, change) => sum + change, 0) /
      priceChanges.length
    );
  }

  analyzeStrategyUsage(calculations) {
    const strategyCount = {};
    calculations.forEach(calc => {
      const strategy = calc.strategy || 'unknown';
      strategyCount[strategy] = (strategyCount[strategy] || 0) + 1;
    });
    return strategyCount;
  }

  analyzeConfidenceDistribution(calculations) {
    const confidenceLevels = calculations.map(
      calc => calc.pricingAnalysis?.confidence || 0,
    );
    const avgConfidence =
      confidenceLevels.reduce((sum, conf) => sum + conf, 0) /
      Math.max(confidenceLevels.length, 1);

    return {
      average: avgConfidence,
      high: confidenceLevels.filter(c => c > 0.8).length,
      medium: confidenceLevels.filter(c => c > 0.6 && c <= 0.8).length,
      low: confidenceLevels.filter(c => c <= 0.6).length,
    };
  }

  estimateRevenueImpact(calculations) {
    // Simplified revenue impact estimation
    const totalPriceChanges = calculations.reduce((sum, calc) => {
      const basePrice = calc.basePricing?.basePrice || 50;
      const priceChange = calc.optimizedPricing?.priceChange || 0;
      return sum + priceChange;
    }, 0);

    return {
      estimatedAdditionalRevenue: totalPriceChanges,
      averageRevenuePerCalculation:
        totalPriceChanges / Math.max(calculations.length, 1),
    };
  }

  identifyPricingTrends(calculations) {
    // Simplified trend analysis
    const recentCalculations = calculations.slice(-10);
    const avgRecentChange =
      this.calculateAveragePriceChange(recentCalculations);

    let trend = 'stable';
    if (avgRecentChange > 5) {trend = 'increasing';}
    else if (avgRecentChange < -5) {trend = 'decreasing';}

    return {
      priceTrend: trend,
      averageRecentChange: avgRecentChange,
      volatility: this.calculatePriceVolatility(calculations),
    };
  }

  calculatePriceVolatility(calculations) {
    const priceChanges = calculations.map(calc =>
      Math.abs(calc.optimizedPricing?.priceChangePercentage || 0),
    );
    if (priceChanges.length === 0) {return 0;}

    const avgChange =
      priceChanges.reduce((sum, change) => sum + change, 0) /
      priceChanges.length;
    return avgChange;
  }

  /**
   * Get pricing calculation by ID
   */
  async getPricingCalculationById(pricingId) {
    try {
      const calculation = await supabaseService.getById('dynamic_pricing_calculations', pricingId);
      return calculation || null;
    } catch (error) {
      logger.error('❌ Error getting pricing calculation by ID:', error);
      return null;
    }
  }
}

export default new DynamicPricingIntelligence();
