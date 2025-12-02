// 📂 /valet-pro/services/componentRegistryService.js
// Component Registry Service - Mobile access to BricksOS component specifications

import AsyncStorage from '@react-native-async-storage/async-storage';
import BricksOSService from './bricksOSService';
import logger from '../utils/logger/LoggerService.js';

/**
 * Component Registry Service - Mobile interface to BricksOS component registry
 * Provides offline-first access to 237 BricksOS components with caching
 */
class ComponentRegistryService {

  constructor() {
    this.CACHE_KEY = 'bricksOS_component_registry';
    this.CACHE_EXPIRY_KEY = 'bricksOS_registry_expiry';
    this.CACHE_DURATION = 24 * 60 * 60 * 1000; // 24 hours
    this.componentRegistry = null;
  }

  /**
   * Get component registry with offline caching
   * Priority: Cache → Firestore → Fallback
   */
  async getComponentRegistry(forceRefresh = false) {
    try {
      logger.debug(
        '🎯 Accessing BricksOS component registry...');

      // Check cache first (unless force refresh)
      if (!forceRefresh) {
        const cachedData = await this.getCachedRegistry();
        if (cachedData) {
          logger.debug(`✅ Using cached registry: ${cachedData.length} components`,
         );
          this.componentRegistry = cachedData;
          return cachedData;
        }
      }

      // Fetch from Firestore
      logger.debug('📡 Fetching fresh component registry from BricksOS...');
      const freshData = await BricksOSService.getComponentRegistry();

      if (freshData.length > 0) {
        // Cache the fresh data
        await this.cacheRegistry(freshData);
        this.componentRegistry = freshData;
        logger.debug(`✅ Registry updated: ${freshData.length} components cached`,
      );
 );
        return freshData;
      } else {
        // Return cached data if Firestore fails
        const fallbackData = await this.getCachedRegistry();
        if (fallbackData) {
          logger.debug('⚠️ Using cached data (Firestore failed)');
          return fallbackData;
        }

        // Final fallback to enhanced mock data
        logger.debug('⚠️ Using enhanced mock registry');
        return this.getMockRegistry();
      }

    } catch (error) {
      logger.error('❌ Error accessing component registry:', error);

      // Try cached data
      const cachedData = await this.getCachedRegistry();
      if (cachedData) {
        return cachedData;
      }

      // Final fallback
      return this.getMockRegistry();
    }
  }

  /**
   * Get components by domain (badges, assignments, etc.)
   */
  async getComponentsByDomain(domain) {
    const registry = await this.getComponentRegistry();
    return registry.filter(component => component.domain === domain);
  }

  /**
   * Get specific component by ID
   */
  async getComponent(componentId) {
    const registry = await this.getComponentRegistry();
    return registry.find(component => component.id === componentId);
  }

  /**
   * Search components by name or type
   */
  async searchComponents(searchTerm) {
    const registry = await this.getComponentRegistry();
    const term = searchTerm.toLowerCase();

    return registry.filter(
      component =>
        component.name?.toLowerCase().includes(term) ||
        component.componentType?.toLowerCase().includes(term) ||
        component.domain?.toLowerCase().includes(term),
    );
  }

  /**
   * Get component statistics for mobile dashboard
   */
  async getRegistryStats() {
    const registry = await this.getComponentRegistry();

    // Group by domain
    const domainStats = registry.reduce((stats, component) => {
      const domain = component.domain || 'unknown';
      stats[domain] = (stats[domain] || 0) + 1;
      return stats;
    }, {});

    return {
      totalComponents: registry.length,
      totalDomains: Object.keys(domainStats).length,
      domainBreakdown: domainStats,
      lastUpdated:
        (await AsyncStorage.getItem(this.CACHE_EXPIRY_KEY)) || 'Never',
      topDomains: Object.entries(domainStats)
        .sort(([, a], [, b]) => b - a)
        .slice(0, 5)
        .map(([domain, count]) => ({domain, count})),
    };
  }

  /**
   * Cache component registry to AsyncStorage
   */
  async cacheRegistry(data) {
    try {
      const cacheData = {
        components: data,
        timestamp: Date.now(),
        version: '1.0',
      };

      await AsyncStorage.setItem(this.CACHE_KEY, JSON.stringify(cacheData));
      await AsyncStorage.setItem(
        this.CACHE_EXPIRY_KEY,
        new Date().toISOString(),

      logger.debug(`💾 Cached ${data.length} components to device storage`);
    } catch (error) {
      logger.error('❌ Error caching registry:', error);
    }
  }

  /**
   * Get cached component registry
   */
  async getCachedRegistry() {
    try {
      const cachedString = await AsyncStorage.getItem(this.CACHE_KEY);
      if (!cachedString) {
        return null;
      }

      const cachedData = JSON.parse(cachedString);
      const now = Date.now();

      // Check if cache is expired
      if (now - cachedData.timestamp > this.CACHE_DURATION) {
        logger.debug('⏰ Cache expired, will fetch fresh data');
        return null;
      }

      return cachedData.components;
    } catch (error) {
      logger.error('❌ Error reading cached registry:', error);
      return null;
    }
  }

  /**
   * Clear cache (for debugging or manual refresh)
   */
  async clearCache() {
    try {
      await AsyncStorage.removeItem(this.CACHE_KEY);
      await AsyncStorage.removeItem(this.CACHE_EXPIRY_KEY);
      this.componentRegistry = null;
      logger.debug('🗑️ Component registry cache cleared');
    } catch (error) {
      logger.error('❌ Error clearing cache:', error);
    }
  }

  /**
   * Enhanced mock registry for offline development
   */
  getMockRegistry() {
    return [
      {
        id: 'badges_BadgeCard',
        name: 'BadgeCard',
        domain: 'badges',
        componentType: 'BadgeCard',
        metadata: {
          description: 'Individual badge display component',
          props: ['badge', 'onPress', 'variant'],
          lastUpdated: new Date().toISOString(),
        }
      },
      {
        id: 'badges_BadgeGrid',
        name: 'BadgeGrid',
        domain: 'badges',
        componentType: 'BadgeGrid',
        metadata: {
          description: 'Grid layout for badge collections',
          props: ['badges', 'columns', 'spacing'],
          lastUpdated: new Date().toISOString(),
        }
      },
      {
        id: 'assignments_AssignmentCard',
        name: 'AssignmentCard',
        domain: 'assignments',
        componentType: 'AssignmentCard',
        metadata: {
          description: 'Assignment display card with actions',
          props: ['assignment', 'onAccept', 'onDecline'],
          lastUpdated: new Date().toISOString(),
        }
      },
      {
        id: 'assignments_AssignmentList',
        name: 'AssignmentList',
        domain: 'assignments',
        componentType: 'AssignmentList',
        metadata: {
          description: 'List view for assignments with filtering',
          props: ['assignments', 'filter', 'onFilter'],
          lastUpdated: new Date().toISOString(),
        }
      },
      {
        id: 'calm_ClientSelector',
        name: 'ClientSelector',
        domain: 'calm',
        componentType: 'ClientSelector',
        metadata: {
          description: 'Client selection component for CALM system',
          props: ['clients', 'selectedClient', 'onSelect'],
          lastUpdated: new Date().toISOString(),
        }
      },
    ];
  }

  /**
   * Get component usage analytics (for future features)
   */
  async getComponentAnalytics() {
    const registry = await this.getComponentRegistry();

    return {
      mostUsedDomains: ['badges', 'assignments', 'calm', 'clients'],
      mobileOptimized: registry.filter(c => c.metadata?.mobileOptimized).length,
      totalComponents: registry.length,
      lastSync: await AsyncStorage.getItem(this.CACHE_EXPIRY_KEY),
    };
  }
}

// Export singleton instance
export default new ComponentRegistryService();
)