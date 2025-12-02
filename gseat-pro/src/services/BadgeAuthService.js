/**
 * BadgeAuthService - Badge-based authorization for finance/invoice permissions
 *
 * Handles:
 * - Council badge (supersedes all)
 * - Finance badge (global or client-scoped)
 * - Invoice badge (client-scoped)
 * - Permission checking for mobile invoice creation
 */

import { supabase } from '../lib/supabase';

export class BadgeAuthService {

  /**
   * Get all user permissions in a single call (FAST PATH)
   * Uses Postgres RPC function for <10ms performance
   * @param {string} valetId - User's valet ID
   * @returns {Promise<Object>} { tier, actions, clientAccess, badges, hasCouncil, hasFinance, position }
   */
  static async getUserPermissions(valetId) {
    try {
      const { data, error } = await supabase
        .rpc('resolve_user_permissions', { p_valet_id: valetId });

      if (error) {
        console.error('Error resolving user permissions:', error);
        return {
          tier: 'basic',
          actions: [],
          clientAccess: [],
          badges: [],
          hasCouncil: false,
          hasFinance: false,
          position: 'valet',
        };
      }

      return data;
    } catch (error) {
      console.error('Exception in getUserPermissions:', error);
      return {
        tier: 'basic',
        actions: [],
        clientAccess: [],
        badges: [],
        hasCouncil: false,
        hasFinance: false,
        position: 'valet',
      };
    }
  }

  /**
   * Check if user has permission to perform action (OPTIMIZED)
   * Now uses getUserPermissions() for faster checks
   * @param {string} valetId - User's valet ID
   * @param {string} action - Action to check (create_invoice, send_invoice, etc.)
   * @param {Object} options - { clientId }
   */
  static async canPerformAction(valetId, action, options = {}) {
    const { clientId = null } = options;

    console.log(`🔐 Checking permission: ${action} for valet ${valetId}, client ${clientId}`);

    // Use fast path: RPC function
    const permissions = await this.getUserPermissions(valetId);

    // Council has all permissions
    if (permissions.hasCouncil || (Array.isArray(permissions.actions) && permissions.actions.includes('*'))) {
      console.log('✅ Council badge - full access granted');
      return true;
    }

    // Check if action is in allowed actions
    const hasAction = Array.isArray(permissions.actions) && permissions.actions.includes(action);

    if (!hasAction) {
      console.log(`❌ Action ${action} not in allowed actions`);
      return false;
    }

    // If clientId specified, check if user has access to that client
    if (clientId && Array.isArray(permissions.clientAccess) && !permissions.clientAccess.includes(clientId)) {
      console.log(`❌ No access to client ${clientId}`);
      return false;
    }

    console.log(`✅ Permission granted for ${action}`);
    return true;
  }

