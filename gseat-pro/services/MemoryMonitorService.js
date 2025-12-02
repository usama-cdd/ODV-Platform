/**
 * MemoryMonitorService
 * Monitors app memory usage and triggers cleanup when approaching limits
 *
 * React Native image pool hard cap: ~192MB
 * Warning threshold: 70% (135MB)
 * Critical threshold: 90% (173MB)
 */

import { Platform } from 'react-native';
import logger from '../utils/logger/LoggerService';
import ImageOptimizationService from './ImageOptimizationService';

const MEMORY_HARD_CAP = 201326592; // 192MB in bytes
const WARNING_THRESHOLD = 0.7; // 70%
const CRITICAL_THRESHOLD = 0.9; // 90%

let isMonitoring = false;
let lastMemoryWarning = 0;
const WARNING_COOLDOWN = 5000; // Min 5s between warnings

const MemoryMonitorService = {
  /**
   * Start monitoring memory usage
   * Only works on Android - iOS doesn't expose memory details
   */
  startMonitoring: () => {
    if (isMonitoring || Platform.OS !== 'android') {
      return;
    }

    isMonitoring = true;
    logger.debug('📊 Memory monitoring started');

    // Check memory every 5 seconds
    setInterval(() => {
      MemoryMonitorService.checkMemory();
    }, 5000);
  },

  /**
   * Check current memory usage and take action if needed
   */
  checkMemory: async () => {
    try {
      // Get memory info from native side (Android only)
      if (Platform.OS !== 'android') {
        return;
      }

      // Note: In production, you'd use:
      // const info = await NativeModules.MemoryInfo.getMemoryUsage();
      // For now, we'll rely on error callbacks from Image component

      const stats = ImageOptimizationService.getCacheStats();
      if (stats.percentFull > 80) {
        const now = Date.now();
        if (now - lastMemoryWarning > WARNING_COOLDOWN) {
          logger.warn(
            `⚠️ Image cache is ${stats.percentFull}% full (${stats.cachedImages}/${stats.maxCacheSize})`
          );
          lastMemoryWarning = now;

          if (stats.percentFull > 95) {
            logger.warn('🚨 CRITICAL: Clearing image cache to prevent OOM');
            ImageOptimizationService.clearCache();
          }
        }
      }
    } catch (error) {
      logger.debug('Memory check error (non-critical):', error.message);
    }
  },

  /**
   * Handle image load error - clear cache if it's a pool hard cap violation
   * Called when Image component onError fires with pool violation
   */
  handleImageError: (error) => {
    if (
      error &&
      typeof error === 'string' &&
      error.includes('Pool hard cap violation')
    ) {
      logger.warn('🚨 POOL HARD CAP VIOLATION - Clearing image cache');
      ImageOptimizationService.clearCache();
      return true; // Indicate we handled it
    }

    if (
      error &&
      error.message &&
      error.message.includes('Pool hard cap violation')
    ) {
      logger.warn('🚨 POOL HARD CAP VIOLATION - Clearing image cache');
      ImageOptimizationService.clearCache();
      return true;
    }

    return false; // Not a memory error
  },

  /**
   * Stop monitoring (cleanup)
   */
  stopMonitoring: () => {
    isMonitoring = false;
    logger.debug('📊 Memory monitoring stopped');
  },
};

export default MemoryMonitorService;
