// Migrated from Firebase to pure Supabase
/**
 * STARK ROLE-BASED ACCESS SERVICE
 * Dynamic navigation and feature access based on user role
 * Valet → KOT → Council hierarchy with progressive permissions
 *
 * @author Stark (GSeat Pro Field Operations Expert)
 */

import supabaseService from '../supabase/SupabaseService';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {DeviceEventEmitter} from 'react-native';
import logger from '../../utils/logger/LoggerService.js';

class RoleBasedAccessService {
  constructor() {
    this.currentRole = null;
    this.permissions = new Set();
    this.cachedUserData = null;
    this.roleListener = null;

    // Role hierarchy
    this.ROLES = {
      RECRUIT: 'recruit',
      VALET: 'valet',
      CAPTAIN: 'captain',
      KOT: 'kot', // Knight of Thorne
      COUNCIL: 'council',
      ADMIN: 'admin',
    };

    // Feature permissions by role
    this.ROLE_PERMISSIONS = {
      recruit: [
        'view_training',
        'complete_onboarding',
        'view_basic_assignments',
      ],
      valet: [
        'view_assignments',
        'accept_assignments',
        'check_in_out',
        'create_tickets',
        'view_earnings',
        'view_schedule',
        'use_voice_assist',
        'view_badges',
      ],
      captain: [
        // Inherits all valet permissions plus:
        'manage_team',
        'view_team_performance',
        'approve_tickets',
        'handle_escalations',
      ],
      kot: [
        // Inherits all captain permissions plus:
        'view_all_assignments',
        'reassign_shifts',
        'view_analytics',
        'manage_rosters',
        'approve_payouts',
        'view_claims',
        'access_bricks_dashboard',
      ],
      council: [
        // Inherits all KOT permissions plus:
        'manage_clients',
        'view_financials',
        'approve_contracts',
        'manage_valets',
        'configure_system',
        'view_all_data',
        'manage_agents',
      ],
      admin: [
        // All permissions
        '*',
      ],
    };

    // Navigation screens by role
    this.ROLE_NAVIGATION = {
      recruit: {
        home: ['Training', 'Onboarding', 'Profile'],
        restricted: ['BricksOS', 'Analytics', 'Management'],
      },
      valet: {
        home: ['Assignments', 'Schedule', 'Earnings', 'Profile'],
        features: ['GSEATer', 'Wallet', 'RealRap'],
        restricted: ['BricksOS', 'Analytics', 'Management'],
      },
      captain: {
        home: ['Assignments', 'Team', 'Schedule', 'Earnings'],
        features: ['GSEATer', 'Wallet', 'RealRap', 'TeamPerformance'],
        restricted: ['BricksOS', 'ClientManagement'],
      },
      kot: {
        home: ['Assignments', 'Operations', 'Analytics', 'Team'],
        features: ['GSEATer', 'Wallet', 'RealRap', 'BricksOS', 'Claims'],
        management: ['RosterManagement', 'PayoutApproval'],
        restricted: ['SystemConfig'],
      },
      council: {
        home: ['Dashboard', 'Operations', 'Financials', 'Management'],
        features: ['*'], // Access to all features
        management: ['ClientManagement', 'ValetManagement', 'SystemConfig'],
        restricted: [], // No restrictions
      },
    };

    // Feature visibility rules
    this.FEATURE_VISIBILITY = {
      // Bottom tab navigation
      tabs: {
        home: ['recruit', 'valet', 'captain', 'kot', 'council', 'admin'],
        assignments: ['valet', 'captain', 'kot', 'council', 'admin'],
        gseater: ['valet', 'captain', 'kot', 'council', 'admin'],
        wallet: ['valet', 'captain', 'kot', 'council', 'admin'],
        bricksOS: ['kot', 'council', 'admin'],
      },
      // Header menu items
      menu: {
        profile: ['*'],
        performance: ['valet', 'captain', 'kot', 'council', 'admin'],
        availability: ['valet', 'captain', 'kot', 'council', 'admin'],
        workHistory: ['valet', 'captain', 'kot', 'council', 'admin'],
        claims: ['kot', 'council', 'admin'],
        analytics: ['kot', 'council', 'admin'],
        management: ['council', 'admin'],
      },
      // Action buttons
      actions: {
        acceptAssignment: ['valet', 'captain', 'kot', 'council', 'admin'],
        createTicket: ['valet', 'captain', 'kot', 'council', 'admin'],
        approvePayouts: ['kot', 'council', 'admin'],
        managRosters: ['kot', 'council', 'admin'],
        configureSystem: ['council', 'admin'],
      },
    };
  }

