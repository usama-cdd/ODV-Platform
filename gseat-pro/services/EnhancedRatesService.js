// Enhanced Rates Service with Complex Pricing Logic
// Handles: Flat rates, Hourly rates, Capped rates, Combination rates, Complimentary rates

import {supabaseService} from './supabase';
import logger from '../utils/logger/LoggerService';

class EnhancedRatesService {
  constructor() {
    this.rateTypes = {
      FLAT: 'flat',
      HOURLY: 'hourly', 
      CAPPED: 'capped',
      COMBINATION: 'combination',
      COMPLIMENTARY: 'complimentary',
      CLASSIFICATION: 'classification'
    };
  }

  /**
   * Calculate rate based on complex pricing rules
   * @param {Object} rateConfig - Rate configuration
   * @param {number} durationMinutes - Duration in minutes
   * @param {Object} options - Additional options (guest type, etc.)
   * @returns {Object} Calculation result
   */
  calculateRate(rateConfig, durationMinutes, options = {}) {
    try {
      const durationHours = durationMinutes / 60;
      
      switch (rateConfig.type) {
        case this.rateTypes.FLAT:
          return this.calculateFlatRate(rateConfig, durationMinutes);
          
        case this.rateTypes.HOURLY:
          return this.calculateHourlyRate(rateConfig, durationMinutes);
          
        case this.rateTypes.CAPPED:
          return this.calculateCappedRate(rateConfig, durationMinutes);
          
        case this.rateTypes.COMBINATION:
          return this.calculateCombinationRate(rateConfig, durationMinutes);
          
        case this.rateTypes.COMPLIMENTARY:
          return this.calculateComplimentaryRate(rateConfig);
          
        case this.rateTypes.CLASSIFICATION:
          return this.calculateClassificationRate(rateConfig);
          
        default:
          throw new Error(`Unknown rate type: ${rateConfig.type}`);
      }
    } catch (error) {
      logger.error('Error calculating rate:', error);
      return {
        amount: 0,
        breakdown: [],
        error: error.message
      };
    }
  }

  /**
   * Flat Rate: $40 flat regardless of duration
   */
  calculateFlatRate(rateConfig, durationMinutes) {
    const amount = parseFloat(rateConfig.amount || 0);
    
    return {
      amount,
      type: 'flat',
      breakdown: [
        {
          description: `Flat rate - ${rateConfig.name}`,
          amount: amount,
          duration: `${Math.round(durationMinutes)} minutes`
        }
      ],
      rateDetails: {
        baseRate: amount,
        totalDuration: durationMinutes
      }
    };
  }

  /**
   * Hourly Rate: $5/hour with grace period
   */
  calculateHourlyRate(rateConfig, durationMinutes) {
    const hourlyRate = parseFloat(rateConfig.hourly_rate || rateConfig.amount || 0);
    const gracePeriodMinutes = parseInt(rateConfig.grace_period_minutes || 15);
    
    // Apply grace period
    const chargeableMinutes = Math.max(0, durationMinutes - gracePeriodMinutes);
    const chargeableHours = Math.ceil(chargeableMinutes / 60); // Round up to next hour
    
    const amount = chargeableHours * hourlyRate;
    
    const breakdown = [];
    if (gracePeriodMinutes > 0 && durationMinutes > gracePeriodMinutes) {
      breakdown.push({
        description: `Grace period (${gracePeriodMinutes} min)`,
        amount: 0,
        duration: `${gracePeriodMinutes} minutes`
      });
    }
    
    if (chargeableHours > 0) {
      breakdown.push({
        description: `${chargeableHours} hour${chargeableHours > 1 ? 's' : ''} @ $${hourlyRate}/hr`,
        amount: amount,
        duration: `${chargeableMinutes} minutes`
      });
    }

    return {
      amount,
      type: 'hourly',
      breakdown,
      rateDetails: {
        hourlyRate,
        gracePeriodMinutes,
        chargeableHours,
        totalDuration: durationMinutes
      }
    };
  }

  /**
   * Capped Rate: $20 first 3 hours, $5/hr thereafter, max $45
   */
  calculateCappedRate(rateConfig, durationMinutes) {
    const initialCharge = parseFloat(rateConfig.initial_charge || 20);
    const initialHours = parseInt(rateConfig.initial_hours || 3);
    const hourlyRateAfter = parseFloat(rateConfig.hourly_rate_after || 5);
    const maxCharge = parseFloat(rateConfig.max_charge || 45);
    
    const totalHours = durationMinutes / 60;
    const breakdown = [];
    let amount = 0;

    // Initial period
    if (totalHours <= initialHours) {
      amount = initialCharge;
      breakdown.push({
        description: `First ${initialHours} hours`,
        amount: initialCharge,
        duration: `${Math.round(durationMinutes)} minutes`
      });
    } else {
      // Initial charge
      amount += initialCharge;
      breakdown.push({
        description: `First ${initialHours} hours`,
        amount: initialCharge,
        duration: `${initialHours * 60} minutes`
      });
      
      // Additional hours
      const additionalHours = Math.ceil(totalHours - initialHours);
      const additionalCharge = additionalHours * hourlyRateAfter;
      amount += additionalCharge;
      
      breakdown.push({
        description: `${additionalHours} additional hour${additionalHours > 1 ? 's' : ''} @ $${hourlyRateAfter}/hr`,
        amount: additionalCharge,
        duration: `${(totalHours - initialHours) * 60} minutes`
      });
    }

    // Apply maximum cap
    if (amount > maxCharge) {
      const savings = amount - maxCharge;
      amount = maxCharge;
      breakdown.push({
        description: `Maximum cap applied (saved $${savings.toFixed(2)})`,
        amount: -savings,
        duration: 'cap'
      });
    }

    return {
      amount,
      type: 'capped',
      breakdown,
      rateDetails: {
        initialCharge,
        initialHours,
        hourlyRateAfter,
        maxCharge,
        totalDuration: durationMinutes,
        cappedAmount: amount === maxCharge
      }
    };
  }

