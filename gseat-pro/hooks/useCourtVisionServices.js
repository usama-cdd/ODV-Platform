/**
 * useCourtVisionServices Hook
 * @description Custom hook for fetching and managing Court Vision service data
 *
 * Provides:
 * - Automatic service fetching from Supabase
 * - Real-time subscriptions to service updates
 * - Error handling and loading states
 * - Service data transformation
 * - Fulfillment status calculation
 *
 * Location: /gseat-pro/hooks/useCourtVisionServices.js
 */

import {useState, useEffect, useCallback, useRef} from 'react';
import {supabase} from '../services/supabaseClient';

/**
 * Transform raw Supabase service to component format
 */
const transformService = (raw) => {
  const assigned = raw.assigned_valets || 0;
  const required = raw.required_valets || 0;

  return {
    id: raw.id,
    name: raw.service_name,
    type: raw.service_type || 'standard',
    date: raw.date,
    timePeriod: raw.time_period || 'All Day',
    requiredValets: required,
    assignedValets: assigned,
    checkedInValets: raw.checked_in_valets || 0,
    status: raw.status || 'pending',
    notes: raw.notes || '',
    isFulfilled: raw.status === 'fulfilled' || (assigned >= required && required > 0),
    createdAt: raw.created_at,
    updatedAt: raw.updated_at,
  };
};

/**
 * Hook: useCourtVisionServices
 *
 * @param {string} date - Date string (YYYY-MM-DD) or 'today'
 * @param {object} options - Configuration options
 * @param {boolean} options.subscribe - Enable real-time updates (default: true)
 * @param {boolean} options.includeHistory - Include services from past dates (default: false)
 * @param {function} options.onError - Error callback
 * @param {number} options.refreshInterval - Auto-refresh interval in ms (default: 0 = disabled)
 *
 * @returns {object}
 * @returns {array} services - Array of transformed service objects
 * @returns {boolean} loading - Whether data is loading
 * @returns {string} error - Error message if any
 * @returns {function} refresh - Manual refresh function
 * @returns {function} refetchService - Refetch specific service by ID
 * @returns {object} stats - Aggregated statistics
 * @returns {boolean} isOnline - Whether connection is active
 *
 * @example
 * const {services, loading, error, refresh} = useCourtVisionServices('today', {
 *   subscribe: true,
 *   onError: handleError
 * });
 */
export const useCourtVisionServices = (date = 'today', options = {}) => {
  const {
    subscribe = true,
    includeHistory = false,
    onError = null,
    refreshInterval = 0,
  } = options;

  const [services, setServices] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [isOnline, setIsOnline] = useState(true);
  const subscriptionRef = useRef(null);
  const refreshTimerRef = useRef(null);

  /**
   * Convert date parameter to query date
   */
  const getQueryDate = useCallback((dateParam) => {
    if (dateParam === 'today') {
      return new Date().toISOString().split('T')[0];
    }
    if (dateParam === 'yesterday') {
      const yesterday = new Date();
      yesterday.setDate(yesterday.getDate() - 1);
      return yesterday.toISOString().split('T')[0];
    }
    return dateParam;
  }, []);

  /**
   * Fetch services from Supabase
   */
  const fetchServices = useCallback(async (dateParam) => {
    try {
      setLoading(true);
      setError(null);

      const queryDate = getQueryDate(dateParam);

      // Build query
      let query = supabase
        .from('court_vision_services')
        .select('*')
        .order('time_period', {ascending: true});

      // Add date filter
      if (includeHistory) {
        // Get all services from date onwards
        query = query.gte('date', queryDate);
      } else {
        // Get only exact date
        query = query.eq('date', queryDate);
      }

      const {data, error: fetchError} = await query;

      if (fetchError) {
        throw new Error(
          `Failed to fetch services: ${fetchError.message}`
        );
      }

      // Transform data
      const transformed = (data || []).map(transformService);
      setServices(transformed);
      setIsOnline(true);

      return transformed;
    } catch (err) {
      const errorMsg = err.message || 'Unknown error fetching services';
      setError(errorMsg);
      setIsOnline(false);

      if (onError) {
        onError(err);
      }

      console.error('[useCourtVisionServices] Fetch error:', err);
      return [];
    } finally {
      setLoading(false);
    }
  }, [getQueryDate, includeHistory, onError]);

  /**
   * Set up real-time subscription
   */
  const setupSubscription = useCallback((dateParam) => {
    if (!subscribe) return;

    try {
      // Clean up existing subscription
      if (subscriptionRef.current) {
        subscriptionRef.current.unsubscribe();
      }

      const queryDate = getQueryDate(dateParam);

      // Subscribe to changes
      subscriptionRef.current = supabase
        .from('court_vision_services')
        .on('*', (payload) => {
          console.log('[useCourtVisionServices] Realtime update:', payload);

          // Check if update is for our date
          const eventDate = payload.new?.date || payload.old?.date;

          if (includeHistory) {
            // Accept all updates on or after query date
            if (eventDate >= queryDate) {
              // Refresh all services
              fetchServices(dateParam);
            }
          } else {
            // Only accept updates for exact date
            if (eventDate === queryDate) {
              // Refresh all services
              fetchServices(dateParam);
            }
          }
        })
        .subscribe(
          (status) => {
            console.log('[useCourtVisionServices] Subscription status:', status);
            if (status === 'SUBSCRIBED') {
              setIsOnline(true);
            }
          },
          (error) => {
            console.error('[useCourtVisionServices] Subscription error:', error);
            setIsOnline(false);
          }
        );

      return () => {
        if (subscriptionRef.current) {
          subscriptionRef.current.unsubscribe();
        }
      };
    } catch (err) {
      console.error('[useCourtVisionServices] Subscription setup error:', err);
      return null;
    }
  }, [subscribe, getQueryDate, includeHistory, fetchServices]);

  /**
   * Set up auto-refresh timer
   */
  useEffect(() => {
    if (refreshInterval <= 0) return;

    refreshTimerRef.current = setInterval(() => {
      fetchServices(date);
    }, refreshInterval);

    return () => {
      if (refreshTimerRef.current) {
        clearInterval(refreshTimerRef.current);
      }
    };
  }, [date, refreshInterval, fetchServices]);

  /**
   * Initial fetch and subscription setup
   */
  useEffect(() => {
    // Fetch initial data
    fetchServices(date);

    // Setup subscription
    const unsubscribe = setupSubscription(date);

    // Cleanup
    return () => {
      if (unsubscribe) {
        unsubscribe();
      }
      if (subscriptionRef.current) {
        subscriptionRef.current.unsubscribe();
      }
    };
  }, [date, fetchServices, setupSubscription]);

  /**
   * Refetch specific service
   */
  const refetchService = useCallback(async (serviceId) => {
    try {
      const {data, error: fetchError} = await supabase
        .from('court_vision_services')
        .select('*')
        .eq('id', serviceId)
        .single();

      if (fetchError) throw fetchError;

      const transformed = transformService(data);

      // Update in services array
      setServices((prev) =>
        prev.map((s) => (s.id === serviceId ? transformed : s))
      );

      return transformed;
    } catch (err) {
      console.error('[useCourtVisionServices] Refetch error:', err);
      setError(err.message);
      return null;
    }
  }, []);

  /**
   * Calculate statistics
   */
  const stats = {
    totalServices: services.length,
    fulfilledCount: services.filter((s) => s.isFulfilled).length,
    unfulfilledCount: services.filter((s) => !s.isFulfilled).length,
    fulfillmentPercentage:
      services.length > 0
        ? Math.round(
            (services.filter((s) => s.isFulfilled).length /
              services.length) *
              100
          )
        : 0,
    totalAssignedValets: services.reduce(
      (sum, s) => sum + s.assignedValets,
      0
    ),
    totalRequiredValets: services.reduce(
      (sum, s) => sum + s.requiredValets,
      0
    ),
    totalCheckedInValets: services.reduce(
      (sum, s) => sum + s.checkedInValets,
      0
    ),
    averageCheckInRate:
      services.length > 0
        ? Math.round(
            (services.reduce((sum, s) => sum + s.checkedInValets, 0) /
              services.reduce((sum, s) => sum + s.assignedValets, 0)) *
              100
          )
        : 0,
  };

  return {
    services,
    loading,
    error,
    isOnline,
    stats,
    refresh: () => fetchServices(date),
    refetchService,
  };
};

