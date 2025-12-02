/**
 * User Context Provider
 * Manages user state, badges, and permissions with real-time updates
 *
 * Features:
 * - Session-based state management
 * - Real-time badge change subscriptions (Supabase Realtime)
 * - Automatic permission recalculation on badge changes
 * - Cross-device synchronization
 */

import React, { createContext, useState, useEffect, useContext, useCallback } from 'react';
import { supabase } from '../utils/supabase';
import logger from '../utils/logger/LoggerService';

const UserContext = createContext();

/**
 * Calculate permissions based on badges and role
 * Recognizes actual badge names from database (Super Admin, Platform Architect, etc.)
 */
const calculatePermissions = (badges, role) => {
  // Helper to check badge names (case-insensitive)
  const hasBadge = (badgeName) =>
    badges.some(b => b?.name?.toLowerCase().includes(badgeName.toLowerCase()));

  // Check for GOD MODE badges (Super Admin, Architect, Founder)
  const isSuperAdmin = hasBadge('Super Admin') || hasBadge('Admin Access');
  const isArchitect = hasBadge('Platform Architect') || hasBadge('Architect');
  const isFounder = hasBadge('Founder');
  const isCouncil = hasBadge('Council');
  const isKOT = hasBadge('KOT') || hasBadge('Knight of the Table');
  const isManager = hasBadge('Manager') || hasBadge('Location Manager');

  // GOD MODE: Super Admin, Architect, or Founder gets EVERYTHING
  const hasGodMode = isSuperAdmin || isArchitect || isFounder;

  // === GOD MODE OVERRIDE ===
  // If user has God Mode, ALL permission checks return TRUE
  // This ensures Founder/Architect NEVER gets permission denied
  if (hasGodMode) {
    return {
      // Identity flags
      isSuperAdmin,
      isArchitect,
      isFounder,
      isCouncil,
      isKOT,
      isManager,
      isSupervisor: true,
      isAdmin: true,
      hasGodMode: true,

      // Everything else is TRUE (unlimited access)
      canViewSchedule: true,
      canViewPayouts: true,
      canViewRatings: true,
      canAccessLeaderboard: true,
      canFileIncidents: true,
      canDropAssignments: true,
      canGrabAssignments: true,
      canManageTickets: true,
      canAccessPhoneSystem: true,
      canViewClientData: true,
      canAccessReports: true,
      canManageAssignments: true,
      canManageOthersAssignments: true,
      canOrderMerch: true,
      canTradeAssignments: true,
      canSendEmergencyAlerts: true,
      canExecuteInstantPayouts: true,
      canCreateBonus: true,
      canAccessFinancialCommands: true,
      canManagePayouts: true,
      canViewAllPayouts: true,
      canCreateInvoices: true,
      canEditInvoices: true,
      canManageUsers: true,
      canManageBadges: true,
      canEditSystemSettings: true,
      canAccessAdminPanel: true,
      canManageLocations: true,
      canSwitchLocations: true,
      canViewSystemStats: true,
      canEditContracts: true,
      canManageRosters: true,
      canTrainOthers: true,
      canCertifyOthers: true,
      canGrantBadges: true,
      canRevokeBadges: true,
      canCreateCourses: true,
      canManageTraining: true,
      canEditCodebase: true,
      canDeployChanges: true,
      canAccessDevTools: true,
      canManageInfrastructure: true,
      canManageDatabase: true,
      canManageAPI: true,
      canViewLogs: true,
      canManageSecurity: true,

      // Voice tier
      voiceCommandTier: 'opal', // Highest tier
    };
  }

  // === REGULAR PERMISSIONS (for non-God Mode users) ===
  const permissions = {
    // === IDENTITY FLAGS ===
    isSuperAdmin,
    isArchitect,
    isFounder,
    isCouncil,
    isKOT,
    isManager,
    isSupervisor: role === 'supervisor' || role === 'manager' || isManager,
    isAdmin: role === 'admin' || role === 'architect' || isSuperAdmin || isArchitect,
    hasGodMode: false,

    // === BASIC PERMISSIONS (Everyone) ===
    canViewSchedule: true,
    canViewPayouts: true,
    canViewRatings: true,
    canAccessLeaderboard: true,
    canFileIncidents: true,
    canDropAssignments: true,
    canGrabAssignments: true,

    // === OPERATIONAL PERMISSIONS ===
    canManageTickets: hasGodMode || hasBadge('valet') || true, // All can manage their tickets
    canAccessPhoneSystem: hasGodMode || hasBadge('odv-phone') || hasBadge('phone'),
    canViewClientData: hasGodMode || isCouncil || isKOT || isManager || hasBadge('roster'),
    canAccessReports: hasGodMode || isCouncil || isKOT || isManager,
    canManageAssignments: hasGodMode || isKOT || isManager,
    canManageOthersAssignments: hasGodMode || isKOT || isManager,
    canOrderMerch: hasGodMode || hasBadge('merch'),
    canTradeAssignments: hasGodMode || hasBadge('trade'),
    canSendEmergencyAlerts: true, // Everyone can send emergency alerts

    // === FINANCIAL PERMISSIONS (God Mode or Council) ===
    canExecuteInstantPayouts: hasGodMode || isCouncil,
    canCreateBonus: hasGodMode || isCouncil || isManager,
    canAccessFinancialCommands: hasGodMode || isCouncil,
    canManagePayouts: hasGodMode || isCouncil,
    canViewAllPayouts: hasGodMode || isCouncil,
    canCreateInvoices: hasGodMode || isCouncil,
    canEditInvoices: hasGodMode || isCouncil,

    // === ADMINISTRATIVE PERMISSIONS (God Mode Only) ===
    canManageUsers: hasGodMode,
    canManageBadges: hasGodMode,
    canEditSystemSettings: hasGodMode,
    canAccessAdminPanel: hasGodMode || isCouncil,
    canManageLocations: hasGodMode || isManager,
    canSwitchLocations: hasGodMode || isManager,
    canViewSystemStats: hasGodMode || isCouncil,
    canEditContracts: hasGodMode || isCouncil,
    canManageRosters: hasGodMode || isKOT || isManager,

    // === TRAINING & CERTIFICATION (Architect/Founder) ===
    canTrainOthers: hasGodMode || hasBadge('trainer') || hasBadge('teacher'),
    canCertifyOthers: hasGodMode || hasBadge('certifier'),
    canGrantBadges: hasGodMode,
    canRevokeBadges: hasGodMode,
    canCreateCourses: hasGodMode || hasBadge('trainer'),
    canManageTraining: hasGodMode,

    // === CODEBASE & PLATFORM (Architect/Founder Only) ===
    canEditCodebase: isArchitect || isFounder,
    canDeployChanges: isArchitect || isFounder,
    canAccessDevTools: isArchitect || isFounder || isSuperAdmin,
    canManageInfrastructure: isArchitect || isFounder,

    // === VOICE COMMAND TIER ===
    voiceCommandTier: calculateVoiceCommandTier(badges, role, hasGodMode),
  };

  return permissions;
};