  /**
   * Combination Rate: Complex multi-stage pricing
   */
  calculateCombinationRate(rateConfig, durationMinutes) {
    const stages = rateConfig.stages || [];
    const breakdown = [];
    let amount = 0;
    let remainingMinutes = durationMinutes;

    for (let i = 0; i < stages.length && remainingMinutes > 0; i++) {
      const stage = stages[i];
      const stageDurationMinutes = stage.duration_minutes || Infinity;
      const stageMinutes = Math.min(remainingMinutes, stageDurationMinutes);
      
      let stageAmount = 0;
      
      if (stage.type === 'flat') {
        stageAmount = parseFloat(stage.amount || 0);
      } else if (stage.type === 'hourly') {
        const stageHours = Math.ceil(stageMinutes / 60);
        stageAmount = stageHours * parseFloat(stage.amount || 0);
      }
      
      amount += stageAmount;
      remainingMinutes -= stageMinutes;
      
      breakdown.push({
        description: stage.description || `Stage ${i + 1}`,
        amount: stageAmount,
        duration: `${Math.round(stageMinutes)} minutes`,
        stageType: stage.type
      });
    }

    return {
      amount,
      type: 'combination',
      breakdown,
      rateDetails: {
        stages: stages.length,
        totalDuration: durationMinutes
      }
    };
  }

  /**
   * Complimentary Rate: $0 but tracked
   */
  calculateComplimentaryRate(rateConfig) {
    return {
      amount: 0,
      type: 'complimentary',
      breakdown: [
        {
          description: `Complimentary service - ${rateConfig.name}`,
          amount: 0,
          duration: 'N/A'
        }
      ],
      rateDetails: {
        isComplimentary: true
      }
    };
  }

  /**
   * Classification Rate: $0 for counting/reporting only
   */
  calculateClassificationRate(rateConfig) {
    return {
      amount: 0,
      type: 'classification',
      breakdown: [
        {
          description: `Classification - ${rateConfig.name}`,
          amount: 0,
          duration: 'N/A'
        }
      ],
      rateDetails: {
        isClassification: true,
        classificationName: rateConfig.name
      }
    };
  }

  /**
   * Save rate configuration to database
   */
  async saveRate(locationId, rateData) {
    try {
      const rateRecord = {
        location_id: locationId,
        client_id: rateData.clientId,
        name: rateData.name,
        type: rateData.type,
        amount: rateData.amount || 0,
        is_classification: rateData.type === this.rateTypes.CLASSIFICATION,
        no_fee: rateData.type === this.rateTypes.COMPLIMENTARY || rateData.type === this.rateTypes.CLASSIFICATION,
        description: rateData.description,

        // Store complex rate configuration as JSONB
        rate_config: {
          type: rateData.type,
          ...rateData.config
        },

        // Store individual fields for easier querying
        hourly_rate: rateData.config?.amount || rateData.amount,
        grace_period_minutes: rateData.config?.grace_period_minutes || 0,
        initial_charge: rateData.config?.initial_charge,
        initial_hours: rateData.config?.initial_hours,
        hourly_rate_after: rateData.config?.hourly_rate_after,
        max_charge: rateData.config?.max_charge,
        display_order: rateData.displayOrder || 0,

        is_active: true,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      };

      const result = await supabaseService.create('rates', rateRecord);
      logger.info('Rate saved successfully:', result);
      return result;
    } catch (error) {
      logger.error('Error saving rate:', error);
      throw error;
    }
  }

  /**
   * Log rate calculation to audit table
   */
  async logCalculation(rateId, locationId, durationMinutes, rateConfig, calculationResult, options = {}) {
    try {
      const calculationRecord = {
        rate_id: rateId,
        location_id: locationId,
        ticket_id: options.ticketId,
        duration_minutes: durationMinutes,
        rate_config: rateConfig,
        calculated_amount: calculationResult.amount,
        breakdown: calculationResult.breakdown,
        calculated_by: options.calculatedBy,
        calculation_type: options.calculationType || 'actual',
        created_at: new Date().toISOString()
      };

      const result = await supabaseService.create('rate_calculations', calculationRecord);
      logger.info('Rate calculation logged:', result);
      return result;
    } catch (error) {
      logger.error('Error logging rate calculation:', error);
      // Don't throw error for logging failures - just log it
      return null;
    }
  }

