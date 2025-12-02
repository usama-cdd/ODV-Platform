/**
 * Quick Assignment Service
 * Handles on-the-spot assignment creation with location distance calculation
 * and roster eligibility checking
 */

import { supabase } from '../utils/supabase.js';
import { AuthService } from './UnifiedAuthService.js';
// ✅ Import from BricksOS (cross-platform shared logic)
import AssignmentLifecycleService from '../../bricksOS/assignments/logic/AssignmentLifecycleService.js';
import logger from '../utils/logger/LoggerService.js';

class QuickAssignmentService {
  constructor() {
    this.currentLocation = null;
  }

  /**
   * Calculate distance between two coordinates using Haversine formula
   * @param {Object} coord1 - {latitude, longitude}
   * @param {Object} coord2 - {latitude, longitude}
   * @returns {number} Distance in meters
   */
  calculateDistance(coord1, coord2) {
    if (!coord1 || !coord2 || !coord1.latitude || !coord1.longitude || !coord2.latitude || !coord2.longitude) {
      return Infinity;
    }

    const R = 6371e3; // Earth's radius in meters
    const φ1 = coord1.latitude * Math.PI / 180;
    const φ2 = coord2.latitude * Math.PI / 180;
    const Δφ = (coord2.latitude - coord1.latitude) * Math.PI / 180;
    const Δλ = (coord2.longitude - coord1.longitude) * Math.PI / 180;

    const a = Math.sin(Δφ/2) * Math.sin(Δφ/2) +
              Math.cos(φ1) * Math.cos(φ2) *
              Math.sin(Δλ/2) * Math.sin(Δλ/2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));

