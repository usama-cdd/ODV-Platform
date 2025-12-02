// services/walletCalculations.js
// Wallet calculations service for valet earnings and payments

/**
 * Calculate wallet summary from assignments
 */
export const calculateWalletSummary = (assignments = []) => {
  const summary = {
    totalEarnings: 0,
    totalTips: 0,
    totalAssignments: assignments.length,
    averageTip: 0,
    pendingPayments: 0,
    completedPayments: 0,
    dailyBreakdown: {},
  };

  assignments.forEach(assignment => {
    const earnings = assignment.earnings || 0;
    const tips = assignment.tips || 0;
    const date = assignment.date || new Date().toISOString().split('T')[0];

    summary.totalEarnings += earnings;
    summary.totalTips += tips;

    if (assignment.paymentStatus === 'pending') {
      summary.pendingPayments += earnings + tips;
    } else if (assignment.paymentStatus === 'completed') {
      summary.completedPayments += earnings + tips;
    }

    // Daily breakdown
    if (!summary.dailyBreakdown[date]) {
      summary.dailyBreakdown[date] = {
        earnings: 0,
        tips: 0,
        assignments: 0,
      };
    }
    summary.dailyBreakdown[date].earnings += earnings;
    summary.dailyBreakdown[date].tips += tips;
    summary.dailyBreakdown[date].assignments += 1;
  });

  // Calculate average tip
  if (assignments.length > 0) {
    summary.averageTip = summary.totalTips / assignments.length;
  }

  return summary;
};

/**
 * Calculate net pay after deductions
 */
export const calculateNetPay = (grossPay, deductions = {}) => {
  let netPay = grossPay;
  let totalDeductions = 0;

  // Common deductions
  const standardDeductions = {
    taxes: deductions.taxes || 0,
    insurance: deductions.insurance || 0,
    retirement: deductions.retirement || 0,
    other: deductions.other || 0,
  };

  // Calculate total deductions
  Object.values(standardDeductions).forEach(amount => {
    totalDeductions += amount;
  });

  // Calculate net pay
  netPay = grossPay - totalDeductions;

  return {
    grossPay,
    totalDeductions,
    netPay,
    deductions: standardDeductions,
    takeHomePercentage: grossPay > 0 ? (netPay / grossPay) * 100 : 0,
  };
};

/**
 * Calculate performance metrics for wallet
 */
export const calculatePerformanceMetrics = (assignments = []) => {
  const metrics = {
    totalRevenue: 0,
    averagePerAssignment: 0,
    bestDay: null,
    bestDayRevenue: 0,
    weeklyTrend: [],
    monthlyProjection: 0,
  };

  // Calculate total revenue
  assignments.forEach(assignment => {
    const revenue = (assignment.earnings || 0) + (assignment.tips || 0);
    metrics.totalRevenue += revenue;
  });

  // Calculate average per assignment
  if (assignments.length > 0) {
    metrics.averagePerAssignment = metrics.totalRevenue / assignments.length;
  }

  // Find best day
  const dailyRevenue = {};
  assignments.forEach(assignment => {
    const date = assignment.date || new Date().toISOString().split('T')[0];
    const revenue = (assignment.earnings || 0) + (assignment.tips || 0);

    if (!dailyRevenue[date]) {
      dailyRevenue[date] = 0;
    }
    dailyRevenue[date] += revenue;
  });

  Object.entries(dailyRevenue).forEach(([date, revenue]) => {
    if (revenue > metrics.bestDayRevenue) {
      metrics.bestDay = date;
      metrics.bestDayRevenue = revenue;
    }
  });

  // Calculate monthly projection (based on daily average)
  const daysWithData = Object.keys(dailyRevenue).length;
  if (daysWithData > 0) {
    const dailyAverage = metrics.totalRevenue / daysWithData;
    metrics.monthlyProjection = dailyAverage * 30;
  }

  return metrics;
};

/**
 * Calculate tip statistics
 */
export const calculateTipStats = (assignments = []) => {
  const tipAmounts = assignments
    .map(a => a.tips || 0)
    .filter(tip => tip > 0);

  if (tipAmounts.length === 0) {
    return {
      average: 0,
      median: 0,
      highest: 0,
      lowest: 0,
      totalTips: 0,
      tipFrequency: 0,
    };
  }

  // Sort for median calculation
  const sorted = [...tipAmounts].sort((a, b) => a - b);
  const median = sorted[Math.floor(sorted.length / 2)];

  return {
    average: tipAmounts.reduce((sum, tip) => sum + tip, 0) / tipAmounts.length,
    median,
    highest: Math.max(...tipAmounts),
    lowest: Math.min(...tipAmounts),
    totalTips: tipAmounts.reduce((sum, tip) => sum + tip, 0),
    tipFrequency: (tipAmounts.length / assignments.length) * 100,
  };
};

export default {
  calculateWalletSummary,
  calculateNetPay,
  calculatePerformanceMetrics,
  calculateTipStats,
};