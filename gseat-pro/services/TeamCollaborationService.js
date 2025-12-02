/**
 * TeamCollaborationService - Manage valet team collaboration features
 * Handles favorite valets, team notifications, and collaboration preferences
 */

import { supabase } from '../utils/supabase';
import logger from '../utils/logger/LoggerService';

class TeamCollaborationService {
  constructor() {
    this.favoriteValets = new Map();
    this.teamNotifications = [];
  }

  /**
   * Get favorite valets for a user (using new valet_preferences table)
   */
  async getFavoriteValets(valetId) {
    try {
      const { data, error } = await supabase
        .from('valet_preferences')
        .select('preferred_co_valets')
        .eq('valet_id', valetId)
        .single();

      if (error && error.code !== 'PGRST116') throw error;

      const preferredIds = data?.preferred_co_valets || [];

      if (preferredIds.length === 0) {
        return [];
      }

      // Get valet details for preferred co-valets
      const { data: valets, error: valetsError } = await supabase
        .from('valets')
        .select('id, name, email, profile_image_url, metadata')
        .in('id', preferredIds)
        .eq('is_active', true);

      if (valetsError) throw valetsError;

      // Transform to match old format for compatibility
      return (valets || []).map(valet => ({
        id: `${valetId}-${valet.id}`,
        valet_id: valetId,
        favorite_valet_id: valet.id,
        active: true,
        favorite_valet: {
          id: valet.id,
          first_name: valet.name?.split(' ')[0] || '',
          last_name: valet.name?.split(' ').slice(1).join(' ') || '',
          display_name: valet.name,
          avatar_url: valet.profile_image_url,
          current_status: 'Online'
        }
      }));
    } catch (error) {
      logger.error('Error getting favorite valets:', error);
      return [];
    }
  }

  /**
   * Add a valet to favorites (using new valet_preferences table)
   */
  async addFavoriteValet(valetId, favoriteValetId, notes = '') {
    try {
      // Get current preferences
      const { data: currentPrefs, error: getError } = await supabase
        .from('valet_preferences')
        .select('preferred_co_valets')
        .eq('valet_id', valetId)
        .single();

      let currentCoValets = [];
      if (getError && getError.code !== 'PGRST116') throw getError;
      if (currentPrefs) {
        currentCoValets = currentPrefs.preferred_co_valets || [];
      }

      // Add new favorite if not already present
      if (!currentCoValets.includes(favoriteValetId)) {
        currentCoValets.push(favoriteValetId);
      }

      // Update preferences
      const { error } = await supabase
        .from('valet_preferences')
        .upsert({
          valet_id: valetId,
          preferred_co_valets: currentCoValets,
          updated_at: new Date().toISOString()
        });

      if (error) throw error;

      logger.info(`Added favorite valet: ${favoriteValetId} for ${valetId}`);
      return { success: true, favorite: { valet_id: valetId, favorite_valet_id: favoriteValetId } };
    } catch (error) {
      logger.error('Error adding favorite valet:', error);
      return { success: false, error: error.message };
    }
  }

  /**
   * Remove a valet from favorites (using new valet_preferences table)
   */
  async removeFavoriteValet(valetId, favoriteValetId) {
    try {
      // Get current preferences
      const { data: currentPrefs, error: getError } = await supabase
        .from('valet_preferences')
        .select('preferred_co_valets')
        .eq('valet_id', valetId)
        .single();

      if (getError && getError.code !== 'PGRST116') throw getError;

      let currentCoValets = currentPrefs?.preferred_co_valets || [];

      // Remove the favorite valet
      currentCoValets = currentCoValets.filter(id => id !== favoriteValetId);

      // Update preferences
      const { error } = await supabase
        .from('valet_preferences')
        .upsert({
          valet_id: valetId,
          preferred_co_valets: currentCoValets,
          updated_at: new Date().toISOString()
        });

      if (error) throw error;

      logger.info(`Removed favorite valet: ${favoriteValetId} for ${valetId}`);
      return { success: true };
    } catch (error) {
      logger.error('Error removing favorite valet:', error);
      return { success: false, error: error.message };
    }
  }

  /**
   * Get team members for an assignment
   */
  async getAssignmentTeamMembers(assignmentId) {
    try {
      const { data, error } = await supabase
        .from('assignment_team_members')
        .select(`
          *,
          valet:valets(
            id,
            first_name,
            last_name,
            display_name,
            avatar_url,
            current_status
          )
        `)
        .eq('assignment_id', assignmentId)
        .eq('active', true);

      if (error) throw error;

      return data?.map(member => ({
        ...member.valet,
        role: member.role,
        is_favorite: false // Will be populated by checking favorites
      })) || [];
    } catch (error) {
      logger.error('Error getting assignment team members:', error);
      return [];
    }
  }

