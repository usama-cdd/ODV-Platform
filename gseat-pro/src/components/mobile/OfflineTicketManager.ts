import AsyncStorage from '@react-native-async-storage/async-storage';
import NetInfo from '@react-native-community/netinfo';
import {Platform} from 'react-native';

interface TicketData {
  id: string;
  lotId: string;
  vehicleInfo: {
    make: string;
    model: string;
    color: string;
    licensePlate: string;
  };
  timestamp: number;
  location: {
    latitude: number;
    longitude: number;
  };
  valetId: string;
  status: 'scanned' | 'validated' | 'processed' | 'synced' | 'failed';
  syncAttempts?: number;
  lastSyncAttempt?: number;
  localId?: string;
  serverTimestamp?: number;
}

interface SyncQueueItem {
  action: 'create' | 'update' | 'delete';
  data: TicketData;
  timestamp: number;
  retryCount: number;
}

interface OfflineStorage {
  tickets: {[key: string]: TicketData};
  syncQueue: SyncQueueItem[];
  metadata: {
    lastSync: number;
    totalTickets: number;
    pendingSync: number;
  };
}

export class OfflineTicketManager {
  private static readonly STORAGE_KEY = '@GSeatPro:OfflineTickets';
  private static readonly SYNC_QUEUE_KEY = '@GSeatPro:SyncQueue';
  private static readonly MAX_RETRY_ATTEMPTS = 3;
  private static readonly SYNC_RETRY_DELAY = 30000; // 30 seconds

  private syncTimer: NodeJS.Timeout | null = null;
  private isOnline = false;
  private listeners: Array<(tickets: TicketData[]) => void> = [];

  constructor() {
    this.initializeNetworkMonitoring();
    this.startSyncTimer();
  }

  /**
   * Initialize network monitoring
   */
  private initializeNetworkMonitoring(): void {
    NetInfo.addEventListener(state => {
      const wasOffline = !this.isOnline;
      this.isOnline = state.isConnected ?? false;

      // If we just came online, attempt sync
      if (wasOffline && this.isOnline) {
        this.processSyncQueue();
      }
    });

    // Get initial network state
    NetInfo.fetch().then(state => {
      this.isOnline = state.isConnected ?? false;
    });
  }

  /**
   * Start periodic sync timer
   */
  private startSyncTimer(): void {
    this.syncTimer = setInterval(() => {
      if (this.isOnline) {
        this.processSyncQueue();
      }
    }, OfflineTicketManager.SYNC_RETRY_DELAY);
  }

