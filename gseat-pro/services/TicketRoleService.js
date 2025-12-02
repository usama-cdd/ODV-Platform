// Migrated from Firebase to pure Supabase
/**
 * TicketRoleService - Tracks WHO performs EACH action on a ticket
 *
 * This service implements comprehensive role tracking for the ticket lifecycle:
 * - Greeter: Who creates/initiates the ticket
 * - Parker: Who parks the vehicle
 * - Retriever: Who pulls/retrieves the vehicle
 * - Deliverer: Who delivers the vehicle to customer
 *
 * Each action is tracked with timestamp and valet info for accountability
 */

import { supabase } from '../utils/supabase';
import supabaseService from './supabase/SupabaseService';
import ValetProfileService from './ValetProfileService';
import AsyncStorage from '@react-native-async-storage/async-storage';
import logger from '../utils/logger/LoggerService.js';

class TicketRoleService {
  constructor() {
    this.currentUser = null;
    this.useSupabase = this.isSupabaseAvailable();
    // this.initializeUser();
  }

  isSupabaseAvailable() {
    return Boolean(supabase && typeof supabase.from === 'function');
  }

  async initializeUser() {
    supabase.auth.onAuthStateChange((event, session) => {
      this.currentUser = session?.user || null;
    });
  }

  /**
   * Get current valet info
   */
  async getCurrentValetInfo() {
    logger.debug('🔍 getCurrentValetInfo: Starting...');

    // auth() is not available - skip Firestore and go straight to Supabase
    const currentUser = this.currentUser;

    if (!currentUser) {
      // Try Supabase auth if Firestore auth is not available
      if (this.useSupabase) {
        try {
          logger.debug('🔍 getCurrentValetInfo: Checking Supabase auth...');
          const { data: { user }, error } = await supabase.auth.getUser();

          if (error) {
            logger.error('🔍 getCurrentValetInfo: Supabase auth error:', error);
          }

          if (!user) {
            logger.warn('🔍 getCurrentValetInfo: No authenticated user found in Supabase');
            // Return a fallback user for service account access
            return {
              id: 'system-user',
              name: 'System User',
              email: 'system@gseat.pro',
            };
          }

          logger.debug('🔍 getCurrentValetInfo: Found Supabase auth user:', user.id);

          // Get the correct valet ID using ValetProfileService
          try {
            logger.debug('🔍 getCurrentValetInfo: Getting valet ID from ValetProfileService...');
            const valetId = await ValetProfileService.getCurrentValetId();
            logger.debug('🔍 getCurrentValetInfo: Got valet ID:', valetId);

            const valetProfile = await ValetProfileService.getValetProfile(valetId);
            logger.debug('🔍 getCurrentValetInfo: Got valet profile:', valetProfile ? 'found' : 'not found');

            if (valetProfile) {
              const valetInfo = {
                id: valetId, // Use the actual valet ID, not auth user ID
                name: valetProfile.display_name || valetProfile.first_name + ' ' + valetProfile.last_name || 'Unknown Valet',
                email: valetProfile.email || user.email,
                rating: valetProfile.rating || 0,
                photoUrl: valetProfile.photo_url || null,
              };
              logger.debug('✅ getCurrentValetInfo: Returning valet info:', valetInfo.id, valetInfo.name);
              return valetInfo;
            }
          } catch (valetError) {
            logger.error('❌ getCurrentValetInfo: Error getting valet profile:', valetError);
          }

          // Try to get user profile from Supabase users table as fallback
          logger.debug('🔍 getCurrentValetInfo: Trying users table fallback...');
          const { data: profile } = await supabase
            .from('users')
            .select('*')
            .eq('id', user.id)
            .single();

          if (profile) {
            logger.debug('✅ getCurrentValetInfo: Found user profile, returning basic info');
            return {
              id: user.id,
              name: profile.display_name || profile.name || user.email?.split('@')[0] || 'Valet',
              email: profile.email || user.email,
              rating: profile.rating || 0,
              photoUrl: profile.photo_url || null,
            };
          }

          // Return basic user info if no profile exists
          logger.warn('⚠️ getCurrentValetInfo: No profile found, returning auth user info');
          return {
            id: user.id,
            name: user.email?.split('@')[0] || 'Valet',
            email: user.email,
          };
        } catch (error) {
          logger.error('❌ getCurrentValetInfo: Error in Supabase flow:', error);
          // Return fallback user
          return {
            id: 'system-user',
            name: 'System User',
            email: 'system@gseat.pro',
          };
        }
      }

      logger.error('❌ getCurrentValetInfo: Supabase not available and no authenticated user');
      throw new Error('No authenticated user');
    }

    // Fallback to auth user info (but this shouldn't be used for database foreign keys)
    return {
      id: this.currentUser.id, // This is auth_user_id - should not be used for valet foreign keys
      name: this.currentUser.user_metadata?.displayName || 'Unknown Valet',
      email: this.currentUser.email,
    };
  }

