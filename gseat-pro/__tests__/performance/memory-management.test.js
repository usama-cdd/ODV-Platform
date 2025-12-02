/**
 * @jest-environment jsdom
 * Memory management and leak detection tests
 */

import PerformanceOptimizationService from '../../services/PerformanceOptimizationService';
import OfflineStorageManager from '../../services/OfflineStorageManager';

// Mock memory tracking utilities
const mockMemoryTracker = {
  measurements: [],
  track: function (label) {
    const memory = process.memoryUsage();
    this.measurements.push({
      label,
      timestamp: Date.now(),
      heapUsed: memory.heapUsed,
      heapTotal: memory.heapTotal,
      external: memory.external,
      rss: memory.rss,
    });
  },

  getMemoryGrowth: function (fromLabel, toLabel) {
    const from = this.measurements.find(m => m.label === fromLabel);
    const to = this.measurements.find(m => m.label === toLabel);
    return to.heapUsed - from.heapUsed;
  },

  clear: function () {
    this.measurements = [];
  },
};

describe('Memory Management Performance', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockMemoryTracker.clear();
    if (global.gc) {
      global.gc();
    }
  });

  describe('Memory Leak Detection', () => {
    test('should not leak memory during Firebase operations', async () => {
      mockMemoryTracker.track('firebase-start');

      // Simulate multiple Firebase operations
      for (let i = 0; i < 100; i++) {
        const mockData = {id: `test${i}`, data: new Array(1000).fill('test')};
        await PerformanceOptimizationService.simulateFirebaseOperation(
          mockData,
        );

      // Force garbage collection
      if (global.gc) {
        global.gc();
      }

      mockMemoryTracker.track('firebase-end');

      const memoryGrowth = mockMemoryTracker.getMemoryGrowth(
        'firebase-start',
        'firebase-end'
      );

      // Memory growth should be minimal (less than 10MB)
      expect(memoryGrowth).toBeLessThan(10 * 1024 * 1024);
    });

    test('should properly cleanup component references', async () => {
      mockMemoryTracker.track('component-start');

      const components = [];

      // Create many components
      for (let i = 0; i < 50; i++) {
        const component = {
          id: `component${i}`,
          data: new Array(2000).fill(`data${i}`),
          listeners: new Set(),
          subscriptions: new Map(),
        };

        // Add listeners and subscriptions
        component.listeners.add(() => {});
        component.subscriptions.set('test', () => {});

        components.push(component);
      }

      // Cleanup components
      components.forEach(component => {
        component.listeners.clear();
        component.subscriptions.clear();
        component.data = null;
      });
      components.length = 0;

      if (global.gc) {
        global.gc();
      }

      mockMemoryTracker.track('component-end');

      const memoryGrowth = mockMemoryTracker.getMemoryGrowth(
        'component-start',
        'component-end',
      );
      expect(memoryGrowth).toBeLessThan(5 * 1024 * 1024);
    });

    test('should detect and prevent circular references', () => {
      const obj1 = {name: 'obj1'};
      const obj2 = {name: 'obj2'};

      // Create circular reference
      obj1.ref = obj2;
      obj2.ref = obj1;

      const hasCircularRef =
        PerformanceOptimizationService.detectCircularReferences(obj1);
      expect(hasCircularRef).toBe(true);

      // Test cleanup
      const cleaned =
        PerformanceOptimizationService.breakCircularReferences(obj1);
      expect(cleaned.ref).toBeUndefined();
    });
  });

  describe('Cache Memory Management', () => {
    test('should implement LRU cache with memory limits', async () => {
      const cache = PerformanceOptimizationService.createLRUCache({
        maxSize: 100,
        maxMemory: 1024 * 1024, // 1MB
      });

      mockMemoryTracker.track('cache-start');

      // Fill cache beyond memory limit
      for (let i = 0; i < 200; i++) {
        const largeData = new Array(10000).fill(`item${i}`);
        cache.set(`key${i}`, largeData);
      }

      mockMemoryTracker.track('cache-filled');

      const memoryGrowth = mockMemoryTracker.getMemoryGrowth(
        'cache-start',
        'cache-filled',

      // Should not exceed memory limit significantly
      expect(memoryGrowth).toBeLessThan(2 * 1024 * 1024); // Allow some overhead
      expect(cache.size()).toBeLessThanOrEqual(100);
    });

    test('should evict expired cache entries', async () => {
      const cache = PerformanceOptimizationService.createTimedCache({
        ttl: 100, // 100ms TTL
        cleanupInterval: 50,
      });

      mockMemoryTracker.track('timed-cache-start');

      // Add entries
      for (let i = 0; i < 50; i++) {
        cache.set(`key${i}`, new Array(1000).fill(`data${i}`));
      }

      // Wait for expiration
      await new Promise(resolve => setTimeout(resolve, 200));

      if (global.gc) {
        global.gc();
      }

      mockMemoryTracker.track('timed-cache-expired');

      const memoryGrowth = mockMemoryTracker.getMemoryGrowth(
        'timed-cache-start',
        'timed-cache-expired',

      // Memory should be freed after expiration
      expect(memoryGrowth).toBeLessThan(1024 * 1024); // Less than 1MB growth
      expect(cache.size()).toBe(0);
    });
  });

  describe('Image Memory Management', () => {
    test('should limit image cache memory usage', async () => {
      const imageCache = PerformanceOptimizationService.createImageCache({
        maxMemory: 50 * 1024 * 1024, // 50MB
        compressionQuality: 0.8,
      });

      mockMemoryTracker.track('image-cache-start');

      // Simulate loading many images
      for (let i = 0; i < 100; i++) {
        const imageData = {
          uri: `https://example.com/image${i}.jpg`,
          width: 1920,
          height: 1080,
          data: new ArrayBuffer(1920 * 1080 * 4), // RGBA
        };

        await imageCache.store(`image${i}`, imageData);
      }

      mockMemoryTracker.track('image-cache-filled');

      const memoryGrowth = mockMemoryTracker.getMemoryGrowth(
        'image-cache-start',
        'image-cache-filled',

      // Should respect memory limit
      expect(memoryGrowth).toBeLessThan(60 * 1024 * 1024); // Allow some overhead
    });

    test('should resize images to reduce memory usage', () => {
      const originalImage = {
        width: 4000,
        height: 3000,
        data: new ArrayBuffer(4000 * 3000 * 4),
      };

      const resizedImage = PerformanceOptimizationService.resizeImageForMemory(
        originalImage,
        {
          maxWidth: 1920,
          maxHeight: 1080,
          quality: 0.8,
        },

      expect(resizedImage.width).toBeLessThanOrEqual(1920);
      expect(resizedImage.height).toBeLessThanOrEqual(1080);
      expect(resizedImage.data.byteLength).toBeLessThan(
        originalImage.data.byteLength,
      );
    });
  });

  describe('AsyncStorage Memory Management', () => {
    test('should manage offline storage memory efficiently', async () => {
      mockMemoryTracker.track('storage-start');

      // Create large amount of offline data
      const largeDataSet = Array.from({length: 1000}, (_, i) => ({
        id: `item${i}`,
        data: new Array(1000).fill(`content${i}`),
        timestamp: Date.now(),
      }));

      await OfflineStorageManager.bulkStore(largeDataSet);

      mockMemoryTracker.track('storage-after-bulk');

      // Retrieve data in chunks
      const retrievedData = await OfflineStorageManager.retrieveInChunks(100);

      mockMemoryTracker.track('storage-after-retrieval');

      const storageGrowth = mockMemoryTracker.getMemoryGrowth(
        'storage-start',
        'storage-after-retrieval',

      // Should not keep all data in memory simultaneously
      expect(storageGrowth).toBeLessThan(20 * 1024 * 1024); // Less than 20MB
      expect(retrievedData.length).toBe(1000);
    });

    test('should compress data before storage', async () => {
      const testData = {
        largeArray: new Array(10000).fill('repeated data string'),
        metadata: {type: 'test', timestamp: Date.now()},
      };

      const originalSize = JSON.stringify(testData).length;
      const compressedData = await OfflineStorageManager.compressData(testData);
      const compressedSize = compressedData.length;

      // Compression should reduce size significantly
      expect(compressedSize).toBeLessThan(originalSize * 0.5);

      // Should be able to decompress correctly
      const decompressedData = await OfflineStorageManager.decompressData(
        compressedData,
      );
      expect(decompressedData).toEqual(testData);
    });
  });

  describe('Event Listener Memory Management', () => {
    test('should properly cleanup event listeners', () => {
      const eventEmitter = {
        listeners: new Map(),
        addEventListener: function (event, callback) {
          if (!this.listeners.has(event)) {
            this.listeners.set(event, new Set());
          }
          this.listeners.get(event).add(callback);
        },
        removeEventListener: function (event, callback) {
          if (this.listeners.has(event)) {
            this.listeners.get(event).delete(callback);
          }
        },
        removeAllListeners: function () {
          this.listeners.clear();
        },
      };

      mockMemoryTracker.track('listeners-start');

      // Add many listeners
      const callbacks = [];
      for (let i = 0; i < 1000; i++) {
        const callback = () => {
          /* do something */
        };
        callbacks.push(callback);
        eventEmitter.addEventListener('test', callback);
      }

      mockMemoryTracker.track('listeners-added');

      // Remove listeners
      callbacks.forEach(callback => {
        eventEmitter.removeEventListener('test', callback);
      });

      if (global.gc) {
        global.gc();
      }

      mockMemoryTracker.track('listeners-removed');

      const memoryGrowth = mockMemoryTracker.getMemoryGrowth(
        'listeners-start',
        'listeners-removed',

      // Memory should be freed after removing listeners
      expect(memoryGrowth).toBeLessThan(1024 * 1024); // Less than 1MB
      expect(eventEmitter.listeners.get('test')?.size || 0).toBe(0);
    });
  });

  describe('Real-time Data Stream Memory Management', () => {
    test('should limit real-time data buffer size', async () => {
      const dataStream = PerformanceOptimizationService.createRealTimeStream({
        bufferSize: 1000,
        maxAge: 60000, // 1 minute
      });

      mockMemoryTracker.track('stream-start');

      // Push data beyond buffer size
      for (let i = 0; i < 2000; i++) {
        dataStream.push({
          id: i,
          data: new Array(100).fill(`data${i}`),
          timestamp: Date.now(),
        });
      }

      mockMemoryTracker.track('stream-filled');

      const memoryGrowth = mockMemoryTracker.getMemoryGrowth(
        'stream-start',
        'stream-filled',

      // Should maintain buffer size limit
      expect(dataStream.getBufferSize()).toBeLessThanOrEqual(1000);
      expect(memoryGrowth).toBeLessThan(10 * 1024 * 1024); // Less than 10MB
    });

    test('should cleanup expired real-time data', async () => {
      const dataStream = PerformanceOptimizationService.createRealTimeStream({
        bufferSize: 500,
        maxAge: 100, // 100ms
        cleanupInterval: 50,
      });

      // Add data
      for (let i = 0; i < 100; i++) {
        dataStream.push({
          id: i,
          data: `data${i}`,
          timestamp: Date.now(),
        });
      }

      const initialSize = dataStream.getBufferSize();

      // Wait for expiration
      await new Promise(resolve => setTimeout(resolve, 200));

      const finalSize = dataStream.getBufferSize();

      // Expired data should be cleaned up
      expect(finalSize).toBeLessThan(initialSize);
    });
  });

  describe('Memory Monitoring and Alerts', () => {
    test('should detect memory pressure', () => {
      const memoryMonitor = PerformanceOptimizationService.createMemoryMonitor({
        warningThreshold: 100 * 1024 * 1024, // 100MB
        criticalThreshold: 200 * 1024 * 1024, // 200MB
        checkInterval: 1000,
      });

      const mockHighMemory = {
        heapUsed: 150 * 1024 * 1024,
        heapTotal: 200 * 1024 * 1024,
        rss: 180 * 1024 * 1024,
      };

      const pressureLevel = memoryMonitor.checkMemoryPressure(mockHighMemory);

      expect(pressureLevel).toBe('warning');
      expect(memoryMonitor.shouldTriggerCleanup()).toBe(true);
    });

    test('should trigger automatic cleanup on memory pressure', async () => {
      const memoryManager = PerformanceOptimizationService.createMemoryManager({
        autoCleanup: true,
        cleanupThreshold: 0.8, // 80% of heap limit
      });

      const cleanupSpy = jest.spyOn(memoryManager, 'performCleanup');

      // Simulate memory pressure
      memoryManager.simulateMemoryPressure({
        heapUsed: 160 * 1024 * 1024,
        heapTotal: 200 * 1024 * 1024,
      });

      await new Promise(resolve => setTimeout(resolve, 100)); // Allow cleanup to trigger

      expect(cleanupSpy).toHaveBeenCalled();
    });
  });
});
