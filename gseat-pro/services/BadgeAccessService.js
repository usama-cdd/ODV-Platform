/**
 * BadgeAccessService - Centralized badge-based access control for GSeat Pro
 * Handles all badge requirements and access filtering across the app
 */

import UnifiedAuthService from './UnifiedAuthService';
import {hasValetBadge} from './FirebaseService';
import logger from '../utils/logger/LoggerService.js';

class BadgeAccessService {
  /**
   * Check if user has access to a specific client
   * @param {string} clientId - The client ID to check
   * @param {string} userId - Optional user ID (defaults to current user)
   * @returns {Promise<boolean>}
   */
  static async hasClientAccess(clientId, userId = null) {
    try {
      const uid =
        userId || UnifiedAuthService.getCurrentUser()?.firebaseUser?.uid;
      if (!uid || !clientId) {
        return false;
      }

      // Check both badge patterns
      const hasCertBadge = await UnifiedAuthService.hasBadge(
        `cert-client-${clientId}`,
      );
      const hasRosterBadge = await UnifiedAuthService.hasBadge(
        `roster_${uid}_${clientId}`,
      );

      return hasCertBadge || hasRosterBadge;
    } catch (error) {
      logger.error('Error checking client access:', error);
      return false;
    }
  }

  /**
   * Get all client IDs the user has access to
   * @param {string} userId - Optional user ID (defaults to current user)
   * @returns {Promise<string[]>}
   */
  static async getAccessibleClientIds(userId = null) {
    try {
      const uid =
        userId || UnifiedAuthService.getCurrentUser()?.firebaseUser?.uid;
      if (!uid) {
        return [];
      }

      const badges = await UnifiedAuthService.getUserBadges();
      const clientIds = new Set();

      // Extract client IDs from badges
      badges.forEach(badge => {
        // Pattern 1: cert-client-{clientId}
        if (badge.startsWith('cert-client-')) {
          clientIds.add(badge.replace('cert-client-', ''));
        }
        // Pattern 2: roster_{valetId}_{clientId}
        else if (badge.startsWith(`roster_${uid}_`)) {
          clientIds.add(badge.replace(`roster_${uid}_`, ''));
        }
      });

      return Array.from(clientIds);
    } catch (error) {
      logger.error('Error getting accessible clients:', error);
      return [];
    }
  }

  /**
   * Check if user has Vegas Jack communication access
   * @returns {Promise<boolean>}
   */
  static async hasVegasJackAccess() {
    return await hasValetBadge('vegas_line_user');
  }

  /**
   * Check if user has Real Rap Radio access
   * Enhanced to include roster badge access
   * @returns {Promise<boolean>}
   */
  static async hasRealRapRadioAccess() {
    try {
      // Base access badges
      const hasBasicAccess =
        (await UnifiedAuthService.hasBadge('real_rap_radio_member')) ||
        (await UnifiedAuthService.hasBadge('cert-valet-base')) ||
        (await UnifiedAuthService.hasBadge('realrap_radio_certified'));

      if (hasBasicAccess) {
        return true;
      }

      // Check if user has any roster badges (roster access grants RealRap Radio access)
      const accessibleClients = await this.getAccessibleClientIds();
      return accessibleClients.length > 0;
    } catch (error) {
      logger.error('Error checking RealRap Radio access:', error);
      return false;
    }
  }

  /**
   * Get accessible Real Rap Radio channels based on client badges
   * @returns {Promise<Array>}
   */
  static async getAccessibleRadioChannels() {
    try {
      const clientIds = await this.getAccessibleClientIds();
      const channels = [];

      // Add general channel
      channels.push({
        id: 'general',
        name: 'General Channel',
        type: 'public',
        requiresBadge: false,
      });

      // Add client-specific channels
      for (const clientId of clientIds) {
        channels.push({
          id: `client-${clientId}`,
          name: `Client ${clientId} Channel`,
          type: 'client',
          clientId,
          requiresBadge: true,
        });
      }

      return channels;
    } catch (error) {
      logger.error('Error getting radio channels:', error);
      return [];
    }
  }

  /**
   * Filter assignments based on badge access
   * @param {Array} assignments - All assignments
   * @param {Object} user - User object
   * @returns {Promise<Array>}
   */
  static async filterAssignmentsByAccess(assignments, user = null) {
    const currentUser = user || UnifiedAuthService.getCurrentUser();
    const userRole =
      currentUser?.role || UnifiedAuthService.getUserRole() || 'valet';

    // Elevated roles see everything
    if (['kot', 'architect', 'council'].includes(userRole)) {
      return assignments;
    }

    const uid = currentUser?.firebaseUser?.uid;
    if (!uid) {
      return [];
    }

    const filteredAssignments = [];

    for (const assignment of assignments) {
      // Direct assignment
      if (
        assignment.valet_id === uid ||
        assignment.assignedValets?.includes(uid)
      ) {
        filteredAssignments.push(assignment);
        continue;
      }

      // Check roster badge access
      if (assignment.client_id) {
        const hasAccess = await this.hasClientAccess(assignment.client_id, uid);
        if (hasAccess) {
          filteredAssignments.push(assignment);
        }
      }
    }

    return filteredAssignments;
  }

  /**
   * Check if user can communicate with customers
   * @param {string} clientId - Optional specific client to check
   * @returns {Promise<boolean>}
   */
  static async canCommunicateWithCustomers(clientId = null) {
    // Check Vegas Jack badge
    const hasVegasJack = await this.hasVegasJackAccess();

    // If checking specific client, also verify client access
    if (clientId) {
      const hasClientAccess = await this.hasClientAccess(clientId);
      return hasVegasJack && hasClientAccess;
    }

    return hasVegasJack;
  }

  /**
   * Get feature access summary for current user
   * @returns {Promise<Object>}
   */
  static async getFeatureAccessSummary() {
    try {
      const user = UnifiedAuthService.getCurrentUser();
      const accessibleClients = await this.getAccessibleClientIds();

      return {
        role: user?.role || UnifiedAuthService.getUserRole() || 'guest',
        accessLevel: UnifiedAuthService.getFeatureAccessLevel(),
        features: {
          assignments: true, // All valets can see some assignments
          vegasJack: await this.hasVegasJackAccess(),
          realRapRadio: await this.hasRealRapRadioAccess(),
          clientCount: accessibleClients.length,
          clientIds: accessibleClients,
          wallet: true, // All valets have wallet access
          badges: true, // All valets can view badges
          schedule: accessibleClients.length > 0,
          customerCommunication: await this.canCommunicateWithCustomers(),
        },
      };
    } catch (error) {
      logger.error('Error getting feature access summary:', error);
      return {
        role: 'guest',
        accessLevel: 0,
        features: {},
      };
    }
  }
}

export default BadgeAccessService;