  /**
   * Initialize role-based access for a user
   */
  async initialize(userId) {
    try {
      logger.debug(`[STARK] Initializing RBAC for user: ${userId}`);

      // Load cached role first for faster startup
      await this.loadCachedRole();

      // Set up real-time listener for role changes
      this.setupRoleListener(userId);

      // Fetch fresh user data
      await this.fetchUserRole(userId);

      return true;
    } catch (error) {
      logger.error('[STARK] Failed to initialize RBAC:', error);
      return false;
    }
  }

  /**
   * Fetch user role from Supabase
   */
  async fetchUserRole(userId) {
    try {
      const userData = await supabaseService.getById('valets', userId);

      if (userData) {
        this.cachedUserData = userData;

        // Determine role based on user data
        const role = this.determineUserRole(userData);
        await this.setRole(role);

        // Cache for offline access
        await this.cacheRole(role, userData);

        return role;
      } else {
        // New user defaults to recruit
        await this.setRole(this.ROLES.RECRUIT);
        return this.ROLES.RECRUIT;
      }
    } catch (error) {
      logger.error('[STARK] Failed to fetch user role:', error);
      // Fall back to cached role
      return this.currentRole || this.ROLES.RECRUIT;
    }
  }

  /**
   * Determine user role from userData
   */
  determineUserRole(userData) {
    // Check explicit role field first
    if (userData.role) {
      return userData.role;
    }

    // Determine based on other factors
    if (userData.isCouncil) {
      return this.ROLES.COUNCIL;
    }

    if (userData.isKOT || userData.accessLevel >= 4) {
      return this.ROLES.KOT;
    }

    if (userData.isCaptain || userData.canManageTeam) {
      return this.ROLES.CAPTAIN;
    }

    if (userData.onboardingCompleted && userData.level >= 10) {
      return this.ROLES.VALET;
    }

    return this.ROLES.RECRUIT;
  }

  /**
   * Set up real-time listener for role changes
   */
  setupRoleListener(userId) {
    if (this.roleListener) {
      this.roleListener();
    }

    this.roleListener = supabaseService.subscribe(
      'valets',
      userId,
      (userData) => {
        if (userData) {
          const newRole = this.determineUserRole(userData);

          if (newRole !== this.currentRole) {
            logger.debug(
              `[STARK] Role changed from ${this.currentRole} to ${newRole}`,
            );
            this.setRole(newRole);

            // Emit role change event
            DeviceEventEmitter.emit('roleChanged', {
              oldRole: this.currentRole,
              newRole,
              userData,
            });
          }
        }
      },
      (error) => {
        logger.error('[STARK] Role listener error:', error);
      },
    );
  }

  /**
   * Set current role and update permissions
   */
  async setRole(role) {
    this.currentRole = role;
    this.permissions.clear();

    // Build permission set based on role hierarchy
    const rolesToApply = this.getRoleHierarchy(role);

    for (const r of rolesToApply) {
      const rolePerms = this.ROLE_PERMISSIONS[r] || [];
      rolePerms.forEach(perm => this.permissions.add(perm));
    }

    logger.debug(
      `[STARK] Role set to ${role} with ${this.permissions.size} permissions`,
    );
  }

  /**
   * Get role hierarchy (includes inherited roles)
   */
  getRoleHierarchy(role) {
    const hierarchy = [];

    switch (role) {
      case this.ROLES.ADMIN:
        hierarchy.push(this.ROLES.ADMIN);
      case this.ROLES.COUNCIL:
        hierarchy.push(this.ROLES.COUNCIL);
      case this.ROLES.KOT:
        hierarchy.push(this.ROLES.KOT);
      case this.ROLES.CAPTAIN:
        hierarchy.push(this.ROLES.CAPTAIN);
      case this.ROLES.VALET:
        hierarchy.push(this.ROLES.VALET);
      case this.ROLES.RECRUIT:
        hierarchy.push(this.ROLES.RECRUIT);
        break;
    }

    return hierarchy;
  }

  /**
   * Check if user has permission
   */
  hasPermission(permission) {
    if (this.permissions.has('*')) {
      return true;
    } // Admin has all permissions
    return this.permissions.has(permission);
  }