  /**
   * Check if user has permission to perform action (LEGACY PATH)
   * Use this if RPC function fails or for backward compatibility
   * @param {string} valetId - User's valet ID
   * @param {string} action - Action to check (create_invoice, send_invoice, etc.)
   * @param {Object} options - { clientId }
   */
  static async canPerformActionLegacy(valetId, action, options = {}) {
    const { clientId = null } = options;

    console.log(`🔐 Checking permission: ${action} for valet ${valetId}, client ${clientId}`);

    // Get user's active badges with definitions
    const { data: badges, error } = await supabase
      .from('badge_assignments')
      .select(`
        id,
        badge_type,
        xp_earned,
        is_active,
        badge_definitions (
          badge_key,
          badge_name,
          badge_type,
          xp_reward,
          metadata
        )
      `)
      .eq('valet_id', valetId)
      .eq('is_active', true);

    if (error) {
      console.error('Error fetching badges:', error);
      return false;
    }

    if (!badges?.length) {
      console.log('❌ No active badges found');
      return false;
    }

    console.log(`📋 Found ${badges.length} active badges`);

    // Council badge supersedes all permissions
    const councilBadge = badges.find(b =>
      b.badge_definitions?.metadata?.permissions?.council?.is_council
    );
    if (councilBadge) {
      console.log('✅ Council badge found - full access granted');
      return true;
    }

    // Check for elevated badge types (gseater, real rap, etc.)
    const elevatedBadge = badges.find(b => {
      const badgeType = b.badge_type?.toLowerCase() || '';
      const badgeKey = b.badge_definitions?.badge_key?.toLowerCase() || '';
      const badgeName = b.badge_definitions?.badge_name?.toLowerCase() || '';
      const metadata = b.badge_definitions?.metadata;
      const metadataBadgeType = metadata?.badge_type?.toLowerCase() || '';
      const position = metadata?.position?.toLowerCase() || '';

      return badgeType.includes('council') ||
             badgeType.includes('gseater') ||
             badgeType.includes('real_rap') ||
             badgeType.includes('realrap') ||
             badgeKey.includes('council') ||
             badgeKey.includes('gseater') ||
             badgeKey.includes('real_rap') ||
             badgeName.includes('council') ||
             badgeName.includes('gseater') ||
             badgeName.includes('real rap') ||
             metadataBadgeType.includes('council') ||
             metadataBadgeType.includes('gseater') ||
             metadataBadgeType.includes('real_rap') ||
             position.includes('council') ||
             position.includes('gseater') ||
             position.includes('real_rap');
    });

    if (elevatedBadge) {
      console.log('✅ Elevated badge found (gseater/real rap/council) - full access granted');
      return true;
    }

    // Check position-based permissions (from metadata.position)
    const positionPermission = this.hasPositionPermission(badges, action, clientId);
    if (positionPermission) {
      console.log(`✅ Position-based permission granted for ${action}`);
      return true;
    }

    // Check action-specific permissions
    switch (action) {
      case 'create_invoice':
      case 'send_invoice':
        return this.hasInvoicePermission(badges, action, clientId);

      case 'view_financials':
      case 'process_payouts':
      case 'edit_service_weeks':
        return this.hasFinancePermission(badges, action, clientId);

      case 'group_billing':
        return this.hasGroupBillingPermission(badges);

      case 'sop_access':
        return this.hasSOPPermission(badges);

      case 'rate_management':
        return this.hasRateManagementPermission(badges);

      case 'reports_access':
        return this.hasReportsPermission(badges);

      case 'manager':
        return this.hasManagerPermission(badges);

      // Ticket/assignment actions (handled by position)
      case 'create_ticket':
      case 'park_vehicle':
      case 'mark_ready':
      case 'deliver_vehicle':
      case 'check_in':
      case 'check_out':
        return badges.some(b => b.is_active); // All active valets

      default:
        console.log(`❌ Unknown action: ${action}`);
        return false;
    }
  }

  /**
   * Check if user has invoice permission for action
   */
  static hasInvoicePermission(badges, action, clientId) {
    const hasPermission = badges.some(badge => {
      const permissions = badge.badge_definitions?.metadata?.permissions;

      // Finance badge includes invoice permissions
      if (permissions?.finance?.[`can_${action}`]) {
        return this.checkScope(badge, clientId, 'finance');
      }

      // Invoice badge
      if (permissions?.invoice?.[`can_${action}`]) {
        return this.checkScope(badge, clientId, 'invoice');
      }

      return false;
    });

    console.log(`${hasPermission ? '✅' : '❌'} Invoice permission ${action}: ${hasPermission}`);
    return hasPermission;
  }

  /**
   * Check if user has finance permission for action
   */
  static hasFinancePermission(badges, action, clientId) {
    const hasPermission = badges.some(badge => {
      const permissions = badge.badge_definitions?.metadata?.permissions;
      if (permissions?.finance?.[`can_${action}`]) {
        return this.checkScope(badge, clientId, 'finance');
      }
      return false;
    });

    console.log(`${hasPermission ? '✅' : '❌'} Finance permission ${action}: ${hasPermission}`);
    return hasPermission;
  }

  /**
   * Check if user has group billing permission (KOT/Captain/Council only)
   */
  static hasGroupBillingPermission(badges) {
    const hasPermission = badges.some(badge => {
      const metadata = badge.badge_definitions?.metadata;
      const permissions = metadata?.permissions;

      // Check for council badge
      if (permissions?.council?.is_council) {
        return true;
      }

      // Check for KOT/Captain position in metadata
      const position = metadata?.position?.toLowerCase();
      if (position === 'kot' || position === 'captain' || position === 'supervisor') {
        return true;
      }

      // Check for explicit group billing permission
      if (permissions?.group_billing?.can_manage) {
        return true;
      }

      // Check for admin permissions
      if (permissions?.is_admin || permissions?.role === 'kot_admin') {
        return true;
      }

      return false;
    });

    console.log(`${hasPermission ? '✅' : '❌'} Group billing permission: ${hasPermission}`);
    return hasPermission;
  }

