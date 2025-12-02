/**
 * Wisdom Distribution Manager
 * Manages the distribution of master wisdom across the valet network
 * Implements Gold Status guaranteed exposure algorithm
 * Part of Voice Intelligence Command Center Phase 3
 */

import {supabase} from '../../utils/supabase';
import supabaseService from '../supabase/SupabaseService';
import AsyncStorage from '@react-native-async-storage/async-storage';
import UnifiedAuthService from '../UnifiedAuthService';
import logger from '../../utils/logger/LoggerService.js';

class WisdomDistributionManager {
  constructor() {
    this.distributionRules = {
      goldStatus: {
        guaranteedExposure: true,
        minimumViews: 100,
        exposureWeight: 0.7, // 70% chance to show gold vs regular
        priorityBoost: 2.0,
      },
      regular: {
        guaranteedExposure: false,
        exposureWeight: 0.3,
        priorityBoost: 1.0,
      },
      freshnessDecay: {
        // New wisdom gets priority, older wisdom fades
        newBoost: 3.0, // 0-24 hours
        recentBoost: 2.0, // 1-7 days
        establishedBoost: 1.0, // 1-30 days
        veteranBoost: 0.5, // 30+ days
      }
    };
  }

  /**
   * Get next wisdom tip for user with intelligent distribution
   */
  async getNextWisdomTip(userId = null) {
    try {
      const currentUser =
        userId || UnifiedAuthService.getCurrentUser()?.firebaseUser?.uid;
      if (!currentUser) {
        return await this.getRandomWisdomTip();
      }

      // Get user's wisdom history
      const userHistory = await this.getUserWisdomHistory(currentUser);

      // Get available wisdom pool
      const wisdomPool = await this.getAvailableWisdomPool();

      // Filter out recently shown wisdom
      const filteredWisdom = this.filterRecentlyShown(wisdomPool, userHistory);

      // Apply distribution algorithm
      const selectedWisdom = this.selectWisdomByAlgorithm(
        filteredWisdom,
        userHistory,

      if (selectedWisdom) {
        // Record the distribution
        await this.recordWisdomDistribution(currentUser, selectedWisdom);
        return selectedWisdom;
      }

      return null;
    } catch (error) {
      logger.error('❌ Error getting next wisdom tip:', error);
      return await this.getRandomWisdomTip();
    }
  }

  /**
   * Get user's wisdom viewing history
   */
  async getUserWisdomHistory(userId) {
    try {
      // Get recent distributions from Supabase
      const recentDistributions = await supabaseService.getMany(
        'wisdom_distributions',
        { userId },
        { orderBy: { field: 'timestamp', ascending: false }, limit: 50 }
      );

      // Get local storage cache
      const localHistory = await AsyncStorage.getItem(
        `wisdom_history_${userId}`,
      );
      const localData = localHistory ? JSON.parse(localHistory) : [];

      // Combine and deduplicate
      return [...recentDistributions, ...localData].reduce((acc, item) => {
        if (!acc.find(existing => existing.wisdomId === item.wisdomId)) {
          acc.push(item);
        }
        return acc;
      }, []);
    } catch (error) {
      logger.error('❌ Error getting wisdom history:', error);
      return [];
    }
  }

  /**
   * Get available wisdom pool
   */
  async getAvailableWisdomPool() {
    try {
      // Try with displayAsRandomTip filter first
      let wisdomData;
      try {
        wisdomData = await supabaseService.getMany('valet_wisdom', {
          distributionStatus: 'active',
          displayAsRandomTip: true
        });
      } catch (fieldError) {
        // If displayAsRandomTip field doesn't exist, query without it
        logger.warn('displayAsRandomTip field not found, querying without filter');
        wisdomData = await supabaseService.getMany('valet_wisdom', {
          distributionStatus: 'active'
        });
      }

      return wisdomData.map(doc => ({
        id: doc.id,
        ...doc,
        distributionScore: this.calculateDistributionScore(doc),
      }));
    } catch (error) {
      logger.error('❌ Error getting wisdom pool:', error);
      return [];
    }
  }

  /**
   * Filter out recently shown wisdom
   */
  filterRecentlyShown(wisdomPool, userHistory) {
    const recentThreshold = Date.now() - 24 * 60 * 60 * 1000; // 24 hours
    const recentWisdomIds = userHistory
      .filter(h => new Date(h.timestamp).getTime() > recentThreshold)
      .map(h => h.wisdomId);

    return wisdomPool.filter(wisdom => !recentWisdomIds.includes(wisdom.id));
  }

  /**
   * Select wisdom using intelligent distribution algorithm
   */
  selectWisdomByAlgorithm(wisdomPool, userHistory) {
    if (wisdomPool.length === 0) {
      return null;
    }

    // Calculate distribution scores for each wisdom item
    const scoredWisdom = wisdomPool.map(wisdom => ({
      ...wisdom,
      distributionScore: this.calculateDistributionScore(wisdom, userHistory),
    }));

    // Sort by distribution score (highest first)
    scoredWisdom.sort((a, b) => b.distributionScore - a.distributionScore);

    // Implement weighted random selection from top candidates
    const topCandidates = scoredWisdom.slice(
      0,
      Math.min(10, scoredWisdom.length),

    return this.weightedRandomSelection(topCandidates);
  }

  /**
   * Calculate distribution score for wisdom item
   */
  calculateDistributionScore(wisdom, userHistory) {
    let score = 0;

    // Base score
    score += 1.0;

    // Gold Status boost
    if (wisdom.goldStatus) {
      score += this.distributionRules.goldStatus.priorityBoost;
    }

    // Freshness boost
    const age = Date.now() - new Date(wisdom.createdAt).getTime();
    const ageInDays = age / (24 * 60 * 60 * 1000);

    if (ageInDays <= 1) {
      score += this.distributionRules.freshnessDecay.newBoost;
    } else if (ageInDays <= 7) {
      score += this.distributionRules.freshnessDecay.recentBoost;
    } else if (ageInDays <= 30) {
      score += this.distributionRules.freshnessDecay.establishedBoost;
    } else {
      score += this.distributionRules.freshnessDecay.veteranBoost;
    }

    // Engagement boost
    const engagementScore =
      (wisdom.viewCount || 0) * 0.01 + (wisdom.engagementScore || 0) * 0.1;
    score += engagementScore;

    // Category diversity boost
    const userCategoryHistory = this.analyzeUserCategoryPreference(userHistory);
    const categoryBoost = this.calculateCategoryDiversityBoost(
      wisdom.category,
      userCategoryHistory,
    );
    score += categoryBoost;

    // Confidence boost
    score += (wisdom.confidence || 0.5) * 0.5;

    return score;
  }

  /**
   * Analyze user's category preferences
   */
  analyzeUserCategoryPreference(userHistory) {
    const categoryCounts = {};
    const recentHistory = userHistory.slice(0, 20); // Last 20 items

    recentHistory.forEach(item => {
      if (item.category) {
        categoryCounts[item.category] =
          (categoryCounts[item.category] || 0) + 1;
      }
    });

    return categoryCounts;
  }

  /**
   * Calculate category diversity boost
   */
  calculateCategoryDiversityBoost(category, userCategoryHistory) {
    const totalViews = Object.values(userCategoryHistory).reduce(
      (sum, count) => sum + count,
      0,

    if (totalViews === 0) {
      return 0;
    }

    const categoryViews = userCategoryHistory[category] || 0;
    const categoryPercentage = categoryViews / totalViews;

    // Boost categories that are under-represented
    if (categoryPercentage < 0.15) {
      return 0.5; // Diversity boost
    } else if (categoryPercentage > 0.4) {
      return -0.2; // Reduce over-represented categories
    }

    return 0;
  }

  /**
   * Weighted random selection from top candidates
   */
  weightedRandomSelection(candidates) {
    if (candidates.length === 0) {
      return null;
    }

    const totalWeight = candidates.reduce(
      (sum, candidate) => sum + candidate.distributionScore,
      0,
    );
    const randomValue = Math.random() * totalWeight;

    let currentWeight = 0;
    for (const candidate of candidates) {
      currentWeight += candidate.distributionScore;
      if (randomValue <= currentWeight) {
        return candidate;
      }
    }

    return candidates[0]; // Fallback to highest scored
  }

  /**
   * Record wisdom distribution for tracking
   */
  async recordWisdomDistribution(userId, wisdom) {
    try {
      const distributionRecord = {
        userId: userId,
        wisdomId: wisdom.id,
        category: wisdom.category,
        goldStatus: wisdom.goldStatus,
        distributionScore: wisdom.distributionScore,
        timestamp: new Date().toISOString(),
        platform: 'gseat-pro',
      };

      // Save to Supabase
      await supabase
        .from('wisdom_distributions')
        .insert(distributionRecord);

      // Update local cache
      await this.updateLocalDistributionCache(userId, distributionRecord);

      // Update wisdom view count
      await this.updateWisdomMetrics(wisdom.id);

      logger.debug('📊 Wisdom distribution recorded:', {
        wisdomId: wisdom.id,
        category: wisdom.category,
        goldStatus: wisdom.goldStatus,
        score: wisdom.distributionScore?.toFixed(2),
      });
    } catch (error) {
      logger.error('❌ Error recording wisdom distribution:', error);
    }
  }

  /**
   * Update local distribution cache
   */
  async updateLocalDistributionCache(userId, distributionRecord) {
    try {
      const cacheKey = `wisdom_history_${userId}`;
      const existingCache = await AsyncStorage.getItem(cacheKey);
      const cache = existingCache ? JSON.parse(existingCache) : [];

      // Add new record
      cache.unshift(distributionRecord);

      // Keep only last 50 records
      const trimmedCache = cache.slice(0, 50);

      await AsyncStorage.setItem(cacheKey, JSON.stringify(trimmedCache));
    } catch (error) {
      logger.error('❌ Error updating local distribution cache:', error);
    }
  }

  /**
   * Update wisdom metrics
   */
  async updateWisdomMetrics(wisdomId) {
    try {
      // Get current view count
      const { data: currentData, error: fetchError } = await supabase
        .from('valet_wisdom')
        .select('view_count')
        .eq('id', wisdomId)
        .single();

      if (fetchError) throw fetchError;

      const currentCount = currentData?.view_count || 0;

      // Update with incremented count
      await supabase
        .from('valet_wisdom')
        .update({
          view_count: currentCount + 1,
          last_shown: new Date().toISOString(),
        })
        .eq('id', wisdomId);
    } catch (error) {
      logger.error('❌ Error updating wisdom metrics:', error);
    }
  }

  /**
   * Get random wisdom tip (fallback method)
   */
  async getRandomWisdomTip() {
    try {
      // Query Supabase for active wisdom
      const { data: wisdomItems, error } = await supabase
        .from('valet_wisdom')
        .select('*')
        .eq('distribution_status', 'active')
        .eq('display_as_random_tip', true)
        .limit(20);

      if (error) {
        logger.warn('[WARN] Firestore query called - migrating to Supabase table: valet_wisdom');
        throw error;
      }

      if (!wisdomItems || wisdomItems.length === 0) {
        return null;
      }

      // Prioritize Gold Status items
      const goldItems = wisdomItems.filter(item => item.gold_status);
      const regularItems = wisdomItems.filter(item => !item.gold_status);

      // 70% chance to show Gold Status if available
      const showGold = goldItems.length > 0 && Math.random() < 0.7;
      const selectedPool = showGold ? goldItems : regularItems;

      if (selectedPool.length === 0) {
        logger.debug('⚠️ No items in selected pool');
        return null;
      }

      return selectedPool[Math.floor(Math.random() * selectedPool.length)];
    } catch (error) {
      console.log('error: ', error);
      // logger.error('❌ Error getting random wisdom tip:', error);
      return null;
    }
  }

  /**
   * Get wisdom distribution analytics
   */
  async getDistributionAnalytics(userId = null) {
    try {
      const currentUser =
        userId || UnifiedAuthService.getCurrentUser()?.firebaseUser?.uid;
      if (!currentUser) {
        return null;
      }

      const history = await this.getUserWisdomHistory(currentUser);

      const analytics = {
        totalViewed: history.length,
        categoriesViewed: {},
        goldStatusViewed: 0,
        averageEngagement: 0,
        lastWeekViewed: 0,
      };

      const oneWeekAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;

      history.forEach(item => {
        // Category breakdown
        if (item.category) {
          analytics.categoriesViewed[item.category] =
            (analytics.categoriesViewed[item.category] || 0) + 1;
        }

        // Gold status count
        if (item.goldStatus) {
          analytics.goldStatusViewed++;
        }

        // Recent activity
        if (new Date(item.timestamp).getTime() > oneWeekAgo) {
          analytics.lastWeekViewed++;
        }
      });

      return analytics;
    } catch (error) {
      logger.error('❌ Error getting distribution analytics:', error);
      return null;
    }
  }

  /**
   * Force distribute Gold Status wisdom to all users
   */
  async forceDistributeGoldStatus(wisdomId) {
    try {
      // Get all active users from Supabase
      const { data: users, error } = await supabase
        .from('users')
        .select('id')
        .eq('status', 'active');

      if (error) throw error;

      const distributionPromises = users.map(async user => {
        // Create high-priority distribution record
        const distributionRecord = {
          userId: user.id,
          wisdomId: wisdomId,
          distributionType: 'gold_force_push',
          priority: 'immediate',
          timestamp: new Date().toISOString(),
          platform: 'system',
        };

        return supabase
          .from('wisdom_distributions')
          .insert(distributionRecord);
      });

      await Promise.all(distributionPromises);

      logger.debug(
        '🌟 Gold Status wisdom force-distributed to all users:',
        wisdomId,
      );
    } catch (error) {
      logger.error('❌ Error force distributing Gold Status wisdom:', error);
    }
  }
}

export default new WisdomDistributionManager();
