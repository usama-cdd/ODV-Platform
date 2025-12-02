/**
 * @jest-environment jsdom
 * Integration tests for Firebase sync and offline capabilities
 */

import FirebaseService from '../../services/FirebaseService';
import OfflineStorageManager from '../../services/OfflineStorageManager';
import {AuthService as UnifiedAuthService} from '../../../bricksOS/auth/mobile';
import AsyncStorage from '@react-native-async-storage/async-storage';

// Mock NetInfo for offline testing
jest.mock('@react-native-community/netinfo', () => ({
  fetch: jest.fn(() => Promise.resolve({isConnected: true})),
  addEventListener: jest.fn(callback => {
    // Simulate network status changes
    setTimeout(() => callback({isConnected: false}), 100);
    setTimeout(() => callback({isConnected: true}), 200);
    return jest.fn(); // unsubscribe
  }),
}));

// Mock AsyncStorage for offline storage
jest.mock('@react-native-async-storage/async-storage', () => ({
  setItem: jest.fn(() => Promise.resolve()),
  getItem: jest.fn(() => Promise.resolve(null)),
  removeItem: jest.fn(() => Promise.resolve()),
  multiSet: jest.fn(() => Promise.resolve()),
  multiGet: jest.fn(() => Promise.resolve([])),
  multiRemove: jest.fn(() => Promise.resolve()),
  clear: jest.fn(() => Promise.resolve()),
  getAllKeys: jest.fn(() => Promise.resolve([])),
}));

