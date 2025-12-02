import NetInfo from '@react-native-community/netinfo';
import firestore from '@services/firebase/firestoreAdapter';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';

interface SyncableData {
  id: string;
  type: 'ticket' | 'payment' | 'vehicle' | 'user_profile' | 'settings';
  data: any;
  localTimestamp: number;
  serverTimestamp?: number;
  status: 'pending' | 'syncing' | 'synced' | 'failed' | 'conflict';
  retryCount: number;
  lastSyncAttempt?: number;
  conflictData?: any;
}

interface SyncStatus {
  isOnline: boolean;
  lastSync: number;
  pendingItems: number;
  failedItems: number;
  conflictItems: number;
  syncInProgress: boolean;
  nextSyncScheduled?: number;
}

interface SyncConfiguration {
  enabled: boolean;
  autoSyncInterval: number; // milliseconds
  maxRetryAttempts: number;
  retryDelay: number; // milliseconds
  batchSize: number;
  conflictResolution: 'server_wins' | 'client_wins' | 'manual';
  collections: {
    tickets: boolean;
    payments: boolean;
    vehicles: boolean;
    userProfiles: boolean;
    settings: boolean;
  };
}

type ConflictResolver = (localData: any, serverData: any) => 'local' | 'server' | 'merge' | any;

export class SyncCoordinator {
  private static instance: SyncCoordinator;
  private syncQueue: SyncableData[] = [];
  private isOnline = false;
  private isSyncing = false;
  private syncTimer: NodeJS.Timeout | null = null;
  private config: SyncConfiguration;
  private listeners: Array<(status: SyncStatus) => void> = [];
  private conflictResolvers: Map<string, ConflictResolver> = new Map();

  private readonly STORAGE_KEY = '@GSeatPro:SyncQueue';
  private readonly CONFIG_KEY = '@GSeatPro:SyncConfig';
  private readonly STATUS_KEY = '@GSeatPro:SyncStatus';

  private constructor() {
    this.config = this.getDefaultConfig();
    this.initializeSync();
  }

  static getInstance(): SyncCoordinator {
    if (!SyncCoordinator.instance) {
      SyncCoordinator.instance = new SyncCoordinator();
    }
    return SyncCoordinator.instance;
  }

  private getDefaultConfig(): SyncConfiguration {
    return {
      enabled: true,
      autoSyncInterval: 30000, // 30 seconds
      maxRetryAttempts: 3,
      retryDelay: 5000, // 5 seconds
      batchSize: 10,
      conflictResolution: 'server_wins',
      collections: {
        tickets: true,
        payments: true,
        vehicles: true,
        userProfiles: true,
        settings: true,
      },
    };
  }

  /**
   * Initialize sync coordinator
   */
  private async initializeSync(): Promise<void> {
    try {
      // Load configuration and sync queue
      await this.loadConfig();
      await this.loadSyncQueue();

      // Setup network monitoring
      this.setupNetworkMonitoring();

      // Start automatic sync if enabled
      if (this.config.enabled) {
        this.startAutoSync();
      }

      console.log('SyncCoordinator initialized successfully');
    } catch (error) {
      console.error('Failed to initialize SyncCoordinator:', error);
    }
  }

  /**
   * Setup network monitoring
   */
  private setupNetworkMonitoring(): void {
    NetInfo.addEventListener(state => {
      const wasOffline = !this.isOnline;
      this.isOnline = state.isConnected ?? false;
      
      console.log(`Network status: ${this.isOnline ? 'online' : 'offline'}`);
      
      // If we just came online, trigger immediate sync
      if (wasOffline && this.isOnline && this.syncQueue.length > 0) {
        this.performSync();
      }
      
      this.notifyStatusChange();
    });

    // Get initial network state
    NetInfo.fetch().then(state => {
      this.isOnline = state.isConnected ?? false;
    });
  }

  /**
   * Start automatic sync timer
   */
  private startAutoSync(): void {
    if (this.syncTimer) {
      clearInterval(this.syncTimer);
    }

    this.syncTimer = setInterval(() => {
      if (this.isOnline && !this.isSyncing && this.syncQueue.length > 0) {
        this.performSync();
      }
    }, this.config.autoSyncInterval);
  }

