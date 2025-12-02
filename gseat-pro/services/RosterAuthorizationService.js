/**
 * RosterAuthorizationService - Real-time roster badge authorization
 * Handles instant KOT approval for valets trying to work at new locations
 */

import {supabase} from '../utils/supabase';
import {Alert} from 'react-native';
import logger from '../utils/logger/LoggerService.js';

class RosterAuthorizationService {
  /**
   * Check if valet has active roster for client/location
   * Updated Oct 2025: Uses dedicated rosters table
   */
  static async hasRosterBadge(valetId, clientId) {
    try {
      const {data, error} = await supabase
        .from('rosters')
        .select('id')
        .eq('valet_id', valetId)
        .eq('client_id', clientId)
        .eq('status', 'active')
        .single();

      if (error) {
        // If error is "not found", that's expected - return false
        if (error.code === 'PGRST116') {
          return false;
        }
        throw error;
      }

      return !!data;
    } catch (error) {
      logger.error('Error checking roster:', error);
      return false;
    }
  }

  /**
   * Get all locations where valet has roster access
   * This determines what locations show up in GSeat/LocationSwitcher
   * Updated Oct 2025: Uses dedicated rosters table
   */
  static async getRosteredLocations(valetId) {
    try {
      // Get all active rosters for this valet
      const {data: rosters, error: rosterError} = await supabase
        .from('rosters')
        .select('client_id')
        .eq('valet_id', valetId)
        .eq('status', 'active');

      if (rosterError) throw rosterError;

      if (!rosters || rosters.length === 0) {
        logger.info('No active rosters found for valet');
        return [];
      }

      // Extract client IDs
      const clientIds = rosters.map(r => r.client_id);

      // Get all ACTIVE locations for these clients
      const {data: locations, error: locationError} = await supabase
        .from('locations')
        .select(`
          id,
          location_name,
          street_address,
          city,
          state,
          client_id,
          status,
          clients!locations_client_id_fkey (
            id,
            name,
            display_name,
            logo_url
          )
        `)
        .in('client_id', clientIds)
        .eq('status', 'active');

      if (locationError) throw locationError;

      // Map to expected format
      return (locations || []).map(loc => ({
        id: loc.id,
        name: loc.location_name,
        address: `${loc.street_address}, ${loc.city}, ${loc.state}`,
        clientId: loc.client_id,
        clientName: loc.clients?.display_name || loc.clients?.name,
        logoUrl: loc.clients?.logo_url,
      }));
    } catch (error) {
      logger.error('Error getting rostered locations:', error);
      return [];
    }
  }