  /**
   * Record who created/greeted the customer
   */
  async recordGreeter(ticketId, additionalInfo = {}) {
    try {
      logger.debug('👋 recordGreeter: Starting for ticket:', ticketId);

      const valetInfo = await this.getCurrentValetInfo();
      logger.debug('👋 recordGreeter: Got valet info:', valetInfo.id, valetInfo.name);

      const timestamp = new Date().toISOString();

      const roleData = {
        ticketId,
        role: 'greeter',
        valetId: valetInfo.id,
        valetName: valetInfo.name,
        valetInfo,
        timestamp,
        action: 'ticket_created',
        ...additionalInfo,
      };

      // Add to roles collection
      logger.debug('👋 recordGreeter: Creating ticket-roles record...');
      await supabaseService.create('ticket-roles', roleData);
      logger.debug('✅ recordGreeter: Created ticket-roles record');

      // Update ticket with greeter info (using correct column names)
      logger.debug('👋 recordGreeter: Updating tickets table with greeted_by:', valetInfo.id);
      const updateData = {
        greeted_by: valetInfo.id,
        greeted_at: new Date().toISOString(),
      };
      logger.debug('👋 recordGreeter: Update data:', JSON.stringify(updateData));

      const updateResult = await supabaseService.update('tickets', ticketId, updateData);
      logger.debug('✅ recordGreeter: Updated tickets table, result:', updateResult);

      logger.debug('✅ recordGreeter: Complete! Ticket', ticketId, 'greeted by', valetInfo.name);
      return {success: true, roleData};
    } catch (error) {
      logger.error('❌ recordGreeter: Error:', error);
      logger.error('❌ recordGreeter: Error details:', JSON.stringify(error, null, 2));
      return {success: false, error: error.message};
    }
  }

  /**
   * Record who parked the vehicle
   */
  async recordParker(ticketId, parkingLocation, additionalInfo = {}) {
    try {
      const valetInfo = await this.getCurrentValetInfo();
      const roleData = {
        ticketId,
        role: 'parker',
        valetId: valetInfo.id,
        valetName: valetInfo.name,
        valetInfo,
        timestamp: new Date().toISOString(),
        action: 'vehicle_parked',
        parkingLocation,
        ...additionalInfo,
      };

      // Add to roles collection
      await supabaseService.create('ticket-roles', roleData);

      // Update ticket with parker info (using correct column names)
      await supabaseService.update('tickets', ticketId, {
        parked_by: valetInfo.id,
        parked_at: new Date().toISOString(),
        parkingLocation,
        status: 'parked',
      });

      // Track parking analytics
      await this.trackParkingAnalytics(valetInfo.id, parkingLocation);

      return {success: true, roleData};
    } catch (error) {
      logger.error('Error recording parker:', error);
      return {success: false, error: error.message};
    }
  }