  /**
   * Check if favorite valets are working on assignments
   */
  async checkFavoriteValetsOnline(valetId, locationId = null) {
    try {
      const favorites = await this.getFavoriteValets(valetId);
      const favoriteIds = favorites.map(f => f.favorite_valet_id);

      if (favoriteIds.length === 0) return [];

      // Get current assignments for favorite valets
      let query = supabase
        .from('assignments')
        .select(`
          *,
          valet:valets(
            id,
            first_name,
            last_name,
            display_name,
            avatar_url
          )
        `)
        .in('valet_id', favoriteIds)
        .eq('status', 'in_progress');

      if (locationId) {
        query = query.eq('location_id', locationId);
      }

      const { data, error } = await query;
      if (error) throw error;

      return data || [];
    } catch (error) {
      logger.error('Error checking favorite valets online:', error);
      return [];
    }
  }

  /**
   * Get open assignments where favorite valets are working
   */
  async getOpenAssignmentsWithFavorites(valetId, locationId = null) {
    try {
      const favorites = await this.getFavoriteValets(valetId);
      const favoriteIds = favorites.map(f => f.favorite_valet_id);

      if (favoriteIds.length === 0) return [];

      // Get open assignments at locations where favorites are working
      const favoriteAssignments = await this.checkFavoriteValetsOnline(valetId, locationId);
      const locationIds = [...new Set(favoriteAssignments.map(a => a.location_id))];

      if (locationIds.length === 0) return [];

      const { data, error } = await supabase
        .from('assignments')
        .select(`
          *,
          client:clients!assignments_client_id_fkey(name, logo_url),
          location:locations(name, address)
        `)
        .in('location_id', locationIds)
        .eq('status', 'open')
        .is('valet_id', null);

      if (error) throw error;

      return data?.map(assignment => ({
        ...assignment,
        has_favorite_teammates: true,
        favorite_teammates: favoriteAssignments
          .filter(fa => fa.location_id === assignment.location_id)
          .map(fa => fa.valet)
      })) || [];
    } catch (error) {
      logger.error('Error getting open assignments with favorites:', error);
      return [];
    }
  }

  /**
   * Create team notification for favorite valet activity
   */
  async createTeamNotification(valetId, type, data) {
    try {
      const notification = {
        valet_id: valetId,
        type,
        title: this.getNotificationTitle(type, data),
        message: this.getNotificationMessage(type, data),
        data: JSON.stringify(data),
        read: false,
        created_at: new Date().toISOString()
      };

      const { error } = await supabase
        .from('team_notifications')
        .insert(notification);

      if (error) throw error;

      logger.info(`Created team notification: ${type} for ${valetId}`);
      return { success: true };
    } catch (error) {
      logger.error('Error creating team notification:', error);
      return { success: false, error: error.message };
    }
  }

  /**
   * Get notification title based on type
   */
  getNotificationTitle(type, data) {
    switch (type) {
      case 'favorite_online':
        return '⭐ Favorite Teammate Online';
      case 'favorite_assignment_available':
        return '🎯 Assignment with Favorite Available';
      case 'team_shift_starting':
        return '👥 Team Shift Starting';
      default:
        return 'Team Update';
    }
  }

  /**
   * Get notification message based on type
   */
  getNotificationMessage(type, data) {
    switch (type) {
      case 'favorite_online':
        return `${data.valet_name} is now working at ${data.location_name}`;
      case 'favorite_assignment_available':
        return `Open assignment at ${data.location_name} where ${data.favorite_names.join(', ')} ${data.favorite_names.length > 1 ? 'are' : 'is'} working`;
      case 'team_shift_starting':
        return `Your shift with ${data.team_members.join(', ')} starts in ${data.minutes} minutes`;
      default:
        return 'Team collaboration update';
    }
  }

  /**
   * Mark team members as favorites in assignment data
   */
  async enrichAssignmentsWithFavorites(assignments, valetId) {
    try {
      const favorites = await this.getFavoriteValets(valetId);
      const favoriteIds = new Set(favorites.map(f => f.favorite_valet_id));

      return assignments.map(assignment => {
        if (assignment.team_members) {
          assignment.team_members = assignment.team_members.map(member => ({
            ...member,
            is_favorite: favoriteIds.has(member.id)
          }));
        }
        return assignment;
      });
    } catch (error) {
      logger.error('Error enriching assignments with favorites:', error);
      return assignments;
    }
  }
}

export default new TeamCollaborationService();
