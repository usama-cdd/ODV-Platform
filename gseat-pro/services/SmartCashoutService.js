/**
 * Smart Cashout Service
 * Optimizes cashout timing and fees based on historical patterns and market conditions
 */

import { supabase } from '../utils/supabase.js';
import EnhancedWalletService from './EnhancedWalletService';
import logger from '../utils/logger/LoggerService.js';

class SmartCashoutService {
  constructor() {
    this.feeStructure = {
      instant: { baseRate: 0.03, description: 'Available in minutes' },
      fast: { baseRate: 0.025, description: 'Available in 1-2 hours' },
      standard: { baseRate: 0.02, description: 'Available next business day' },
      economy: { baseRate: 0.01, description: 'Available in 2-3 business days' }
    };
  }

  /**
   * Calculate optimal cashout options with dynamic pricing
   */
  async calculateCashoutOptions(valetId, amount) {
    try {
      const [
        walletData,
        historicalPatterns,
        currentDemand
      ] = await Promise.all([
        EnhancedWalletService.getWalletData(valetId),
        this.getHistoricalCashoutPatterns(valetId),
        this.getCurrentMarketDemand()
      ]);

      const options = [];

      for (const [speed, config] of Object.entries(this.feeStructure)) {
        const dynamicFee = this.calculateDynamicFee(
          amount,
          speed,
          config.baseRate,
          walletData,
          currentDemand
        );

        const option = {
          speed,
          description: config.description,
          fee: dynamicFee.fee,
          feePercentage: dynamicFee.percentage,
          netAmount: amount - dynamicFee.fee,
          estimatedArrival: this.getEstimatedArrival(speed),
          savings: this.calculateSavings(dynamicFee.fee, amount, speed),
          recommended: false,
          benefits: this.getCashoutBenefits(speed, walletData),
          risks: this.getCashoutRisks(speed, amount, walletData)
        };

        options.push(option);
      }

      // Determine recommended option
      const recommendedOption = this.selectRecommendedOption(options, walletData, historicalPatterns);
      if (recommendedOption) {
        recommendedOption.recommended = true;
      }

      return {
        options,
        totalAmount: amount,
        availableBalance: walletData.availableBalance,
        recommendations: this.generateCashoutRecommendations(options, walletData, historicalPatterns),
        marketInsights: this.getMarketInsights(currentDemand)
      };

    } catch (error) {
      logger.error('Error calculating cashout options:', error);
      throw error;
    }
  }

  /**
   * Calculate dynamic fee based on multiple factors
   */
  calculateDynamicFee(amount, speed, baseRate, walletData, marketDemand) {
    let adjustedRate = baseRate;

    // Volume discount (higher amounts get better rates)
    if (amount > 1000) adjustedRate *= 0.9;
    else if (amount > 500) adjustedRate *= 0.95;

    // Loyalty discount (consistent earners get better rates)
    if (walletData.consistencyScore > 0.8) adjustedRate *= 0.9;
    else if (walletData.consistencyScore > 0.6) adjustedRate *= 0.95;

    // Performance discount (top performers get better rates)
    if (walletData.percentile > 90) adjustedRate *= 0.85;
    else if (walletData.percentile > 75) adjustedRate *= 0.9;

    // Market demand adjustment
    if (speed === 'instant' && marketDemand.high) adjustedRate *= 1.1;
    if (speed === 'economy' && marketDemand.low) adjustedRate *= 0.9;

    // Time-based discount (off-peak hours)
    const hour = new Date().getHours();
    if (hour >= 22 || hour <= 6) adjustedRate *= 0.95; // Night discount

    const fee = amount * adjustedRate;
    const percentage = adjustedRate;

    return { fee, percentage };
  }

  /**
   * Get historical cashout patterns for the valet
   */
  async getHistoricalCashoutPatterns(valetId) {
    const { data: cashouts } = await supabase
      .from('cashout_transactions')
      .select('*')
      .eq('valet_id', valetId)
      .order('created_at', { ascending: false })
      .limit(50);

    if (!cashouts || cashouts.length === 0) {
      return {
        averageAmount: 0,
        preferredSpeed: 'standard',
        frequency: 'weekly',
        dayOfWeek: 'friday',
        timeOfDay: 'evening'
      };
    }

    return {
      averageAmount: cashouts.reduce((sum, c) => sum + c.amount, 0) / cashouts.length,
      preferredSpeed: this.getMostFrequentSpeed(cashouts),
      frequency: this.calculateCashoutFrequency(cashouts),
      dayOfWeek: this.getMostFrequentDay(cashouts),
      timeOfDay: this.getMostFrequentTime(cashouts)
    };
  }