  /**
   * Record who is retrieving the vehicle
   */
  async recordRetriever(ticketId, additionalInfo = {}) {
    try {
      const valetInfo = await this.getCurrentValetInfo();

      // Check if someone else is already retrieving
      const ticketData = await supabaseService.getById('tickets', ticketId);

      if (
        ticketData.status === 'pull' &&
        ticketData.retrieving_by !== valetInfo.id
      ) {
        return {
          success: false,
          error: 'Another valet is already retrieving this vehicle',
        };
      }

      const roleData = {
        ticketId,
        role: 'retriever',
        valetId: valetInfo.id,
        valetName: valetInfo.name,
        valetInfo,
        timestamp: new Date().toISOString(),
        action: 'vehicle_retrieval_started',
        ...additionalInfo,
      };

      // Add to roles collection
      await supabaseService.create('ticket-roles', roleData);

      // Update ticket with retriever info (using correct column names)
      await supabaseService.update('tickets', ticketId, {
        retrieving_by: valetInfo.id,
        retrievalStartedAt: new Date().toISOString(),
        status: 'pull',
      });

      // Set local retrieval status to prevent duplicate pulls
      await AsyncStorage.setItem(
        `retrieving_${ticketId}`,
        JSON.stringify({
          valetId: valetInfo.id,
          startedAt: new Date().toISOString(),
        }),
      );

      return {success: true, roleData};
    } catch (error) {
      logger.error('Error recording retriever:', error);
      return {success: false, error: error.message};
    }
  }

  /**
   * Record vehicle ready for pickup
   */
  async recordVehicleReady(ticketId, additionalInfo = {}) {
    try {
      const valetInfo = await this.getCurrentValetInfo();

      // Update retriever role to completed
      const roleData = {
        ticketId,
        role: 'retriever',
        valetId: valetInfo.id,
        valetName: valetInfo.name,
        valetInfo,
        timestamp: new Date().toISOString(),
        action: 'vehicle_ready',
        ...additionalInfo,
      };

      await supabaseService.create('ticket-roles', roleData);

      // Update ticket status
      await supabaseService.update('tickets', ticketId, {
        readyAt: new Date().toISOString(),
        status: 'ready',
        marked_ready_by: valetInfo.id,
        marked_ready_at: new Date().toISOString(),
      });

      // Clear local retrieval status
      await AsyncStorage.removeItem(`retrieving_${ticketId}`);

      return {success: true, roleData};
    } catch (error) {
      logger.error('Error recording vehicle ready:', error);
      return {success: false, error: error.message};
    }
  }

  /**
   * Record who delivered the vehicle
   */
  async recordDeliverer(ticketId, additionalInfo = {}) {
    try {
      const valetInfo = await this.getCurrentValetInfo();
      const roleData = {
        ticketId,
        role: 'deliverer',
        valetId: valetInfo.id,
        valetName: valetInfo.name,
        valetInfo,
        timestamp: new Date().toISOString(),
        action: 'vehicle_delivered',
        ...additionalInfo,
      };

      // Add to roles collection
      await supabaseService.create('ticket-roles', roleData);

      // Update ticket with deliverer info (using correct column names)
      await supabaseService.update('tickets', ticketId, {
        delivered_by: valetInfo.id,
        deliveredAt: new Date().toISOString(),
        status: 'delivered',
      });

      return {success: true, roleData};
    } catch (error) {
      logger.error('Error recording deliverer:', error);
      return {success: false, error: error.message};
    }
  }

  /**
   * Get all roles for a ticket
   */
  async getTicketRoles(ticketId) {
    try {
      const roles = await supabaseService.getMany('ticket-roles', {
        ticketId: ticketId,
        _orderBy: 'timestamp:asc'
      });

      return roles.map(role => ({
        ...role,
        timestamp: role.timestamp ? new Date(role.timestamp) : null,
      }));
    } catch (error) {
      logger.error('Error getting ticket roles:', error);
      return [];
    }
  }

