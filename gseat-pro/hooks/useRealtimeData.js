/**
 * Real-time Data Hooks for Mobile Components
 * Provides easy-to-use hooks for Firebase real-time data with offline support
 */

import {useState, useEffect, useCallback, useRef} from 'react';
import UnifiedMobileDataService from '../services/UnifiedMobileDataService';

/**
 * Hook for real-time collection data
 */
export const useRealtimeCollection = (collectionName, queryOptions = {}) => {
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [metadata, setMetadata] = useState({});
  const unsubscribeRef = useRef(null);

  useEffect(() => {
    let isMounted = true;

    const handleData = (newData, meta) => {
      if (!isMounted) {
        return;
      }

      setData(newData);
      setMetadata(meta);
      setLoading(false);
      setError(null);
    };

    const setupListener = async () => {
      try {
        const unsubscribe = await UnifiedMobileDataService.getRealtimeData(
          collectionName,
          queryOptions,
          handleData,
        );

        if (isMounted) {
          unsubscribeRef.current = unsubscribe;
        }
      } catch (err) {
        if (isMounted) {
          setError(err);
          setLoading(false);
        }
      }
    };

    setupListener();

    return () => {
      isMounted = false;
      if (unsubscribeRef.current) {
        unsubscribeRef.current();
      }
    };
  }, [collectionName, JSON.stringify(queryOptions)]);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);

    // Clean up existing listener
    if (unsubscribeRef.current) {
      unsubscribeRef.current();
    }

    // Setup new listener
    try {
      const unsubscribe = await UnifiedMobileDataService.getRealtimeData(
        collectionName,
        queryOptions,
        (newData, meta) => {
          setData(newData);
          setMetadata(meta);
          setLoading(false);
        },
      );
      unsubscribeRef.current = unsubscribe;
    } catch (err) {
      setError(err);
      setLoading(false);
    }
  }, [collectionName, JSON.stringify(queryOptions)]);

  return {
    data,
    loading,
    error,
    metadata,
    refresh,
    networkStatus: UnifiedMobileDataService.getNetworkStatus(),
  };
};

/**
 * Hook for assignments data
 */
export const useAssignments = (filters = {}) => {
  const queryOptions = {
    orderBy: [['startDate', 'desc']],
    limit: 50,
    ...(filters.userId && {where: [['userId', '==', filters.userId]]}),
    ...(filters.status && {where: [['status', '==', filters.status]]}),
  };

  return useRealtimeCollection('assignments', queryOptions);
};

/**
 * Hook for users data
 */
export const useUsers = (filters = {}) => {
  const queryOptions = {
    orderBy: [['name', 'asc']],
    limit: 100,
    ...(filters.role && {where: [['role', '==', filters.role]]}),
    ...(filters.active && {where: [['active', '==', true]]}),
  };

  return useRealtimeCollection('users', queryOptions);
};

/**
 * Hook for events data
 */
export const useEvents = (filters = {}) => {
  const queryOptions = {
    orderBy: [['startDate', 'desc']],
    limit: 30,
    ...(filters.clientId && {where: [['clientId', '==', filters.clientId]]}),
    ...(filters.status && {where: [['status', '==', filters.status]]}),
  };

  return useRealtimeCollection('events', queryOptions);
};

/**
 * Hook for payouts data
 */
export const usePayouts = (filters = {}) => {
  const queryOptions = {
    orderBy: [['createdAt', 'desc']],
    limit: 50,
    ...(filters.userId && {where: [['userId', '==', filters.userId]]}),
    ...(filters.status && {where: [['status', '==', filters.status]]}),
  };

  return useRealtimeCollection('payouts', queryOptions);
};

/**
 * Hook for claims data
 */
export const useClaims = (filters = {}) => {
  const queryOptions = {
    orderBy: [['createdAt', 'desc']],
    limit: 30,
    ...(filters.userId && {where: [['userId', '==', filters.userId]]}),
    ...(filters.status && {where: [['status', '==', filters.status]]}),
  };

  return useRealtimeCollection('claims', queryOptions);
};

/**
 * Hook for tickets data
 */
export const useTickets = (filters = {}) => {
  const queryOptions = {
    orderBy: [['createdAt', 'desc']],
    limit: 50,
    ...(filters.assignedTo && {
      where: [['assignedTo', '==', filters.assignedTo]],
    }),
    ...(filters.status && {where: [['status', '==', filters.status]]}),
  };

  return useRealtimeCollection('tickets', queryOptions);
};

/**
 * Hook for creating documents
 */
export const useCreateDocument = () => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const createDocument = useCallback(async (collectionName, data) => {
    setLoading(true);
    setError(null);

    try {
      const result = await UnifiedMobileDataService.createDocument(
        collectionName,
        data,
      );
      setLoading(false);
      return result;
    } catch (err) {
      setError(err);
      setLoading(false);
      throw err;
    }
  }, []);

  return {createDocument, loading, error};
};

/**
 * Hook for updating documents
 */
export const useUpdateDocument = () => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const updateDocument = useCallback(async (collectionName, docId, updates) => {
    setLoading(true);
    setError(null);

    try {
      const result = await UnifiedMobileDataService.updateDocument(
        collectionName,
        docId,
        updates,
      );
      setLoading(false);
      return result;
    } catch (err) {
      setError(err);
      setLoading(false);
      throw err;
    }
  }, []);

  return {updateDocument, loading, error};
};

/**
 * Hook for deleting documents
 */
export const useDeleteDocument = () => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const deleteDocument = useCallback(async (collectionName, docId) => {
    setLoading(true);
    setError(null);

    try {
      const result = await UnifiedMobileDataService.deleteDocument(
        collectionName,
        docId,
      );
      setLoading(false);
      return result;
    } catch (err) {
      setError(err);
      setLoading(false);
      throw err;
    }
  }, []);

  return {deleteDocument, loading, error};
};
