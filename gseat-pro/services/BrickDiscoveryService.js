/**
 * BrickDiscoveryService - Dynamic Brick Discovery & Registration
 *
 * Scans all bricks in /bricksOS/ and auto-discovers:
 * - Home screen tiles
 * - Navigation routes
 * - Access control rules
 * - Service imports
 *
 * NO MORE HARDCODED TILES! Bricks self-register their UI entry points.
 *
 * @author ODV Platform Team
 */

import logger from '../utils/logger/LoggerService';

class BrickDiscoveryService {
  /**
   * Discover all bricks and their mobile entry points
   * @param {Array} userBadges - User's current badges
   * @returns {Array} Array of home screen tiles with access control applied
   */
  static async discoverHomeTiles(userBadges = []) {
    try {
      logger.info('[BrickDiscovery] Starting brick discovery...');

      // Get all brick manifests
      const brickManifests = this.loadBrickManifests();

      logger.info(`[BrickDiscovery] Found ${brickManifests.length} bricks with manifests`);

      // Extract mobile tiles from manifests
      const discoveredTiles = [];

      for (const manifest of brickManifests) {
        if (manifest?.entryPoints?.mobile?.enabled) {
          const tileConfig = manifest.entryPoints.mobile.homeScreenTile;

          if (tileConfig) {
            // Check access control
            const hasAccess = this.checkAccess(tileConfig.accessControl, userBadges);

            if (hasAccess) {
              discoveredTiles.push({
                brick: manifest.brick,
                label: tileConfig.label,
                iconType: tileConfig.icon.type,
                iconName: tileConfig.icon.name,
                route: tileConfig.screen,
                screenPath: tileConfig.screenPath,
                priority: tileConfig.priority || 99,
                accessibilityHint: `Open ${manifest.name}`,
                manifest: manifest,
              });

              logger.info(`[BrickDiscovery] ✅ ${manifest.brick} tile added (user has access)`);
            } else {
              logger.info(`[BrickDiscovery] ⏭️  ${manifest.brick} tile skipped (no access)`);
            }
          }
        }
      }

      // Sort by priority
      discoveredTiles.sort((a, b) => a.priority - b.priority);

      logger.info(`[BrickDiscovery] Discovered ${discoveredTiles.length} accessible tiles`);

      return discoveredTiles;

    } catch (error) {
      logger.error('[BrickDiscovery] Error discovering bricks:', error);
      return [];
    }
  }

  /**
   * Load all brick manifests from /bricksOS/
   * @returns {Array} Array of manifest objects
   */
  static loadBrickManifests() {
    const manifests = [];

    try {
      // IMPORTANT: In React Native, we need to explicitly require each manifest
      // Cannot use dynamic require() or fs.readdirSync like on web

      // Register each brick manifest manually
      // TODO: Generate this list automatically during build time

      // Events brick
      try {
        const eventsManifest = require('../../bricksOS/events/manifest.json');
        manifests.push(eventsManifest);
      } catch (e) {
        logger.warn('[BrickDiscovery] Events brick manifest not found');
      }

      // Recruiting brick
      try {
        const recruitingManifest = require('../../bricksOS/recruiting/manifest.json');
        manifests.push(recruitingManifest);
      } catch (e) {
        logger.warn('[BrickDiscovery] Recruiting brick manifest not found');
      }

      // Shuttle brick
      try {
        const shuttleManifest = require('../../bricksOS/shuttle/manifest.json');
        manifests.push(shuttleManifest);
      } catch (e) {
        logger.warn('[BrickDiscovery] Shuttle brick manifest not found');
      }

      // Training brick
      try {
        const trainingManifest = require('../../bricksOS/training/manifest.json');
        manifests.push(trainingManifest);
      } catch (e) {
        logger.warn('[BrickDiscovery] Training brick manifest not found');
      }

      // Add more bricks as they get manifests:
      // try {
      //   const assignmentsManifest = require('../../bricksOS/assignments/manifest.json');
      //   manifests.push(assignmentsManifest);
      // } catch (e) {}

      // try {
      //   const claimsManifest = require('../../bricksOS/claims/manifest.json');
      //   manifests.push(claimsManifest);
      // } catch (e) {}

    } catch (error) {
      logger.error('[BrickDiscovery] Error loading manifests:', error);
    }

    return manifests;
  }

  /**
   * Check if user has access based on access control rules
   * @param {Object} accessControl - Access control configuration
   * @param {Array} userBadges - User's badges
   * @returns {boolean} Whether user has access
   */
  static checkAccess(accessControl, userBadges = []) {
    if (!accessControl) {
      // No access control = everyone has access
      return true;
    }

    const { type, badges, hierarchical } = accessControl;

    if (type === 'badge') {
      // Check if user has required badge
      const hasBadge = userBadges.some(userBadge =>
        badges.includes(userBadge.badge_type)
      );

      if (hasBadge) {
        return true;
      }

      // Check hierarchical access (admin/manager badges grant all access)
      if (hierarchical) {
        const hasManagerAccess = this.checkHierarchicalAccess(userBadges);
        return hasManagerAccess;
      }

      return false;
    }

    // Default: no access
    return false;
  }

  /**
   * Check if user has hierarchical admin/manager access
   * @param {Array} userBadges - User's badges
   * @returns {boolean} Whether user has hierarchical access
   */
  static checkHierarchicalAccess(userBadges = []) {
    const hierarchicalBadgeTypes = [
      'platform-owner',
      'super-admin',
      'architect',
      'architect-supreme',
      'admin-access',
      'kot-manager',
      'location-manager',
      'manager',
      'lead',
      'admin',
    ];

    return userBadges.some(badge =>
      hierarchicalBadgeTypes.includes(badge.badge_type)
    );
  }

  /**
   * Get all brick manifests (for debugging/admin)
   * @returns {Array} All brick manifests
   */
  static getAllManifests() {
    return this.loadBrickManifests();
  }

  /**
   * Get specific brick manifest
   * @param {string} brickName - Name of the brick
   * @returns {Object|null} Brick manifest or null
   */
  static getBrickManifest(brickName) {
    const manifests = this.loadBrickManifests();
    return manifests.find(m => m.brick === brickName) || null;
  }
}

export default BrickDiscoveryService;