  /**
   * Check if user has SOP access permission
   */
  static hasSOPPermission(badges) {
    const hasPermission = badges.some(badge => {
      const metadata = badge.badge_definitions?.metadata;
      const permissions = metadata?.permissions;

      // Council has all permissions
      if (permissions?.council?.is_council) {
        return true;
      }

      // Check for supervisor/manager positions
      const position = metadata?.position?.toLowerCase();
      if (position === 'supervisor' || position === 'manager' || position === 'captain' || position === 'kot') {
        return true;
      }

      // Check for explicit SOP permission
      if (permissions?.sop_access || permissions?.can_view_sops) {
        return true;
      }

      return false;
    });

    console.log(`${hasPermission ? '✅' : '❌'} SOP access permission: ${hasPermission}`);
    return hasPermission;
  }

  /**
   * Check if user has rate management permission
   */
  static hasRateManagementPermission(badges) {
    const hasPermission = badges.some(badge => {
      const metadata = badge.badge_definitions?.metadata;
      const permissions = metadata?.permissions;

      // Council has all permissions
      if (permissions?.council?.is_council) {
        return true;
      }

      // Check for manager/supervisor positions
      const position = metadata?.position?.toLowerCase();
      if (position === 'manager' || position === 'supervisor' || position === 'kot') {
        return true;
      }

      // Check for explicit rate management permission
      if (permissions?.rate_management || permissions?.can_manage_rates) {
        return true;
      }

      return false;
    });

    console.log(`${hasPermission ? '✅' : '❌'} Rate management permission: ${hasPermission}`);
    return hasPermission;
  }

  /**
   * Check if user has reports access permission
   */
  static hasReportsPermission(badges) {
    const hasPermission = badges.some(badge => {
      const metadata = badge.badge_definitions?.metadata;
      const permissions = metadata?.permissions;

      // Council has all permissions
      if (permissions?.council?.is_council) {
        return true;
      }

      // Check for manager/supervisor positions
      const position = metadata?.position?.toLowerCase();
      if (position === 'manager' || position === 'supervisor' || position === 'kot') {
        return true;
      }

      // Check for explicit reports permission
      if (permissions?.reports_access || permissions?.can_view_reports) {
        return true;
      }

      return false;
    });

    console.log(`${hasPermission ? '✅' : '❌'} Reports access permission: ${hasPermission}`);
    return hasPermission;
  }

  /**
   * Check if user has manager permission
   */
  static hasManagerPermission(badges) {
    const hasPermission = badges.some(badge => {
      const metadata = badge.badge_definitions?.metadata;
      const permissions = metadata?.permissions;

      // Council has all permissions
      if (permissions?.council?.is_council) {
        return true;
      }

      // Check for manager/supervisor positions
      const position = metadata?.position?.toLowerCase();
      if (position === 'manager' || position === 'supervisor' || position === 'kot' || position === 'captain') {
        return true;
      }

      // Check for explicit manager permission
      if (permissions?.is_admin || permissions?.role === 'kot_admin' || permissions?.manager) {
        return true;
      }

      return false;
    });

    console.log(`${hasPermission ? '✅' : '❌'} Manager permission: ${hasPermission}`);
    return hasPermission;
  }

  /**
   * Check if badge scope allows access to client
   * Updated Oct 2025: Badges are now platform-wide (no client_id)
   * Client-specific access controlled by rosters table
   */
  static checkScope(badge, clientId, permissionType = 'finance') {
    const permissions = badge.badge_definitions?.metadata?.permissions;
    const scope = permissions?.[permissionType]?.scope || 'global';

    console.log(`  Checking scope: ${scope}, requested clientId: ${clientId}`);

    // Platform badges are global by default (Oct 2025 architecture)
    // Client-specific permissions handled by rosters table
    if (scope === 'global' || !scope) {
      console.log('  ✅ Platform badge - global access granted');
      return true;
    }

    // Legacy: client-scoped check (for migration compatibility)
    if (scope === 'client') {
      console.log('  ⚠️ Client-scoped badge detected - granting access (roster system handles restrictions)');
      return true;
    }

    return true; // Default to allow for platform badges
  }

