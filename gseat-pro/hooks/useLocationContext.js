// hooks/useLocationContext.js
// Provides clear location context for GSEATer operations

import {useState, useEffect} from 'react';
import {getCurrentActiveAssignment} from '../services/getUserAssignments';
import {supabase} from '../utils/supabase';
import logger from '../utils/logger/LoggerService.js';

/**
 * Hook to get the current location context for ticket operations
 * This determines which client/location tickets are created for
 */
export const useLocationContext = () => {
  const [locationContext, setLocationContext] = useState({
    assignmentId: null,
    clientId: null,
    clientName: null,
    locationId: null,
    locationName: null,
    serviceId: null,
    isLoading: true,
    error: null,
  });

  useEffect(() => {
    loadLocationContext();

    // Reload on auth state change
    const {data: authListener} = supabase.auth.onAuthStateChange((event, session) => {
      if (session?.user) {
        loadLocationContext();
      } else {
        // Clear context on logout
        setLocationContext({
          assignmentId: null,
          clientId: null,
          clientName: null,
          locationId: null,
          locationName: null,
          serviceId: null,
          isLoading: false,
          error: 'Not authenticated',
        });
      }
    });

    return () => {
      authListener?.subscription?.unsubscribe();
    };
  }, []);

  const loadLocationContext = async () => {
    try {
      setLocationContext(prev => ({...prev, isLoading: true, error: null}));

      const activeAssignment = await getCurrentActiveAssignment();

      if (activeAssignment) {
        setLocationContext({
          assignmentId: activeAssignment.id,
          clientId: activeAssignment.client_id,
          clientName: activeAssignment.client_name,
          locationId: activeAssignment.location_id,
          locationName: activeAssignment.location,
          serviceId: activeAssignment.service_id,
          isLoading: false,
          error: null,
        });
      } else {
        // No active assignment - user needs to select one
        setLocationContext({
          assignmentId: null,
          clientId: null,
          clientName: null,
          locationId: null,
          locationName: null,
          serviceId: null,
          isLoading: false,
          error: 'No active assignment',
        });
      }
    } catch (error) {
      logger.error('Error loading location context:', error);
      setLocationContext(prev => ({
        ...prev,
        isLoading: false,
        error: error.message,
      }));
    }
  };

  // Function to manually set location context (when user selects an assignment)
  const setActiveAssignment = assignment => {
    setLocationContext({
      assignmentId: assignment.id,
      clientId: assignment.client_id,
      clientName: assignment.client_name,
      locationId: assignment.location_id,
      locationName: assignment.location,
      serviceId: assignment.service_id,
      isLoading: false,
      error: null,
    });
  };

  return {
    ...locationContext,
    reload: loadLocationContext,
    setActiveAssignment,
    hasContext: !!locationContext.assignmentId,
  };
};