  /**
   * Add item to sync queue
   */
  async queueSync(
    id: string,
    type: SyncableData['type'],
    data: any,
    priority: 'low' | 'normal' | 'high' = 'normal'
  ): Promise<void> {
    try {
      // Remove existing item with same ID
      this.syncQueue = this.syncQueue.filter(item => item.id !== id);
      
      const syncItem: SyncableData = {
        id,
        type,
        data,
        localTimestamp: Date.now(),
        status: 'pending',
        retryCount: 0,
      };

      // Insert based on priority
      if (priority === 'high') {
        this.syncQueue.unshift(syncItem);
      } else {
        this.syncQueue.push(syncItem);
      }

      await this.saveSyncQueue();
      this.notifyStatusChange();

      // Trigger immediate sync if online and not already syncing
      if (this.isOnline && !this.isSyncing && priority === 'high') {
        this.performSync();
      }
    } catch (error) {
      console.error('Failed to queue sync item:', error);
    }
  }

  /**
   * Sync single ticket (convenience method)
   */
  async syncTicket(ticketData: any): Promise<void> {
    await this.queueSync(ticketData.id, 'ticket', ticketData, 'high');
  }

  /**
   * Sync single payment (convenience method)
   */
  async syncPayment(paymentData: any): Promise<void> {
    await this.queueSync(paymentData.id, 'payment', paymentData, 'high');
  }

  /**
   * Sync single vehicle (convenience method)
   */
  async syncVehicle(vehicleData: any): Promise<void> {
    await this.queueSync(vehicleData.id, 'vehicle', vehicleData, 'normal');
  }

  /**
   * Perform sync operation
   */
  async performSync(): Promise<void> {
    if (!this.isOnline || this.isSyncing || this.syncQueue.length === 0) {
      return;
    }

    this.isSyncing = true;
    console.log(`Starting sync: ${this.syncQueue.length} items in queue`);

    try {
      // Process items in batches
      const batchSize = this.config.batchSize;
      let processedCount = 0;
      let successCount = 0;
      let failureCount = 0;

      while (this.syncQueue.length > 0 && processedCount < batchSize) {
        const item = this.syncQueue.shift()!;
        
        try {
          item.status = 'syncing';
          item.lastSyncAttempt = Date.now();
          
          const success = await this.syncSingleItem(item);
          
          if (success) {
            successCount++;
            // Don't put back in queue - it's synced
          } else {
            item.status = 'failed';
            item.retryCount++;
            
            // Retry if under max attempts
            if (item.retryCount < this.config.maxRetryAttempts) {
              // Put back at end of queue for retry
              this.syncQueue.push(item);
            }
            
            failureCount++;
          }
        } catch (error) {
          console.error(`Sync error for item ${item.id}:`, error);
          item.status = 'failed';
          item.retryCount++;
          
          if (item.retryCount < this.config.maxRetryAttempts) {
            this.syncQueue.push(item);
          }
          
          failureCount++;
        }
        
        processedCount++;
      }

      console.log(`Sync completed: ${successCount} success, ${failureCount} failed`);
      
      // Save updated queue
      await this.saveSyncQueue();
      
      // Update last sync time
      await this.updateLastSyncTime();
      
    } catch (error) {
      console.error('Sync operation failed:', error);
    } finally {
      this.isSyncing = false;
      this.notifyStatusChange();
    }
  }