  /**
   * Check position-based permissions from metadata.position field
   * @param {Array} badges - User's badges
   * @param {string} action - Action to check
   * @param {string} clientId - Optional client ID for scope checking
   * @returns {boolean}
   */
  static hasPositionPermission(badges, action, clientId = null) {
    // Define position-based action mappings
    const supervisorActions = [
      'manage_roster',
      'approve_payout',
      'emergency_override',
      'manage_team',
      'view_team_stats',
      'view_all_tickets',
      'reassign_ticket',
      'override_parking',
    ];

    const leadActions = [
      'reassign_ticket',
      'override_parking',
      'call_supervisor',
    ];

    // Check each badge for position
    return badges.some(badge => {
      if (!badge.is_active) return false;

      const metadata = badge.badge_definitions?.metadata;
      const position = metadata?.position?.toLowerCase();

      // Supervisor gets supervisor + lead actions
      if (position === 'supervisor' && supervisorActions.includes(action)) {
        console.log(`  Position: Supervisor grants ${action}`);
        return true;
      }

      // Lead gets lead actions only
      if (position === 'lead' && leadActions.includes(action)) {
        console.log(`  Position: Lead grants ${action}`);
        return true;
      }

      return false;
    });
  }

  /**
   * Get list of clients user is authorized to create invoices for
   */
  static async getAuthorizedClients(valetId) {
    console.log(`📋 Getting authorized clients for valet ${valetId}`);

    const { data: badges, error } = await supabase
      .from('badge_assignments')
      .select(`
        id,
        badge_type,
        is_active,
        badge_definitions (
          badge_key,
          badge_name,
          badge_type,
          metadata
        )
      `)
      .eq('valet_id', valetId)
      .eq('is_active', true);

    if (error || !badges?.length) {
      console.log('❌ No badges found');
      return [];
    }

    // Council badge or elevated badges = all clients
    const hasCouncil = badges.some(b =>
      b.badge_definitions?.metadata?.permissions?.council?.is_council
    );
    const hasElevatedBadge = badges.some(b => {
      const badgeType = b.badge_type?.toLowerCase() || '';
      const badgeKey = b.badge_definitions?.badge_key?.toLowerCase() || '';
      const metadata = b.badge_definitions?.metadata;
      const metadataBadgeType = metadata?.badge_type?.toLowerCase() || '';
      const position = metadata?.position?.toLowerCase() || '';

      return badgeType.includes('council') ||
             badgeType.includes('gseater') ||
             badgeType.includes('real_rap') ||
             badgeType.includes('realrap') ||
             badgeKey.includes('council') ||
             badgeKey.includes('gseater') ||
             badgeKey.includes('real_rap') ||
             metadataBadgeType.includes('council') ||
             metadataBadgeType.includes('gseater') ||
             metadataBadgeType.includes('real_rap') ||
             position.includes('council') ||
             position.includes('gseater') ||
             position.includes('real_rap');
    });

    if (hasCouncil || hasElevatedBadge) {
      console.log('✅ Council/Elevated badge - returning all clients');
      const { data: allClients } = await supabase
        .from('clients')
        .select('*')
        .order('display_name');
      return allClients || [];
    }

    // Finance/Invoice badges with global scope = all clients
    const hasGlobalScope = badges.some(b => {
      const permissions = b.badge_definitions?.metadata?.permissions;
      return (permissions?.finance?.scope === 'global' && permissions?.finance?.can_create_invoices) ||
             (permissions?.invoice?.scope === 'global' && permissions?.invoice?.can_create_invoices);
    });

    if (hasGlobalScope) {
      console.log('✅ Global scope badge - returning all clients');
      const { data: allClients } = await supabase
        .from('clients')
        .select('*')
        .order('display_name');
      return allClients || [];
    }

    // For client-scoped permissions, use roster table instead (Oct 2025 architecture)
    console.log('✅ Returning clients based on roster assignments');
    const { data: rosters } = await supabase
      .from('rosters')
      .select('client_id, clients!rosters_client_id_fkey(*)')
      .eq('valet_id', valetId)
      .eq('is_active', true);

    const authorizedClients = rosters?.map(r => r.clients).filter(Boolean) || [];
    console.log(`✅ Returning ${authorizedClients.length} roster-based clients`);
    return authorizedClients;
  }

