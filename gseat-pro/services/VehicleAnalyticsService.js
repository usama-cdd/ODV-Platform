import { supabase } from '../utils/supabase';
import logger from '../utils/logger/LoggerService';

/**
 * VehicleAnalyticsService - Data analysis for vehicle models
 *
 * Features:
 * - Track most/least popular models
 * - Discover rarest finds
 * - Analyze parking patterns
 * - Leaderboards for discoveries
 * - Real-time stats for gamification
 */
class VehicleAnalyticsService {
  /**
   * Get most popular vehicle models parked
   * @param {number} limit - Number of results
   * @param {string} locationId - Optional location filter
   */
  async getMostPopularModels(limit = 10, locationId = null) {
    try {
      let query = supabase
        .from('vehicle_models')
        .select('*')
        .order('total_parked', { ascending: false })
        .limit(limit);

      const { data, error } = await query;
      if (error) throw error;

      return data;
    } catch (error) {
      logger.error('Error getting popular models:', error);
      return [];
    }
  }

  /**
   * Get rarest models ever parked
   * @param {number} limit - Number of results
   */
  async getRarestFinds(limit = 10) {
    try {
      const { data, error } = await supabase
        .from('vehicle_models')
        .select('*')
        .in('rarity_tier', ['legendary', 'epic', 'rare'])
        .gt('total_parked', 0)
        .order('rarity_score', { ascending: false })
        .order('total_parked', { ascending: true })
        .limit(limit);

      if (error) throw error;

      return data;
    } catch (error) {
      logger.error('Error getting rarest finds:', error);
      return [];
    }
  }

  /**
   * Get undiscovered models (never been parked)
   * Perfect for showing what's still out there to find!
   */
  async getUndiscoveredModels(rarityTier = null) {
    try {
      let query = supabase
        .from('vehicle_models')
        .select('*')
        .eq('total_parked', 0);

      if (rarityTier) {
        query = query.eq('rarity_tier', rarityTier);
      }

      query = query.order('rarity_score', { ascending: false });

      const { data, error } = await query;
      if (error) throw error;

      return data;
    } catch (error) {
      logger.error('Error getting undiscovered models:', error);
      return [];
    }
  }

  /**
   * Get discovery leaderboard - who found the most rare vehicles
   * @param {string} timeframe - 'all', 'month', 'week', 'day'
   * @param {number} limit - Number of valets to return
   */
  async getDiscoveryLeaderboard(timeframe = 'all', limit = 10) {
    try {
      let query = `
        SELECT
          valet_id,
          COUNT(*) as total_discoveries,
          SUM(xp_awarded) as total_xp,
          COUNT(CASE WHEN is_first_ever THEN 1 END) as first_discoveries,
          COUNT(CASE WHEN is_first_at_location THEN 1 END) as location_discoveries,
          MAX(discovered_at) as last_discovery
        FROM model_discoveries
      `;

      // Add time filter
      if (timeframe !== 'all') {
        const timeMap = {
          day: '1 day',
          week: '7 days',
          month: '30 days',
        };
        query += ` WHERE discovered_at >= NOW() - INTERVAL '${timeMap[timeframe]}'`;
      }

      query += `
        GROUP BY valet_id
        ORDER BY total_xp DESC, total_discoveries DESC
        LIMIT ${limit}
      `;

      const { data, error } = await supabase.rpc('execute_raw_sql', { sql: query });
      if (error) throw error;

      return data;
    } catch (error) {
      logger.error('Error getting discovery leaderboard:', error);
      return [];
    }
  }

  /**
   * Get valet's personal discovery stats
   */
  async getValetDiscoveryStats(valetId) {
    try {
      const { data, error } = await supabase
        .from('model_discoveries')
        .select(`
          *,
          model:vehicle_models(*)
        `)
        .eq('valet_id', valetId)
        .order('discovered_at', { ascending: false });

      if (error) throw error;

      // Calculate stats
      const stats = {
        totalDiscoveries: data.length,
        totalXP: data.reduce((sum, d) => sum + (d.xp_awarded || 0), 0),
        firstEverDiscoveries: data.filter(d => d.is_first_ever).length,
        legendaryFinds: data.filter(d => d.model?.rarity_tier === 'legendary').length,
        epicFinds: data.filter(d => d.model?.rarity_tier === 'epic').length,
        rareFinds: data.filter(d => d.model?.rarity_tier === 'rare').length,
        recentDiscoveries: data.slice(0, 5),
        rarestFind: data.reduce((rarest, current) => {
          if (!rarest || (current.model?.rarity_score || 0) > (rarest.model?.rarity_score || 0)) {
            return current;
          }
          return rarest;
        }, null),
      };

      return stats;
    } catch (error) {
      logger.error('Error getting valet discovery stats:', error);
      return null;
    }
  }

  /**
   * Get model distribution by rarity tier
   */
  async getModelDistribution() {
    try {
      const { data, error } = await supabase
        .from('vehicle_models')
        .select('rarity_tier, total_parked')
        .gt('total_parked', 0);

      if (error) throw error;

      const distribution = {
        common: { count: 0, total_parked: 0 },
        uncommon: { count: 0, total_parked: 0 },
        rare: { count: 0, total_parked: 0 },
        epic: { count: 0, total_parked: 0 },
        legendary: { count: 0, total_parked: 0 },
      };

      data.forEach(model => {
        const tier = model.rarity_tier;
        if (distribution[tier]) {
          distribution[tier].count += 1;
          distribution[tier].total_parked += model.total_parked;
        }
      });

      return distribution;
    } catch (error) {
      logger.error('Error getting model distribution:', error);
      return null;
    }
  }

