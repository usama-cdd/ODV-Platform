// contexts/ServiceContext.js
// Provides service context for the complete hierarchy: Service → Assignments → Tickets

import React, {createContext, useContext, useState, useEffect} from 'react';
import { supabase } from '../utils/supabase.js';
import UnifiedAuthService from '../services/UnifiedAuthService.js';
import logger from '../utils/logger/LoggerService.js';

// Create the service context
const ServiceContext = createContext({
  currentService: null,
  availableServices: [],
  currentAssignments: [],
  setCurrentService: () => {},
  refreshServices: () => {},
  loading: false,
  error: null,
});

// Service Provider component
export const ServiceProvider = ({children}) => {
  const [currentService, setCurrentService] = useState(null);
  const [availableServices, setAvailableServices] = useState([]);
  const [currentAssignments, setCurrentAssignments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Load services for current user
  useEffect(() => {
    loadUserServices();
  }, []);

  // Load assignments when service changes
  useEffect(() => {
    if (currentService) {
      loadServiceAssignments(currentService.id);
    }
  }, [currentService]);

  /**
   * Load services available to the current user
   */
  const loadUserServices = async () => {
    try {
      setLoading(true);
      setError(null);

      const currentUser = UnifiedAuthService.getCurrentUser();
      if (!currentUser?.firebaseUser) {
        logger.debug('⚠️ No authenticated user, skipping service load');
        setAvailableServices([]);
        return;
      }

      logger.debug(
        '🎯 Loading services for user:',
        currentUser.firebaseUser.uid,
      );

      // Query services table
      const { data: allServices, error } = await supabase
        .from('services')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(20);

      if (error) {
        console.error('Error fetching services:', error);
        throw new Error(error.message);
      }

      logger.debug('📋 Found services:', allServices?.length || 0);

      // Filter services based on user access
      const userRole =
        currentUser.role || UnifiedAuthService.getUserRole() || 'valet';
      let accessibleServices = [];

      if (['architect', 'council', 'kot'].includes(userRole)) {
        // Leadership sees all services
        accessibleServices = allServices;
      } else {
        // Valets only see services where they have assignments
        for (const service of allServices) {
          if (service.assignmentIds && service.assignmentIds.length > 0) {
            // Check if user has assignments in this service
            const hasAssignment = await checkUserHasServiceAssignments(
              service.assignmentIds,
              currentUser.firebaseUser.uid,
            );
            if (hasAssignment) {
              accessibleServices.push(service);
            }
          }
        }
      }

      // If no accessible services found, create a fallback service
      if (accessibleServices.length === 0) {
        logger.debug(
          '📋 No accessible services found, creating fallback service',
        );
        const fallbackService = {
          id: 'fallback-service',
          name: 'ODV Mobile Operations',
          date: new Date().toISOString().split('T')[0],
          startTime: '08:00',
          endTime: '20:00',
          location: 'Mobile Operations',
          status: 'active',
          type: 'mobile',
          source: 'fallback',
        };
        accessibleServices.push(fallbackService);
      }

      setAvailableServices(accessibleServices);

      // Set current service if none selected
      if (!currentService && accessibleServices.length > 0) {
        // Find active or upcoming service
        const now = new Date();
        const activeService = accessibleServices.find(s => {
          const serviceDate = new Date(s.date + 'T' + s.startTime);
          const serviceEndDate = new Date(s.date + 'T' + s.endTime);
          return now >= serviceDate && now <= serviceEndDate;
        });

        const targetService = activeService || accessibleServices[0];
        setCurrentService(targetService);
        logger.debug('🎯 Set current service:', targetService.id);
      }

      logger.debug('✅ Loaded services:', {
        total: allServices.length,
        accessible: accessibleServices.length,
        userRole,
        currentSet: !!currentService,
      });
    } catch (error) {
      logger.error('❌ Error loading services:', error);
      setError(error.message);

      // Create fallback service for offline/error cases
      const fallbackService = {
        id: 'fallback-service',
        clientId: 'fallback-client',
        clientName: 'ODV Platform',
        locationId: 'fallback-location',
        locationName: 'Mobile Operations',
        date: new Date().toISOString().split('T')[0],
        startTime: '08:00',
        endTime: '18:00',
        serviceType: 'All Day',
        assignmentIds: ['fallback-assignment'],
        ticketIds: [],
        status: 'in_progress',
        source: 'fallback',
      };

      setAvailableServices([fallbackService]);
      setCurrentService(fallbackService);
    } finally {
      setLoading(false);
    }
  };

  /**
   * Check if user has assignments in a service
   */
  const checkUserHasServiceAssignments = async (assignmentIds, userId) => {
    try {
      for (const assignmentId of assignmentIds) {
        const { data: assignment, error } = await supabase
          .from('assignments')
          .select('*')
          .eq('id', assignmentId)
          .single();

        if (!error && assignment && assignment.assignedValets?.includes(userId)) {
          return true;
        }
      }
      return false;
    } catch (error) {
      logger.error('❌ Error checking assignment access:', error);
      return false;
    }
  };

  /**
   * Load assignments for a specific service
   */
  const loadServiceAssignments = async serviceId => {
    try {
      if (!serviceId || serviceId === 'fallback-service') {
        setCurrentAssignments([
          {
            id: 'fallback-assignment',
            serviceId: serviceId,
            valet_id: UnifiedAuthService.getCurrentUser()?.firebaseUser?.uid,
            client_name: 'ODV Platform',
            location: 'Mobile Operations',
            status: 'active',
            start_time: new Date().toISOString(),
            end_time: new Date(Date.now() + 8 * 60 * 60 * 1000).toISOString(),
            source: 'fallback',
          },
        ]);
        return;
      }

      // Get service document to get assignment IDs
      const { data: service, error } = await supabase
        .from('services')
        .select('*')
        .eq('id', serviceId)
        .single();

      if (error || !service) {
        logger.warn('⚠️ Service not found:', serviceId);
        return;
      }
      if (!service.assignmentIds || service.assignmentIds.length === 0) {
        logger.debug('📭 No assignments found for service:', serviceId);
        setCurrentAssignments([]);
        return;
      }

      // Load all assignments for this service
      const assignments = [];
      for (const assignmentId of service.assignmentIds) {
        try {
          const { data: assignment, error } = await supabase
            .from('assignments')
            .select('*')
            .eq('id', assignmentId)
            .single();

          if (!error && assignment) {
            assignments.push({
              id: assignment.id,
              serviceId: serviceId,
              ...assignment,
            });
          }
        } catch (error) {
          logger.error('❌ Error loading assignment:', assignmentId, error);
        }
      }

      setCurrentAssignments(assignments);
      logger.debug('📋 Loaded assignments for service:', {
        serviceId,
        assignmentCount: assignments.length,
      });
    } catch (error) {
      logger.error('❌ Error loading service assignments:', error);
    }
  };

  /**
   * Refresh services from server
   */
  const refreshServices = async () => {
    await loadUserServices();
  };

  /**
   * Set the current service and validate access
   */
  const handleSetCurrentService = async service => {
    if (!service) {
      setCurrentService(null);
      setCurrentAssignments([]);
      return;
    }

    const currentUser = UnifiedAuthService.getCurrentUser();
    const userRole =
      currentUser?.role || UnifiedAuthService.getUserRole() || 'valet';

    // Check if user can access this service
    if (!['council', 'kot', 'architect'].includes(userRole)) {
      const canAccess = await checkUserHasServiceAssignments(
        service.assignmentIds || [],
        currentUser?.firebaseUser?.uid,
      );

      if (!canAccess) {
        logger.warn('⚠️ User does not have access to service:', service.id);
        return;
      }
    }

    setCurrentService(service);
    logger.debug('🔄 Service context updated:', {
      serviceId: service.id,
      clientName: service.clientName,
      serviceType: service.serviceType,
      assignmentCount: service.assignmentIds?.length || 0,
    });
  };

  // Context value
  const contextValue = {
    currentService,
    availableServices,
    currentAssignments,
    setCurrentService: handleSetCurrentService,
    refreshServices,
    loading,
    error,
  };

  return (
    <ServiceContext.Provider value={contextValue}>
      {children}
    </ServiceContext.Provider>
  );
};

// Hook to use service context
export const useService = () => {
  const context = useContext(ServiceContext);
  if (!context) {
    throw new Error('useService must be used within a ServiceProvider');
  }
  return context;
};

// Helper hook to get current service ID for tickets
export const useCurrentServiceId = () => {
  const {currentService} = useService();
  return currentService?.id || 'fallback-service';
};

// Helper hook to get current assignment for tickets
export const useCurrentAssignmentForTickets = () => {
  const {currentAssignments} = useService();
  const currentUser = UnifiedAuthService.getCurrentUser();

  // Find assignment for current user
  const userAssignment = currentAssignments.find(
    assignment =>
      assignment &&
      assignment.assignedValets?.includes(currentUser?.firebaseUser?.uid),
  );

  return (
    userAssignment ||
    currentAssignments[0] || {
      id: 'fallback-assignment',
      serviceId: 'fallback-service',
    }
  );
};

export default ServiceContext;
