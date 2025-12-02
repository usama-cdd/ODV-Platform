// Migrated from Firebase to pure Supabase
// services/LeaderboardService.js
// Complete gamification leaderboard service combining PowerScore ratings with XP system
// Designed to keep valets engaged and competing for great service everywhere!

import supabaseService from './supabase/SupabaseService';
import {
  POWERSCORE_FACTORS,
  getRatingColor,
  getRatingLabel,
} from '../models/ratingSystem';
import logger from '../utils/logger/LoggerService.js';

class LeaderboardService {
  /**
   * Get comprehensive leaderboard with PowerScore and XP integration
   */
  async getTopPerformers(category = 'overall', timeRange = 'all', limit = 50) {
    try {
      logger.debug(
        `🏆 Fetching ${category} leaderboard for ${timeRange} (${limit} results)`,
      );

      // Get active valets with their current status and performance data
      let orderByField = 'powerScore:desc';

      // Apply category-specific sorting
      switch (category) {
        case 'overall':
          orderByField = 'powerScore:desc';
          break;
        case 'xp':
          orderByField = 'totalXP:desc';
          break;
        case 'assignments':
          orderByField = 'totalAssignments:desc';
          break;
        case 'ratings':
          orderByField = 'ratings.overall:desc';
          break;
        case 'badges':
          orderByField = 'badges:desc';
          break;
        case 'growth':
          orderByField = 'powerScoreComponents.growth:desc';
          break;
        case 'consistency':
          orderByField = 'powerScoreComponents.consistency:desc';
          break;
        case 'performance':
          orderByField = 'powerScoreComponents.performance:desc';
          break;
        default:
          orderByField = 'powerScore:desc';
      }

      const valets = await supabaseService.getMany('valets', {
        status: 'active',
        _orderBy: orderByField,
        _limit: limit
      });

      // Enhance valet data with XP information and gamification elements
      const leaderboardData = await Promise.all(
        valets.map(async (valetData, index) => {

          // Get valet's XP summary
          const xpSummary = await this.getValetXPSummary(valetData.id, timeRange);

          // Get recent achievements
          const recentBadges = await this.getRecentBadges(valetData.id, 30);

          // Calculate ranking metrics
          const rankingMetrics = this.calculateRankingMetrics(
            valetData,
            xpSummary,
          );

          return {
            ...valetData,
            rank: index + 1,
            xpSummary,
            recentBadges,
            rankingMetrics,
            // Gamification display elements
            displayLevel: this.calculateLevel(xpSummary.totalXP),
            nextMilestone: this.getNextMilestone(xpSummary.totalXP),
            competitionStatus: this.getCompetitionStatus(valetData, index + 1),
          };
        }),
      );

      logger.debug(
        `✅ Retrieved ${leaderboardData.length} valets for leaderboard`,
      );
      return leaderboardData;
    } catch (error) {
      logger.error('❌ Error getting enhanced leaderboard:', error);
      return [];
    }
  }

  /**
   * Get user's rank in leaderboard
   */
  async getUserRank(userId, category = 'overall') {
    try {
      // Get user's valet data
      const userData = await supabaseService.getById('valets', userId);

      if (!userData) {
        return null;
      }
      let userValue = 0;

      // Get user's value for the category
      switch (category) {
        case 'overall':
          userValue = userData.powerScore || 0;
          break;
        case 'ratings':
          userValue = userData.ratings?.overall || 0;
          break;
        case 'badges':
          userValue = userData.badges?.length || 0;
          break;
        case 'growth':
          userValue = userData.powerScoreComponents?.growth || 0;
          break;
        case 'consistency':
          userValue = userData.powerScoreComponents?.consistency || 0;
          break;
        case 'performance':
          userValue = userData.powerScoreComponents?.performance || 0;
          break;
        default:
          userValue = userData.powerScore || 0;
      }

      // Count users with higher values
      let filterField = 'powerScore';
      switch (category) {
        case 'overall':
          filterField = 'powerScore';
          break;
        case 'ratings':
          filterField = 'ratings.overall';
          break;
        case 'badges':
          filterField = 'badges';
          break;
        case 'growth':
          filterField = 'powerScoreComponents.growth';
          break;
        case 'consistency':
          filterField = 'powerScoreComponents.consistency';
          break;
        case 'performance':
          filterField = 'powerScoreComponents.performance';
          break;
        default:
          filterField = 'powerScore';
      }

      const higherCountUsers = await supabaseService.getMany('valets', {
        [filterField]: { _gt: userValue }
      });

      return {
        rank: higherCountUsers.length + 1,
        value: userValue,
        category,
        userData: {
          id: userId,
          ...userData,
        },
      };
    } catch (error) {
      logger.error('Error getting user rank:', error);
      return null;
    }
  }