/**
 * Calculate voice command tier based on role and badges
 * Logic (Basic) -> Voice (Advanced) -> Opal (Full Intelligence)
 */
const calculateVoiceCommandTier = (badges, role, hasGodMode = false) => {
  const hasBadge = (badgeName) =>
    badges.some(b => b?.name?.toLowerCase().includes(badgeName.toLowerCase()));

  // GOD MODE: Super Admin, Architect, Founder get OPAL (highest tier)
  if (hasGodMode) {
    return 'opal'; // Full AI intelligence + unlimited commands
  }

  // Admin/Architect role gets highest tier
  if (role === 'admin' || role === 'architect') {
    return 'opal';
  }

  // Council/KOT/Manager gets voice tier
  if (
    role === 'kot' ||
    role === 'manager' ||
    role === 'supervisor' ||
    hasBadge('Council') ||
    hasBadge('KOT') ||
    hasBadge('Manager')
  ) {
    return 'voice'; // Advanced commands + operational intelligence
  }

  // Special badge overrides
  if (hasBadge('opal') || hasBadge('opal_certified')) {
    return 'opal';
  }

  if (hasBadge('voice') || hasBadge('voice_certified')) {
    return 'voice';
  }

  // Default valet gets logic tier
  return 'logic'; // Basic commands only
};

