/**
 * LocationAccessService - Badge-aware location filtering
 * Determines which locations a user can access based on their badges
 */

import { supabase } from '../utils/supabase';
import logger from '../utils/logger/LoggerService';

class LocationAccessService {
  /**
   * Get locations user has badge access to, with override option
   * @param {string} valetId - User's valet ID
   * @param {Object} options - Options for filtering
   * @returns {Promise<Object>} { authorizedLocations, allLocations, hasOverrideAccess }
   */
  static async getAccessibleLocations(valetId, options = {}) {
    try {
      const { includeOverride = true, includeInactive = false } = options;

      // First, check if user has elevated permissions (Council/KOT/Admin)
      const hasElevatedAccess = await this.hasElevatedAccess(valetId);

      // Get all active locations with smart filtering
      const locationQuery = supabase
        .from('locations')
        .select(`
          id,
          location_name,
          display_name,
          street_address,
          city,
          state,
          status,
          latitude,
          longitude,
          client_id,
          client_locations!inner (
            client_id,
            is_primary,
            clients!client_locations_client_id_fkey (
              id,
              name,
              display_name,
              logo_url,
              active,
              type
            )
          ),
          location_rosters!left (
            valet_id,
            roster_status,
            last_worked_date,
            shifts_worked_count
          )
        `)
        .eq('client_locations.status', 'active')
        .eq('client_locations.clients.active', true)
        .order('location_name');

      if (!includeInactive) {
        locationQuery.eq('status', 'active');
      }

      const { data: allLocations, error: locationError } = await locationQuery;

      if (locationError) throw locationError;

      if (!allLocations || allLocations.length === 0) {
        return {
          authorizedLocations: [],
          allLocations: [],
          hasOverrideAccess: hasElevatedAccess,
          canOverride: hasElevatedAccess
        };
      }

      // Apply smart filtering to exclude old inactive events
      const filteredLocations = this.applySmartFiltering(allLocations, valetId);

      logger.info(`📍 Smart filtering: ${allLocations.length} → ${filteredLocations.length} locations`);

      // If user has elevated access, return all filtered locations
      if (hasElevatedAccess) {
        const processedLocations = this.processLocationData(filteredLocations);
        return {
          authorizedLocations: processedLocations,
          allLocations: processedLocations,
          hasOverrideAccess: true,
          canOverride: true
        };
      }

      // Get user's roster badges to determine authorized locations
      const authorizedClientIds = await this.getAuthorizedClientIds(valetId);

      // Filter locations by badge access
      const authorizedLocations = filteredLocations.filter(location => {
        const clientIds = Array.isArray(location.client_locations)
          ? location.client_locations.map(cl => cl.client_id)
          : [location.client_locations?.client_id].filter(Boolean);

        return clientIds.some(clientId => authorizedClientIds.includes(clientId));
      });

      const processedAuthorized = this.processLocationData(authorizedLocations);
      const processedAll = this.processLocationData(filteredLocations);

      return {
        authorizedLocations: processedAuthorized,
        allLocations: includeOverride ? processedAll : processedAuthorized,
        hasOverrideAccess: hasElevatedAccess,
        canOverride: includeOverride && !hasElevatedAccess
      };

    } catch (error) {
      logger.error('Error getting accessible locations:', error);
      return {
        authorizedLocations: [],
        allLocations: [],
        hasOverrideAccess: false,
        canOverride: false,
        error: error.message
      };
    }
  }

