import { supabase } from '../utils/supabase';
import logger from '../utils/logger/LoggerService';

/**
 * VehicleDiscoveryService - Pokémon-style vehicle discovery system
 *
 * Tracks when valets discover new vehicle models and awards XP/achievements
 */
class VehicleDiscoveryService {
  /**
   * Check if parking this vehicle creates a discovery
   * Call this when a vehicle is parked to check for rare finds!
   *
   * @param {Object} params
   * @param {string} params.vehicleId - Vehicle ID from vehicles table
   * @param {string} params.valetId - Valet who parked it
   * @param {string} params.locationId - Where it was parked
   * @param {string} params.ticketId - Ticket ID
   * @returns {Object} Discovery info or null
   */
  async checkForDiscovery({ vehicleId, valetId, locationId, ticketId }) {
    try {
      logger.debug('🔍 Checking for vehicle discovery...');

      // Get vehicle details with model info
      const { data: vehicle, error: vehicleError } = await supabase
        .from('vehicles')
        .select(`
          *,
          make_info:vehicle_makes(*)
        `)
        .eq('id', vehicleId)
        .single();

      if (vehicleError || !vehicle) {
        logger.debug('Vehicle not found');
        return null;
      }

      // Find matching model
      const { data: model, error: modelError } = await supabase
        .from('vehicle_models')
        .select('*')
        .eq('make_name', vehicle.make)
        .eq('model_name', vehicle.model)
        .maybeSingle();

      if (modelError) {
        logger.error('Error fetching model:', modelError);
        return null;
      }

      // If model doesn't exist, this is a new model discovery!
      if (!model) {
        logger.info('🆕 NEW MODEL DISCOVERED! Creating model entry...');
        return await this.createNewModelDiscovery({
          vehicle,
          valetId,
          locationId,
          ticketId,
        });
      }

      // Check if this is a notable discovery
      const discovery = await this.checkDiscoveryType({
        model,
        valetId,
        locationId,
        ticketId,
      });

      return discovery;
    } catch (error) {
      logger.error('Error checking for discovery:', error);
      return null;
    }
  }

  /**
   * Create a new model when a valet discovers an unlisted vehicle
   */
  async createNewModelDiscovery({ vehicle, valetId, locationId, ticketId }) {
    try {
      // Create the model (defaults to common unless manually upgraded)
      const { data: newModel, error: createError } = await supabase
        .from('vehicle_models')
        .insert({
          make_id: vehicle.make_info?.id,
          make_name: vehicle.make,
          model_name: vehicle.model,
          rarity_tier: 'uncommon', // New models start as uncommon
          rarity_score: 20,
          body_style: 'unknown',
          first_discovered_at: new Date().toISOString(),
          first_discovered_by: valetId,
          first_discovered_location: locationId,
          total_parked: 1,
        })
        .select()
        .single();

      if (createError) throw createError;

      logger.info(`✨ NEW MODEL CREATED: ${newModel.make_name} ${newModel.model_name}`);

      // Create discovery record
      return await this.recordDiscovery({
        model: newModel,
        valetId,
        locationId,
        ticketId,
        isFirstEver: true,
        isFirstAtLocation: true,
        isFirstForValet: true,
      });
    } catch (error) {
      logger.error('Error creating new model:', error);
      return null;
    }
  }

  /**
   * Check what type of discovery this is (first ever, first at location, etc.)
   */
  async checkDiscoveryType({ model, valetId, locationId, ticketId }) {
    try {
      // Check discovery flags
      const isFirstEver = model.total_parked === 0;

      let isFirstAtLocation = false;
      let isFirstForValet = false;

      if (!isFirstEver) {
        // Check if first at this location
        const { count: locationCount } = await supabase
          .from('model_discoveries')
          .select('*', { count: 'exact', head: true })
          .eq('model_id', model.id)
          .eq('location_id', locationId);

        isFirstAtLocation = locationCount === 0;

        // Check if first for this valet
        const { count: valetCount } = await supabase
          .from('model_discoveries')
          .select('*', { count: 'exact', head: true })
          .eq('model_id', model.id)
          .eq('valet_id', valetId);

        isFirstForValet = valetCount === 0;
      } else {
        // If first ever, it's automatically first at location and first for valet
        isFirstAtLocation = true;
        isFirstForValet = true;
      }

      // Only create discovery if it's notable (uncommon+, or any "first")
      const isNotable =
        isFirstEver ||
        isFirstAtLocation ||
        isFirstForValet ||
        ['uncommon', 'rare', 'epic', 'legendary'].includes(model.rarity_tier);

      if (!isNotable) {
        logger.debug('Not a notable discovery - skipping');
        return null;
      }

      return await this.recordDiscovery({
        model,
        valetId,
        locationId,
        ticketId,
        isFirstEver,
        isFirstAtLocation,
        isFirstForValet,
      });
    } catch (error) {
      logger.error('Error checking discovery type:', error);
      return null;
    }
  }