export const UserProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [valetData, setValetData] = useState(null);
  const [badges, setBadges] = useState([]);
  const [permissions, setPermissions] = useState({});
  const [assignments, setAssignments] = useState([]);
  const [tickets, setTickets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [authenticated, setAuthenticated] = useState(false);

  /**
   * Load complete user context
   */
  const loadUserContext = useCallback(async () => {
    try {
      setLoading(true);

      // Get current auth user
      const { data: { user: currentUser }, error: authError } = await supabase.auth.getUser();

      if (authError || !currentUser) {
        logger.warn('No authenticated user');
        setAuthenticated(false);
        setLoading(false);
        return;
      }

      setUser(currentUser);
      setAuthenticated(true);

      // Get valet data
      const { data: valet, error: valetError } = await supabase
        .from('valets')
        .select('*')
        .eq('user_id', currentUser.id)
        .single();

      if (valetError || !valet) {
        logger.warn('⚠️ Valet profile not found, user may need onboarding');
        setLoading(false);
        return;
      }

      setValetData(valet);

      // Get user badges
      const { data: badgeAssignments, error: badgesError } = await supabase
        .from('badge_assignments')
        .select('*, badge_definitions(*)')
        .eq('valet_id', valet.id);

      if (badgesError) {
        logger.error('Error fetching badges:', badgesError);
      }

      const userBadges = badgeAssignments?.map(ba => ba.badge_definitions) || [];
      setBadges(userBadges);

      // Calculate permissions
      const userPermissions = calculatePermissions(userBadges, 'valet');
      setPermissions(userPermissions);

      logger.info('✅ User context loaded:', {
        userId: currentUser.id,
        valetId: valet.id,
        badgeCount: userBadges.length,
        voiceTier: userPermissions.voiceCommandTier,
      });

      // Get current assignments
      const { data: userAssignments, error: assignmentsError } = await supabase
        .from('assignments')
        .select('*')
        .eq('valet_id', valet.id)
        .in('status', ['pending', 'active'])
        .limit(5);

      if (!assignmentsError) {
        setAssignments(userAssignments || []);
      }

      // Get active tickets
      const { data: userTickets, error: ticketsError } = await supabase
        .from('tickets')
        .select('*')
        .or(`parked_by.eq.${valet.id},ticketed_by.eq.${valet.id},retrieving_by.eq.${valet.id}`)
        .in('status', ['parked', 'retrieving'])
        .limit(5);

      if (!ticketsError) {
        setTickets(userTickets || []);
      }

      setLoading(false);
    } catch (error) {
      logger.error('Error loading user context:', error);
      setLoading(false);
    }
  }, []);

  /**
   * Subscribe to badge changes via Supabase Realtime
   */
  useEffect(() => {
    if (!valetData?.id) return;

    logger.debug('🔔 Subscribing to badge changes for valet:', valetData.id);

    const subscription = supabase
      .channel('user-badge-changes')
      .on(
        'postgres_changes',
        {
          event: '*', // INSERT, UPDATE, DELETE
          schema: 'public',
          table: 'badge_assignments',
          filter: `valet_id=eq.${valetData.id}`,
        },
        async (payload) => {
          logger.info('🔔 Badge change detected:', payload);

          // Reload badges and recalculate permissions
          const { data: badgeAssignments, error } = await supabase
            .from('badge_assignments')
            .select('*, badge_definitions(*)')
            .eq('valet_id', valetData.id);

          if (!error) {
            const updatedBadges = badgeAssignments?.map(ba => ba.badge_definitions) || [];
            setBadges(updatedBadges);

            const updatedPermissions = calculatePermissions(updatedBadges, 'valet');
            setPermissions(updatedPermissions);

            logger.info('✅ Permissions updated:', {
              badgeCount: updatedBadges.length,
              voiceTier: updatedPermissions.voiceCommandTier,
            });
          }
        }
      )
      .subscribe();

    return () => {
      logger.debug('🔕 Unsubscribing from badge changes');
      subscription.unsubscribe();
    };
  }, [valetData?.id]);

  /**
   * Subscribe to assignment changes
   */
  useEffect(() => {
    if (!valetData?.id) return;

    logger.debug('🔔 Subscribing to assignment changes for valet:', valetData.id);

    const subscription = supabase
      .channel('user-assignment-changes')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'assignments',
          filter: `valet_id=eq.${valetData.id}`,
        },
        async (payload) => {
          logger.debug('🔔 Assignment change detected:', payload);

          // Reload active assignments
          const { data: updatedAssignments } = await supabase
            .from('assignments')
            .select('*')
            .eq('valet_id', valetData.id)
            .in('status', ['pending', 'active'])
            .limit(5);

          if (updatedAssignments) {
            setAssignments(updatedAssignments);
          }
        }
      )
      .subscribe();

    return () => {
      subscription.unsubscribe();
    };
  }, [valetData?.id]);

  /**
   * Load user context on mount
   */
  useEffect(() => {
    loadUserContext();
  }, [loadUserContext]);

  /**
   * Refresh specific parts of context
   */
  const refreshBadges = useCallback(async () => {
    if (!valetData?.id) return;

    const { data: badgeAssignments, error } = await supabase
      .from('badge_assignments')
      .select('*, badge_definitions(*)')
      .eq('valet_id', valetData.id);

    if (!error) {
      const updatedBadges = badgeAssignments?.map(ba => ba.badge_definitions) || [];
      setBadges(updatedBadges);

      const updatedPermissions = calculatePermissions(updatedBadges, 'valet');
      setPermissions(updatedPermissions);

      logger.debug('🔄 Badges refreshed:', updatedBadges.length);
    }
  }, [valetData?.id]);

  const refreshAssignments = useCallback(async () => {
    if (!valetData?.id) return;

    const { data: updatedAssignments } = await supabase
      .from('assignments')
      .select('*')
      .eq('valet_id', valetData.id)
      .in('status', ['pending', 'active'])
      .limit(5);

    if (updatedAssignments) {
      setAssignments(updatedAssignments);
      logger.debug('🔄 Assignments refreshed:', updatedAssignments.length);
    }
  }, [valetData?.id]);

  const value = {
    // User data
    user,
    valetData,
    authenticated,
    loading,

    // Badge & Permission state
    badges,
    permissions,

    // Operational data
    assignments,
    tickets,

    // Refresh functions
    refreshBadges,
    refreshAssignments,
    reloadContext: loadUserContext,
  };

  return <UserContext.Provider value={value}>{children}</UserContext.Provider>;
};

/**
 * Hook to use user context
 */
export const useUser = () => {
  const context = useContext(UserContext);
  if (context === undefined) {
    throw new Error('useUser must be used within a UserProvider');
  }
  return context;
};

export default UserContext;