  /**
   * Get leaderboard statistics
   */
  async getLeaderboardStats(category = 'overall', timeRange = 'all') {
    try {
      let queryParams = {};

      // Apply time range filter
      if (timeRange !== 'all') {
        const now = new Date();
        let startDate = new Date();

        switch (timeRange) {
          case 'today':
            startDate.setHours(0, 0, 0, 0);
            break;
          case '7d':
            startDate.setDate(now.getDate() - 7);
            break;
          case '30d':
            startDate.setDate(now.getDate() - 30);
            break;
          case '90d':
            startDate.setDate(now.getDate() - 90);
            break;
        }

        queryParams.powerScoreLastUpdated = { _gte: startDate.toISOString() };
      }

      const valets = await supabaseService.getMany('valets', queryParams);

      if (valets.length === 0) {
        return {
          totalParticipants: 0,
          averageScore: 0,
          topPerformer: null,
          risingStars: [],
          categoryDistribution: {},
        };
      }

      // Calculate statistics based on category
      let values = [];
      let topPerformer = null;
      let maxValue = -1;

      valets.forEach(valet => {
        let value = 0;

        switch (category) {
          case 'overall':
            value = valet.powerScore || 0;
            break;
          case 'ratings':
            value = valet.ratings?.overall || 0;
            break;
          case 'badges':
            value = valet.badges?.length || 0;
            break;
          case 'growth':
            value = valet.powerScoreComponents?.growth || 0;
            break;
          case 'consistency':
            value = valet.powerScoreComponents?.consistency || 0;
            break;
          case 'performance':
            value = valet.powerScoreComponents?.performance || 0;
            break;
          default:
            value = valet.powerScore || 0;
        }

        values.push(value);

        if (value > maxValue) {
          maxValue = value;
          topPerformer = valet;
        }
      });

      // Calculate average
      const averageScore =
        values.reduce((sum, value) => sum + value, 0) / values.length;

      // Find rising stars (highest growth in last 30 days)
      const risingStars = valets
        .filter(valet => valet.powerScoreComponents?.growth > 0)
        .sort(
          (a, b) =>
            (b.powerScoreComponents?.growth || 0) -
            (a.powerScoreComponents?.growth || 0),
        )
        .slice(0, 5);

      // Create distribution
      const categoryDistribution = this.createDistribution(values, category);

      return {
        totalParticipants: valets.length,
        averageScore: Math.round(averageScore * 100) / 100,
        topPerformer,
        risingStars,
        categoryDistribution,
      };
    } catch (error) {
      logger.error('Error getting leaderboard stats:', error);
      return {
        totalParticipants: 0,
        averageScore: 0,
        topPerformer: null,
        risingStars: [],
        categoryDistribution: {},
      };
    }
  }

  /**
   * Create distribution for category values
   */
  createDistribution(values, category) {
    const distribution = {};

    if (category === 'badges') {
      // For badges, create ranges
      const ranges = [
        {min: 0, max: 0, label: 'No badges'},
        {min: 1, max: 2, label: '1-2 badges'},
        {min: 3, max: 5, label: '3-5 badges'},
        {min: 6, max: 10, label: '6-10 badges'},
        {min: 11, max: Infinity, label: '11+ badges'},
      ];

      ranges.forEach(range => {
        distribution[range.label] = values.filter(
          v => v >= range.min && v <= range.max,
        ).length;
      });
    } else {
      // For other categories, create score ranges
      const ranges = [
        {min: 0, max: 20, label: '0-20'},
        {min: 21, max: 40, label: '21-40'},
        {min: 41, max: 60, label: '41-60'},
        {min: 61, max: 80, label: '61-80'},
        {min: 81, max: 100, label: '81-100'},
      ];

      ranges.forEach(range => {
        distribution[range.label] = values.filter(
          v => v >= range.min && v <= range.max,
        ).length;
      });
    }

    return distribution;
  }

