import { supabase } from '../utils/supabase';
import logger from '../utils/logger/LoggerService';
import UnifiedAuthService from './UnifiedAuthService';

/**
 * AssignmentAutoNavigationService - Handles automatic GSeat navigation based on active assignments
 * 
 * Key Features:
 * 1. Auto-navigate to active assignment location when opening GSeat
 * 2. Create assignment/service when none exists (with bypass for testing)
 * 3. Allow location switching for multi-location coverage
 * 4. Maintain assignment context for ticketing
 */
class AssignmentAutoNavigationService {
  
  /**
   * Get the current valet's active assignment
   * @param {string} userId - Auth user ID
   * @returns {Object|null} Active assignment or null
   */
  static async getActiveAssignment(userId) {
    try {
      // Get valet record first
      const { data: valet, error: valetError } = await supabase
        .from('valets')
        .select('id')
        .eq('auth_user_id', userId)
        .single();

      if (valetError || !valet) {
        logger.warn('No valet profile found for user:', userId);
        return null;
      }

      // Get active assignment for today
      const today = new Date().toISOString().split('T')[0];
      const { data: assignment, error: assignmentError } = await supabase
        .from('assignments')
        .select(`
          *,
          locations (
            id,
            location_name,
            display_name,
            city,
            state
          ),
          clients!assignments_client_id_fkey (
            id,
            name
          )
        `)
        .eq('valet_id', valet.id)
        .in('status', ['accepted', 'in_progress', 'active'])
        .gte('date', today)
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();

      if (assignmentError) {
        logger.error('Error fetching active assignment:', assignmentError);
        return null;
      }

      if (assignment) {
        logger.info('✅ Found active assignment:', {
          id: assignment.id,
          location: assignment.locations?.location_name,
          status: assignment.status
        });
      }

      return assignment;
    } catch (error) {
      logger.error('Error in getActiveAssignment:', error);
      return null;
    }
  }

  /**
   * Handle GSeat entry navigation logic
   * @param {Object} navigation - React Navigation object
   * @param {string} userId - Auth user ID
   * @param {boolean} bypassAssignmentCheck - For testing, bypass assignment requirement
   * @returns {Object} Navigation result
   */
  static async handleGSeatEntry(navigation, userId, bypassAssignmentCheck = false) {
    try {
      logger.info('🎯 Handling GSeat entry for user:', userId);

      // Check for active assignment
      const activeAssignment = await this.getActiveAssignment(userId);

      if (activeAssignment) {
        // Auto-navigate to active assignment location
        logger.info('🚀 Auto-navigating to active assignment location');

        navigation.navigate('Gseater', {
          locationId: activeAssignment.location_id,
          assignmentId: activeAssignment.id,
          autoNavigated: true
        });

        return {
          success: true,
          type: 'auto_navigation',
          assignment: activeAssignment,
          message: `Navigated to ${activeAssignment.locations?.location_name || 'assignment location'}`
        };
      }

      // No active assignment
      if (bypassAssignmentCheck) {
        // For testing - allow GSeat without assignment
        logger.info('🧪 Bypassing assignment check for testing');
        
        navigation.navigate('TicketMain', {
          locationId: 'test-location',
          assignmentId: 'test-assignment',
          testMode: true
        });

        return {
          success: true,
          type: 'test_mode',
          message: 'Entered GSeat in test mode'
        };
      }

      // Prompt to create assignment
      return {
        success: false,
        type: 'no_assignment',
        message: 'No active assignment found. Please create an assignment first.',
        action: 'create_assignment'
      };

    } catch (error) {
      logger.error('Error in handleGSeatEntry:', error);
      return {
        success: false,
        type: 'error',
        message: 'Failed to determine GSeat navigation',
        error
      };
    }
  }

  /**
   * Get available locations for location switching
   * @param {string} userId - Auth user ID
   * @returns {Array} Available locations
   */
  static async getAvailableLocations(userId) {
    try {
      // Get valet record
      const { data: valet, error: valetError } = await supabase
        .from('valets')
        .select('id')
        .eq('auth_user_id', userId)
        .single();

      if (valetError || !valet) {
        return [];
      }

      // Get locations where valet has access (through roster or assignments)
      const { data: locations, error: locationsError } = await supabase
        .from('locations')
        .select(`
          id,
          location_name,
          display_name,
          address,
          city,
          state,
          clients!locations_client_id_fkey (
            id,
            name
          )
        `)
        .eq('active', true)
        .order('location_name');

      if (locationsError) {
        logger.error('Error fetching available locations:', locationsError);
        return [];
      }

      return locations || [];
    } catch (error) {
      logger.error('Error in getAvailableLocations:', error);
      return [];
    }
  }