  /**
   * Calculate rate and optionally log to audit table
   */
  async calculateAndLog(rateId, locationId, durationMinutes, rateConfig, options = {}) {
    try {
      // Calculate the rate
      const calculation = this.calculateRate(rateConfig, durationMinutes, options);

      // Log to audit table if requested
      if (options.logCalculation !== false) {
        await this.logCalculation(
          rateId,
          locationId,
          durationMinutes,
          rateConfig,
          calculation,
          options
        );
      }

      return calculation;
    } catch (error) {
      logger.error('Error in calculateAndLog:', error);
      throw error;
    }
  }

  /**
   * Get all rates for a location
   */
  async getLocationRates(locationId) {
    try {
      const rates = await supabaseService.getMany('rates', {
        location_id: locationId,
        is_active: true
      });
      
      return rates.sort((a, b) => (a.display_order || 0) - (b.display_order || 0));
    } catch (error) {
      logger.error('Error loading location rates:', error);
      throw error;
    }
  }

  /**
   * Set active rate for location
   */
  async setActiveRate(locationId, rateId) {
    try {
      // Update location_settings
      await supabaseService.upsert('location_settings', {
        location_id: locationId,
        active_rate_id: rateId,
        updated_at: new Date().toISOString()
      }, 'location_id');
      
      logger.info(`Active rate set for location ${locationId}: ${rateId}`);
      return true;
    } catch (error) {
      logger.error('Error setting active rate:', error);
      throw error;
    }
  }

  /**
   * Get rate calculations for a location (for reporting)
   */
  async getLocationCalculations(locationId, options = {}) {
    try {
      const filters = {
        location_id: locationId,
        ...options.filters
      };

      if (options.dateRange) {
        // Add date range filtering if needed
        filters.created_at = options.dateRange;
      }

      if (options.calculationType) {
        filters.calculation_type = options.calculationType;
      }

      const calculations = await supabaseService.getMany('rate_calculations', filters);
      return calculations.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
    } catch (error) {
      logger.error('Error loading location calculations:', error);
      throw error;
    }
  }

  /**
   * Get rate calculations for a specific rate
   */
  async getRateCalculations(rateId, options = {}) {
    try {
      const filters = {
        rate_id: rateId,
        ...options.filters
      };

      const calculations = await supabaseService.getMany('rate_calculations', filters);
      return calculations.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
    } catch (error) {
      logger.error('Error loading rate calculations:', error);
      throw error;
    }
  }

  /**
   * Get calculation analytics for a location
   */
  async getCalculationAnalytics(locationId, options = {}) {
    try {
      const calculations = await this.getLocationCalculations(locationId, options);

      const analytics = {
        totalCalculations: calculations.length,
        totalAmount: calculations.reduce((sum, calc) => sum + parseFloat(calc.calculated_amount), 0),
        averageAmount: 0,
        averageDuration: 0,
        rateTypeBreakdown: {},
        calculationTypeBreakdown: {}
      };

      if (calculations.length > 0) {
        analytics.averageAmount = analytics.totalAmount / calculations.length;
        analytics.averageDuration = calculations.reduce((sum, calc) => sum + calc.duration_minutes, 0) / calculations.length;

        // Rate type breakdown
        calculations.forEach(calc => {
          const rateType = calc.rate_config?.type || 'unknown';
          analytics.rateTypeBreakdown[rateType] = (analytics.rateTypeBreakdown[rateType] || 0) + 1;
        });

        // Calculation type breakdown
        calculations.forEach(calc => {
          const calcType = calc.calculation_type || 'unknown';
          analytics.calculationTypeBreakdown[calcType] = (analytics.calculationTypeBreakdown[calcType] || 0) + 1;
        });
      }

      return analytics;
    } catch (error) {
      logger.error('Error generating calculation analytics:', error);
      throw error;
    }
  }

  /**
   * Get rate examples for UI display
   */
  getRateExamples() {
    return {
      flat: {
        name: 'Flat Rate',
        example: '$40 flat rate regardless of duration',
        config: { amount: 40 }
      },
      hourly: {
        name: 'Hourly Rate',
        example: '$5/hour with 15-minute grace period',
        config: { amount: 5, grace_period_minutes: 15 }
      },
      capped: {
        name: 'Capped Rate',
        example: '$20 first 3 hours, $5/hr after, max $45',
        config: {
          initial_charge: 20,
          initial_hours: 3,
          hourly_rate_after: 5,
          max_charge: 45
        }
      },
      combination: {
        name: 'Combination Rate',
        example: '$10 first 2 hours, then $20 flat',
        config: {
          stages: [
            { type: 'hourly', amount: 5, duration_minutes: 120, description: 'First 2 hours @ $5/hr' },
            { type: 'flat', amount: 20, description: 'Then $20 flat' }
          ]
        }
      },
      complimentary: {
        name: 'Complimentary',
        example: 'Free valet service (tracked for reporting)',
        config: {}
      }
    };
  }
}

export default new EnhancedRatesService();