  /**
   * Get active retrievals for current valet
   */
  async getMyActiveRetrievals() {
    try {
      const valetInfo = await this.getCurrentValetInfo();
      const activeRetrievals = await supabaseService.getMany('tickets', {
        retrieving_by: valetInfo.id,
        status: 'pull'
      });

      return activeRetrievals;
    } catch (error) {
      logger.error('Error getting active retrievals:', error);
      return [];
    }
  }

  /**
   * Check if valet can perform action
   */
  async canPerformAction(ticketId, action) {
    try {
      const ticket = await supabaseService.getById('tickets', ticketId);
      if (!ticket) {
        return {allowed: false, reason: 'Ticket not found'};
      }

      const valetInfo = await this.getCurrentValetInfo();

      switch (action) {
        case 'park':
          if (ticket.status !== 'created' && ticket.status !== 'intake') {
            return {allowed: false, reason: 'Vehicle already parked'};
          }
          return {allowed: true};

        case 'retrieve':
          if (ticket.status !== 'parked' && ticket.status !== 'requested') {
            return {allowed: false, reason: 'Vehicle not ready for retrieval'};
          }
          if (ticket.status === 'pull' && ticket.retrieving_by !== valetInfo.id) {
            return {
              allowed: false,
              reason: `Already being retrieved by another valet`,
            };
          }
          return {allowed: true};

        case 'deliver':
          if (ticket.status !== 'ready') {
            return {allowed: false, reason: 'Vehicle not ready for delivery'};
          }
          return {allowed: true};

        default:
          return {allowed: false, reason: 'Unknown action'};
      }
    } catch (error) {
      logger.error('Error checking action permission:', error);
      return {allowed: false, reason: error.message};
    }
  }

  /**
   * Track parking analytics
   */
  async trackParkingAnalytics(valetId, parkingLocation) {
    try {
      const analyticsId = `${valetId}_${new Date().toISOString().split('T')[0]}`;
      const existing = await supabaseService.getById('parking-analytics', analyticsId);

      if (existing) {
        // Update existing analytics
        await supabaseService.update('parking-analytics', analyticsId, {
          locations: [...(existing.locations || []), parkingLocation],
          totalParked: (existing.totalParked || 0) + 1,
        });
      } else {
        // Create new analytics record
        await supabaseService.create('parking-analytics', {
          id: analyticsId,
          valetId,
          date: new Date().toISOString(),
          locations: [parkingLocation],
          totalParked: 1,
        });
      }
    } catch (error) {
      logger.error('Error tracking parking analytics:', error);
    }
  }

  /**
   * Get valet performance stats
   */
  async getValetStats(valetId = null) {
    try {
      const targetValetId = valetId || this.currentUser?.id;
      if (!targetValetId) {
        return null;
      }

      const roles = await supabaseService.getMany('ticket-roles', {
        valetId: targetValetId
      });

      const stats = {
        totalActions: 0,
        greeted: 0,
        parked: 0,
        retrieved: 0,
        delivered: 0,
        averageRetrievalTime: 0,
      };

      const retrievalTimes = [];

      roles.forEach(data => {
        stats.totalActions++;

        switch (data.role) {
          case 'greeter':
            stats.greeted++;
            break;
          case 'parker':
            stats.parked++;
            break;
          case 'retriever':
            if (data.action === 'vehicle_ready' && data.retrievalDuration) {
              retrievalTimes.push(data.retrievalDuration);
            }
            stats.retrieved++;
            break;
          case 'deliverer':
            stats.delivered++;
            break;
        }
      });

      if (retrievalTimes.length > 0) {
        stats.averageRetrievalTime =
          retrievalTimes.reduce((a, b) => a + b, 0) / retrievalTimes.length;
      }

      return stats;
    } catch (error) {
      logger.error('Error getting valet stats:', error);
      return null;
    }
  }
}

export default new TicketRoleService();