  /**
   * Get current market demand indicators
   */
  async getCurrentMarketDemand() {
    // In a real implementation, this would check:
    // - Current processing queue lengths
    // - Payment processor capacity
    // - Network congestion
    // - Time of day/week patterns

    const hour = new Date().getHours();
    const dayOfWeek = new Date().getDay();

    return {
      high: hour >= 17 && hour <= 20 && dayOfWeek >= 1 && dayOfWeek <= 5, // Weekday evenings
      low: hour >= 2 && hour <= 8, // Early morning
      normal: true
    };
  }

  /**
   * Select the recommended cashout option
   */
  selectRecommendedOption(options, walletData, patterns) {
    // For high-consistency earners, recommend standard (best value)
    if (walletData.consistencyScore > 0.7) {
      return options.find(o => o.speed === 'standard');
    }

    // For variable earners, recommend fast (balance of speed and cost)
    if (walletData.consistencyScore < 0.4) {
      return options.find(o => o.speed === 'fast');
    }

    // Default to user's historical preference
    return options.find(o => o.speed === patterns.preferredSpeed) || 
           options.find(o => o.speed === 'standard');
  }

  /**
   * Generate personalized cashout recommendations
   */
  generateCashoutRecommendations(options, walletData, patterns) {
    const recommendations = [];

    // Timing recommendation
    if (patterns.dayOfWeek === 'friday' && patterns.timeOfDay === 'evening') {
      recommendations.push({
        type: 'timing',
        title: 'Optimal Timing',
        message: 'Based on your history, Friday evenings work best for you',
        icon: 'time'
      });
    }

    // Amount recommendation
    if (walletData.availableBalance > patterns.averageAmount * 1.5) {
      recommendations.push({
        type: 'amount',
        title: 'Consider Larger Cashout',
        message: `You typically cash out $${patterns.averageAmount.toFixed(0)}. Larger amounts get better rates.`,
        icon: 'trending-up'
      });
    }

    // Savings opportunity
    const standardOption = options.find(o => o.speed === 'standard');
    const instantOption = options.find(o => o.speed === 'instant');
    if (standardOption && instantOption) {
      const savings = instantOption.fee - standardOption.fee;
      if (savings > 10) {
        recommendations.push({
          type: 'savings',
          title: 'Save with Standard Speed',
          message: `Wait one business day and save $${savings.toFixed(2)}`,
          icon: 'wallet'
        });
      }
    }

    return recommendations;
  }

  /**
   * Get market insights for display
   */
  getMarketInsights(demand) {
    const insights = [];

    if (demand.high) {
      insights.push({
        type: 'demand',
        message: 'High demand period - instant fees may be higher',
        color: 'warning'
      });
    }

    if (demand.low) {
      insights.push({
        type: 'opportunity',
        message: 'Low demand period - great time for economy cashouts',
        color: 'success'
      });
    }

    const hour = new Date().getHours();
    if (hour >= 22 || hour <= 6) {
      insights.push({
        type: 'discount',
        message: 'Night owl discount active - 5% off all fees',
        color: 'info'
      });
    }

    return insights;
  }

  /**
   * Process the actual cashout
   */
  async processCashout(valetId, amount, speed, paymentMethodId) {
    try {
      // Validate available balance
      const walletData = await EnhancedWalletService.getWalletData(valetId);
      if (walletData.availableBalance < amount) {
        throw new Error('Insufficient balance');
      }

      // Calculate final fee
      const options = await this.calculateCashoutOptions(valetId, amount);
      const selectedOption = options.options.find(o => o.speed === speed);
      
      if (!selectedOption) {
        throw new Error('Invalid cashout speed selected');
      }

      // Create cashout transaction
      const { data: transaction, error } = await supabase
        .from('cashout_transactions')
        .insert({
          valet_id: valetId,
          amount: amount,
          fee: selectedOption.fee,
          net_amount: selectedOption.netAmount,
          speed: speed,
          payment_method_id: paymentMethodId,
          status: 'processing',
          estimated_arrival: selectedOption.estimatedArrival,
          created_at: new Date().toISOString()
        })
        .select()
        .single();

      if (error) throw error;

      // Update wallet balance
      await this.updateWalletBalance(valetId, -amount);

      // Process with appropriate payment service
      const processingResult = await this.processWithPaymentService(
        transaction,
        speed,
        paymentMethodId
      );

      // Update transaction status
      await supabase
        .from('cashout_transactions')
        .update({
          status: processingResult.status,
          processor_transaction_id: processingResult.transactionId,
          updated_at: new Date().toISOString()
        })
        .eq('id', transaction.id);

      return {
        success: true,
        transaction,
        estimatedArrival: selectedOption.estimatedArrival,
        trackingId: processingResult.transactionId
      };

    } catch (error) {
      logger.error('Error processing cashout:', error);
      throw error;
    }
  }

  // Helper methods
  getEstimatedArrival(speed) {
    const now = new Date();
    switch (speed) {
      case 'instant':
        return new Date(now.getTime() + 15 * 60 * 1000); // 15 minutes
      case 'fast':
        return new Date(now.getTime() + 2 * 60 * 60 * 1000); // 2 hours
      case 'standard':
        return this.getNextBusinessDay(now);
      case 'economy':
        return this.addBusinessDays(now, 3);
      default:
        return this.getNextBusinessDay(now);
    }
  }

