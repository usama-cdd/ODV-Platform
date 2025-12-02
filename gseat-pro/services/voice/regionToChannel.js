/**
 * Voice Channel Region Service - Mobile Platform
 * Uses shared business logic from bricksOS/voice/logic/regionMapping.js
 */

import {
  getChannelForRegion,
  getAvailableRegions,
  getChannelDisplayName,
  isValidRegion,
  getRegionFromChannel,
  REGION_CHANNEL_MAP
} from '../../../bricksOS/voice/logic/regionMapping.js';

// Re-export all shared functions for mobile platform
export {
  getChannelForRegion,
  getAvailableRegions,
  getChannelDisplayName,
  isValidRegion,
  getRegionFromChannel
};

// Export the mapping for backward compatibility
export default REGION_CHANNEL_MAP;
