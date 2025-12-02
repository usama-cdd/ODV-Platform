// Migrated from Firebase to pure Supabase
// services/RatingService.js
// Service for managing ratings, aggregations, and PowerScore calculations

import supabaseService from './supabase/SupabaseService';
import logger from '../utils/logger/LoggerService.js';
import {
  VALET_ATTRIBUTES,
  RATING_SOURCES,
  RATING_WEIGHTS,
  RATING_LIMITS,
  POWERSCORE_FACTORS,
  calculateWeightedRating,
  calculateAttributeScore,
  calculatePowerScore,
  convertStarsToScore,
  convertScoreToStars,
} from '../models/ratingSystem';

class RatingService {
  /**
   * Check if a user can rate a specific valet
   */
  async canUserRateValet(raterId, valetId, raterType) {
    try {
      const now = new Date();
      const monthKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;

      // Get monthly limit for this rater type
      const limitKey = `${raterType.toUpperCase()}_PER_VALET_PER_MONTH`;
      const monthlyLimit = RATING_LIMITS[limitKey] || 1;

      // Check existing ratings this month
      const existingRatings = await supabaseService.getMany('ratings', {
        valetId: valetId,
        raterId: raterId,
        raterType: raterType,
        month: monthKey
      });
      
      // Special case: valets can't rate themselves
      if (raterType === 'valet' && raterId === valetId) {
        return { canRate: false, reason: 'Cannot rate yourself' };
      }

      const canRate = existingRatings.length < monthlyLimit;
      const reason = canRate ? null : `Monthly limit of ${monthlyLimit} rating(s) reached`;

      return { canRate, reason, ratingsThisMonth: existingRatings.length, monthlyLimit };
    } catch (error) {
      logger.error('Error checking rating eligibility:', error);
      return { canRate: false, reason: 'Error checking eligibility' };
    }
  }

  /**
   * Get all ratings for a specific valet
   */
  async getValetRatings(valetId, options = {}) {
    try {
      const {
        limit = 50,
        raterType = null,
        startDate = null,
        endDate = null,
        includeComments = true
      } = options;

      let queryParams = {
        valetId: valetId,
        _orderBy: 'timestamp:desc'
      };

      if (raterType) {
        queryParams.raterType = raterType;
      }

      if (startDate) {
        queryParams.timestamp = { _gte: startDate.toISOString() };
      }

      if (endDate) {
        if (queryParams.timestamp) {
          queryParams.timestamp._lte = endDate.toISOString();
        } else {
          queryParams.timestamp = { _lte: endDate.toISOString() };
        }
      }

      if (limit) {
        queryParams._limit = limit;
      }

      const ratings = await supabaseService.getMany('ratings', queryParams);

      return ratings.map(data => {
        return {
          ...data,
          timestamp: data.timestamp ? new Date(data.timestamp) : null,
          // Hide sensitive info if not including comments
          comment: includeComments ? data.comment : null,
          raterName: includeComments ? data.raterName : 'Anonymous',
        };
      });
    } catch (error) {
      logger.error('Error getting valet ratings:', error);
      return [];
    }
  }

  /**
   * Get rating statistics for a valet
   */
  async getValetRatingStats(valetId) {
    try {
      const ratings = await supabaseService.getMany('ratings', {
        valetId: valetId
      });

      if (ratings.length === 0) {
        return this.getEmptyStats();
      }
      
      // Group by rater type
      const statsByType = {};
      const attributeStats = {};
      
      ratings.forEach(rating => {
        const { raterType, overallScore, attributeScores = {} } = rating;
        
        // Initialize rater type stats
        if (!statsByType[raterType]) {
          statsByType[raterType] = {
            count: 0,
            total: 0,
            average: 0,
            ratings: [],
          };
        }
        
        // Update rater type stats
        statsByType[raterType].count++;
        statsByType[raterType].total += overallScore;
        statsByType[raterType].ratings.push(overallScore);
        
        // Process attribute scores
        Object.entries(attributeScores).forEach(([attr, score]) => {
          if (!attributeStats[attr]) {
            attributeStats[attr] = {
              count: 0,
              total: 0,
              average: 0,
              byRaterType: {},
            };
          }
          
          attributeStats[attr].count++;
          attributeStats[attr].total += score;
          
          if (!attributeStats[attr].byRaterType[raterType]) {
            attributeStats[attr].byRaterType[raterType] = {
              count: 0,
              total: 0,
              average: 0,
            };
          }
          
          attributeStats[attr].byRaterType[raterType].count++;
          attributeStats[attr].byRaterType[raterType].total += score;
        });
      });
      
      // Calculate averages
      Object.values(statsByType).forEach(stats => {
        stats.average = stats.total / stats.count;
      });
      
      Object.values(attributeStats).forEach(stats => {
        stats.average = stats.total / stats.count;
        Object.values(stats.byRaterType).forEach(typeStats => {
          typeStats.average = typeStats.total / typeStats.count;
        });
      });
      
      // Calculate weighted overall rating
      const overallRating = calculateWeightedRating(
        Object.fromEntries(
          Object.entries(statsByType).map(([type, stats]) => [type, stats.average])
        )
      );
      
      return {
        overallRating,
        overallStars: convertScoreToStars(overallRating),
        totalRatings: ratings.length,
        statsByType,
        attributeStats,
        recentRatings: ratings.slice(0, 10),
      };
    } catch (error) {
      logger.error('Error getting valet rating stats:', error);
      return this.getEmptyStats();
    }
  }