  /**
   * Sync single item to Firestore
   */
  private async syncSingleItem(item: SyncableData): Promise<boolean> {
    try {
      if (!this.config.collections[item.type as keyof typeof this.config.collections]) {
        console.log(`Sync disabled for type: ${item.type}`);
        return true; // Skip but don't retry
      }

      const collectionName = this.getCollectionName(item.type);
      const docRef = firestore.collection(collectionName).doc(item.id);
      
      // Check for existing document
      const existingDoc = await docRef.get();
      
      if (existingDoc.exists) {
        const serverData = existingDoc.data;
        const serverTimestamp = serverData?.updatedAt?.toMillis() || 0;
        
        // Check for conflicts
        if (item.serverTimestamp && serverTimestamp > item.serverTimestamp) {
          const resolution = await this.resolveConflict(item, serverData);
          
          if (resolution === 'skip') {
            return true; // Skip this item
          } else if (resolution === 'server') {
            // Update local data with server data
            await this.updateLocalData(item, serverData);
            return true;
          }
          // Continue with local data if resolution is 'local' or merged data
        }
      }

      // Prepare data for sync
      const syncData = {
        ...item.data,
        updatedAt: new Date().toISOString(),
        syncedAt: new Date().toISOString(),
        platform: Platform.OS,
        appVersion: '1.0.0', // You might want to get this dynamically
      };

      // Upload to Firestore
      await docRef.set(syncData, { merge: true });
      
      // Mark as synced
      item.status = 'synced';
      item.serverTimestamp = Date.now();
      
      console.log(`Successfully synced ${item.type}: ${item.id}`);
      return true;
      
    } catch (error) {
      console.error(`Failed to sync item ${item.id}:`, error);
      return false;
    }
  }

  /**
   * Resolve sync conflicts
   */
  private async resolveConflict(item: SyncableData, serverData: any): Promise<'local' | 'server' | 'skip' | any> {
    try {
      // Check for custom conflict resolver
      const resolver = this.conflictResolvers.get(item.type);
      if (resolver) {
        const result = resolver(item.data, serverData);
        if (typeof result === 'string') {
          return result;
        } else {
          // Merged data
          item.data = result;
          return 'local';
        }
      }

      // Default conflict resolution
      switch (this.config.conflictResolution) {
        case 'server_wins':
          return 'server';
        case 'client_wins':
          return 'local';
        case 'manual':
          // Store conflict for manual resolution
          item.status = 'conflict';
          item.conflictData = serverData;
          return 'skip';
        default:
          return 'server';
      }
    } catch (error) {
      console.error('Conflict resolution error:', error);
      return 'server'; // Default to server data on error
    }
  }

  /**
   * Update local data with server data
   */
  private async updateLocalData(item: SyncableData, serverData: any): Promise<void> {
    try {
      // This would update your local storage with server data
      // Implementation depends on your local storage structure
      console.log(`Updating local data for ${item.type}: ${item.id}`);
      
      // Example: Update AsyncStorage
      const storageKey = `@GSeatPro:${item.type}s`;
      const stored = await AsyncStorage.getItem(storageKey);
      let items = stored ? JSON.parse(stored) : [];
      
      const index = items.findIndex((i: any) => i.id === item.id);
      if (index >= 0) {
        items[index] = { ...serverData, id: item.id };
      } else {
        items.push({ ...serverData, id: item.id });
      }
      
      await AsyncStorage.setItem(storageKey, JSON.stringify(items));
    } catch (error) {
      console.error('Failed to update local data:', error);
    }
  }

  /**
   * Get Firestore collection name for sync type
   */
  private getCollectionName(type: SyncableData['type']): string {
    switch (type) {
      case 'ticket':
        return 'tickets';
      case 'payment':
        return 'payments';
      case 'vehicle':
        return 'vehicles';
      case 'user_profile':
        return 'users';
      case 'settings':
        return 'userSettings';
      default:
        return 'syncData';
    }
  }

  /**
   * Force sync all pending items
   */
  async forceSyncAll(): Promise<{ success: number; failed: number }> {
    if (!this.isOnline) {
      throw new Error('Cannot force sync while offline');
    }

    const totalItems = this.syncQueue.length;
    await this.performSync();
    
    const remainingItems = this.syncQueue.length;
    const success = totalItems - remainingItems;
    const failed = remainingItems;

    return { success, failed };
  }

  /**
   * Clear all failed items from sync queue
   */
  async clearFailedItems(): Promise<void> {
    this.syncQueue = this.syncQueue.filter(item => item.status !== 'failed');
    await this.saveSyncQueue();
    this.notifyStatusChange();
  }

  /**
   * Get current sync status
   */
  getSyncStatus(): SyncStatus {
    const pendingItems = this.syncQueue.filter(item => item.status === 'pending').length;
    const failedItems = this.syncQueue.filter(item => item.status === 'failed').length;
    const conflictItems = this.syncQueue.filter(item => item.status === 'conflict').length;

    return {
      isOnline: this.isOnline,
      lastSync: 0, // This would come from stored status
      pendingItems,
      failedItems,
      conflictItems,
      syncInProgress: this.isSyncing,
    };
  }