  /**
   * Check if user has access to a feature
   */
  hasFeatureAccess(feature, category = 'features') {
    const visibility = this.FEATURE_VISIBILITY[category];
    if (!visibility || !visibility[feature]) {
      return false;
    }

    const allowedRoles = visibility[feature];

    // Check if feature is available to all
    if (allowedRoles.includes('*')) {
      return true;
    }

    // Check if current role has access
    return allowedRoles.includes(this.currentRole);
  }

  /**
   * Get available navigation items for current role
   */
  getNavigationItems() {
    const roleNav = this.ROLE_NAVIGATION[this.currentRole];
    if (!roleNav) {
      return {home: [], features: [], restricted: []};
    }

    return {
      home: roleNav.home || [],
      features: roleNav.features || [],
      management: roleNav.management || [],
      restricted: roleNav.restricted || [],
    };
  }

  /**
   * Get visible tabs for bottom navigation
   */
  getVisibleTabs() {
    const tabs = [];
    const tabConfig = this.FEATURE_VISIBILITY.tabs;

    for (const [tab, roles] of Object.entries(tabConfig)) {
      if (roles.includes('*') || roles.includes(this.currentRole)) {
        tabs.push(tab);
      }
    }

    return tabs;
  }

  /**
   * Get menu items for header dropdown
   */
  getMenuItems() {
    const items = [];
    const menuConfig = this.FEATURE_VISIBILITY.menu;

    for (const [item, roles] of Object.entries(menuConfig)) {
      if (roles.includes('*') || roles.includes(this.currentRole)) {
        items.push(item);
      }
    }

    return items;
  }

  /**
   * Check if user should see onboarding
   */
  shouldShowOnboarding() {
    return (
      this.currentRole === this.ROLES.RECRUIT ||
      !this.cachedUserData?.onboardingCompleted
    );
  }

  /**
   * Check if user needs contract update
   */
  needsContractUpdate() {
    if (!this.cachedUserData) {
      return false;
    }

    const currentVersion = '2025.1.0';
    const userVersion = this.cachedUserData.contractVersion;

    return !userVersion || userVersion < currentVersion;
  }

  /**
   * Check if user needs payment setup
   */
  needsPaymentSetup() {
    if (!this.cachedUserData) {
      return false;
    }

    return (
      !this.cachedUserData.dotsPaymentConfigured &&
      this.currentRole !== this.ROLES.RECRUIT
    );
  }

  /**
   * Cache role for offline access
   */
  async cacheRole(role, userData) {
    try {
      await AsyncStorage.setItem(
        '@user_role',
        JSON.stringify({
          role,
          userData: {
            id: userData.id,
            name: userData.name,
            level: userData.level,
            isKOT: userData.isKOT,
            isCouncil: userData.isCouncil,
          },
          cachedAt: Date.now(),
        }),
      );
    } catch (error) {
      logger.error('[STARK] Failed to cache role:', error);
    }
  }

  /**
   * Load cached role
   */
  async loadCachedRole() {
    try {
      const cached = await AsyncStorage.getItem('@user_role');
      if (cached) {
        const {role, userData} = JSON.parse(cached);
        this.currentRole = role;
        this.cachedUserData = userData;
        await this.setRole(role);
        logger.debug('[STARK] Loaded cached role:', role);
      }
    } catch (error) {
      logger.error('[STARK] Failed to load cached role:', error);
    }
  }

  /**
   * Get role display name
   */
  getRoleDisplayName() {
    const displayNames = {
      recruit: 'Recruit',
      valet: 'Valet',
      captain: 'Captain',
      kot: 'Knight of Thorne',
      council: 'Council Member',
      admin: 'Administrator',
    };

    return displayNames[this.currentRole] || 'Unknown';
  }

  /**
   * Get role color for UI
   */
  getRoleColor() {
    const colors = {
      recruit: '#808080',
      valet: '#AEA36D',
      captain: '#FFD700',
      kot: '#FF6B6B',
      council: '#9B59B6',
      admin: '#E74C3C',
    };

    return colors[this.currentRole] || '#AEA36D';
  }

  /**
   * Cleanup service
   */
  cleanup() {
    if (this.roleListener) {
      this.roleListener();
      this.roleListener = null;
    }
  }

  /**
   * Get service metrics
   */
  getMetrics() {
    return {
      currentRole: this.currentRole,
      permissions: Array.from(this.permissions),
      hasData: !!this.cachedUserData,
      needsOnboarding: this.shouldShowOnboarding(),
      needsContract: this.needsContractUpdate(),
      needsPayment: this.needsPaymentSetup(),
    };
  }
}

// Export singleton instance
export default new RoleBasedAccessService();