  /**
   * Get nearby users (users ranked close to current user)
   */
  async getNearbyUsers(userId, category = 'overall', range = 5) {
    try {
      const userRank = await this.getUserRank(userId, category);
      if (!userRank) {return [];}

      // Get users within range
      const startRank = Math.max(1, userRank.rank - range);
      const endRank = userRank.rank + range;

      const allUsers = await this.getTopPerformers(category, 'all', endRank);

      return allUsers.slice(startRank - 1, endRank).map((user, index) => ({
        ...user,
        rank: startRank + index,
        isCurrentUser: user.id === userId,
      }));
    } catch (error) {
      logger.error('Error getting nearby users:', error);
      return [];
    }
  }

  /**
   * Get category insights
   */
  async getCategoryInsights(category = 'overall') {
    try {
      const stats = await this.getLeaderboardStats(category);
      const topPerformers = await this.getTopPerformers(category, 'all', 10);

      let insights = [];

      // Add category-specific insights
      switch (category) {
        case 'overall':
          insights = [
            {
              type: 'stat',
              title: 'Average PowerScore',
              value: stats.averageScore,
              description: 'Overall performance metric',
            },
            {
              type: 'achievement',
              title: 'Top Performer',
              value: stats.topPerformer?.name || 'None',
              description: `${stats.topPerformer?.powerScore || 0} PowerScore`,
            },
          ];
          break;

        case 'ratings':
          insights = [
            {
              type: 'stat',
              title: 'Average Rating',
              value: stats.averageScore.toFixed(1),
              description: 'Customer satisfaction metric',
            },
            {
              type: 'quality',
              title: 'Service Quality',
              value:
                stats.averageScore > 4.5
                  ? 'Excellent'
                  : stats.averageScore > 3.5
                  ? 'Good'
                  : 'Needs Improvement',
              description: 'Based on customer feedback',
            },
          ];
          break;

        case 'badges':
          const totalBadges = topPerformers.reduce(
            (sum, valet) => sum + (valet.badges?.length || 0),
            0,
          );
          insights = [
            {
              type: 'stat',
              title: 'Total Badges',
              value: totalBadges,
              description: 'Across all valets',
            },
            {
              type: 'achievement',
              title: 'Most Certified',
              value: stats.topPerformer?.name || 'None',
              description: `${stats.topPerformer?.badges?.length || 0} badges`,
            },
          ];
          break;

        case 'growth':
          insights = [
            {
              type: 'stat',
              title: 'Average Growth',
              value: `${stats.averageScore.toFixed(1)}%`,
              description: 'Performance improvement',
            },
            {
              type: 'trending',
              title: 'Rising Star',
              value: stats.risingStars[0]?.name || 'None',
              description: `${
                stats.risingStars[0]?.powerScoreComponents?.growth || 0
              }% growth`,
            },
          ];
          break;
      }

      return {
        category,
        insights,
        distribution: stats.categoryDistribution,
        totalParticipants: stats.totalParticipants,
      };
    } catch (error) {
      logger.error('Error getting category insights:', error);
      return {
        category,
        insights: [],
        distribution: {},
        totalParticipants: 0,
      };
    }
  }

