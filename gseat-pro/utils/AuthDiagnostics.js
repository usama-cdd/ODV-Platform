/**
 * Auth Diagnostics Tool
 * Use this to check authentication status and troubleshoot issues
 */

import { supabase } from './supabase';
import logger from './logger/LoggerService';
import ValetProfileService from '../services/ValetProfileService';
import UnifiedAuthService from '../services/UnifiedAuthService';

export const diagnoseAuth = async () => {
  const diagnostics = {
    timestamp: new Date().toISOString(),
    checks: {}
  };

  logger.info('🔍 Running authentication diagnostics...');

  // Check 1: Supabase session
  try {
    const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
    diagnostics.checks.supabaseSession = {
      hasSession: !!sessionData?.session,
      hasUser: !!sessionData?.session?.user,
      userId: sessionData?.session?.user?.id,
      email: sessionData?.session?.user?.email,
      error: sessionError?.message
    };
    logger.info('✅ Supabase session check:', diagnostics.checks.supabaseSession);
  } catch (error) {
    diagnostics.checks.supabaseSession = {
      error: error.message,
      failed: true
    };
    logger.error('❌ Supabase session check failed:', error.message);
  }

  // Check 2: Supabase getUser
  try {
    const { data: userData, error: userError } = await supabase.auth.getUser();
    diagnostics.checks.supabaseUser = {
      hasUser: !!userData?.user,
      userId: userData?.user?.id,
      email: userData?.user?.email,
      error: userError?.message
    };
    logger.info('✅ Supabase getUser check:', diagnostics.checks.supabaseUser);
  } catch (error) {
    diagnostics.checks.supabaseUser = {
      error: error.message,
      failed: true
    };
    logger.error('❌ Supabase getUser check failed:', error.message);
  }

  // Check 3: Valet profile
  try {
    const valet = await ValetProfileService.getCurrentValetProfile();
    diagnostics.checks.valetProfile = {
      hasProfile: !!valet,
      valetId: valet?.id,
      displayName: valet?.display_name,
      authUserId: valet?.auth_user_id
    };
    logger.info('✅ Valet profile check:', diagnostics.checks.valetProfile);
  } catch (error) {
    diagnostics.checks.valetProfile = {
      error: error.message,
      failed: true
    };
    logger.error('❌ Valet profile check failed:', error.message);
  }

  // Check 4: UnifiedAuthService
  try {
    const currentUser = UnifiedAuthService.getCurrentUser();
    diagnostics.checks.unifiedAuth = {
      hasUser: !!currentUser,
      isAuthenticated: UnifiedAuthService.isAuthenticated(),
      userId: currentUser?.firebaseUser?.uid,
      email: currentUser?.firebaseUser?.email
    };
    logger.info('✅ UnifiedAuthService check:', diagnostics.checks.unifiedAuth);
  } catch (error) {
    diagnostics.checks.unifiedAuth = {
      error: error.message,
      failed: true
    };
    logger.error('❌ UnifiedAuthService check failed:', error.message);
  }

  // Summary
  const summary = {
    allChecksPass: Object.values(diagnostics.checks).every(check => !check.failed && !check.error),
    hasSupabaseSession: diagnostics.checks.supabaseSession?.hasSession,
    hasValetProfile: diagnostics.checks.valetProfile?.hasProfile,
    isAuthenticated: diagnostics.checks.unifiedAuth?.isAuthenticated
  };

  diagnostics.summary = summary;

  logger.info('📊 Authentication Diagnostics Summary:', summary);

  if (!summary.allChecksPass) {
    logger.warn('⚠️ Some authentication checks failed. User may need to log in again.');
  }

  return diagnostics;
};

export const testTicketUpdate = async (ticketId) => {
  logger.info('🧪 Testing ticket update capability...');
  
  const diagnostics = await diagnoseAuth();
  
  if (!diagnostics.summary.hasSupabaseSession) {
    return {
      canUpdate: false,
      reason: 'No valid Supabase session found',
      recommendation: 'Please log out and log back in',
      diagnostics
    };
  }

  if (!diagnostics.summary.hasValetProfile) {
    return {
      canUpdate: false,
      reason: 'No valet profile found',
      recommendation: 'Your account may not be set up correctly. Contact support.',
      diagnostics
    };
  }

  return {
    canUpdate: true,
    diagnostics
  };
};

export default {
  diagnoseAuth,
  testTicketUpdate
};