  /**
   * Check if user has elevated access (Council/KOT/Admin/GSEATer/Real Rap)
   * Uses consolidated badges table (queries both valet_id and user_id)
   */
  static async hasElevatedAccess(valetId) {
    try {
      // Get auth user ID from valet profile
      const { data: valetProfile } = await supabase
        .from('valets')
        .select('auth_user_id')
        .eq('id', valetId)
        .single();

      const authUserId = valetProfile?.auth_user_id;

      // Query badges using both valet_id and user_id (consolidated table)
      const { data: badges, error } = await supabase
        .from('badge_assignments')
        .select(`
          badge_type,
          assignment_context,
          badge_definitions!inner(
            requirements,
            metadata
          )
        `)
        .or(`valet_id.eq.${valetId}${authUserId ? `,user_id.eq.${authUserId}` : ''}`)
        .eq('is_active', true);

      if (error || !badges?.length) {
        logger.debug('No badges found for valet:', valetId);
        return false;
      }

      const hasElevated = badges.some(badge => {
        const requirements = badge.badge_definitions?.requirements || {};
        const badgeDefMetadata = badge.badge_definitions?.metadata || {};
        const assignmentContext = badge.assignment_context || {};

        // GOD MODE CHECK - Super admin and admin-access badges
        if (badgeDefMetadata.access_level === 'god' ||
            badgeDefMetadata.permissions === 'ALL' ||
            badgeDefMetadata.permissions === 'UNLIMITED' ||
            assignmentContext.access_level === 'god' ||
            assignmentContext.permissions === 'ALL' ||
            assignmentContext.permissions === 'UNLIMITED') {
          logger.debug('🔓 GOD MODE ACCESS detected:', badge.badge_type);
          return true;
        }

        // Check requirements (permissions) object
        if (requirements) {
          if (requirements.council?.is_council ||
              requirements.admin === true ||
              requirements.full_access === true ||
              requirements['locations:all'] === true) {
            return true;
          }
        }

        // Check badge type for elevated access
        const badgeType = badge.badge_type?.toLowerCase() || '';
        if (badgeType.includes('council') ||
            badgeType.includes('kot') ||
            badgeType.includes('admin') ||
            badgeType.includes('super-admin') ||
            badgeType.includes('location-manager') ||
            badgeType.includes('gseater') ||
            badgeType.includes('real_rap') ||
            badgeType.includes('realrap') ||
            badgeType === 'gseater' ||
            badgeType === 'real_rap') {
          logger.debug('✅ Elevated access badge found:', badgeType);
          return true;
        }

        // Check metadata position (check both assignment context and badge definition)
        const position = assignmentContext?.position?.toLowerCase() || badgeDefMetadata?.position?.toLowerCase() || '';
        if (position.includes('council') ||
            position.includes('kot') ||
            position.includes('admin') ||
            position.includes('gseater') ||
            position.includes('real_rap') ||
            position.includes('realrap')) {
          return true;
        }

        // Check metadata badge_type (alternative location)
        const metadataBadgeType = badgeDefMetadata?.badge_type?.toLowerCase() || '';
        if (metadataBadgeType.includes('council') ||
            metadataBadgeType.includes('gseater') ||
            metadataBadgeType.includes('real_rap') ||
            metadataBadgeType.includes('realrap')) {
          return true;
        }

        return false;
      });

      logger.debug(`Elevated access check for valet ${valetId}:`, {
        hasElevated,
        badgeCount: badges.length,
        badges: badges.map(b => ({ type: b.badge_type, requirements: b.badge_definitions?.requirements }))
      });

      return hasElevated;

    } catch (error) {
      logger.error('Error checking elevated access:', error);
      return false;
    }
  }

  /**
   * Get client IDs user has rosters for
   * Uses rosters table (separate from user_badges)
   */
  static async getAuthorizedClientIds(valetId) {
    try {
      const { data: rosters, error } = await supabase
        .from('rosters')
        .select('client_id')
        .eq('valet_id', valetId)
        .eq('status', 'active')
        .not('client_id', 'is', null);

      if (error || !rosters?.length) {
        return [];
      }

      // Extract unique client IDs from rosters
      return [...new Set(rosters.map(r => r.client_id).filter(Boolean))];

    } catch (error) {
      logger.error('Error getting authorized client IDs:', error);
      return [];
    }
  }

  /**
   * Process location data for consistent format
   */
  static processLocationData(locations) {
    return locations.map(location => {
      const clients = Array.isArray(location.client_locations)
        ? location.client_locations.map(cl => cl.clients).filter(Boolean)
        : location.client_locations?.clients ? [location.client_locations.clients] : [];

      const primaryClient = Array.isArray(location.client_locations)
        ? location.client_locations.find(cl => cl.is_primary)?.clients
        : location.client_locations?.is_primary ? location.client_locations.clients : clients[0];

      return {
        id: location.id,
        location_name: location.location_name,
        display_name: location.display_name || location.location_name,
        street_address: location.street_address,
        city: location.city,
        state: location.state,
        status: location.status,
        latitude: location.latitude,
        longitude: location.longitude,
        clients,
        primaryClient,
        // For backward compatibility
        name: location.location_name,
        displayName: location.display_name || location.location_name
      };
    });
  }

