/**
 * Offline Sync Hooks
 * Provides hooks for offline data management and synchronization
 */

import {useState, useEffect, useCallback} from 'react';
import OfflineStorageManager from '../services/OfflineStorageManager';
import logger from '../utils/logger/LoggerService.js';

/**
 * Hook for offline data management
 */
export const useOfflineData = (key, options = {}) => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [fromCache, setFromCache] = useState(false);

  // Load data on mount
  useEffect(() => {
    const loadData = async () => {
      try {
        setLoading(true);
        const result = await OfflineStorageManager.getData(key, options);

        if (result) {
          setData(result.data);
          setFromCache(result.fromCache);
        } else {
          setData(null);
          setFromCache(false);
        }

        setError(null);
      } catch (err) {
        setError(err);
        logger.error(`Error loading offline data for ${key}:`, err);
      } finally {
        setLoading(false);
      }
    };

    loadData();
  }, [key]);

  const storeData = useCallback(
    async (newData, storeOptions = {}) => {
      try {
        const success = await OfflineStorageManager.storeData(key, newData, {
          ...options,
          ...storeOptions,
        });

      if (success) {
          setData(newData);
          setFromCache(true);
        }

        return success;
      } catch (err) {
        setError(err);
        return false;
      }
    },
    [key, options],
  );

  const removeData = useCallback(async () => {
    try {
      const success = await OfflineStorageManager.removeData(key);

      if (success) {
        setData(null);
        setFromCache(false);
      }

      return success;
    } catch (err) {
      setError(err);
      return false;
    }
  }, [key]);

  return {
    data,
    loading,
    error,
    fromCache,
    storeData,
    removeData,
  };
};

/**
 * Hook for offline collection management
 */
export const useOfflineCollection = (collectionName, options = {}) => {
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [metadata, setMetadata] = useState({});

  useEffect(() => {
    const loadCollection = async () => {
      try {
        setLoading(true);
        const result = await OfflineStorageManager.getCollection(
          collectionName,
          options,

        if (result) {
          setData(result.data || []);
          setMetadata({
            totalPages: result.totalPages,
            lastUpdated: result.lastUpdated,
            fromCache: result.fromCache,
          });
        } else {
          setData([]);
          setMetadata({});
        }

        setError(null);
      } catch (err) {
        setError(err);
        logger.error(
          `Error loading offline collection ${collectionName}:`,
          err,
        );
      } finally {
        setLoading(false);
      }
    };

    loadCollection();
  }, [collectionName, JSON.stringify(options)]);

  const storeCollection = useCallback(
    async (newData, storeOptions = {}) => {
      try {
        const success = await OfflineStorageManager.storeCollection(
          collectionName,
          newData,
          {
            ...options,
            ...storeOptions,
          },


        if (success) {
          setData(newData);
          setMetadata(prev => ({
            ...prev,
            lastUpdated: Date.now(),
            fromCache: true,
          }));
        }

        return success;
      } catch (err) {
        setError(err);
        return false;
      }
    },
    [collectionName, options],
  );

  const addItem = useCallback(
    async (item, syncRequired = true) => {
      try {
        const newData = [...data, item];
        const success = await storeCollection(newData, {syncRequired});

      if (success && syncRequired) {
          OfflineStorageManager.addToSyncQueue(
            `${collectionName}_${item.id}`,
            item,
            'create',
            'normal',
          );
        }

        return success;
      } catch (err) {
        setError(err);
        return false;
      }
    },
    [data, collectionName, storeCollection],
  );

  const updateItem = useCallback(
    async (itemId, updates, syncRequired = true) => {
      try {
        const newData = data.map(item =>
          item.id === itemId ? {...item, ...updates} : item,
        );

      const success = await storeCollection(newData, { syncRequired });

      if (success && syncRequired) {
          OfflineStorageManager.addToSyncQueue(
            `${collectionName}_${itemId}`,
            {id: itemId, ...updates},
            'update',
            'normal',
          );
        }

        return success;
      } catch (err) {
        setError(err);
        return false;
      }
    },
    [data, collectionName, storeCollection],
  );

  const removeItem = useCallback(
    async (itemId, syncRequired = true) => {
      try {
        const newData = data.filter(item => item.id !== itemId);
        const success = await storeCollection(newData, {syncRequired});

      if (success && syncRequired) {
          OfflineStorageManager.addToSyncQueue(
            `${collectionName}_${itemId}`,
            {id: itemId},
            'delete',
            'normal',
          );
        }

      return success;
      } catch (err) {
        setError(err);
        return false;
      }
    },
    [data, collectionName, storeCollection],
  );

  return {
    data,
    loading,
    error,
    metadata,
    storeCollection,
    addItem,
    updateItem,
    removeItem,
  };
};

/**
 * Hook for sync status and controls
 */
export const useSyncStatus = () => {
  const [status, setStatus] = useState({
    isOnline: true,
    syncQueueSize: 0,
    syncInProgress: false,
    cacheSize: 0,
  });
  const [cacheStats, setCacheStats] = useState(null);

  useEffect(() => {
    const updateStatus = () => {
      const currentStatus = OfflineStorageManager.getStatus();
      setStatus(currentStatus);
    };

    // Update status immediately
    updateStatus();

    // Set up interval to update status
    const interval = setInterval(updateStatus, 5000); // Update every 5 seconds

    return () => clearInterval(interval);
  }, []);

  const refreshCacheStats = useCallback(async () => {
    try {
      const stats = await OfflineStorageManager.getCacheStats();
      setCacheStats(stats);
      return stats;
    } catch (error) {
      logger.error('Error refreshing cache stats:', error);
      return null;
    }
  }, []);

  const manualSync = useCallback(async () => {
    return await OfflineStorageManager.manualSync();
  }, []);

  const clearCache = useCallback(async (options = {}) => {
    return await OfflineStorageManager.clearCache(options);
  }, []);

  return {
    status,
    cacheStats,
    refreshCacheStats,
    manualSync,
    clearCache,
  };
};

/**
 * Hook for offline assignments
 */
export const useOfflineAssignments = () => {
  return useOfflineCollection('assignments', {
    allPages: true,
    ttl: 24 * 60 * 60 * 1000, // 24 hours
  });
};

/**
 * Hook for offline users
 */
export const useOfflineUsers = () => {
  return useOfflineCollection('users', {
    allPages: true,
    ttl: 12 * 60 * 60 * 1000, // 12 hours
  });
};

/**
 * Hook for offline events
 */
export const useOfflineEvents = () => {
  return useOfflineCollection('events', {
    allPages: true,
    ttl: 6 * 60 * 60 * 1000, // 6 hours
  });
};

/**
 * Hook for offline payouts
 */
export const useOfflinePayouts = () => {
  return useOfflineCollection('payouts', {
    allPages: true,
    ttl: 24 * 60 * 60 * 1000, // 24 hours
  });
};

/**
 * Hook for offline claims
 */
export const useOfflineClaims = () => {
  return useOfflineCollection('claims', {
    allPages: true,
    ttl: 24 * 60 * 60 * 1000, // 24 hours
  });
};

/**
 * Hook for offline tickets
 */
export const useOfflineTickets = () => {
  return useOfflineCollection('tickets', {
    allPages: true,
    ttl: 12 * 60 * 60 * 1000, // 12 hours
  });
};