  /**
   * Get valet XP summary for time period
   */
  async getValetXPSummary(valetId, timeRange = 'all') {
    try {
      let queryParams = { valetId: valetId };

      // Apply time range filter
      if (timeRange !== 'all') {
        const startDate = this.getTimeRangeStartDate(timeRange);
        if (startDate) {
          queryParams.timestamp = { _gte: startDate.toISOString() };
        }
      }

      const xpTransactions = await supabaseService.getMany('xp-transactions', queryParams);

      const summary = {
        totalXP: 0,
        assignmentXP: 0,
        milestoneXP: 0,
        badgeXP: 0,
        transactionCount: xpTransactions.length,
        lastActivity: null,
        sources: {},
      };

      xpTransactions.forEach(xp => {
        summary.totalXP += xp.xpAwarded || 0;

        // Track by source
        const source = xp.source || 'assignment';
        summary.sources[source] =
          (summary.sources[source] || 0) + (xp.xpAwarded || 0);

        // Categorize XP types
        switch (source) {
          case 'assignment':
            summary.assignmentXP += xp.xpAwarded || 0;
            break;
          case 'milestone':
            summary.milestoneXP += xp.xpAwarded || 0;
            break;
          case 'badge':
            summary.badgeXP += xp.xpAwarded || 0;
            break;
        }

        // Track latest activity
        const timestamp = xp.timestamp ? new Date(xp.timestamp) : null;
        if (timestamp && (!summary.lastActivity || timestamp > summary.lastActivity)) {
          summary.lastActivity = timestamp;
        }
      });

      return summary;
    } catch (error) {
      logger.error(`❌ Error getting XP summary for valet ${valetId}:`, error);
      return {
        totalXP: 0,
        assignmentXP: 0,
        milestoneXP: 0,
        badgeXP: 0,
        transactionCount: 0,
        lastActivity: null,
        sources: {},
      };
    }
  }

  /**
   * Get recent badges for valet
   */
  async getRecentBadges(valetId, days = 30) {
    try {
      const startDate = new Date();
      startDate.setDate(startDate.getDate() - days);

      const badges = await supabaseService.getMany('xp-transactions', {
        valetId: valetId,
        source: 'badge',
        timestamp: { _gte: startDate.toISOString() },
        _orderBy: 'timestamp:desc'
      });

      return badges.map(badge => ({
        ...badge,
        earnedAt: badge.timestamp ? new Date(badge.timestamp) : null,
      }));

    } catch (error) {
      logger.error(
        `❌ Error getting recent badges for valet ${valetId}:`,
        error,
      );
      return [];
    }
  }

  /**
   * Calculate comprehensive ranking metrics
   */
  calculateRankingMetrics(valetData, xpSummary) {
    const powerScore = valetData.powerScore || 0;
    const totalXP = xpSummary.totalXP || 0;
    const totalAssignments = valetData.totalAssignments || 0;
    const avgRating = valetData.ratings?.overall || 0;

    return {
      // Core performance metrics
      powerScore,
      totalXP,
      totalAssignments,
      avgRating,

      // Derived metrics
      xpPerAssignment:
        totalAssignments > 0 ? Math.round(totalXP / totalAssignments) : 0,
      consistencyScore: valetData.powerScoreComponents?.consistency || 0,
      growthScore: valetData.powerScoreComponents?.growth || 0,

      // Activity metrics
      recentActivity: xpSummary.lastActivity,
      streakDays: this.calculateStreakDays(valetData),

      // Gamification elements
      level: this.calculateLevel(totalXP),
      progress: this.calculateLevelProgress(totalXP),
      badges: valetData.badges?.length || 0,
    };
  }

  /**
   * Calculate valet level based on total XP (exponential progression like GemStone IV)
   */
  calculateLevel(totalXP) {
    // Exponential XP requirements - Level 100 should take ~10 years of dedicated service
    // More reasonable progression: 6% increase per level
    let level = 1;
    let xpNeeded = 100; // Starting XP for level 2
    let totalXPRequired = 0;

    while (totalXPRequired + xpNeeded <= totalXP && level < 100) {
      totalXPRequired += xpNeeded;
      level++;
      // More reasonable exponential growth: each level requires ~6% more XP
      xpNeeded = Math.floor(xpNeeded * 1.06);
    }

    // Cap at level 100 for LEGEND status
    if (totalXP >= this.getXPRequiredForLevel(100)) {
      level = 100;
    }

    // Official ODV Valet Level System with proper titles
    if (level >= 100) {return { level: 100, title: '🏁 LEGEND', color: '#FFD700' };}
    if (level >= 80) {return { level, title: '💎 Valet Titan', color: '#E8E8E8' };}
    if (level >= 70) {return { level, title: '👑 Grand Master', color: '#FFD700' };}
    if (level >= 60) {return { level, title: '🔥 Master Valet', color: '#FF4500' };}
    if (level >= 50) {return { level, title: '🐐 The GOAT', color: '#32CD32' };}
    if (level >= 40) {return { level, title: '🔬 Parkologist', color: '#4169E1' };}
    if (level >= 30)
      return {level, title: '⭐ All-Star Valet', color: '#FFD700'};
    if (level >= 20)
      return {level, title: '🏆 All-Pro Valet', color: '#FF6347'};
    if (level >= 15) {return { level, title: '🚀 Pro Valet', color: '#FF69B4' };}
    if (level >= 10)
      return {level, title: '🏅 Skilled Valet', color: '#AEA36D'};
    if (level >= 5) {return { level, title: '🎓 Apprentice', color: '#87CEEB' };}
    return {level, title: '🚗 Rookie Valet', color: '#BDC3C7'};
  }