  getNextBusinessDay(date) {
    const nextDay = new Date(date);
    nextDay.setDate(nextDay.getDate() + 1);
    
    // Skip weekends
    while (nextDay.getDay() === 0 || nextDay.getDay() === 6) {
      nextDay.setDate(nextDay.getDate() + 1);
    }
    
    return nextDay;
  }

  addBusinessDays(date, days) {
    let result = new Date(date);
    let addedDays = 0;
    
    while (addedDays < days) {
      result.setDate(result.getDate() + 1);
      if (result.getDay() !== 0 && result.getDay() !== 6) {
        addedDays++;
      }
    }
    
    return result;
  }

  calculateSavings(currentFee, amount, speed) {
    const instantFee = amount * this.feeStructure.instant.baseRate;
    return speed !== 'instant' ? instantFee - currentFee : 0;
  }

  getCashoutBenefits(speed, walletData) {
    const benefits = [];
    
    switch (speed) {
      case 'instant':
        benefits.push('Immediate access to funds');
        benefits.push('Perfect for emergencies');
        break;
      case 'fast':
        benefits.push('Quick access with lower fees');
        benefits.push('Good balance of speed and cost');
        break;
      case 'standard':
        benefits.push('Best value for money');
        benefits.push('Reliable next-day delivery');
        break;
      case 'economy':
        benefits.push('Lowest fees available');
        benefits.push('Great for planned expenses');
        break;
    }
    
    return benefits;
  }

  getCashoutRisks(speed, amount, walletData) {
    const risks = [];
    
    if (speed === 'instant' && amount > walletData.averageWeeklyEarnings * 0.5) {
      risks.push('High fee for large amount');
    }
    
    if (speed === 'economy' && walletData.consistencyScore < 0.4) {
      risks.push('Delayed access with variable income');
    }
    
    return risks;
  }

  getMostFrequentSpeed(cashouts) {
    const speedCounts = {};
    cashouts.forEach(c => {
      speedCounts[c.speed] = (speedCounts[c.speed] || 0) + 1;
    });
    
    return Object.keys(speedCounts).reduce((a, b) => 
      speedCounts[a] > speedCounts[b] ? a : b
    ) || 'standard';
  }

  calculateCashoutFrequency(cashouts) {
    if (cashouts.length < 2) return 'weekly';
    
    const intervals = [];
    for (let i = 1; i < cashouts.length; i++) {
      const diff = new Date(cashouts[i-1].created_at) - new Date(cashouts[i].created_at);
      intervals.push(diff / (1000 * 60 * 60 * 24)); // Days
    }
    
    const avgInterval = intervals.reduce((a, b) => a + b, 0) / intervals.length;
    
    if (avgInterval <= 3) return 'daily';
    if (avgInterval <= 10) return 'weekly';
    if (avgInterval <= 20) return 'biweekly';
    return 'monthly';
  }

  getMostFrequentDay(cashouts) {
    const dayCounts = {};
    cashouts.forEach(c => {
      const day = new Date(c.created_at).toLocaleDateString('en-US', { weekday: 'long' }).toLowerCase();
      dayCounts[day] = (dayCounts[day] || 0) + 1;
    });
    
    return Object.keys(dayCounts).reduce((a, b) => 
      dayCounts[a] > dayCounts[b] ? a : b
    ) || 'friday';
  }

  getMostFrequentTime(cashouts) {
    const timeCounts = { morning: 0, afternoon: 0, evening: 0, night: 0 };
    
    cashouts.forEach(c => {
      const hour = new Date(c.created_at).getHours();
      if (hour >= 6 && hour < 12) timeCounts.morning++;
      else if (hour >= 12 && hour < 17) timeCounts.afternoon++;
      else if (hour >= 17 && hour < 22) timeCounts.evening++;
      else timeCounts.night++;
    });
    
    return Object.keys(timeCounts).reduce((a, b) => 
      timeCounts[a] > timeCounts[b] ? a : b
    );
  }

  async updateWalletBalance(valetId, amount) {
    // Update wallet balance - this would integrate with the main wallet system
    const { error } = await supabase
      .from('wallet_transactions')
      .insert({
        valet_id: valetId,
        amount: Math.abs(amount),
        type: amount > 0 ? 'deposit' : 'withdrawal',
        status: 'completed',
        description: 'Cashout transaction',
        created_at: new Date().toISOString()
      });

    if (error) throw error;
  }

  async processWithPaymentService(transaction, speed, paymentMethodId) {
    // This would integrate with actual payment processors (Dots, Square, etc.)
    // For now, return a mock successful response
    return {
      status: 'processing',
      transactionId: `TXN_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
    };
  }
}

export default new SmartCashoutService();
