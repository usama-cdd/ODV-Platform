/**
 * AuthValetService - Handles the connection between Supabase auth and valet records
 * 
 * This service solves the common problem where:
 * - Supabase auth user ID: 9cb18689-659a-4cdb-a897-b5abacf7538f
 * - Valet record ID: f8877476-d40d-43af-9b1b-47132dc04615
 * - Connection: valets.auth_user_id = auth.user.id
 */

import { supabase } from '../../utils/supabase';
import logger from '../../utils/logger/LoggerService';

class AuthValetService {
  /**
   * Get the current authenticated user with their valet profile
   * @returns {Object|null} Combined user data with valet profile
   */
  async getCurrentUserWithProfile() {
    try {
      // Get current Supabase auth user
      const { data: { user: authUser }, error: authError } = await supabase.auth.getUser();
      
      if (authError) {
        logger.error('AuthValetService: Error getting auth user:', authError);
        return null;
      }

      if (!authUser) {
        logger.debug('AuthValetService: No authenticated user');
        return null;
      }

      // Get valet profile using auth_user_id relationship
      const { data: valetProfile, error: valetError } = await supabase
        .from('valets')
        .select('id, first_name, last_name, email, auth_user_id, phone, position, department, is_active, status, total_xp, level, power_score')
        .eq('auth_user_id', authUser.id)
        .single();

      if (valetError) {
        logger.error('AuthValetService: Error loading valet profile:', valetError);
        return null;
      }

      if (!valetProfile) {
        logger.warn('AuthValetService: No valet profile found for auth user:', authUser.id);
        return null;
      }

      // Combine auth user with valet profile
      const userData = {
        // Use valet ID as primary ID (this is what foreign keys reference)
        id: valetProfile.id,
        
        // Keep auth info for reference
        auth_user_id: authUser.id,
        auth_email: authUser.email,
        
        // Valet profile data
        email: valetProfile.email,
        first_name: valetProfile.first_name,
        last_name: valetProfile.last_name,
        phone: valetProfile.phone,
        position: valetProfile.position,
        department: valetProfile.department,
        is_active: valetProfile.is_active,
        status: valetProfile.status,
        total_xp: valetProfile.total_xp,
        level: valetProfile.level,
        power_score: valetProfile.power_score,
        
        // Auth metadata
        ...authUser.user_metadata
      };

      logger.debug('AuthValetService: User loaded successfully:', {
        authUserId: authUser.id,
        valetId: valetProfile.id,
        email: authUser.email,
        linkingCorrect: valetProfile.auth_user_id === authUser.id
      });

      return userData;
    } catch (error) {
      logger.error('AuthValetService: Error in getCurrentUserWithProfile:', error);
      return null;
    }
  }

  /**
   * Check if current user is authenticated and has a valid valet profile
   * @returns {boolean}
   */
  async isValidUser() {
    const user = await this.getCurrentUserWithProfile();
    return user && user.is_active;
  }

  /**
   * Get valet ID for the current authenticated user
   * This is the ID that should be used for foreign key references
   * @returns {string|null}
   */
  async getCurrentValetId() {
    const user = await this.getCurrentUserWithProfile();
    return user?.id || null;
  }

  /**
   * Link an auth user to a valet record
   * @param {string} authUserId - Supabase auth user ID
   * @param {string} valetId - Valet record ID
   * @returns {boolean} Success status
   */
  async linkAuthToValet(authUserId, valetId) {
    try {
      const { error } = await supabase
        .from('valets')
        .update({ auth_user_id: authUserId })
        .eq('id', valetId);

      if (error) {
        logger.error('AuthValetService: Error linking auth to valet:', error);
        return false;
      }

      logger.info('AuthValetService: Successfully linked auth user to valet:', {
        authUserId,
        valetId
      });

      return true;
    } catch (error) {
      logger.error('AuthValetService: Error in linkAuthToValet:', error);
      return false;
    }
  }

  /**
   * Find valet by email and link to current auth user
   * Useful for fixing broken auth-valet connections
   * @param {string} email - Email to search for
   * @returns {boolean} Success status
   */
  async linkCurrentUserByEmail(email) {
    try {
      const { data: { user: authUser } } = await supabase.auth.getUser();
      if (!authUser) {
        logger.error('AuthValetService: No authenticated user to link');
        return false;
      }

      const { data: valet } = await supabase
        .from('valets')
        .select('id')
        .eq('email', email)
        .single();

      if (!valet) {
        logger.error('AuthValetService: No valet found with email:', email);
        return false;
      }

      return await this.linkAuthToValet(authUser.id, valet.id);
    } catch (error) {
      logger.error('AuthValetService: Error in linkCurrentUserByEmail:', error);
      return false;
    }
  }
}

// Export singleton instance
const authValetService = new AuthValetService();
export default authValetService;

/**
 * Usage Examples:
 * 
 * // Get current user with valet profile
 * const user = await authValetService.getCurrentUserWithProfile();
 * if (user) {
 *   console.log('User ID for foreign keys:', user.id);
 *   console.log('Auth user ID:', user.auth_user_id);
 * }
 * 
 * // Check if user is valid
 * const isValid = await authValetService.isValidUser();
 * 
 * // Get valet ID for database operations
 * const valetId = await authValetService.getCurrentValetId();
 * 
 * // Fix broken auth-valet connection
 * await authValetService.linkCurrentUserByEmail('doug@opendoorvalet.com');
 */