  /**
   * Calculate total XP required for a specific level
   */
  getXPRequiredForLevel(targetLevel) {
    if (targetLevel <= 1) {return 0;}

    let totalXP = 0;
    let xpNeeded = 100; // XP needed for level 2

    for (let level = 2; level <= targetLevel; level++) {
      totalXP += xpNeeded;
      xpNeeded = Math.floor(xpNeeded * 1.06); // 6% increase each level for reasonable progression
    }

    return totalXP;
  }

  /**
   * Get next milestone for valet (exponential level progression)
   */
  getNextMilestone(totalXP) {
    const currentLevel = this.calculateLevel(totalXP);
    const nextLevel = currentLevel.level + 1;

    if (nextLevel > 100) {
      return null; // Max level reached
    }

    const nextLevelXP = this.getXPRequiredForLevel(nextLevel);
    const currentLevelXP = this.getXPRequiredForLevel(currentLevel.level);
    const xpNeededForNext = nextLevelXP - currentLevelXP;
    const xpProgressInLevel = totalXP - currentLevelXP;

    return {
      currentLevel: currentLevel.level,
      nextLevel: nextLevel,
      xpNeeded: nextLevelXP,
      remaining: nextLevelXP - totalXP,
      progress: totalXP / nextLevelXP,
      levelProgress: xpProgressInLevel / xpNeededForNext,
      reward: this.getMilestoneReward(nextLevel),
    };
  }

