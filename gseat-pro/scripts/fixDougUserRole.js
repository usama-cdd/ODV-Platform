// Migrated from Firebase to pure Supabase
/**
 * Fix Doug's User Role Script
 * Ensures doug@opendoorvalet.com has proper architect role and badges
 */

import supabaseService from '../services/supabase/SupabaseService';
import {supabase} from '../utils/supabase';
import logger from '../utils/logger/LoggerService.js';

const DOUG_EMAIL = 'doug@opendoorvalet.com';

/**
 * Find Doug's user document by email
 */
async function findDougUser() {
  try {
    logger.debug("🔍 Searching for Doug's user profile...");

    // Query users table by email
    const {data: users, error} = await supabase
      .from('users')
      .select('*')
      .eq('email', DOUG_EMAIL)
      .limit(1);

    if (error) {
      logger.error("❌ Error querying users:", error);
      return null;
    }

    if (!users || users.length === 0) {
      logger.debug('❌ No user found with email:', DOUG_EMAIL);
      return null;
    }

    const userData = users[0];

    logger.debug("✅ Found Doug's profile:", {
      id: userData.id,
      email: userData.email,
      name: userData.name,
      role: userData.role,
      badges: userData.badges?.length || 0,
    });

    return {
      id: userData.id,
      data: userData,
    };
  } catch (error) {
    logger.error("❌ Error finding Doug's user:", error);
    return null;
  }
}

/**
 * Update Doug's profile with architect role and full badges
 */
async function updateDougProfile(userId, currentData) {
  try {
    logger.debug("🔧 Updating Doug's profile with architect access...");

    const architectBadges = [
      'architect-001', // Architect badge
      'council-member', // Council access
      'garage-all', // All garage access
      'cert-valet-base', // Base valet certification
      'real_rap_radio_member', // RealRap Radio access
      'realrap_radio_certified', // RealRap Radio certified
      'garage-ops', // Operations access
      'vegas-jack-access', // Vegas Jack access
      'admin-access', // Admin access
      'full-system-access', // Full system access
    ];

    const updatedProfile = {
      ...currentData,
      role: 'architect',
      badges: [...new Set([...(currentData.badges || []), ...architectBadges])],
      last_updated: new Date().toISOString(),
      updated_by: 'fixDougUserRole_script',
      access_level: 'architect',
      is_owner: true,
      is_admin: true,
    };

    const {error} = await supabase
      .from('users')
      .update(updatedProfile)
      .eq('id', userId);

    if (error) {
      throw error;
    }

    logger.debug("✅ Doug's profile updated successfully!");
    logger.debug('📋 New profile details:', {
      role: updatedProfile.role,
      badges: updatedProfile.badges.length,
      accessLevel: updatedProfile.access_level,
      isOwner: updatedProfile.is_owner,
    });

    return true;
  } catch (error) {
    logger.error("❌ Error updating Doug's profile:", error);
    return false;
  }
}

/**
 * Create Doug's profile if it doesn't exist
 */
async function createDougProfile() {
  try {
    logger.debug('🆕 Creating new profile for Doug...');

    // Check if Doug is currently signed in
    const {data: {user}} = await supabase.auth.getUser();
    let userId = null;

    if (user && user.email === DOUG_EMAIL) {
      userId = user.id;
      logger.debug('✅ Using current user ID:', userId);
    } else {
      // Generate a consistent user ID for Doug
      userId = 'doug-opendoorvalet-owner';
      logger.debug('📝 Using generated user ID:', userId);
    }

    const architectProfile = {
      id: userId,
      email: DOUG_EMAIL,
      name: 'Doug (ODV Owner)',
      role: 'architect',
      badges: [
        'architect-001',
        'council-member',
        'garage-all',
        'cert-valet-base',
        'real_rap_radio_member',
        'realrap_radio_certified',
        'garage-ops',
        'vegas-jack-access',
        'admin-access',
        'full-system-access',
      ],
      created_at: new Date().toISOString(),
      last_login_at: new Date().toISOString(),
      platform: 'gseat-pro',
      mobile_user: true,
      access_level: 'architect',
      is_owner: true,
      is_admin: true,
      created_by: 'fixDougUserRole_script',
    };

    const {error} = await supabase
      .from('users')
      .upsert(architectProfile, {onConflict: 'id'});

    if (error) {
      throw error;
    }

    logger.debug("✅ Doug's architect profile created successfully!");
    return true;
  } catch (error) {
    logger.error("❌ Error creating Doug's profile:", error);
    return false;
  }
}

/**
 * Main function to fix Doug's user role
 */
export async function fixDougUserRole() {
  try {
    logger.debug('🚀 Starting Doug user role fix...');

    // Find existing profile
    const existingUser = await findDougUser();

    if (existingUser) {
      // Update existing profile
      const success = await updateDougProfile(
        existingUser.id,
        existingUser.data,
      );
      if (success) {
        logger.debug(
          "🎉 Doug's profile has been updated with architect access!",
        );
      }
    } else {
      // Create new profile
      const success = await createDougProfile();
      if (success) {
        logger.debug("🎉 Doug's architect profile has been created!");
      }
    }

    logger.debug('✅ Doug user role fix completed!');
    logger.debug('📱 Please restart the app to see the changes.');
  } catch (error) {
    logger.error('❌ Error in Doug user role fix:', error);
  }
}

// Export for use in other scripts
export default fixDougUserRole;