  /**
   * Request roster access from KOT in real-time
   * Returns promise that resolves when approved/denied
   */
  static async requestRosterAccess(valetId, clientId, locationId, metadata = {}) {
    try {
      // Get valet info
      const {data: valet, error: valetError} = await supabase
        .from('valets')
        .select('first_name, last_name, email, phone')
        .eq('id', valetId)
        .single();

      if (valetError || !valet) {
        logger.error('[RosterAuthorizationService] Valet not found:', valetId, valetError);
        return null; // Silently fail - valet doesn't exist
      }

      // Get client/location info
      const {data: client, error: clientError} = await supabase
        .from('clients')
        .select('name, display_name')
        .eq('id', clientId)
        .single();

      if (clientError) {
        logger.error('[RosterAuthorizationService] Client not found:', clientId, clientError);
      }

      const {data: location, error: locationError} = await supabase
        .from('locations')
        .select('name, address')
        .eq('id', locationId)
        .single();

      if (locationError) {
        logger.error('[RosterAuthorizationService] Location not found:', locationId, locationError);
      }

      // Create authorization request
      const request = {
        valet_id: valetId,
        client_id: clientId,
        location_id: locationId,
        status: 'pending',
        request_type: 'roster_access',
        requested_at: new Date().toISOString(),
        metadata: {
          valet_name: `${valet?.first_name || ''} ${valet?.last_name || ''}`.trim() || 'Unknown Valet',
          valet_email: valet?.email || '',
          valet_phone: valet?.phone || '',
          client_name: client?.display_name || client?.name || 'Unknown Client',
          location_name: location?.name || 'Unknown Location',
          location_address: location?.address || '',
          ...metadata,
        },
      };

      const {data: authRequest, error} = await supabase
        .from('authorization_requests')
        .insert(request)
        .select()
        .single();

      if (error) throw error;

      logger.info('📤 Roster access request sent to KOT:', authRequest.id);

      // Send push notifications to all KOT members
      await this.notifyKOT(authRequest);

      // Return a promise that resolves when request is approved/denied
      return new Promise((resolve, reject) => {
        // Set up real-time subscription to watch for status changes
        const channel = supabase
          .channel(`auth-request-${authRequest.id}`)
          .on(
            'postgres_changes',
            {
              event: 'UPDATE',
              schema: 'public',
              table: 'authorization_requests',
              filter: `id=eq.${authRequest.id}`,
            },
            payload => {
              const updatedRequest = payload.new;

              if (updatedRequest.status === 'approved') {
                logger.info('✅ Roster access approved!');
                channel.unsubscribe();
                resolve({
                  approved: true,
                  badgeCreated: true,
                  approvedBy: updatedRequest.approved_by,
                  approvedAt: updatedRequest.approved_at,
                });
              } else if (updatedRequest.status === 'denied') {
                logger.warn('❌ Roster access denied');
                channel.unsubscribe();
                resolve({
                  approved: false,
                  reason: updatedRequest.denial_reason,
                  deniedBy: updatedRequest.denied_by,
                });
              }
            },
          )
          .subscribe();

        // Timeout after 2 minutes if no response
        setTimeout(() => {
          channel.unsubscribe();
          reject(new Error('Authorization request timed out'));
        }, 120000);
      });
    } catch (error) {
      logger.error('Error requesting roster access:', error);
      throw error;
    }
  }

  /**
   * Send push notifications to all KOT members
   */
  static async notifyKOT(authRequest) {
    try {
      // Get all KOT members (users with kot-manager badge)
      const {data: kotBadges} = await supabase
        .from('badge_assignments')
        .select('valet_id')
        .eq('badge_type', 'kot-manager')
        .eq('is_active', true);

      if (!kotBadges || kotBadges.length === 0) {
        logger.warn('No KOT members found to notify');
        return;
      }

      const kotUserIds = kotBadges.map(b => b.valet_id);

      // Get push tokens for KOT members
      const {data: kotUsers} = await supabase
        .from('valets')
        .select('id, push_token, first_name')
        .in('id', kotUserIds)
        .not('push_token', 'is', null);

      if (!kotUsers || kotUsers.length === 0) {
        logger.warn('No KOT members with push tokens');
        return;
      }

      // Send push notifications
      const notifications = kotUsers.map(user => ({
        to: user.push_token,
        title: '🔔 Roster Access Request',
        body: `${authRequest.metadata.valet_name} wants to work at ${authRequest.metadata.client_name}`,
        data: {
          type: 'roster_authorization',
          request_id: authRequest.id,
          valet_id: authRequest.valet_id,
          client_id: authRequest.client_id,
          location_id: authRequest.location_id,
        },
        priority: 'high',
        sound: 'default',
        badge: 1,
      }));

      // TODO: Integrate with Expo Push Notification service
      // For now, log the notifications
      logger.info(`📲 Would send ${notifications.length} push notifications to KOT`);

      // Create in-app notifications
      for (const user of kotUsers) {
        await supabase.from('notifications').insert({
          user_id: user.id,
          type: 'roster_authorization_request',
          title: 'Roster Access Request',
          message: `${authRequest.metadata.valet_name} wants to work at ${authRequest.metadata.client_name}`,
          data: {
            request_id: authRequest.id,
            valet_id: authRequest.valet_id,
            client_id: authRequest.client_id,
          },
          priority: 'high',
          created_at: new Date().toISOString(),
        });
      }

      logger.info(`✅ Notified ${kotUsers.length} KOT members`);
    } catch (error) {
      logger.error('Error notifying KOT:', error);
    }
  }