  /**
   * Switch to a different location for ticketing
   * @param {Object} navigation - React Navigation object
   * @param {string} locationId - Target location ID
   * @param {string} userId - Auth user ID
   * @returns {Object} Switch result
   */
  static async switchToLocation(navigation, locationId, userId) {
    try {
      logger.info('🔄 Switching to location:', locationId);

      // Get location details
      const { data: location, error: locationError } = await supabase
        .from('locations')
        .select(`
          id,
          location_name,
          display_name,
          clients!locations_client_id_fkey (
            id,
            name
          )
        `)
        .eq('id', locationId)
        .single();

      if (locationError || !location) {
        return {
          success: false,
          message: 'Location not found'
        };
      }

      // Check if valet has an assignment at this location
      const assignmentAtLocation = await this.getAssignmentAtLocation(userId, locationId);

      // Navigate to location (with or without assignment)
      navigation.navigate('TicketMain', {
        locationId: locationId,
        assignmentId: assignmentAtLocation?.id || 'guest-assignment',
        locationSwitched: true
      });

      return {
        success: true,
        location: location,
        assignment: assignmentAtLocation,
        message: `Switched to ${location.location_name}`
      };

    } catch (error) {
      logger.error('Error in switchToLocation:', error);
      return {
        success: false,
        message: 'Failed to switch location',
        error
      };
    }
  }

  /**
   * Get assignment at specific location
   * @param {string} userId - Auth user ID
   * @param {string} locationId - Location ID
   * @returns {Object|null} Assignment at location or null
   */
  static async getAssignmentAtLocation(userId, locationId) {
    try {
      // Get valet record
      const { data: valet, error: valetError } = await supabase
        .from('valets')
        .select('id')
        .eq('auth_user_id', userId)
        .single();

      if (valetError || !valet) {
        return null;
      }

      // Get assignment at this location for today
      const today = new Date().toISOString().split('T')[0];
      const { data: assignment, error: assignmentError } = await supabase
        .from('assignments')
        .select('*')
        .eq('valet_id', valet.id)
        .eq('location_id', locationId)
        .in('status', ['accepted', 'in_progress', 'active'])
        .gte('date', today)
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();

      if (assignmentError) {
        logger.error('Error fetching assignment at location:', assignmentError);
        return null;
      }

      return assignment;
    } catch (error) {
      logger.error('Error in getAssignmentAtLocation:', error);
      return null;
    }
  }

  /**
   * Create a quick assignment for immediate GSeat access
   * @param {string} userId - Auth user ID
   * @param {string} locationId - Location ID
   * @returns {Object} Creation result
   */
  static async createQuickAssignment(userId, locationId) {
    try {
      logger.info('⚡ Creating quick assignment for GSeat access');

      // Get valet record
      const { data: valet, error: valetError } = await supabase
        .from('valets')
        .select('id')
        .eq('auth_user_id', userId)
        .single();

      if (valetError || !valet) {
        return {
          success: false,
          message: 'Valet profile not found'
        };
      }

      // Get location details
      const { data: location, error: locationError } = await supabase
        .from('locations')
        .select('client_id')
        .eq('id', locationId)
        .single();

      if (locationError || !location) {
        return {
          success: false,
          message: 'Location not found'
        };
      }

      // Create quick assignment
      const now = new Date();
      const currentUser = UnifiedAuthService.getCurrentUser();
      const assignmentData = {
        location_id: locationId,
        client_id: location.client_id,
        valet_id: valet.id,
        status: 'accepted',
        service_type: 'quick_coverage',
        date: now.toISOString().split('T')[0],
        start_time: now.toTimeString().split(' ')[0],
        created_by: currentUser?.firebaseUser?.uid || valet.auth_user_id, // Use auth user ID, not valet ID
        created_at: now.toISOString(),
        notes: 'Quick assignment for immediate GSeat access'
      };

      const { data: assignment, error: assignmentError } = await supabase
        .from('assignments')
        .insert(assignmentData)
        .select()
        .single();

      if (assignmentError) {
        logger.error('Error creating quick assignment:', assignmentError);
        return {
          success: false,
          message: 'Failed to create assignment'
        };
      }

      logger.info('✅ Quick assignment created:', assignment.id);

      return {
        success: true,
        assignment: assignment,
        message: 'Quick assignment created successfully'
      };

    } catch (error) {
      logger.error('Error in createQuickAssignment:', error);
      return {
        success: false,
        message: 'Failed to create quick assignment',
        error
      };
    }
  }
}

export default AssignmentAutoNavigationService;