  /**
   * Update sync configuration
   */
  async updateConfig(newConfig: Partial<SyncConfiguration>): Promise<void> {
    this.config = { ...this.config, ...newConfig };
    await AsyncStorage.setItem(this.CONFIG_KEY, JSON.stringify(this.config));

    // Restart auto sync with new interval if changed
    if (newConfig.autoSyncInterval || newConfig.enabled !== undefined) {
      if (this.config.enabled) {
        this.startAutoSync();
      } else if (this.syncTimer) {
        clearInterval(this.syncTimer);
        this.syncTimer = null;
      }
    }
  }

  /**
   * Get current configuration
   */
  getConfig(): SyncConfiguration {
    return { ...this.config };
  }

  /**
   * Register conflict resolver for specific data type
   */
  registerConflictResolver(type: string, resolver: ConflictResolver): void {
    this.conflictResolvers.set(type, resolver);
  }

  /**
   * Add sync status listener
   */
  addStatusListener(listener: (status: SyncStatus) => void): void {
    this.listeners.push(listener);
  }

  /**
   * Remove sync status listener
   */
  removeStatusListener(listener: (status: SyncStatus) => void): void {
    this.listeners = this.listeners.filter(l => l !== listener);
  }

  /**
   * Get items with conflicts for manual resolution
   */
  getConflictItems(): SyncableData[] {
    return this.syncQueue.filter(item => item.status === 'conflict');
  }

  /**
   * Resolve conflict manually
   */
  async resolveConflictManually(
    itemId: string,
    resolution: 'local' | 'server' | any
  ): Promise<void> {
    const item = this.syncQueue.find(i => i.id === itemId && i.status === 'conflict');
    if (!item) return;

    if (resolution === 'server' && item.conflictData) {
      await this.updateLocalData(item, item.conflictData);
      // Remove from queue as it's resolved
      this.syncQueue = this.syncQueue.filter(i => i.id !== itemId);
    } else if (resolution === 'local') {
      // Keep local data, mark for sync
      item.status = 'pending';
      delete item.conflictData;
    } else if (typeof resolution === 'object') {
      // Merged data
      item.data = resolution;
      item.status = 'pending';
      delete item.conflictData;
    }

    await this.saveSyncQueue();
    this.notifyStatusChange();

    // Trigger sync if online
    if (this.isOnline && resolution !== 'server') {
      this.performSync();
    }
  }

  // Private helper methods

  private async loadConfig(): Promise<void> {
    try {
      const stored = await AsyncStorage.getItem(this.CONFIG_KEY);
      if (stored) {
        this.config = { ...this.config, ...JSON.parse(stored) };
      }
    } catch (error) {
      console.error('Failed to load sync config:', error);
    }
  }

  private async loadSyncQueue(): Promise<void> {
    try {
      const stored = await AsyncStorage.getItem(this.STORAGE_KEY);
      if (stored) {
        this.syncQueue = JSON.parse(stored);
      }
    } catch (error) {
      console.error('Failed to load sync queue:', error);
      this.syncQueue = [];
    }
  }

  private async saveSyncQueue(): Promise<void> {
    try {
      await AsyncStorage.setItem(this.STORAGE_KEY, JSON.stringify(this.syncQueue));
    } catch (error) {
      console.error('Failed to save sync queue:', error);
    }
  }

  private async updateLastSyncTime(): Promise<void> {
    try {
      const status = { lastSync: Date.now() };
      await AsyncStorage.setItem(this.STATUS_KEY, JSON.stringify(status));
    } catch (error) {
      console.error('Failed to update last sync time:', error);
    }
  }

  private notifyStatusChange(): void {
    const status = this.getSyncStatus();
    this.listeners.forEach(listener => {
      try {
        listener(status);
      } catch (error) {
        console.error('Sync status listener error:', error);
      }
    });
  }

  /**
   * Cleanup on destroy
   */
  destroy(): void {
    if (this.syncTimer) {
      clearInterval(this.syncTimer);
    }
    this.listeners = [];
  }
}

export default SyncCoordinator;