  /**
   * Record a discovery and calculate XP
   */
  async recordDiscovery({
    model,
    valetId,
    locationId,
    ticketId,
    isFirstEver,
    isFirstAtLocation,
    isFirstForValet,
  }) {
    try {
      // Calculate XP using database function
      const { data: xpResult } = await supabase.rpc('calculate_model_xp', {
        p_rarity_tier: model.rarity_tier,
        p_rarity_score: model.rarity_score,
        p_is_first_ever: isFirstEver,
        p_is_first_at_location: isFirstAtLocation,
        p_is_first_for_valet: isFirstForValet,
      });

      const xpAwarded = xpResult || 0;

      // Determine achievement
      let achievement = null;
      if (isFirstEver && model.rarity_tier === 'legendary') {
        achievement = `🏆 LEGENDARY DISCOVERY: First ${model.make_name} ${model.model_name} EVER!`;
      } else if (isFirstEver && model.rarity_tier === 'epic') {
        achievement = `💎 EPIC DISCOVERY: First ${model.make_name} ${model.model_name}!`;
      } else if (model.is_exotic) {
        achievement = '🏎️ Exotic Hunter';
      } else if (model.is_electric) {
        achievement = '⚡ Electric Pioneer';
      }

      // Insert discovery record
      const { data: discovery, error: discoveryError } = await supabase
        .from('model_discoveries')
        .insert({
          model_id: model.id,
          valet_id: valetId,
          location_id: locationId,
          ticket_id: ticketId,
          is_first_ever: isFirstEver,
          is_first_at_location: isFirstAtLocation,
          is_first_for_valet: isFirstForValet,
          xp_awarded: xpAwarded,
          achievement_unlocked: achievement,
        })
        .select()
        .single();

      if (discoveryError) {
        // If duplicate, it's already been discovered - that's fine
        if (discoveryError.code === '23505') {
          logger.debug('Discovery already recorded');
          return null;
        }
        throw discoveryError;
      }

      // Update model stats if first ever
      if (isFirstEver) {
        await supabase
          .from('vehicle_models')
          .update({
            first_discovered_at: new Date().toISOString(),
            first_discovered_by: valetId,
            first_discovered_location: locationId,
            total_parked: 1,
          })
          .eq('id', model.id);
      } else {
        // Increment total parked
        await supabase
          .from('vehicle_models')
          .update({
            total_parked: model.total_parked + 1,
          })
          .eq('id', model.id);
      }

      logger.info(`🎉 DISCOVERY RECORDED!`, {
        model: `${model.make_name} ${model.model_name}`,
        rarity: model.rarity_tier,
        xp: xpAwarded,
        firstEver: isFirstEver,
      });

      // Return discovery with model data for UI
      return {
        ...discovery,
        model,
      };
    } catch (error) {
      logger.error('Error recording discovery:', error);
      return null;
    }
  }

  /**
   * Get recent discoveries for a valet
   */
  async getRecentDiscoveries(valetId, limit = 5) {
    try {
      const { data, error } = await supabase
        .from('model_discoveries')
        .select(`
          *,
          model:vehicle_models(*)
        `)
        .eq('valet_id', valetId)
        .order('discovered_at', { ascending: false })
        .limit(limit);

      if (error) throw error;

      return data || [];
    } catch (error) {
      logger.error('Error getting recent discoveries:', error);
      return [];
    }
  }

  /**
   * Submit a new vehicle model for review
   * When valets find a model not in the database, they can submit it
   */
  async submitNewModel({
    makeName,
    modelName,
    generation,
    bodyStyle,
    suggestedRarity,
    notes,
    submittedBy,
  }) {
    try {
      // This could go into a review queue or auto-approve based on trust level
      const { data, error } = await supabase
        .from('vehicle_models')
        .insert({
          make_name: makeName,
          model_name: modelName,
          generation,
          body_style: bodyStyle,
          rarity_tier: suggestedRarity || 'uncommon',
          rarity_score: 20,
          // Could add review status field
        })
        .select()
        .single();

      if (error) throw error;

      logger.info(`📝 New model submitted: ${makeName} ${modelName}`);
      return data;
    } catch (error) {
      logger.error('Error submitting new model:', error);
      throw error;
    }
  }
}

// Export singleton instance
export default new VehicleDiscoveryService();
