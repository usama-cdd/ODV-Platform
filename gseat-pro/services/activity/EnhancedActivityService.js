/**
 * Enhanced Activity Service
 * Tracks user activities and logs them for analytics
 */

import logger from '../../utils/logger/LoggerService';
import { supabase } from '../../utils/supabase';

class EnhancedActivityService {
  async logActivity(activityData) {
    try {
      // Skip if Supabase not configured
      if (!supabase) {
        logger.debug('EnhancedActivityService: Supabase not configured, skipping activity log');
        return;
      }

      logger.debug('EnhancedActivityService: logging activity', {
        type: activityData.type,
        userId: activityData.userId
      });

      // Log to activities table
      const { error } = await supabase
        .from('activities')
        .insert({
          user_id: activityData.userId,
          activity_type: activityData.type,
          assignment_id: activityData.assignmentId,
          metadata: activityData.metadata || {},
          timestamp: new Date().toISOString()
        });

      if (error) {
        logger.warn('Failed to log activity:', error.message);
      }
    } catch (error) {
      logger.error('EnhancedActivityService: error logging activity', error);
    }
  }
}

// Export singleton instance
export const enhancedActivityService = new EnhancedActivityService();
export default enhancedActivityService;