  /**
   * Get empty stats structure
   */
  getEmptyStats() {
    return {
      overallRating: 0,
      overallStars: 0,
      totalRatings: 0,
      statsByType: {},
      attributeStats: {},
      recentRatings: [],
    };
  }

  /**
   * Calculate and update PowerScore for a valet
   */
  async updateValetPowerScore(valetId) {
    try {
      const valetData = await supabaseService.getById('valets', valetId);

      if (!valetData) {
        logger.error('Valet not found:', valetId);
        return;
      }
      
      // Get rating stats
      const ratingStats = await this.getValetRatingStats(valetId);
      
      // Get other performance data
      const badges = valetData.badges || [];
      const performance = valetData.performance || {};
      const consistency = await this.calculateConsistency(valetId);
      const growth = await this.calculateGrowth(valetId);
      
      // Calculate PowerScore components
      const components = {
        ratings: ratingStats.overallRating,
        badges: Math.min(badges.length * 3, 30), // Max 30 points, 3 per badge
        performance: performance.averageSpeed || 0,
        consistency: consistency,
        growth: growth,
      };
      
      // Calculate final PowerScore
      const powerScore = Math.round(
        (components.ratings * POWERSCORE_FACTORS.ratings.weight) +
        (components.badges * POWERSCORE_FACTORS.badges.weight) +
        (components.performance * POWERSCORE_FACTORS.performance.weight) +
        (components.consistency * POWERSCORE_FACTORS.consistency.weight) +
        (components.growth * POWERSCORE_FACTORS.growth.weight)
      );

      // Update valet document
      await supabaseService.update('valets', valetId, {
        powerScore: Math.min(powerScore, 100),
        powerScoreComponents: components,
        ratingStats: ratingStats,
        powerScoreLastUpdated: new Date().toISOString(),
      });
      
      logger.debug(`PowerScore updated for valet ${valetId}:`, powerScore);
      
      return { powerScore, components };
    } catch (error) {
      logger.error('Error updating PowerScore:', error);
      throw error;
    }
  }

  /**
   * Calculate consistency score based on rating variance
   */
  async calculateConsistency(valetId) {
    try {
      const recentRatings = await this.getValetRatings(valetId, { limit: 20 });
      
      if (recentRatings.length < 3) {
        return 50; // Default consistency score
      }
      
      const scores = recentRatings.map(r => r.overallScore);
      const average = scores.reduce((a, b) => a + b, 0) / scores.length;
      
      // Calculate variance
      const variance = scores.reduce((sum, score) => sum + Math.pow(score - average, 2), 0) / scores.length;
      const standardDeviation = Math.sqrt(variance);
      
      // Convert to consistency score (lower deviation = higher consistency)
      const consistencyScore = Math.max(0, 100 - (standardDeviation * 2));
      
      return Math.round(consistencyScore);
    } catch (error) {
      logger.error('Error calculating consistency:', error);
      return 50;
    }
  }

  /**
   * Calculate growth score based on rating improvement
   */
  async calculateGrowth(valetId) {
    try {
      const allRatings = await this.getValetRatings(valetId, { limit: 50 });
      
      if (allRatings.length < 5) {
        return 0; // Not enough data
      }
      
      // Compare first 25% vs last 25% of ratings
      const firstQuarter = allRatings.slice(-Math.floor(allRatings.length / 4));
      const lastQuarter = allRatings.slice(0, Math.floor(allRatings.length / 4));
      
      const firstAverage = firstQuarter.reduce((sum, r) => sum + r.overallScore, 0) / firstQuarter.length;
      const lastAverage = lastQuarter.reduce((sum, r) => sum + r.overallScore, 0) / lastQuarter.length;
      
      // Calculate growth percentage
      const growth = ((lastAverage - firstAverage) / firstAverage) * 100;
      
      // Convert to 0-100 scale
      return Math.max(0, Math.min(100, 50 + growth));
    } catch (error) {
      logger.error('Error calculating growth:', error);
      return 0;
    }
  }