  /**
   * Get milestone reward description (level-based system)
   */
  getMilestoneReward(targetLevel) {
    // Special title rewards for milestone levels
    const milestoneRewards = {
      5: {
        bonus: 50,
        badge: '🎓 Apprentice',
        description: 'Learning the ropes of professional valet service',
      },
      10: {
        bonus: 100,
        badge: '🏅 Skilled Valet',
        description: 'Developing competency in all areas',
      },
      15: {
        bonus: 150,
        badge: '🚀 Pro Valet',
        description: 'Consistently professional service delivery',
      },
      20: {
        bonus: 200,
        badge: '🏆 All-Pro Valet',
        description: 'Top-tier performance and reliability',
      },
      30: {
        bonus: 300,
        badge: '⭐ All-Star Valet',
        description: 'Exceptional service that stands out',
      },
      40: {
        bonus: 400,
        badge: '🔬 Parkologist',
        description: 'Master of the science of parking',
      },
      50: {
        bonus: 500,
        badge: '🐐 The GOAT',
        description: 'Greatest Of All Time status achieved',
      },
      60: {
        bonus: 600,
        badge: '🔥 Master Valet',
        description: 'Elite mastery of valet excellence',
      },
      70: {
        bonus: 700,
        badge: '👑 Grand Master',
        description: 'Legendary valet leadership',
      },
      80: {
        bonus: 800,
        badge: '💎 Valet Titan',
        description: 'Unbreakable dedication and performance',
      },
      100: {
        bonus: 1000,
        badge: '🏁 LEGEND',
        description: 'The pinnacle of valet service achievement',
      },

    if (milestoneRewards[targetLevel]) {
      return milestoneRewards[targetLevel];
    }

    // Standard level up rewards
    return {
      bonus: Math.floor(targetLevel * 2),
      badge: `Level ${targetLevel}`,
      description: `Advanced to Level ${targetLevel} - dedication recognized!`, 
    };
  }

  /**
   * Get competition status for valet
   */
  getCompetitionStatus(valetData, rank) {
    if (rank === 1) {
      return {
        status: 'champion',
        title: '👑 Current Champion',
        message: 'You are the #1 valet! Keep up the amazing work!',
        color: '#FFD700',
      };
    } else if (rank <= 3) {
      return {
        status: 'podium',
        title: '🥇 Top Performer',
        message: `You're in the top 3! ${3 - rank + 1} spot${
          3 - rank !== 1 ? 's' : ''
        } to #1!`,
        color: '#FF6B35',
      };
    } else if (rank <= 10) {
      return {
        status: 'elite',
        title: '⭐ Elite Level',
        message: `Top 10 performance! ${10 - rank + 1} spot${
          10 - rank !== 1 ? 's' : ''
        } to elite status!`,
        color: '#AEA36D',
      };
    } else if (rank <= 25) {
      return {
        status: 'rising',
        title: '📈 Rising Star',
        message: 'Great progress! You\'re in the top 25!',
        color: '#27AE60',
      };
    } else {
      return {
        status: 'developing',
        title: '💪 Keep Pushing',
        message: 'Every assignment gets you closer to the top!',
        color: '#3498DB',
      };
    }
  }

  /**
   * Helper methods
   */
  getTimeRangeStartDate(timeRange) {
    const now = new Date();
    const startDate = new Date();

    switch (timeRange) {
      case 'today':
        startDate.setHours(0, 0, 0, 0);
        break;
      case '7d':
        startDate.setDate(now.getDate() - 7);
        break;
      case '30d':
        startDate.setDate(now.getDate() - 30);
        break;
      case '90d':
        startDate.setDate(now.getDate() - 90);
        break;
      default:
        return null;
    }

    return startDate;
  }

  calculateStreakDays(valetData) {
    // Simple streak calculation - can be enhanced with actual assignment data
    return valetData.streakDays || 0;
  }

  calculateLevelProgress(totalXP) {
    const level = this.calculateLevel(totalXP);
    const nextMilestone = this.getNextMilestone(totalXP);

    if (nextMilestone) {
      return {
        current: totalXP,
        next: nextMilestone.xp,
        progress: nextMilestone.progress,
        remaining: nextMilestone.remaining,
      };
    }

    return {current: totalXP, next: totalXP, progress: 1.0, remaining: 0};
  }

  /**
   * Enhanced batch update leaderboard rankings with XP integration
   */
  async updateLeaderboardRankings() {
    try {
      logger.debug('🔄 Updating comprehensive leaderboard rankings...');

      // Get all active valets with performance data
      const valets = await supabaseService.getMany('valets', {
        status: 'active'
      });

      logger.debug(`📊 Processing ${valets.length} active valets`);

      // Process in batches to avoid memory issues
      const batchSize = 100;
      let processed = 0;

      for (let i = 0; i < valets.length; i += batchSize) {
        const batchValets = valets.slice(i, i + batchSize);

        for (const valetData of batchValets) {
          const xpSummary = await this.getValetXPSummary(valetData.id);

          // Update valet document with comprehensive ranking data
          await supabaseService.update('valets', valetData.id, {
            totalXP: xpSummary.totalXP,
            lastXPUpdate: new Date().toISOString(),
            rankingsLastUpdated: new Date().toISOString(),
            displayLevel: this.calculateLevel(xpSummary.totalXP),
            competitionMetrics: this.calculateRankingMetrics(
              valetData,
              xpSummary,
            ),
          });
        }

        processed += batchValets.length;
        logger.debug(`✅ Processed ${processed}/${valets.length} valets`);
      }

      logger.debug(`🏆 Updated rankings for ${processed} valets`);
      return processed;
    } catch (error) {
      logger.error('❌ Error updating leaderboard rankings:', error);
      throw error;
    }
  }
}

export default new LeaderboardService();
