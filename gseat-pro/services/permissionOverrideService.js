// Migrated from Firebase to pure Supabase
import supabaseService from './supabase/SupabaseService';
import AsyncStorage from '@react-native-async-storage/async-storage';

/**
 * Permission Override Service for GSeat Pro Mobile App
 *
 * Manages dynamic permission overrides on mobile devices:
 * - Checks user permissions with overrides
 * - Caches permissions for offline access
 * - Provides real-time permission updates
 * - Handles brick and vehicle-specific access
 */
class PermissionOverrideService {
  constructor() {
    this.overridesTable = 'permissionOverrides';
    this.badgesTable = 'userBadges';

    // Cache keys
    this.permissionCacheKey = '@GSeatPro:permissionCache';
    this.overrideCacheKey = '@GSeatPro:overrideCache';

    // In-memory cache
    this.permissionCache = new Map();
    this.overrideCache = new Map();
    this.listeners = new Map();
  }

  /**
   * Initialize service and load cached data
   */
  async initialize() {
    try {
      // Load cached permissions
      const cachedPermissions = await AsyncStorage.getItem(
        this.permissionCacheKey,
      );
      if (cachedPermissions) {
        const parsed = JSON.parse(cachedPermissions);
        Object.entries(parsed).forEach(([key, value]) => {
          this.permissionCache.set(key, value);
        });
      }

      // Load cached overrides
      const cachedOverrides = await AsyncStorage.getItem(this.overrideCacheKey);
      if (cachedOverrides) {
        const parsed = JSON.parse(cachedOverrides);
        Object.entries(parsed).forEach(([key, value]) => {
          this.overrideCache.set(key, value);
        });
      }

      // Set up user permission listener
      const session = await supabaseService.getSession();
      if (session?.user) {
        await this.setupUserPermissionListener(session.user.id);
      }

      console.log('Permission Override Service initialized');
    } catch (error) {
      console.error('Error initializing Permission Override Service:', error);
    }
  }

  /**
   * Set up real-time listener for user's permission overrides
   */
  async setupUserPermissionListener(userId) {
    try {
      // Clear existing listener
      if (this.listeners.has(userId)) {
        const unsub = this.listeners.get(userId);
        if (unsub) unsub();
      }

      // Listen for active overrides using Supabase realtime
      const subscription = supabaseService.supabase
        .from(this.overridesTable)
        .on('*', async payload => {
          // Reload all active overrides for this user
          const overrides = await supabaseService.query(this.overridesTable, {
            filters: {userId, status: 'active'},
          });

          // Update cache
          this.overrideCache.set(userId, overrides || []);
          await this.persistOverrideCache();

          // Notify UI of permission changes
          this.notifyPermissionChange(userId, overrides || []);
        })
        .subscribe();

      this.listeners.set(userId, () => {
        supabaseService.supabase.removeSubscription(subscription);
      });

      // Also listen for badge changes
      this.setupBadgeListener(userId);

      // Load initial data
      const overrides = await supabaseService.query(this.overridesTable, {
        filters: {userId, status: 'active'},
      });
      this.overrideCache.set(userId, overrides || []);
      await this.persistOverrideCache();
    } catch (error) {
      console.error('Error setting up permission listener:', error);
    }
  }

  /**
   * Set up listener for user's badges
   */
  setupBadgeListener(userId) {
    const subscription = supabaseService.supabase
      .from(this.badgesTable)
      .on('*', async payload => {
        // Reload all active badges for this user
        const badges = await supabaseService.query(this.badgesTable, {
          filters: {userId, status: 'active'},
        });

        // Update permission cache based on badges
        await this.updatePermissionsFromBadges(userId, badges || []);
      })
      .subscribe();

    return () => {
      supabaseService.supabase.removeSubscription(subscription);
    };
  }