  /**
   * Get top rated valets
   */
  async getTopRatedValets(limit = 10) {
    try {
      const valets = await supabaseService.getMany('valets', {
        powerScore: { _gt: 0 },
        _orderBy: 'powerScore:desc',
        _limit: limit
      });

      return valets;
    } catch (error) {
      logger.error('Error getting top rated valets:', error);
      return [];
    }
  }

  /**
   * Get rating analytics for a client or location
   */
  async getLocationRatingAnalytics(locationId, timeRange = '30d') {
    try {
      const startDate = new Date();
      
      switch (timeRange) {
        case '7d':
          startDate.setDate(startDate.getDate() - 7);
          break;
        case '30d':
          startDate.setDate(startDate.getDate() - 30);
          break;
        case '90d':
          startDate.setDate(startDate.getDate() - 90);
          break;
        default:
          startDate.setDate(startDate.getDate() - 30);
      }
      
      const ratings = await supabaseService.getMany('ratings', {
        'context.locationId': locationId,
        timestamp: { _gte: startDate.toISOString() }
      });

      if (ratings.length === 0) {
        return this.getEmptyLocationStats();
      }
      
      // Calculate analytics
      const totalRatings = ratings.length;
      const averageRating = ratings.reduce((sum, r) => sum + r.overallScore, 0) / totalRatings;
      const averageStars = convertScoreToStars(averageRating);
      
      // Rating distribution
      const distribution = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
      ratings.forEach(r => {
        const stars = convertScoreToStars(r.overallScore);
        distribution[stars]++;
      });
      
      // Top and bottom performing valets
      const valetPerformance = {};
      ratings.forEach(r => {
        if (!valetPerformance[r.valetId]) {
          valetPerformance[r.valetId] = {
            valetId: r.valetId,
            valetName: r.valetName,
            ratings: [],
            average: 0,
          };
        }
        valetPerformance[r.valetId].ratings.push(r.overallScore);
      });
      
      Object.values(valetPerformance).forEach(valet => {
        valet.average = valet.ratings.reduce((a, b) => a + b, 0) / valet.ratings.length;
      });
      
      const sortedValets = Object.values(valetPerformance).sort((a, b) => b.average - a.average);
      
      return {
        totalRatings,
        averageRating,
        averageStars,
        distribution,
        topPerformers: sortedValets.slice(0, 5),
        bottomPerformers: sortedValets.slice(-3),
        timeRange,
        locationId,
      };
    } catch (error) {
      logger.error('Error getting location analytics:', error);
      return this.getEmptyLocationStats();
    }
  }

  /**
   * Get empty location stats
   */
  getEmptyLocationStats() {
    return {
      totalRatings: 0,
      averageRating: 0,
      averageStars: 0,
      distribution: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 },
      topPerformers: [],
      bottomPerformers: [],
      timeRange: '30d',
      locationId: null,
    };
  }

  /**
   * Update all PowerScores (for batch processing)
   */
  async updateAllPowerScores() {
    try {
      const valets = await supabaseService.getMany('valets', {});

      const updatePromises = valets.map(valet =>
        this.updateValetPowerScore(valet.id)
      );

      await Promise.all(updatePromises);

      logger.debug(`Updated PowerScores for ${valets.length} valets`);
    } catch (error) {
      logger.error('Error updating all PowerScores:', error);
      throw error;
    }
  }

  /**
   * Submit a rating (wrapper for the component)
   */
  async submitRating(ratingData) {
    try {
      // Validate rating data
      if (!ratingData.valetId || !ratingData.overallRating || !ratingData.raterType) {
        throw new Error('Missing required rating data');
      }
      
      // Check if user can rate
      const eligibility = await this.canUserRateValet(
        ratingData.raterId,
        ratingData.valetId,
        ratingData.raterType
      );
      
      if (!eligibility.canRate) {
        throw new Error(eligibility.reason);
      }
      
      // Add timestamp and month
      const now = new Date();
      const monthKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
      
      const completeRatingData = {
        ...ratingData,
        timestamp: new Date().toISOString(),
        month: monthKey,
        overallScore: convertStarsToScore(ratingData.overallRating),
        attributeScores: Object.fromEntries(
          Object.entries(ratingData.attributes || {}).map(([attr, rating]) => [
            attr,
            convertStarsToScore(rating)
          ])
        ),
      };
      
      // Save to Supabase
      const rating = await supabaseService.create('ratings', completeRatingData);

      // Update valet PowerScore
      await this.updateValetPowerScore(ratingData.valetId);

      return rating;
    } catch (error) {
      logger.error('Error submitting rating:', error);
      throw error;
    }
  }
}

export default new RatingService();