  /**
   * Store ticket locally with immediate persistence
   */
  async storeTicket(ticket: TicketData): Promise<void> {
    try {
      const storage = await this.getStorage();

      // Generate local ID if not provided
      const localId =
        ticket.localId ||
        `local_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
      const ticketWithLocalId = {
        ...ticket,
        localId,
        status: 'scanned' as const,
        syncAttempts: 0,
      };

      // Store in local tickets
      storage.tickets[localId] = ticketWithLocalId;

      // Add to sync queue
      storage.syncQueue.push({
        action: 'create',
        data: ticketWithLocalId,
        timestamp: Date.now(),
        retryCount: 0,
      });

      // Update metadata
      storage.metadata.totalTickets = Object.keys(storage.tickets).length;
      storage.metadata.pendingSync = storage.syncQueue.length;

      await this.saveStorage(storage);
      this.notifyListeners();

      // Attempt immediate sync if online
      if (this.isOnline) {
        this.processSyncQueue();
      }
    } catch (error) {
      console.error('Failed to store ticket locally:', error);
      throw error;
    }
  }

  /**
   * Update existing ticket
   */
  async updateTicket(
    ticketId: string,
    updates: Partial<TicketData>,
  ): Promise<void> {
    try {
      const storage = await this.getStorage();
      const ticket = storage.tickets[ticketId];

      if (!ticket) {
        throw new Error(`Ticket not found: ${ticketId}`);
      }

      const updatedTicket = {...ticket, ...updates};
      storage.tickets[ticketId] = updatedTicket;

      // Add to sync queue if not already synced
      if (ticket.status !== 'synced') {
        storage.syncQueue.push({
          action: 'update',
          data: updatedTicket,
          timestamp: Date.now(),
          retryCount: 0,
        });
      }

      storage.metadata.pendingSync = storage.syncQueue.length;
      await this.saveStorage(storage);
      this.notifyListeners();

      if (this.isOnline) {
        this.processSyncQueue();
      }
    } catch (error) {
      console.error('Failed to update ticket:', error);
      throw error;
    }
  }

  /**
   * Get all tickets from local storage
   */
  async getTickets(filter?: {
    status?: TicketData['status'];
    lotId?: string;
    valetId?: string;
    dateRange?: {start: number; end: number};
  }): Promise<TicketData[]> {
    try {
      const storage = await this.getStorage();
      let tickets = Object.values(storage.tickets);

      if (filter) {
        if (filter.status) {
          tickets = tickets.filter(t => t.status === filter.status);
        }
        if (filter.lotId) {
          tickets = tickets.filter(t => t.lotId === filter.lotId);
        }
        if (filter.valetId) {
          tickets = tickets.filter(t => t.valetId === filter.valetId);
        }
        if (filter.dateRange) {
          tickets = tickets.filter(
            t =>
              t.timestamp >= filter.dateRange!.start &&
              t.timestamp <= filter.dateRange!.end,
          );
        }
      }

      // Sort by timestamp descending
      return tickets.sort((a, b) => b.timestamp - a.timestamp);
    } catch (error) {
      console.error('Failed to get tickets:', error);
      return [];
    }
  }

  /**
   * Get single ticket by ID
   */
  async getTicket(ticketId: string): Promise<TicketData | null> {
    try {
      const storage = await this.getStorage();
      return storage.tickets[ticketId] || null;
    } catch (error) {
      console.error('Failed to get ticket:', error);
      return null;
    }
  }

  /**
   * Get sync status and statistics
   */
  async getSyncStatus(): Promise<{
    isOnline: boolean;
    totalTickets: number;
    pendingSync: number;
    lastSync: number;
    failedTickets: number;
  }> {
    try {
      const storage = await this.getStorage();
      const failedTickets = Object.values(storage.tickets).filter(
        t => t.status === 'failed',
      ).length;

      return {
        isOnline: this.isOnline,
        totalTickets: storage.metadata.totalTickets,
        pendingSync: storage.metadata.pendingSync,
        lastSync: storage.metadata.lastSync,
        failedTickets,
      };
    } catch (error) {
      console.error('Failed to get sync status:', error);
      return {
        isOnline: false,
        totalTickets: 0,
        pendingSync: 0,
        lastSync: 0,
        failedTickets: 0,
      };
    }
  }

  /**
   * Process sync queue
   */
  private async processSyncQueue(): Promise<void> {
    if (!this.isOnline) {return;}

    try {
      const storage = await this.getStorage();
      const queue = [...storage.syncQueue];

      if (queue.length === 0) {return;}

      console.log(`Processing sync queue: ${queue.length} items`);

      const processedItems: number[] = [];

      for (let i = 0; i < queue.length; i++) {
        const item = queue[i];

        try {
          const success = await this.syncTicketToServer(item.data, item.action);

          if (success) {
            // Mark ticket as synced
            if (storage.tickets[item.data.localId!]) {
              storage.tickets[item.data.localId!].status = 'synced';
              storage.tickets[item.data.localId!].serverTimestamp = Date.now();
            }
            processedItems.push(i);
          } else {
            // Increment retry count
            item.retryCount++;
            if (item.retryCount >= OfflineTicketManager.MAX_RETRY_ATTEMPTS) {
              // Mark as failed after max retries
              if (storage.tickets[item.data.localId!]) {
                storage.tickets[item.data.localId!].status = 'failed';
              }
              processedItems.push(i);
            }
          }
        } catch (error) {
          console.error('Sync error for item:', error);
          item.retryCount++;
          if (item.retryCount >= OfflineTicketManager.MAX_RETRY_ATTEMPTS) {
            if (storage.tickets[item.data.localId!]) {
              storage.tickets[item.data.localId!].status = 'failed';
            }
            processedItems.push(i);
          }
        }
      }

      // Remove processed items from queue (reverse order to maintain indices)
      processedItems.reverse().forEach(index => {
        storage.syncQueue.splice(index, 1);
      });

      // Update metadata
      storage.metadata.pendingSync = storage.syncQueue.length;
      if (processedItems.length > 0) {
        storage.metadata.lastSync = Date.now();
      }

      await this.saveStorage(storage);
      this.notifyListeners();

      console.log(
        `Sync completed: ${processedItems.length}/${queue.length} items processed`,
      );
    } catch (error) {
      console.error('Failed to process sync queue:', error);
    }
  }

  /**
   * Sync individual ticket to server
   */
  private async syncTicketToServer(
    ticket: TicketData,
    action: string,
  ): Promise<boolean> {
    try {
      // This would integrate with your actual Firebase/API service
      // For now, we'll simulate the sync

      const syncData = {
        ...ticket,
        action,
        syncTimestamp: Date.now(),
        platform: Platform.OS,
        version: '1.0.0',
      };

      // Simulate API call delay
      await new Promise(resolve => setTimeout(resolve, 100));

      // Replace with actual Firestore/API sync
      // For production, implement actual Firebase sync here
      console.log('Syncing ticket to server:', syncData);

      return true; // Simulate success
    } catch (error) {
      console.error('Server sync failed:', error);
      return false;
    }
  }

  /**
   * Force sync all pending tickets
   */
  async forceSyncAll(): Promise<{success: number; failed: number}> {
    if (!this.isOnline) {
      throw new Error('Cannot sync while offline');
    }

    const storage = await this.getStorage();
    const pendingTickets = Object.values(storage.tickets).filter(
      t => t.status !== 'synced' && t.status !== 'failed',
    );

    let success = 0;
    let failed = 0;

    for (const ticket of pendingTickets) {
      try {
        const result = await this.syncTicketToServer(ticket, 'create');
        if (result) {
          ticket.status = 'synced';
          ticket.serverTimestamp = Date.now();
          success++;
        } else {
          failed++;
        }
      } catch (error) {
        console.error('Force sync failed for ticket:', ticket.id, error);
        failed++;
      }
    }

    // Clear sync queue of successful items
    storage.syncQueue = storage.syncQueue.filter(item => {
      const ticket = storage.tickets[item.data.localId!];
      return ticket && ticket.status !== 'synced';
    });

    storage.metadata.pendingSync = storage.syncQueue.length;
    storage.metadata.lastSync = Date.now();

    await this.saveStorage(storage);
    this.notifyListeners();

    return {success, failed};
  }

  /**
   * Clear all local data (use with caution)
   */
  async clearAllData(): Promise<void> {
    try {
      await AsyncStorage.removeItem(OfflineTicketManager.STORAGE_KEY);
      await AsyncStorage.removeItem(OfflineTicketManager.SYNC_QUEUE_KEY);
      this.notifyListeners();
    } catch (error) {
      console.error('Failed to clear local data:', error);
      throw error;
    }
  }

  /**
   * Add listener for ticket updates
   */
  addListener(listener: (tickets: TicketData[]) => void): void {
    this.listeners.push(listener);
  }

  /**
   * Remove listener
   */
  removeListener(listener: (tickets: TicketData[]) => void): void {
    this.listeners = this.listeners.filter(l => l !== listener);
  }

  /**
   * Notify all listeners
   */
  private notifyListeners(): void {
    this.getTickets().then(tickets => {
      this.listeners.forEach(listener => {
        try {
          listener(tickets);
        } catch (error) {
          console.error('Listener error:', error);
        }
      });
    });
  }

  /**
   * Get storage data
   */
  private async getStorage(): Promise<OfflineStorage> {
    try {
      const stored = await AsyncStorage.getItem(
        OfflineTicketManager.STORAGE_KEY,
      );

      if (stored) {
        return JSON.parse(stored);
      }

      return {
        tickets: {},
        syncQueue: [],
        metadata: {
          lastSync: 0,
          totalTickets: 0,
          pendingSync: 0,
        },
      };
    } catch (error) {
      console.error('Failed to get storage:', error);
      return {
        tickets: {},
        syncQueue: [],
        metadata: {
          lastSync: 0,
          totalTickets: 0,
          pendingSync: 0,
        },
      };
    }
  }

  /**
   * Save storage data
   */
  private async saveStorage(storage: OfflineStorage): Promise<void> {
    try {
      await AsyncStorage.setItem(
        OfflineTicketManager.STORAGE_KEY,
        JSON.stringify(storage),
      );
    } catch (error) {
      console.error('Failed to save storage:', error);
      throw error;
    }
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

export default OfflineTicketManager;
