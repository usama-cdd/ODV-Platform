/**
 * Valet Pay Calculations Utility
 * 
 * Ensures valets always see their actual earnings, not client charges.
 * Handles different pay structures and billing models.
 */

import logger from './logger/LoggerService';

/**
 * Calculate valet pay from assignment data
 * Always returns what the valet will earn, not what client pays
 */
export const calculateValetPay = (assignment, product = null) => {
  try {
    // Priority 1: Direct valet_earnings field (most accurate)
    if (assignment.valet_earnings && assignment.valet_earnings > 0) {
      return {
        amount: assignment.valet_earnings,
        type: 'direct_earnings',
        source: 'valet_earnings_field'
      };
    }

    // Priority 2: Product valet rate (if available)
    // Note: Products table uses camelCase (payRate, valetPayout)
    const productRate = product?.payRate || product?.valetPayout;
    if (productRate && assignment.duration_hours) {
      const valetPay = productRate * assignment.duration_hours;
      return {
        amount: valetPay,
        type: 'product_rate',
        source: 'product_pay_rate',
        rate: productRate,
        hours: assignment.duration_hours
      };
    }

    // Priority 3: Assignment base_rate (valet rate, not client rate)
    if (assignment.base_rate && assignment.duration_hours) {
      const valetPay = assignment.base_rate * assignment.duration_hours;
      return {
        amount: valetPay,
        type: 'base_rate',
        source: 'assignment_base_rate',
        rate: assignment.base_rate,
        hours: assignment.duration_hours
      };
    }

    // Priority 4: Calculate from hours worked and default rate
    if (assignment.hours_worked && assignment.hours_worked > 0) {
      const defaultRate = 18; // Default valet rate
      const valetPay = assignment.hours_worked * defaultRate;
      return {
        amount: valetPay,
        type: 'hours_worked',
        source: 'calculated_from_hours',
        rate: defaultRate,
        hours: assignment.hours_worked
      };
    }

    // Priority 5: Fallback to duration with default rate
    if (assignment.duration_hours) {
      const defaultRate = 18;
      const valetPay = assignment.duration_hours * defaultRate;
      return {
        amount: valetPay,
        type: 'duration_fallback',
        source: 'calculated_from_duration',
        rate: defaultRate,
        hours: assignment.duration_hours
      };
    }

    // No pay calculation possible
    return {
      amount: 0,
      type: 'unknown',
      source: 'no_data_available'
    };

  } catch (error) {
    logger.error('Error calculating valet pay:', error);
    return {
      amount: 0,
      type: 'error',
      source: 'calculation_error',
      error: error.message
    };
  }
};

/**
 * Calculate estimated valet pay for assignment offers
 * Used in notifications and assignment cards
 */
export const calculateEstimatedValetPay = (assignment, product = null) => {
  const payCalculation = calculateValetPay(assignment, product);
  
  // Add tips estimate (conservative 10% of base pay)
  const basePay = payCalculation.amount;
  const estimatedTips = basePay * 0.1; // Conservative tip estimate
  
  return {
    basePay: basePay,
    estimatedTips: estimatedTips,
    totalEstimated: basePay + estimatedTips,
    calculation: payCalculation
  };
};

/**
 * Format valet pay for display
 * Always shows valet earnings, never client charges
 */
export const formatValetPay = (assignment, product = null, options = {}) => {
  const {
    showHourly = false,
    showEstimated = false,
    showTips = false,
    currency = 'USD'
  } = options;

  const payCalculation = calculateValetPay(assignment, product);
  
  if (payCalculation.amount === 0) {
    return showHourly ? 'Rate TBD' : 'Pay TBD';
  }

  const formatCurrency = (amount) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: currency,
      minimumFractionDigits: 0,
      maximumFractionDigits: 2
    }).format(amount);
  };

  // Show hourly rate
  if (showHourly && payCalculation.rate) {
    return `${formatCurrency(payCalculation.rate)}/hr`;
  }

  // Show total pay
  let displayAmount = payCalculation.amount;
  
  // Add tips if requested and available
  if (showTips && assignment.tips) {
    displayAmount += assignment.tips;
  }

  // Add estimated indicator if needed
  const prefix = showEstimated ? '~' : '';
  
  return `${prefix}${formatCurrency(displayAmount)}`;
};