  /**
   * Get recent discoveries across all valets
   * Great for showing what's been found lately!
   */
  async getRecentDiscoveries(limit = 20) {
    try {
      const { data, error } = await supabase
        .from('model_discoveries')
        .select(`
          *,
          model:vehicle_models(*)
        `)
        .order('discovered_at', { ascending: false })
        .limit(limit);

      if (error) throw error;

      return data;
    } catch (error) {
      logger.error('Error getting recent discoveries:', error);
      return [];
    }
  }

  /**
   * Get legendary discoveries (first ever finds of rare vehicles)
   */
  async getLegendaryDiscoveries(limit = 50) {
    try {
      const { data, error } = await supabase
        .from('model_discoveries')
        .select(`
          *,
          model:vehicle_models(*)
        `)
        .eq('is_first_ever', true)
        .in('model.rarity_tier', ['legendary', 'epic', 'rare'])
        .order('discovered_at', { ascending: false })
        .limit(limit);

      if (error) throw error;

      return data;
    } catch (error) {
      logger.error('Error getting legendary discoveries:', error);
      return [];
    }
  }

  /**
   * Search for a specific model
   */
  async searchModels(query, limit = 10) {
    try {
      const { data, error } = await supabase
        .from('vehicle_models')
        .select('*')
        .or(`make_name.ilike.%${query}%,model_name.ilike.%${query}%`)
        .order('rarity_score', { ascending: false })
        .limit(limit);

      if (error) throw error;

      return data;
    } catch (error) {
      logger.error('Error searching models:', error);
      return [];
    }
  }

  /**
   * Get model details with discovery history
   */
  async getModelDetails(modelId) {
    try {
      const [modelResult, discoveriesResult] = await Promise.all([
        supabase
          .from('vehicle_models')
          .select('*')
          .eq('id', modelId)
          .single(),
        supabase
          .from('model_discoveries')
          .select('*')
          .eq('model_id', modelId)
          .order('discovered_at', { ascending: false })
          .limit(10),
      ]);

      if (modelResult.error) throw modelResult.error;

      return {
        model: modelResult.data,
        discoveries: discoveriesResult.data || [],
      };
    } catch (error) {
      logger.error('Error getting model details:', error);
      return null;
    }
  }

  /**
   * Get "Pokédex" completion rate for a valet
   * How many unique models have they discovered vs total available
   */
  async getPokedexCompletion(valetId) {
    try {
      const [discoveredResult, totalResult] = await Promise.all([
        supabase
          .from('model_discoveries')
          .select('model_id', { count: 'exact', head: true })
          .eq('valet_id', valetId),
        supabase
          .from('vehicle_models')
          .select('id', { count: 'exact', head: true })
          .eq('is_active', true),
      ]);

      const discovered = discoveredResult.count || 0;
      const total = totalResult.count || 1;
      const percentage = ((discovered / total) * 100).toFixed(1);

      return {
        discovered,
        total,
        percentage,
        remaining: total - discovered,
      };
    } catch (error) {
      logger.error('Error getting Pokédex completion:', error);
      return null;
    }
  }

  /**
   * Get achievement progress for a valet
   */
  async getAchievementProgress(valetId) {
    try {
      const stats = await this.getValetDiscoveryStats(valetId);
      const pokedex = await this.getPokedexCompletion(valetId);

      const achievements = [
        {
          id: 'first_steps',
          name: 'First Steps',
          description: 'Park your first vehicle',
          progress: stats.totalDiscoveries > 0 ? 1 : 0,
          target: 1,
          completed: stats.totalDiscoveries > 0,
          emoji: '👶',
        },
        {
          id: 'collector',
          name: 'Collector',
          description: 'Discover 50 unique models',
          progress: stats.totalDiscoveries,
          target: 50,
          completed: stats.totalDiscoveries >= 50,
          emoji: '🎯',
        },
        {
          id: 'rare_hunter',
          name: 'Rare Hunter',
          description: 'Find 10 rare vehicles',
          progress: stats.rareFinds,
          target: 10,
          completed: stats.rareFinds >= 10,
          emoji: '💎',
        },
        {
          id: 'epic_seeker',
          name: 'Epic Seeker',
          description: 'Find 5 epic vehicles',
          progress: stats.epicFinds,
          target: 5,
          completed: stats.epicFinds >= 5,
          emoji: '🏆',
        },
        {
          id: 'legend',
          name: 'Legend',
          description: 'Find a legendary vehicle',
          progress: stats.legendaryFinds,
          target: 1,
          completed: stats.legendaryFinds >= 1,
          emoji: '🦄',
        },
        {
          id: 'pioneer',
          name: 'Pioneer',
          description: 'Be the first to discover a model',
          progress: stats.firstEverDiscoveries,
          target: 1,
          completed: stats.firstEverDiscoveries >= 1,
          emoji: '🚀',
        },
        {
          id: 'master_collector',
          name: 'Master Collector',
          description: 'Complete 50% of the Pokédex',
          progress: parseFloat(pokedex.percentage),
          target: 50,
          completed: parseFloat(pokedex.percentage) >= 50,
          emoji: '🎓',
        },
      ];

      return achievements;
    } catch (error) {
      logger.error('Error getting achievement progress:', error);
      return [];
    }
  }
}

// Export singleton instance
export default new VehicleAnalyticsService();