  /**
   * Approve roster access request (called by KOT)
   */
  static async approveRequest(requestId, approvedBy, notes = '') {
    try {
      // Get the request
      const {data: request} = await supabase
        .from('authorization_requests')
        .select('*')
        .eq('id', requestId)
        .single();

      if (!request) {
        throw new Error('Authorization request not found');
      }

      // Create roster record (Oct 2025: dedicated rosters table)
      const roster = {
        valet_id: request.valet_id,
        client_id: request.client_id,
        status: 'active',
        // configs: Removed - column doesn't exist in schema
        start_date: new Date().toISOString(),
        granted_by: approvedBy,
        granted_at: new Date().toISOString(),
        // notes: Removed - column doesn't exist in schema
      };

      const {error: rosterError} = await supabase
        .from('rosters')
        .insert(roster);

      if (rosterError) throw rosterError;

      // Update request status
      const {error: updateError} = await supabase
        .from('authorization_requests')
        .update({
          status: 'approved',
          approved_by: approvedBy,
          approved_at: new Date().toISOString(),
          approval_notes: notes,
        })
        .eq('id', requestId);

      if (updateError) throw updateError;

      logger.info(`✅ Roster access approved for valet ${request.valet_id} at client ${request.client_id}`);

      // Notify valet
      await this.notifyValetApproved(request);

      return {
        success: true,
        badgeCreated: true,
      };
    } catch (error) {
      logger.error('Error approving request:', error);
      throw error;
    }
  }

  /**
   * Deny roster access request (called by KOT)
   */
  static async denyRequest(requestId, deniedBy, reason) {
    try {
      const {error} = await supabase
        .from('authorization_requests')
        .update({
          status: 'denied',
          denied_by: deniedBy,
          denied_at: new Date().toISOString(),
          denial_reason: reason,
        })
        .eq('id', requestId);

      if (error) throw error;

      // Get request for notification
      const {data: request} = await supabase
        .from('authorization_requests')
        .select('*')
        .eq('id', requestId)
        .single();

      // Notify valet
      await this.notifyValetDenied(request, reason);

      return {
        success: true,
      };
    } catch (error) {
      logger.error('Error denying request:', error);
      throw error;
    }
  }

  /**
   * Notify valet that access was approved
   */
  static async notifyValetApproved(request) {
    try {
      await supabase.from('notifications').insert({
        user_id: request.valet_id,
        type: 'roster_authorization_approved',
        title: 'Access Granted! 🎉',
        message: `You can now work at ${request.metadata.client_name}`,
        data: {
          client_id: request.client_id,
          location_id: request.location_id,
        },
        priority: 'high',
        created_at: new Date().toISOString(),
      });

      // TODO: Send push notification to valet
    } catch (error) {
      logger.error('Error notifying valet of approval:', error);
    }
  }

  /**
   * Notify valet that access was denied
   */
  static async notifyValetDenied(request, reason) {
    try {
      await supabase.from('notifications').insert({
        user_id: request.valet_id,
        type: 'roster_authorization_denied',
        title: 'Access Request Denied',
        message: `Unable to work at ${request.metadata.client_name}. ${reason || 'Contact KOT for details.'}`,
        data: {
          client_id: request.client_id,
          reason,
        },
        priority: 'normal',
        created_at: new Date().toISOString(),
      });

      // TODO: Send push notification to valet
    } catch (error) {
      logger.error('Error notifying valet of denial:', error);
    }
  }