  /**
   * Check if user has permission for a specific feature
   */
  async hasPermission(feature, action = 'read') {
    try {
      const session = await supabaseService.getSession();
      if (!session?.user) {
        return false;
      }

      // Check for override first
      const override = await this.getActiveOverride(
        session.user.id,
        'brick',
        feature,
      );
      if (override) {
        return this.evaluateOverridePermission(override, action);
      }

      // Check cached permissions
      const cacheKey = `${session.user.id}:${feature}:${action}`;
      if (this.permissionCache.has(cacheKey)) {
        return this.permissionCache.get(cacheKey);
      }

      // Fallback to badge-based permissions
      return await this.checkBadgePermission(session.user.id, feature, action);
    } catch (error) {
      console.error('Error checking permission:', error);
      return false;
    }
  }

  /**
   * Check if user has permission for a specific vehicle
   */
  async hasVehiclePermission(vehicleId, action = 'read') {
    try {
      const session = await supabaseService.getSession();
      if (!session?.user) {
        return false;
      }

      // Check for vehicle-specific override
      const override = await this.getActiveOverride(
        session.user.id,
        'vehicle',
        vehicleId,
      );
      if (override) {
        return this.evaluateOverridePermission(override, action);
      }

      // Default vehicle permissions based on role
      return await this.checkDefaultVehiclePermission(
        session.user.id,
        vehicleId,
        action,
      );
    } catch (error) {
      console.error('Error checking vehicle permission:', error);
      return false;
    }
  }

  /**
   * Get active override for user and target
   */
  async getActiveOverride(userId, targetType, targetId) {
    // Check cache first
    const userOverrides = this.overrideCache.get(userId);
    if (userOverrides) {
      const override = userOverrides.find(
        o =>
          o.targetType === targetType &&
          o.targetId === targetId &&
          o.status === 'active' &&
          (!o.expiresAt || new Date(o.expiresAt) > new Date()),
      );
      if (override) {return override;}
    }

    // Query Supabase if not in cache
    try {
      const overrides = await supabaseService.query(this.overridesTable, {
        filters: {
          userId,
          targetType,
          targetId,
          status: 'active',
        },
        limit: 1,
      });

      if (overrides && overrides.length > 0) {
        const override = overrides[0];

        // Check if expired
        if (override.expiresAt && new Date(override.expiresAt) <= new Date()) {
          return null;
        }

        return override;
      }
    } catch (error) {
      console.error('Error fetching override:', error);
    }

    return null;
  }

  /**
   * Evaluate override permission level
   */
  evaluateOverridePermission(override, action) {
    const permissionLevel = override.permissionLevel;

    switch (permissionLevel) {
      case 'none':
        return false;
      case 'view':
        return action === 'read';
      case 'limited':
        return action === 'read' || action === 'limited_write';
      case 'standard':
      case 'elevated':
      case 'kot':
      case 'council':
      case 'admin':
        return true;
      default:
        return false;
    }
  }

  /**
   * Check badge-based permissions
   */
  async checkBadgePermission(userId, feature, action) {
    try {
      // Get user's badges
      const badges = await supabaseService.query(this.badgesTable, {
        filters: {userId, status: 'active'},
      });

      // Check each badge for permission
      for (const badge of badges || []) {
        // Check if badge grants permission for this feature
        if (this.badgeGrantsPermission(badge, feature, action)) {
          // Cache the permission
          const cacheKey = `${userId}:${feature}:${action}`;
          this.permissionCache.set(cacheKey, true);
          await this.persistPermissionCache();

          return true;
        }
      }

      return false;
    } catch (error) {
      console.error('Error checking badge permission:', error);
      return false;
    }
  }

  /**
   * Check if badge grants specific permission
   */
  badgeGrantsPermission(badge, feature, action) {
    // Map badge types to permissions
    const permissionMap = {
      'cert-valet-base': {
        assignments: ['read', 'limited_write'],
        wallet: ['read', 'write'],
        tickets: ['read', 'write'],
        claims: ['read'],
        events: ['read'],
      },
      kot: {
        assignments: ['read', 'write'],
        wallet: ['read', 'write'],
        tickets: ['read', 'write'],
        claims: ['read', 'write'],
        events: ['read', 'write'],
        analytics: ['read'],
        clients: ['read', 'write'],
      },
      council: {
        // Full access to everything
        all: ['read', 'write', 'admin'],
      }
    };

    const badgePerms = permissionMap[badge.badgeId] || {};

    // Check for universal access
    if (badgePerms.all && badgePerms.all.includes(action)) {
      return true;
    }

    // Check feature-specific access
    if (badgePerms[feature] && badgePerms[feature].includes(action)) {
      return true;
    }

    return false;
  }