/**
 * Get valet pay breakdown for detailed views
 */
export const getValetPayBreakdown = (assignment, product = null) => {
  const payCalculation = calculateValetPay(assignment, product);
  
  const breakdown = {
    basePay: payCalculation.amount,
    tips: assignment.tips || 0,
    bonuses: assignment.bonuses || 0,
    deductions: assignment.deductions || 0,
    total: 0,
    calculation: payCalculation
  };

  // Calculate total
  breakdown.total = breakdown.basePay + breakdown.tips + breakdown.bonuses - breakdown.deductions;

  return breakdown;
};

/**
 * Validate that we're showing valet pay, not client charges
 * Used for debugging and ensuring correct display
 */
export const validateValetPayDisplay = (displayedAmount, assignment, product = null) => {
  const correctPay = calculateValetPay(assignment, product);
  
  // Check if displayed amount matches client rate (red flag)
  if (product?.client_rate && assignment.duration_hours) {
    const clientCharge = product.client_rate * assignment.duration_hours;
    if (Math.abs(displayedAmount - clientCharge) < 0.01) {
      logger.warn('⚠️ Displaying client charge instead of valet pay!', {
        displayedAmount,
        clientCharge,
        correctValetPay: correctPay.amount,
        assignmentId: assignment.id
      });
      return {
        isValid: false,
        issue: 'showing_client_charge',
        correctAmount: correctPay.amount,
        displayedAmount: displayedAmount
      };
    }
  }

  // Check if displayed amount is reasonable
  const difference = Math.abs(displayedAmount - correctPay.amount);
  if (difference > 0.01 && correctPay.amount > 0) {
    logger.warn('⚠️ Displayed amount differs from calculated valet pay', {
      displayedAmount,
      calculatedPay: correctPay.amount,
      difference,
      assignmentId: assignment.id
    });
    return {
      isValid: false,
      issue: 'amount_mismatch',
      correctAmount: correctPay.amount,
      displayedAmount: displayedAmount
    };
  }

  return {
    isValid: true,
    correctAmount: correctPay.amount,
    displayedAmount: displayedAmount
  };
};

/**
 * Get pay rate for assignment creation/editing
 * Ensures we use valet rates, not client rates
 */
export const getValetRateForAssignment = (product, defaultRate = 18) => {
  // Products table uses camelCase: payRate, valetPayout
  if (product?.payRate) {
    return product.payRate;
  }

  if (product?.valetPayout) {
    return product.valetPayout;
  }

  // Fallback to default valet rate
  return defaultRate;
};

/**
 * Calculate XP based on valet earnings (not client charges)
 */
export const calculateXPFromValetPay = (assignment, product = null) => {
  const payCalculation = calculateValetPay(assignment, product);
  
  // XP calculation: 1 XP per $1 of valet earnings
  const baseXP = Math.floor(payCalculation.amount);
  
  // Bonus XP for completed assignments
  const completionBonus = assignment.status === 'completed' ? 10 : 0;
  
  // Bonus XP for tips
  const tipBonus = assignment.tips ? Math.floor(assignment.tips * 0.5) : 0;
  
  return {
    baseXP: baseXP,
    completionBonus: completionBonus,
    tipBonus: tipBonus,
    totalXP: baseXP + completionBonus + tipBonus,
    calculation: payCalculation
  };
};

export default {
  calculateValetPay,
  calculateEstimatedValetPay,
  formatValetPay,
  getValetPayBreakdown,
  validateValetPayDisplay,
  getValetRateForAssignment,
  calculateXPFromValetPay
};
