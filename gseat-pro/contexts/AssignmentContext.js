// contexts/AssignmentContext.js
// Provides assignment context for ticket creation and workflow integration

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import {useAuth} from './AuthContext';
// ⚠️ TEMP: Use legacy service until Metro resolves BricksOS imports
import AssignmentLifecycleService from '../../bricksOS/assignments/logic/AssignmentLifecycleService.js';
// import AssignmentLifecycleService from '../services/AssignmentService';
import AssignmentRadioIntegrationService from '../services/AssignmentRadioIntegrationService.js';
import {supabase} from '../utils/supabase';
import logger from '../utils/logger/LoggerService.js';

// Create the assignment context
const AssignmentContext = createContext({
  currentAssignment: null,
  assignments: [],
  openAssignments: [],
  setCurrentAssignment: () => {},
  refreshAssignments: () => {},
  pickupAssignment: () => {},
  acceptAssignment: () => {},
  declineAssignment: () => {},
  startAssignment: () => {},
  completeAssignment: () => {},
  approveAssignment: () => {},
  loading: false,
  error: null,
});

// Assignment Provider component
export const AssignmentProvider = ({children}) => {
  const {user, userProfile} = useAuth();
  const userId = user?.id || null;
  const userRole = (userProfile?.role || 'valet').toLowerCase();

  const [currentAssignment, setCurrentAssignment] = useState(null);
  const [assignments, setAssignments] = useState([]);
  const [openAssignments, setOpenAssignments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const selectDefaultAssignment = useCallback(latestAssignments => {
    if (!latestAssignments || latestAssignments.length === 0) {
      setCurrentAssignment(null);
      return;
    }

    setCurrentAssignment(prev => {
      if (prev) {
        const stillExists = latestAssignments.find(a => a.id === prev.id);
        if (stillExists) {
          return stillExists;
        }
      }

      const active = latestAssignments.find(
        a => a.status === 'in_progress' || a.status === 'accepted',
      );
      return active || latestAssignments[0];
    });
  }, []);

  const loadAssignments = useCallback(async () => {
    if (!userId || !supabase) {
      logger.debug('AssignmentContext: no authenticated user or supabase; skipping load');
      setAssignments([]);
      setOpenAssignments([]);
      setCurrentAssignment(null);
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      setError(null);

      // Get valet record - try by auth_user_id first, then by email
      let valet = null;
      const {data: valetByUserId} = await supabase
        .from('valets')
        .select('id, email')
        .eq('auth_user_id', userId)
        .single();

      if (valetByUserId) {
        valet = valetByUserId;
      } else {
        // Try to find valet by user's email (for Google auth users)
        const {data: authUser} = await supabase.auth.getUser();
        if (authUser?.user?.email) {
          const {data: valetByEmail} = await supabase
            .from('valets')
            .select('id, email')
            .eq('email', authUser.user.email)
            .single();

          if (valetByEmail) {
            valet = valetByEmail;
            // Update valet with auth_user_id for future lookups
            await supabase
              .from('valets')
              .update({auth_user_id: userId})
              .eq('id', valetByEmail.id);
          }
        }
      }

      if (!valet) {
        logger.debug('No valet record found for user:', userId);
        setAssignments([]);
        setOpenAssignments([]);
        setLoading(false);
        return;
      }

      // Query assignments for this valet (last 30 days or future)
      const thirtyDaysAgo = new Date();
      thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
      const thirtyDaysAgoISO = thirtyDaysAgo.toISOString().split('T')[0];

      const {data: mine, error: mineError} = await supabase
        .from('assignments')
        .select('*')
        .eq('valet_id', valet.id)
        .in('status', ['accepted', 'in_progress', 'completed', 'approved'])
        .gte('shift_date', thirtyDaysAgoISO);

      if (mineError) throw mineError;

      // Query open marketplace assignments (future only)
      const today = new Date().toISOString().split('T')[0];

      const {data: openPool, error: openError} = await supabase
        .from('assignments')
        .select('*')
        .is('valet_id', null)
        .eq('status', 'published')
        .gte('shift_date', today);

      if (openError) throw openError;

      setAssignments(mine || []);
      setOpenAssignments(openPool || []);
      selectDefaultAssignment(mine || []);

      logger.debug('AssignmentContext: assignments loaded', {
        mine: mine?.length || 0,
        open: openPool?.length || 0,
      });
    } catch (err) {
      logger.error('AssignmentContext: failed to load assignments', err);
      setError(err?.message || 'Failed to load assignments');
      setAssignments([]);
      setOpenAssignments([]);
      setCurrentAssignment(null);
    } finally {
      setLoading(false);
    }
  }, [selectDefaultAssignment, userId]);

  useEffect(() => {
    loadAssignments();
  }, [loadAssignments]);

  // Initialize radio integration service
  useEffect(() => {
    if (userId) {
      AssignmentRadioIntegrationService.initialize().catch(error => {
        logger.error('Failed to initialize radio integration service:', error);
      });
    }
  }, [userId]);

  useEffect(() => {
    if (!userId || !supabase) {
      return () => {};
    }

    const assignmentChannel = supabase
      .channel(`assignment_ctx_${userId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'assignments',
          filter: `valet_id=eq.${userId}`,
        },
        payload => {
          logger.debug(
            'AssignmentContext: valet assignment change',
            payload.eventType,
          );
          loadAssignments();
        },
      )
      .subscribe();

    const openChannel = supabase
      .channel('assignment_ctx_open')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'assignments',
        },
        payload => {
          const newRow = payload.new;
          const oldRow = payload.old;
          const wasOpen = oldRow && !oldRow.valet_id && oldRow.status === 'published';
          const isOpen = newRow && !newRow.valet_id && newRow.status === 'published';

          if (wasOpen || isOpen) {
            logger.debug('AssignmentContext: open assignments changed', {
              event: payload.eventType,
              assignmentId: newRow?.id || oldRow?.id,
            });
            loadAssignments();
          }
        },
      )
      .subscribe();

    return () => {
      supabase.removeChannel(assignmentChannel);
      supabase.removeChannel(openChannel);
    };
  }, [loadAssignments, userId]);

  const refreshAssignments = useCallback(async () => {
    await loadAssignments();
  }, [loadAssignments]);

  const handleSetCurrentAssignment = useCallback(
    assignment => {
      if (!assignment) {
        setCurrentAssignment(null);
        return;
      }

      if (
        userRole === 'valet' &&
        assignment.valet_id &&
        assignment.valet_id !== userId
      ) {
        logger.warn('AssignmentContext: assignment belongs to another valet');
        return;
      }

      setCurrentAssignment(assignment);
    },
    [userId, userRole],
  );

  const ensureUser = useCallback(() => {
    if (!userId) {
      throw new Error('No authenticated user');
    }
  }, [userId]);

  const handlePickup = useCallback(
    async assignmentId => {
      ensureUser();
      // Pickup is same as accept in this context
      await AssignmentLifecycleService.acceptAssignment(assignmentId, userId, userProfile?.name || 'Valet');
      await loadAssignments();
    },
    [ensureUser, loadAssignments, userId, userProfile],
  );

  const handleAccept = useCallback(
    async assignmentId => {
      ensureUser();
      await AssignmentLifecycleService.acceptAssignment(assignmentId, userId, userProfile?.name || 'Valet');
      await loadAssignments();
    },
    [ensureUser, loadAssignments, userId, userProfile],
  );

  const handleDecline = useCallback(
    async (assignmentId, reason) => {
      ensureUser();
      await AssignmentLifecycleService.declineAssignment(assignmentId, userId, reason);
      await loadAssignments();
    },
    [ensureUser, loadAssignments, userId],
  );

  const handleStart = useCallback(
    async (assignmentId, checkInData) => {
      ensureUser();
      await AssignmentLifecycleService.checkInAssignment(assignmentId, userId, checkInData);
      await loadAssignments();
    },
    [ensureUser, loadAssignments, userId],
  );

  const handleComplete = useCallback(
    async (assignmentId, completionData) => {
      ensureUser();
      await AssignmentLifecycleService.checkOutAssignment(assignmentId, userId, completionData);
      await loadAssignments();
    },
    [ensureUser, loadAssignments, userId],
  );

  const handleApprove = useCallback(
    async (assignmentId, approvalData) => {
      ensureUser();
      // Approve might need to be handled differently - for now just log
      logger.warn('AssignmentContext: approve not yet implemented', {assignmentId, approvalData});
      await loadAssignments();
    },
    [ensureUser, loadAssignments, userId],
  );

  // Context value
  const contextValue = useMemo(
    () => ({
      currentAssignment,
      assignments,
      openAssignments,
      setCurrentAssignment: handleSetCurrentAssignment,
      refreshAssignments,
      pickupAssignment: handlePickup,
      acceptAssignment: handleAccept,
      declineAssignment: handleDecline,
      startAssignment: handleStart,
      completeAssignment: handleComplete,
      approveAssignment: handleApprove,
      loading,
      error,
    }),
    [
      assignments,
      currentAssignment,
      error,
      handleAccept,
      handleApprove,
      handleComplete,
      handleDecline,
      handlePickup,
      handleSetCurrentAssignment,
      loading,
      openAssignments,
      refreshAssignments,
    ],
  );

  return (
    <AssignmentContext.Provider value={contextValue}>
      {children}
    </AssignmentContext.Provider>
  );
};

// Hook to use assignment context
export const useAssignment = () => {
  const context = useContext(AssignmentContext);
  if (!context) {
    throw new Error('useAssignment must be used within an AssignmentProvider');
  }
  return context;
};

// Helper hook to get current assignment ID for tickets
export const useCurrentAssignmentId = () => {
  const {currentAssignment} = useAssignment();
  return currentAssignment?.id || 'default-assignment';
};

export default AssignmentContext;
