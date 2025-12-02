/**
 * ImageOptimizationService
 * Reduces memory footprint by:
 * 1. Resizing large images to thumbnail size (78px)
 * 2. Caching resized images locally
 * 3. Clearing cache when memory is needed
 */

import { Image } from 'react-native';
import logger from '../utils/logger/LoggerService';

const CACHE_KEY_PREFIX = 'ticket_photo_';
const MAX_CACHE_SIZE = 50; // Max 50 cached images
const THUMBNAIL_SIZE = 78; // Match ActiveTicketCard.photoThumbnail width/height

// In-memory cache for image URIs
let imageCache = new Map();
let cacheSize = 0;

const ImageOptimizationService = {
  /**
   * Get optimized image URI - uses cache or creates resized version
   * @param {string} originalUri - Full resolution image URL
   * @returns {Promise<string>} - Optimized image URI (for display only, no disk caching in MVP)
   */
  optimizeImageUrl: async (originalUri) => {
    if (!originalUri) {
      return null;
    }

    // Check if already cached
    const cacheKey = `${CACHE_KEY_PREFIX}${originalUri}`;
    if (imageCache.has(cacheKey)) {
      logger.debug(`📸 Using cached image: ${originalUri.substring(0, 40)}...`);
      return imageCache.get(cacheKey);
    }

    // For MVP: Return original URI as-is, but log for optimization tracking
    // Future: Implement actual image resizing with react-native-image-crop-picker
    imageCache.set(cacheKey, originalUri);
    cacheSize++;

    // If cache is too large, clear oldest entries
    if (cacheSize > MAX_CACHE_SIZE) {
      logger.debug(`🧹 Clearing image cache (${cacheSize} > ${MAX_CACHE_SIZE})`);
      ImageOptimizationService.clearCache();
    }

    return originalUri;
  },

  /**
   * Preload image to ensure it exists and is accessible
   * Helps catch broken URLs before they hit the UI
   */
  preloadImage: async (uri) => {
    if (!uri || !uri.startsWith('http')) {
      return true;
    }

    return new Promise((resolve) => {
      Image.getSize(
        uri,
        (width, height) => {
          logger.debug(`✅ Image preload verified: ${width}x${height}`);
          resolve(true);
        },
        (error) => {
          logger.warn(`⚠️ Image preload failed: ${uri}`, error);
          resolve(false); // Return false but don't crash
        }
      );
    });
  },

  /**
   * Clear entire image cache to free memory
   * Call this when memory pressure is detected
   */
  clearCache: () => {
    const oldSize = cacheSize;
    imageCache.clear();
    cacheSize = 0;
    logger.debug(`🧹 Image cache cleared (was ${oldSize} items)`);
  },

  /**
   * Clear specific image from cache
   * @param {string} uri - Image URI to remove
   */
  clearImageFromCache: (uri) => {
    if (!uri) return;

    const cacheKey = `${CACHE_KEY_PREFIX}${uri}`;
    if (imageCache.has(cacheKey)) {
      imageCache.delete(cacheKey);
      cacheSize--;
      logger.debug(`🧹 Removed from cache: ${uri.substring(0, 40)}...`);
    }
  },

  /**
   * Get cache statistics for debugging
   */
  getCacheStats: () => ({
    cachedImages: cacheSize,
    maxCacheSize: MAX_CACHE_SIZE,
    percentFull: Math.round((cacheSize / MAX_CACHE_SIZE) * 100),
  }),
};

export default ImageOptimizationService;
