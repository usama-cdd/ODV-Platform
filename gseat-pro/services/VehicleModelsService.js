/**
 * VehicleModelsService - Fetches vehicle models library from database
 */
import {supabase} from '../config/supabaseConfig';

class VehicleModelsService {
  /**
   * Get all unique body styles
   * @returns {Promise<Array>} Array of body styles with counts
   */
  static async getBodyStyles() {
    try {
      const {data, error} = await supabase
        .from('vehicle_models')
        .select('body_style')
        .eq('is_active', true);

      if (error) {
        console.error('[VehicleModelsService] Error fetching body styles:', error);
        return [];
      }

      // Group and count
      const counts = {};
      data.forEach(item => {
        counts[item.body_style] = (counts[item.body_style] || 0) + 1;
      });

      return Object.entries(counts)
        .map(([style, count]) => ({style, count}))
        .sort((a, b) => b.count - a.count);
    } catch (err) {
      console.error('[VehicleModelsService] Error in getBodyStyles:', err);
      return [];
    }
  }

  /**
   * Get models for a specific make and body style
   * @param {string} make - Vehicle make
   * @param {string} bodyStyle - Optional body style filter
   * @returns {Promise<Array>} Array of model names sorted by popularity
   */
  static async getModelsForMake(make, bodyStyle = null) {
    try {
      let query = supabase
        .from('vehicle_models')
        .select('model_name, body_style, rarity_tier, rarity_score')
        .eq('make_name', make)
        .eq('is_active', true)
        .order('rarity_score', {ascending: true}); // Lower score = more common

      if (bodyStyle) {
        query = query.eq('body_style', bodyStyle);
      }

      const {data, error} = await query;

      if (error) {
        console.error('[VehicleModelsService] Error fetching models:', error);
        return [];
      }

      return data.map(m => ({
        model: m.model_name,
        bodyStyle: m.body_style,
        rarity: m.rarity_tier,
      }));
    } catch (err) {
      console.error('[VehicleModelsService] Error in getModelsForMake:', err);
      return [];
    }
  }

  /**
   * Get all models for a body style (for manual selection)
   * @param {string} bodyStyle - Body style filter
   * @returns {Promise<Array>} Array of {make, model} grouped by make
   */
  static async getModelsByBodyStyle(bodyStyle) {
    try {
      const {data, error} = await supabase
        .from('vehicle_models')
        .select('make_name, model_name, rarity_score')
        .eq('body_style', bodyStyle)
        .eq('is_active', true)
        .order('make_name')
        .order('rarity_score', {ascending: true});

      if (error) {
        console.error('[VehicleModelsService] Error fetching models by body style:', error);
        return [];
      }

      // Group by make
      const grouped = {};
      data.forEach(item => {
        if (!grouped[item.make_name]) {
          grouped[item.make_name] = [];
        }
        grouped[item.make_name].push(item.model_name);
      });

      return Object.entries(grouped).map(([make, models]) => ({
        make,
        models,
      }));
    } catch (err) {
      console.error('[VehicleModelsService] Error in getModelsByBodyStyle:', err);
      return [];
    }
  }

  /**
   * Search models by partial text
   * @param {string} searchText - Search query
   * @returns {Promise<Array>} Matching models
   */
  static async searchModels(searchText) {
    try {
      const {data, error} = await supabase
        .from('vehicle_models')
        .select('make_name, model_name, body_style')
        .or(`make_name.ilike.%${searchText}%,model_name.ilike.%${searchText}%`)
        .eq('is_active', true)
        .limit(20);

      if (error) {
        console.error('[VehicleModelsService] Error searching models:', error);
        return [];
      }

      return data.map(m => ({
        make: m.make_name,
        model: m.model_name,
        bodyStyle: m.body_style,
      }));
    } catch (err) {
      console.error('[VehicleModelsService] Error in searchModels:', err);
      return [];
    }
  }
}

export default VehicleModelsService;