    return R * c; // Distance in meters
  }

  /**
   * Check if user has council or admin privileges
   * @param {string} valetId - User's valet ID
   * @returns {Promise<boolean>}
   */
  async hasCouncilOrAdminAccess(valetId) {
    try {
      const { data: userBadges, error } = await supabase
        .from('badge_assignments')
        .select(`
          badge_type,
          badge_definitions (
            badge_key,
            badge_name,
            badge_type,
            metadata
          )
        `)
        .eq('valet_id', valetId)
        .eq('is_active', true);

      if (error) {
        logger.error('Error checking user badges:', error);
        return false;
      }

      return userBadges?.some(badge => {
        const badgeType = badge.badge_type?.toLowerCase() || '';
        const metadata = badge.badge_definitions?.metadata;
        return badgeType.includes('council') ||
               badgeType.includes('admin') ||
               badgeType.includes('kot') ||
               metadata?.permissions?.admin === true ||
               metadata?.permissions?.full_access === true ||
               metadata?.permissions?.manage_valets === true ||
               metadata?.permissions?.approve_assignments === true;
      }) || false;

    } catch (error) {
      logger.error('Error in hasCouncilOrAdminAccess:', error);
      return false;
    }
  }

  /**
   * Check roster eligibility for a location
   * @param {string} valetId - User's valet ID
   * @param {string} locationId - Location ID to check
   * @returns {Promise<boolean>}
   */
  async checkRosterEligibility(valetId, locationId) {
    try {
      // Check if user has any assignments at this location (current or future)
      const { data: assignments, error } = await supabase
        .from('assignments')
        .select('id')
        .eq('valet_id', valetId)
        .eq('location_id', locationId)
        .limit(1);

      if (error) {
        logger.error('Error checking roster eligibility:', error);
        return false;
      }

      return assignments && assignments.length > 0;

    } catch (error) {
      logger.error('Error in checkRosterEligibility:', error);
      return false;
    }
  }

  /**
   * Get available locations organized by distance and roster eligibility
   * @param {Object} userLocation - Current user location {latitude, longitude}
   * @param {string} valetId - User's valet ID
   * @returns {Promise<Array>} Sorted array of locations with distance and eligibility
   */
  async getAvailableLocations(userLocation, valetId) {
    try {
      const hasAdminAccess = await this.hasCouncilOrAdminAccess(valetId);

      // Get all active locations
      const { data: locations, error } = await supabase
        .from('locations')
        .select(`
          id,
          location_name,
          street_address,
          city,
          state,
          latitude,
          longitude,
          client_id,
          status,
          clients (
            id,
            name,
            display_name,
            logo_url
          )
        `)
        .eq('status', 'active')
        .order('location_name');

      if (error) {
        logger.error('Error fetching locations:', error);
        throw error;
      }

      if (!locations || locations.length === 0) {
        return [];
      }

      // Calculate distances and check eligibility
      const locationsWithDetails = await Promise.all(
        locations.map(async (location) => {
          const distance = userLocation 
            ? this.calculateDistance(userLocation, {
                latitude: location.latitude,
                longitude: location.longitude
              })
            : Infinity;

          let isEligible = hasAdminAccess;
          
          // If not admin, check roster eligibility
          if (!hasAdminAccess) {
            isEligible = await this.checkRosterEligibility(valetId, location.id);
          }

          return {
            ...location,
            distance: Math.round(distance),
            isEligible,
            displayName: location.location_name || `${location.city}, ${location.state}`,
            clientName: location.clients?.display_name || location.clients?.name || 'Unknown Client',
            clientLogo: location.clients?.logo_url || null
          };
        })
      );

      // Sort by eligibility first, then by distance
      return locationsWithDetails.sort((a, b) => {
        // Eligible locations first
        if (a.isEligible && !b.isEligible) return -1;
        if (!a.isEligible && b.isEligible) return 1;
        
        // Then by distance
        return a.distance - b.distance;
      });

    } catch (error) {
      logger.error('Error in getAvailableLocations:', error);
      throw error;
    }
  }

  /**
   * Get available products for a location/client
   * @param {string} clientId - Client ID
   * @returns {Promise<Array>} Available products
   */
  async getAvailableProducts(clientId) {
    try {
      // Query all columns to handle schema flexibility
      const { data: products, error } = await supabase
        .from('products')
        .select('*')
        .eq('client_id', clientId)
        .eq('is_active', true)
        .neq('product_type', 'certification')
        .neq('product_type', 'training')
        .order('name');

      if (error) {
        logger.error('Error fetching products:', error);
        throw error;
      }

      // Map products to consistent field names
      // Handle different column naming conventions (camelCase vs snake_case)
      const mappedProducts = (products || []).map(p => ({
        id: p.id,
        name: p.name,
        service_category: p.service_category,
        position_type: p.position_type,

        // Map valet rate - try multiple possible column names
        valet_rate: p.valet_rate || p.valetPayout || p.payRate || p.valet_payout || 25,

        // Map client rate
        client_rate: p.client_rate || p.clientRate || p.payRate || 40,

        // Map rate type
        rate_type: p.rate_type || p.payType || p.clientRateType || 'flat',

        // Preserve all original data for fallback
        ...p
      }));

      // Ensure "Valet" is first if it exists
      const sortedProducts = mappedProducts.sort((a, b) => {
        if (a.name.toLowerCase() === 'valet') return -1;
        if (b.name.toLowerCase() === 'valet') return 1;
        return a.name.localeCompare(b.name);
      });

      logger.debug(`✅ Loaded ${sortedProducts.length} products for client:`, {
        clientId,
        products: sortedProducts.map(p => ({ id: p.id, name: p.name, valet_rate: p.valet_rate, rate_type: p.rate_type }))
      });

      return sortedProducts;

    } catch (error) {
      logger.error('Error in getAvailableProducts:', error);
      throw error;
    }
  }

  /**
   * Create a quick assignment and auto check-in
   * @param {Object} assignmentData - Assignment creation data
   * @param {string} valetId - User's valet ID
   * @returns {Promise<Object>} Created assignment with check-in status
   */
  async createQuickAssignment(assignmentData, valetId) {
    try {
      const currentUser = AuthService.getCurrentUser();
      if (!currentUser) {
        throw new Error('User not authenticated');
      }

      // Create the assignment
      const assignment = await AssignmentLifecycleService.createAssignment({
        ...assignmentData,
        valet_id: valetId,
        status: 'accepted', // Skip the offer phase for quick assignments
        created_by: currentUser.uid,
        metadata: {
          ...assignmentData.metadata,
          origin: 'quick_create',
          auto_checkin: true
        }
      });

      logger.info('Quick assignment created:', assignment.id);

      // Immediately check in to the assignment
      const checkInResult = await AssignmentLifecycleService.checkInAssignment(
        assignment.id,
        valetId,
        {
          source: 'quick_create',
          location: this.currentLocation,
          auto_checkin: true
        }
      );

      logger.info('Auto check-in completed for assignment:', assignment.id);

      return {
        assignment,
        checkInResult,
        success: true
      };

    } catch (error) {
      logger.error('Error in createQuickAssignment:', error);
      throw error;
    }
  }

  /**
   * Set current user location for distance calculations
   * @param {Object} location - {latitude, longitude}
   */
  setCurrentLocation(location) {
    this.currentLocation = location;
  }
}

export default new QuickAssignmentService();