describe('Firebase Sync Integration', () => {
  beforeEach(async () => {
    jest.clearAllMocks();
    await AsyncStorage.clear();
  });

  describe('Online-Offline Data Sync', () => {
    test('should sync data when coming back online', async () => {
      // Mock offline data
      const offlineTicket = {
        id: 'offline-ticket-1',
        customerId: 'customer123',
        licensePlate: 'ABC123',
        status: 'active',
        createdOffline: true,
        timestamp: Date.now(),
      };

      // Store offline data
      AsyncStorage.getItem.mockResolvedValueOnce(
        JSON.stringify([offlineTicket]),
      );

      // Simulate coming back online
      const NetInfo = require('@react-native-community/netinfo');
      NetInfo.fetch.mockResolvedValueOnce({isConnected: true});

      // Test sync process
      const syncResult = await OfflineStorageManager.syncOfflineData();

      expect(syncResult).toBeDefined();
      expect(syncResult.synced).toBe(true);
      expect(syncResult.itemsProcessed).toBeGreaterThan(0);
    });

    test('should handle sync conflicts gracefully', async () => {
      // Mock conflicting data (same ID, different timestamps)
      const localData = {
        id: 'ticket123',
        status: 'completed',
        lastModified: Date.now() - 1000,
      };

      const serverData = {
        id: 'ticket123',
        status: 'in_progress',
        lastModified: Date.now(),
      };

      AsyncStorage.getItem.mockResolvedValueOnce(JSON.stringify([localData]));

      // Mock server returning newer data
      const mockFirestore =
        require('@react-native-firebase/firestore').default();
      mockFirestore
        .collection()
        .doc()
        .get.mockResolvedValueOnce({
          exists: true,
          data: () => serverData,
          id: 'ticket123',
        });

      const result = await OfflineStorageManager.resolveConflicts([localData]);

      // Should prefer server data (newer timestamp)
      expect(result[0].status).toBe('in_progress');
    });

    test('should queue operations when offline', async () => {
      // Simulate offline state
      const NetInfo = require('@react-native-community/netinfo');
      NetInfo.fetch.mockResolvedValueOnce({isConnected: false});

      const ticketData = {
        customerId: 'customer123',
        licensePlate: 'XYZ789',
        location: 'Garage B',
      };

      // Attempt to create ticket while offline
      const result = await FirebaseService.createTicket(ticketData);

      // Should queue for later sync
      expect(result.queuedForSync).toBe(true);
      expect(AsyncStorage.setItem).toHaveBeenCalled();
    });

    test('should maintain data consistency during partial sync failures', async () => {
      const offlineData = [
        {id: 'item1', type: 'ticket', data: {status: 'active'}},
        {id: 'item2', type: 'ticket', data: {status: 'completed'}},
        {id: 'item3', type: 'customer', data: {name: 'John Doe'}},
      ];

      AsyncStorage.getItem.mockResolvedValueOnce(JSON.stringify(offlineData));

      // Mock partial failure (first item fails, others succeed)
      const mockFirestore =
        require('@react-native-firebase/firestore').default();
      let callCount = 0;
      mockFirestore.collection().add.mockImplementation(() => {
        callCount++;
        if (callCount === 1) {
          return Promise.reject(new Error('Network error'));
        }
        return Promise.resolve({id: `synced-${callCount}`});
      });

      const result = await OfflineStorageManager.syncOfflineData();

      expect(result.failed).toHaveLength(1);
      expect(result.succeeded).toHaveLength(2);

      // Failed items should remain in offline storage
      expect(AsyncStorage.setItem).toHaveBeenCalledWith(
        expect.any(String),
        expect.stringContaining('item1'),
      );
    });
  });

  describe('Real-time Data Synchronization', () => {
    test('should handle real-time updates while offline', async () => {
      // Simulate starting offline
      const NetInfo = require('@react-native-community/netinfo');
      NetInfo.fetch.mockResolvedValueOnce({isConnected: false});

      // Set up offline listener
      const mockCallback = jest.fn();
      const unsubscribe = FirebaseService.listenForTickets(
        'assignment123',
        mockCallback,
      );

      // Simulate coming back online with pending updates
      NetInfo.fetch.mockResolvedValueOnce({isConnected: true});

      // Mock Firestore snapshot with updates
      const mockFirestore =
        require('@react-native-firebase/firestore').default();
      const mockSnapshot = {
        docs: [
          {
            id: 'ticket123',
            data: () => ({
              status: 'updated_while_offline',
              lastModified: Date.now(),
            }),
          },
        ],
      };

      // Trigger the snapshot callback
      const onSnapshotCall = mockFirestore.collection().where().onSnapshot.mock
        .calls[0];
      if (onSnapshotCall) {
        const [successCallback] = onSnapshotCall;
        successCallback(mockSnapshot);
      }

      expect(mockCallback).toHaveBeenCalledWith(
        expect.arrayContaining([
          expect.objectContaining({
            id: 'ticket123',
            status: 'updated_while_offline',
          }),
        ]),
      );

      unsubscribe();
    });

    test('should merge real-time updates with local changes', async () => {
      // Local changes while offline
      const localChanges = {
        ticket123: {status: 'in_progress', notes: 'Local update'},
      };

      // Server updates received when coming online
      const serverUpdates = {
        ticket123: {status: 'completed', completedAt: Date.now()},
      };

      AsyncStorage.getItem.mockResolvedValueOnce(JSON.stringify(localChanges));

      const mergedData = await OfflineStorageManager.mergeUpdates(
        localChanges,
        serverUpdates,
      );

      // Should combine both updates intelligently
      expect(mergedData.ticket123).toEqual(
        expect.objectContaining({
          status: 'completed', // Server wins for status
          notes: 'Local update', // Local addition preserved
          completedAt: expect.any(Number),
        }),
      );
    });

    test('should handle authentication state changes during sync', async () => {
      // Start sync process
      const syncPromise = OfflineStorageManager.syncOfflineData();

      // Simulate auth state change during sync
      const mockAuth = require('@react-native-firebase/auth').default();
      mockAuth.currentUser = null; // User signed out

      const result = await syncPromise;

      // Should handle gracefully and pause sync
      expect(result.paused).toBe(true);
      expect(result.reason).toBe('Authentication lost');
    });
  });

  describe('Data Integrity and Validation', () => {
    test('should validate data integrity after sync', async () => {
      const testData = {
        tickets: [
          {id: 'ticket1', customerId: 'customer1', licensePlate: 'ABC123'},
          {id: 'ticket2', customerId: 'customer2', licensePlate: 'XYZ789'},
        ],
        customers: [
          {id: 'customer1', firstName: 'John', lastName: 'Doe'},
          {id: 'customer2', firstName: 'Jane', lastName: 'Smith'},
        ],
      };

      AsyncStorage.getItem.mockResolvedValueOnce(JSON.stringify(testData));

      const validationResult =
        await OfflineStorageManager.validateDataIntegrity();

      expect(validationResult.isValid).toBe(true);
      expect(validationResult.missingReferences).toHaveLength(0);
      expect(validationResult.orphanedRecords).toHaveLength(0);
    });

    test('should detect and report data corruption', async () => {
      const corruptData = {
        tickets: [
          {id: 'ticket1', customerId: 'nonexistent', licensePlate: 'ABC123'},
        ],
        customers: [],
      };

      AsyncStorage.getItem.mockResolvedValueOnce(JSON.stringify(corruptData));

      const validationResult =
        await OfflineStorageManager.validateDataIntegrity();

      expect(validationResult.isValid).toBe(false);
      expect(validationResult.missingReferences).toContain('nonexistent');
    });

    test('should recover from partial data corruption', async () => {
      const partiallyCorruptData = {
        tickets: [
          {id: 'ticket1', customerId: 'customer1', licensePlate: 'ABC123'},
          {
            /* corrupted record */
          },
          {id: 'ticket3', customerId: 'customer2', licensePlate: 'XYZ789'},
        ],
      };

      AsyncStorage.getItem.mockResolvedValueOnce(
        JSON.stringify(partiallyCorruptData),
      );

      const recoveryResult = await OfflineStorageManager.recoverCorruptedData();

      expect(recoveryResult.recovered).toBe(2); // 2 valid records
      expect(recoveryResult.discarded).toBe(1); // 1 corrupted record
    });
  });

  describe('Performance and Memory Management', () => {
    test('should handle large datasets efficiently', async () => {
      // Generate large dataset
      const largeDataset = Array.from({length: 1000}, (_, i) => ({
        id: `item${i}`,
        type: 'ticket',
        data: {status: 'active', createdAt: Date.now() - i * 1000},
      }));

      AsyncStorage.getItem.mockResolvedValueOnce(JSON.stringify(largeDataset));

      const startTime = Date.now();
      const result = await OfflineStorageManager.syncOfflineData();
      const duration = Date.now() - startTime;

      expect(result.itemsProcessed).toBe(1000);
      expect(duration).toBeLessThan(5000); // Should complete within 5 seconds
    });

    test('should manage memory usage during sync', async () => {
      const memoryBefore = process.memoryUsage();

      // Process large amount of data
      const largeDataset = Array.from({length: 5000}, (_, i) => ({
        id: `item${i}`,
        data: `large_data_string_${'x'.repeat(1000)}`,
      }));

      AsyncStorage.getItem.mockResolvedValueOnce(JSON.stringify(largeDataset));
      await OfflineStorageManager.syncOfflineData();

      const memoryAfter = process.memoryUsage();
      const memoryIncrease = memoryAfter.heapUsed - memoryBefore.heapUsed;

      // Memory increase should be reasonable
      expect(memoryIncrease).toBeLessThan(100 * 1024 * 1024); // Less than 100MB
    });

    test('should implement proper cache management', async () => {
      // Fill cache to near capacity
      const cacheData = Array.from({length: 100}, (_, i) => ({
        id: `cache${i}`,
        data: 'x'.repeat(1024), // 1KB each
        timestamp: Date.now() - i * 1000,
      }));

      for (const item of cacheData) {
        await OfflineStorageManager.cacheItem(item.id, item.data);
      }

      // Add one more item that should trigger cleanup
      await OfflineStorageManager.cacheItem('overflow', 'overflow_data');

      const cacheStats = await OfflineStorageManager.getCacheStats();

      expect(cacheStats.itemCount).toBeLessThanOrEqual(100);
      expect(cacheStats.totalSize).toBeLessThan(
        OfflineStorageManager.maxCacheSize,
      );
    });
  });

  describe('Error Recovery and Resilience', () => {
    test('should retry failed sync operations', async () => {
      let attemptCount = 0;
      const mockFirestore =
        require('@react-native-firebase/firestore').default();

      mockFirestore.collection().add.mockImplementation(() => {
        attemptCount++;
        if (attemptCount < 3) {
          return Promise.reject(new Error('Temporary failure'));
        }
        return Promise.resolve({id: 'success-after-retry'});
      });

      const testData = [{id: 'test', type: 'ticket', data: {status: 'active'}}];
      AsyncStorage.getItem.mockResolvedValueOnce(JSON.stringify(testData));

      const result = await OfflineStorageManager.syncOfflineData();

      expect(attemptCount).toBe(3);
      expect(result.succeeded).toHaveLength(1);
      expect(result.retryAttempts).toBeGreaterThan(0);
    });

    test('should handle network interruptions gracefully', async () => {
      const NetInfo = require('@react-native-community/netinfo');
      let isOnline = true;

      NetInfo.fetch.mockImplementation(() =>
        Promise.resolve({isConnected: isOnline}),
      );

      // Start sync
      const syncPromise = OfflineStorageManager.syncOfflineData();

      // Simulate network interruption
      setTimeout(() => {
        isOnline = false;
      }, 50);
      setTimeout(() => {
        isOnline = true;
      }, 150);

      const result = await syncPromise;

      expect(result.networkInterruptions).toBeGreaterThan(0);
      expect(result.completed).toBe(true);
    });

    test('should preserve critical data during app crashes', async () => {
      const criticalData = {
        activeTickets: [
          {id: 'ticket1', status: 'in_progress', customerId: 'customer1'},
        ],
        userSession: {
          userId: 'user123',
          currentAssignment: 'assignment456',
        },
      };

      // Simulate app crash during save operation
      let saveFailed = true;
      AsyncStorage.setItem.mockImplementation((key, value) => {
        if (saveFailed && key.includes('critical')) {
          saveFailed = false; // Fail only once
          return Promise.reject(new Error('Storage full'));
        }
        return Promise.resolve();
      });

      const result = await OfflineStorageManager.saveCriticalData(criticalData);

      // Should have retry mechanism for critical data
      expect(result.saved).toBe(true);
      expect(result.retryCount).toBeGreaterThan(0);
    });
  });
});