/**
 * Hook: useCourtVisionServiceDetail
 *
 * Get single service with detailed valet assignments
 */
export const useCourtVisionServiceDetail = (serviceId) => {
  const [service, setService] = useState(null);
  const [valets, setValets] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    const fetchDetail = async () => {
      try {
        setLoading(true);

        // Fetch service
        const {data: serviceData, error: serviceError} = await supabase
          .from('court_vision_services')
          .select('*')
          .eq('id', serviceId)
          .single();

        if (serviceError) throw serviceError;

        setService(transformService(serviceData));

        // Fetch assigned valets
        const {data: valetData, error: valetError} = await supabase
          .from('service_assignments')
          .select(
            `
            id,
            valet_id,
            checked_in,
            checked_in_at,
            checked_out_at,
            notes,
            valets (id, name, phone, rating)
          `
          )
          .eq('service_id', serviceId);

        if (valetError) throw valetError;

        setValets(valetData || []);
      } catch (err) {
        console.error('[useCourtVisionServiceDetail] Error:', err);
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };

    if (serviceId) {
      fetchDetail();
    }
  }, [serviceId]);

  return {
    service,
    valets,
    loading,
    error,
  };
};

/**
 * Hook: useCourtVisionStats
 *
 * Get aggregated stats for date range
 */
export const useCourtVisionStats = (startDate, endDate) => {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    const fetchStats = async () => {
      try {
        setLoading(true);

        const {data, error: fetchError} = await supabase
          .from('court_vision_services')
          .select('*')
          .gte('date', startDate)
          .lte('date', endDate);

        if (fetchError) throw fetchError;

        // Calculate stats
        const calculated = {
          dateRange: `${startDate} to ${endDate}`,
          totalServices: data.length,
          fulfilledCount: data.filter(
            (s) =>
              s.status === 'fulfilled' ||
              (s.assigned_valets >= s.required_valets)
          ).length,
          unfulfilledCount: data.filter(
            (s) =>
              s.status !== 'fulfilled' &&
              s.assigned_valets < s.required_valets
          ).length,
          totalValetsAssigned: data.reduce(
            (sum, s) => sum + (s.assigned_valets || 0),
            0
          ),
          totalValetsRequired: data.reduce(
            (sum, s) => sum + (s.required_valets || 0),
            0
          ),
          totalValetsCheckedIn: data.reduce(
            (sum, s) => sum + (s.checked_in_valets || 0),
            0
          ),
          services: data.map(transformService),
        };

        setStats(calculated);
      } catch (err) {
        console.error('[useCourtVisionStats] Error:', err);
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };

    if (startDate && endDate) {
      fetchStats();
    }
  }, [startDate, endDate]);

  return {
    stats,
    loading,
    error,
  };
};

export default useCourtVisionServices;