  /**
   * Check roster authorization with real-time request if needed
   * This is ONLY called when valet tries to WORK (claim/create assignment) at a new client
   * NOT called for viewing GSeat - you can only view locations you're rostered for
   */
  static async ensureRosterAuthorization(valetId, clientId, locationId, context = 'assignment') {
    try {
      // First, check if valet already has roster badge
      const hasBadge = await this.hasRosterBadge(valetId, clientId);

      if (hasBadge) {
        logger.debug('✅ Valet has roster badge');
        return {
          authorized: true,
          badgeExists: true,
        };
      }

      // Check if valet has Council/KOT/Admin/GSEATer/Real Rap/Architect privileges (bypass roster requirement)
      const {data: userBadges} = await supabase
        .from('badge_assignments')
        .select(`
          badge_type,
          assignment_context,
          badge_definitions!inner(
            requirements,
            metadata
          )
        `)
        .eq('valet_id', valetId)
        .eq('is_active', true);

      const hasCouncilAccess = userBadges?.some(b => {
        const badgeType = b.badge_type?.toLowerCase() || '';
        const badgeDefMetadata = b.badge_definitions?.metadata || {};
        const assignmentContext = b.assignment_context || {};
        const requirements = b.badge_definitions?.requirements || {};

        const metadataBadgeType = badgeDefMetadata?.badge_type?.toLowerCase() || '';
        const position = assignmentContext?.position?.toLowerCase() || badgeDefMetadata?.position?.toLowerCase() || '';

        return badgeType.includes('council') ||
               badgeType.includes('kot') ||
               badgeType.includes('admin') ||
               badgeType.includes('architect') ||
               badgeType.includes('gseater') ||
               badgeType.includes('real_rap') ||
               badgeType.includes('realrap') ||
               badgeType === 'architect' ||
               badgeType === 'gseater' ||
               badgeType === 'real_rap' ||
               metadataBadgeType.includes('council') ||
               metadataBadgeType.includes('architect') ||
               metadataBadgeType.includes('gseater') ||
               metadataBadgeType.includes('real_rap') ||
               position.includes('council') ||
               position.includes('architect') ||
               position.includes('gseater') ||
               position.includes('real_rap') ||
               requirements?.admin === true ||
               requirements?.full_access === true ||
               requirements?.council?.is_council === true ||
               requirements?.['locations:all'] === true;
      });

      if (hasCouncilAccess) {
        logger.info('✅ Elevated access (Council/KOT/Architect/GSEATer/Real Rap) - auto-granting roster');

        // Auto-create roster for council members (Oct 2025: dedicated rosters table)
        const {error: rosterError} = await supabase
          .from('rosters')
          .insert({
            valet_id: valetId,
            client_id: clientId,
            status: 'active',
            // configs: Removed - column doesn't exist in schema
            start_date: new Date().toISOString(),
            granted_by: 'system',
            granted_at: new Date().toISOString(),
            // notes: Removed - column doesn't exist in schema
          });

        if (rosterError) {
          logger.error('Error creating council roster:', rosterError);
        }

        return {
          authorized: true,
          councilAccess: true,
        };
      }

      // No badge - valet is trying to work at a NEW client
      // Need to request authorization from KOT
      logger.info('⏳ No roster badge - requesting authorization from KOT...');

      // Get client name for better messaging
      const {data: client} = await supabase
        .from('clients')
        .select('name, display_name')
        .eq('id', clientId)
        .single();

      const clientName = client?.display_name || client?.name || 'this location';

      Alert.alert(
        'New Client Authorization Required',
        `You're not currently rostered for ${clientName}. Requesting approval from KOT...`,
        [{text: 'Request Access'}],
      );

      // Request authorization (this will wait for KOT approval via real-time subscription)
      const result = await this.requestRosterAccess(
        valetId,
        clientId,
        locationId,
        {context},
      );

      // Null safety: If valet doesn't exist or request failed
      if (!result) {
        logger.error('Failed to request roster access - valet may not exist in database');
        Alert.alert(
          'Authorization Error',
          'Unable to verify your valet account. Please contact management.',
          [{text: 'OK'}],
        );
        return {
          authorized: false,
          error: 'valet_not_found',
        };
      }

      if (result.approved) {
        Alert.alert(
          'Access Granted! 🎉',
          `You can now work at ${clientName}`,
          [{text: 'Continue'}],
        );

        return {
          authorized: true,
          badgeCreated: true,
          justGranted: true,
        };
      } else {
        Alert.alert(
          'Access Denied',
          result.reason || `You cannot work at ${clientName} at this time. Contact management for details.`,
          [{text: 'OK'}],
        );

        return {
          authorized: false,
          denied: true,
          reason: result.reason,
        };
      }
    } catch (error) {
      logger.error('Error ensuring roster authorization:', error);

      if (error.message === 'Authorization request timed out') {
        Alert.alert(
          'Request Timeout',
          'KOT has not responded yet. Please try again later or contact management.',
          [{text: 'OK'}],
        );
      }

      return {
        authorized: false,
        error: error.message,
      };
    }
  }
}

export default RosterAuthorizationService;