  /**
   * Check default vehicle permissions
   */
  async checkDefaultVehiclePermission(userId, vehicleId, action) {
    // Check if user has shuttle certification for shuttle vehicles
    if (vehicleId.includes('shuttle')) {
      const shuttleBadge = await supabaseService.query(this.badgesTable, {
        filters: {userId, badgeId: 'cert-shuttle', status: 'active'},
        limit: 1,
      });

      return shuttleBadge && shuttleBadge.length > 0;
    }

    // Check for VIP handler certification for VIP vehicles
    if (vehicleId.includes('vip')) {
      const vipBadge = await supabaseService.query(this.badgesTable, {
        filters: {userId, badgeId: 'cert-vip-handler', status: 'active'},
        limit: 1,
      });

      return vipBadge && vipBadge.length > 0;
    }

    // Default to base valet permission
    return await this.checkBadgePermission(userId, 'vehicles', action);
  }

  /**
   * Update permissions cache from badges
   */
  async updatePermissionsFromBadges(userId, badges) {
    // Clear existing permissions for user
    for (const key of this.permissionCache.keys()) {
      if (key.startsWith(userId)) {
        this.permissionCache.delete(key);
      }
    }

    // Build new permission set from badges
    for (const badge of badges) {
      // Add permissions based on badge type
      this.addBadgePermissionsToCache(userId, badge);
    }

    await this.persistPermissionCache();
  }

  /**
   * Add badge permissions to cache
   */
  addBadgePermissionsToCache(userId, badge) {
    const features = [
      'assignments',
      'wallet',
      'tickets',
      'claims',
      'events',
      'analytics',
      'clients',
      'invoices',
    ];

    features.forEach(feature => {
      ['read', 'write', 'admin'].forEach(action => {
        if (this.badgeGrantsPermission(badge, feature, action)) {
          const cacheKey = `${userId}:${feature}:${action}`;
          this.permissionCache.set(cacheKey, true);
        }
      });
    });
  }

  /**
   * Persist permission cache to AsyncStorage
   */
  async persistPermissionCache() {
    try {
      const cacheObj = {};
      this.permissionCache.forEach((value, key) => {
        cacheObj[key] = value;
      });

      await AsyncStorage.setItem(
        this.permissionCacheKey,
        JSON.stringify(cacheObj),
      );
    } catch (error) {
      console.error('Error persisting permission cache:', error);
    }
  }

  /**
   * Persist override cache to AsyncStorage
   */
  async persistOverrideCache() {
    try {
      const cacheObj = {};
      this.overrideCache.forEach((value, key) => {
        cacheObj[key] = value;
      });

      await AsyncStorage.setItem(
        this.overrideCacheKey,
        JSON.stringify(cacheObj),
      );
    } catch (error) {
      console.error('Error persisting override cache:', error);
    }
  }

  /**
   * Notify UI of permission changes
   */
  notifyPermissionChange(userId, overrides) {
    // Emit event or use callback pattern
    // This would typically integrate with your state management
    console.log('Permission change for user:', userId, overrides);
  }

  /**
   * Clear all caches
   */
  async clearCache() {
    this.permissionCache.clear();
    this.overrideCache.clear();

    await AsyncStorage.removeItem(this.permissionCacheKey);
    await AsyncStorage.removeItem(this.overrideCacheKey);
  }

  /**
   * Clean up listeners
   */
  cleanup() {
    this.listeners.forEach(unsubscribe => unsubscribe());
    this.listeners.clear();
  }
}

// Export singleton instance
export default new PermissionOverrideService();
