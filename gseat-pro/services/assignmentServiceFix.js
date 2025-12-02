// Assignment Service Fix - Wrapper to prevent undefined userId errors
import {getUserAssignments as originalGetUserAssignments} from './getUserAssignments';
import { supabase } from '../utils/supabase';
import logger from '../utils/logger/LoggerService.js';

/**
 * Safe wrapper for getUserAssignments that checks auth state.
 * @param {'upcoming'|'past'|'all'} timeframe
 * @returns {Promise<Array>} assignments for the current user
 */
export const getUserAssignments = async (timeframe = 'upcoming') => {
  try {
    // Check if user is authenticated before querying
    const { data: { user } } = await supabase.auth.getUser();
    if (!user || !user.id) {
      logger.debug('📋 No authenticated user, returning empty assignments');
      return [];
    }

    // Call original function
    return await originalGetUserAssignments(timeframe);
  } catch (error) {
    logger.error('❌ Error loading assignments:', error);
    // Return empty array instead of throwing
    return [];
  }
};

// Re-export other functions from AssignmentService
export * from './AssignmentService';