  /**
   * Create assignment with override approval workflow
   */
  static async createAssignmentWithOverride(assignmentData, valetId, isOverride = false) {
    try {
      // If it's an override, mark for approval
      if (isOverride) {
        assignmentData.status = 'pending_approval';
        assignmentData.metadata = {
          ...assignmentData.metadata,
          requires_approval: true,
          override_reason: 'location_access_override',
          created_by: valetId,
          override_timestamp: new Date().toISOString()
        };

        logger.info('🚨 Assignment created with location override - requires approval', {
          valetId,
          locationId: assignmentData.location_id,
          clientId: assignmentData.client_id
        });
      }

      // Create the assignment (implementation depends on your assignment service)
      // This would call your existing assignment creation logic
      return {
        success: true,
        requiresApproval: isOverride,
        assignmentData
      };

    } catch (error) {
      logger.error('Error creating assignment with override:', error);
      return {
        success: false,
        error: error.message
      };
    }
  }

  /**
   * Smart filtering: Prioritize rostered locations and exclude old inactive events
   */
  static applySmartFiltering(locations, valetId) {
    const sixMonthsAgo = new Date();
    sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6);

    return locations
      .map(location => {
        // Extract client data
        const client = Array.isArray(location.client_locations)
          ? location.client_locations[0]?.clients
          : location.client_locations?.clients;

        // Check if user is rostered at this location
        const isRostered = Array.isArray(location.location_rosters)
          ? location.location_rosters.some(roster => roster.valet_id === valetId)
          : location.location_rosters?.valet_id === valetId;

        // Get last worked date
        const lastWorked = Array.isArray(location.location_rosters)
          ? location.location_rosters.find(r => r.valet_id === valetId)?.last_worked_date
          : location.location_rosters?.last_worked_date;

        return {
          ...location,
          _isRostered: isRostered,
          _lastWorked: lastWorked,
          _clientType: client?.type,
          _clientActive: client?.active
        };
      })
      .filter(location => {
        const client = Array.isArray(location.client_locations)
          ? location.client_locations[0]?.clients
          : location.client_locations?.clients;

        // Exclude inactive event clients (old one-time events)
        if (client?.type === 'event' && client?.active === false) {
          logger.info(`📍 Filtered out inactive event: ${location.location_name}`);
          return false;
        }

        // Exclude inactive private events
        if (client?.type === 'private_event' && client?.active === false) {
          logger.info(`📍 Filtered out inactive private event: ${location.location_name}`);
          return false;
        }

        return true;
      })
      .sort((a, b) => {
        // Priority 1: Rostered locations first
        if (a._isRostered && !b._isRostered) return -1;
        if (!a._isRostered && b._isRostered) return 1;

        // Priority 2: Recently worked locations
        if (a._lastWorked && b._lastWorked) {
          return new Date(b._lastWorked) - new Date(a._lastWorked);
        }
        if (a._lastWorked && !b._lastWorked) return -1;
        if (!a._lastWorked && b._lastWorked) return 1;

        // Priority 3: Client type (standard > event_venue > event)
        const typeOrder = { standard: 0, hotel: 0, restaurant: 0, event_venue: 1, event: 2 };
        const aType = typeOrder[a._clientType] ?? 3;
        const bType = typeOrder[b._clientType] ?? 3;
        if (aType !== bType) return aType - bType;

        // Priority 4: Alphabetical by name
        return (a.location_name || '').localeCompare(b.location_name || '');
      });
  }

  /**
   * Check if location requires override for user
   */
  static async requiresOverride(valetId, locationId) {
    try {
      const { authorizedLocations } = await this.getAccessibleLocations(valetId, { includeOverride: false });
      return !authorizedLocations.some(loc => loc.id === locationId);
    } catch (error) {
      logger.error('Error checking override requirement:', error);
      return true; // Err on the side of caution
    }
  }
}

export default LocationAccessService;