  /**
   * Grant council badge to user (admin function)
   *
   * NOTE: This method needs to be updated to use the new badge_assignments/badge_definitions architecture
   * For now, badge creation should be done manually through the admin interface
   * TODO: Refactor to assign existing badge_definitions to users instead of creating custom badges
   */
  static async grantCouncilBadge(valetId) {
    console.warn('⚠️ grantCouncilBadge is deprecated - use admin interface to assign badges');
    throw new Error('Badge granting must be done through admin interface with the new badge system');

    /*  // DEPRECATED CODE - for reference only
    const { data: existingBadge } = await supabase
      .from('badge_assignments')
      .select('*')
      .eq('valet_id', valetId)
      .is('client_id', null)
      .single();

    const councilPermissions = {
      council: {
        is_council: true,
        can_override: true,
        global_access: true
      },
      finance: {
        can_view_financials: true,
        can_create_invoices: true,
        can_send_invoices: true,
        can_process_payouts: true,
        can_edit_service_weeks: true,
        scope: 'global'
      }
    };

    if (existingBadge) {
      // Update existing badge
      const { error } = await supabase
        .from('badge_assignments')
        .update({ permissions: councilPermissions })
        .eq('id', existingBadge.id);

      if (error) throw error;
      console.log('✅ Council badge updated');
    } else {
      // Create new badge
      const { error } = await supabase
        .from('badge_assignments')
        .insert({
          valet_id: valetId,
          client_id: null, // Global badge
          permissions: councilPermissions,
          is_active: true,
          xp: 0,
          power_score: 1000, // High power score for council
          metadata: {
            type: 'council',
            granted_at: new Date().toISOString()
          }
        });

      if (error) throw error;
      console.log('✅ Council badge created');
    }
    */
  }

  /**
   * Grant finance badge to user for specific client or globally
   *
   * NOTE: This method is deprecated - use admin interface to assign badges
   * TODO: Refactor to assign existing badge_definitions to users
   */
  static async grantFinanceBadge(valetId, clientId = null, scope = 'client') {
    console.warn('⚠️ grantFinanceBadge is deprecated - use admin interface to assign badges');
    throw new Error('Badge granting must be done through admin interface with the new badge system');

    /*  // DEPRECATED CODE - for reference only
    const financePermissions = {
      finance: {
        can_view_financials: true,
        can_create_invoices: true,
        can_send_invoices: true,
        can_process_payouts: true,
        can_edit_service_weeks: false,
        scope: scope
      }
    };

    const { error } = await supabase
      .from('badge_assignments')
      .insert({
        valet_id: valetId,
        client_id: clientId,
        permissions: financePermissions,
        is_active: true,
        xp: 0,
        power_score: 500,
        metadata: {
          type: 'finance',
          granted_at: new Date().toISOString()
        }
      });

    if (error) throw error;
    console.log(`✅ Finance badge created (${scope} scope)`);
    */
  }

  /**
   * Grant invoice badge to user for specific client
   *
   * NOTE: This method is deprecated - use admin interface to assign badges
   * TODO: Refactor to assign existing badge_definitions to users
   */
  static async grantInvoiceBadge(valetId, clientId) {
    console.warn('⚠️ grantInvoiceBadge is deprecated - use admin interface to assign badges');
    throw new Error('Badge granting must be done through admin interface with the new badge system');

    /*  // DEPRECATED CODE - for reference only
    const invoicePermissions = {
      invoice: {
        can_create_invoices: true,
        can_send_invoices: true,
        can_view_financials: true,
        scope: 'client'
      }
    };

    const { error } = await supabase
      .from('badge_assignments')
      .insert({
        valet_id: valetId,
        client_id: clientId,
        permissions: invoicePermissions,
        is_active: true,
        xp: 0,
        power_score: 200,
        metadata: {
          type: 'invoice',
          granted_at: new Date().toISOString()
        }
      });

    if (error) throw error;
    console.log('✅ Invoice badge created (client scope)');
    */
  }
}

export default BadgeAuthService;
