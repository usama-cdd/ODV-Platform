import type { SupabaseClient, PostgrestFilterBuilder } from '@supabase/supabase-js';
import supabase, { supabaseHelpers } from '../../utils/supabase';
import logger from '../../utils/logger/LoggerService';

// Helper to map Firestore-style paths to Supabase table names
const pathToTable = (path: string): string => {
  const segments = path.split('/');
  return segments[0]; // First segment is typically the table name
};

// Firestore-compatible document interface
class SupabaseDocument {
  constructor(
    private readonly tableName: string,
    private readonly id?: string
  ) {}

  async get() {
    try {
      if (!this.id) {
        return { exists: false, id: null, data: () => null };
      }

      const { data, error } = await supabase
        .from(this.tableName)
        .select('*')
        .eq('id', this.id)
        .single();

      if (error) {
        logger.error(`Error getting document from ${this.tableName}:`, error);
        return { exists: false, id: this.id, data: () => null };
      }

      return {
        exists: !!data,
        id: this.id,
        data: () => data
      };
    } catch (error) {
      logger.error(`Exception getting document from ${this.tableName}:`, error);
      return { exists: false, id: this.id, data: () => null };
    }
  }

  async set(data: Record<string, unknown>) {
    try {
      const { error } = await supabase
        .from(this.tableName)
        .upsert({ ...data, id: this.id })
        .select()
        .single();

      if (error) {
        logger.error(`Error setting document in ${this.tableName}:`, error);
        return { success: false, error };
      }

      return { success: true };
    } catch (error) {
      logger.error(`Exception setting document in ${this.tableName}:`, error);
      return { success: false, error };
    }
  }

  async update(data: Record<string, unknown>) {
    try {
      if (!this.id) {
        throw new Error('Document ID required for update');
      }

      const { error } = await supabase
        .from(this.tableName)
        .update(data)
        .eq('id', this.id);

      if (error) {
        logger.error(`Error updating document in ${this.tableName}:`, error);
        return { success: false, error };
      }

      return { success: true };
    } catch (error) {
      logger.error(`Exception updating document in ${this.tableName}:`, error);
      return { success: false, error };
    }
  }

  async delete() {
    try {
      if (!this.id) {
        throw new Error('Document ID required for delete');
      }

      const { error } = await supabase
        .from(this.tableName)
        .delete()
        .eq('id', this.id);

      if (error) {
        logger.error(`Error deleting document from ${this.tableName}:`, error);
        return { success: false, error };
      }

      return { success: true };
    } catch (error) {
      logger.error(`Exception deleting document from ${this.tableName}:`, error);
      return { success: false, error };
    }
  }
}

// Firestore-compatible collection interface
class SupabaseCollection {
  private query: PostgrestFilterBuilder<any, any, any, any, any>;
  private tableName: string;
  private whereFilters: Array<{ field: string; op: string; value: any }> = [];
  private orderByFields: Array<{ field: string; ascending: boolean }> = [];
  private limitCount?: number;

  constructor(private readonly segments: string[]) {
    this.tableName = pathToTable(segments.join('/'));
    this.query = supabase.from(this.tableName).select('*');
  }

  where(field: string, operator: string = '=', value: any) {
    this.whereFilters.push({ field, op: operator, value });
    return this;
  }

  orderBy(field: string, direction: 'asc' | 'desc' = 'asc') {
    this.orderByFields.push({ field, ascending: direction === 'asc' });
    return this;
  }

  limit(count: number) {
    this.limitCount = count;
    return this;
  }

  doc(id?: string) {
    return new SupabaseDocument(this.tableName, id);
  }

  async add(data: Record<string, unknown>) {
    try {
      const { data: insertData, error } = await supabase
        .from(this.tableName)
        .insert(data)
        .select()
        .single();

      if (error) {
        logger.error(`Error adding document to ${this.tableName}:`, error);
        throw error;
      }

      return { id: insertData.id, ...insertData };
    } catch (error) {
      logger.error(`Exception adding document to ${this.tableName}:`, error);
      throw error;
    }
  }

  private buildQuery() {
    let query = supabase.from(this.tableName).select('*');

    // Apply where filters
    for (const filter of this.whereFilters) {
      switch (filter.op) {
        case '==':
        case '=':
          query = query.eq(filter.field, filter.value);
          break;
        case '!=':
        case 'neq':
          query = query.neq(filter.field, filter.value);
          break;
        case '>':
        case 'gt':
          query = query.gt(filter.field, filter.value);
          break;
        case '>=':
        case 'gte':
          query = query.gte(filter.field, filter.value);
          break;
        case '<':
        case 'lt':
          query = query.lt(filter.field, filter.value);
          break;
        case '<=':
        case 'lte':
          query = query.lte(filter.field, filter.value);
          break;
        case 'in':
          query = query.in(filter.field, filter.value);
          break;
        case 'contains':
          query = query.contains(filter.field, filter.value);
          break;
        default:
          logger.warn(`Unsupported filter operator: ${filter.op}`);
      }
    }

    // Apply ordering
    for (const orderBy of this.orderByFields) {
      query = query.order(orderBy.field, { ascending: orderBy.ascending });
    }

    // Apply limit
    if (this.limitCount) {
      query = query.limit(this.limitCount);
    }

    return query;
  }

  async select() {
    try {
      const query = this.buildQuery();
      const { data, error } = await query;

      if (error) {
        logger.error(`Error selecting from ${this.tableName}:`, error);
        return { data: [], error };
      }

      return { data: data || [], error: null };
    } catch (error) {
      logger.error(`Exception selecting from ${this.tableName}:`, error);
      return { data: [], error };
    }
  }

  async get() {
    try {
      const { data, error } = await this.select();

      if (error) {
        return { docs: [] };
      }

      // Transform data to Firestore-like docs format
      const docs = data.map(item => ({
        id: item.id,
        data: () => item,
        exists: true
      }));

      return { docs };
    } catch (error) {
      logger.error(`Exception getting collection ${this.tableName}:`, error);
      return { docs: [] };
    }
  }

  onSnapshot(callback: (snapshot: { docs: any[] }) => void) {
    // Set up real-time subscription
    const channel = supabase
      .channel(`realtime:${this.tableName}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: this.tableName
        },
        () => {
          // Re-fetch data when changes occur
          this.get().then(result => {
            callback(result);
          });
        }
      )
      .subscribe();

    // Initial data fetch
    this.get().then(result => {
      callback(result);
    });

    // Return unsubscribe function
    return () => {
      supabase.removeChannel(channel);
    };
  }
}

// Firestore-compatible exports
export const collection = (...segments: string[]) => new SupabaseCollection(segments);

export const doc = (...segments: string[]) => {
  const tableName = pathToTable(segments.slice(0, -1).join('/'));
  const id = segments.at(-1);
  return new SupabaseDocument(tableName, id);
};

export const getDoc = async (ref: SupabaseDocument) => ref.get();
export const getDocs = async (ref: SupabaseCollection) => ref.get();
export const addDoc = async (ref: SupabaseCollection, data: Record<string, unknown>) => ref.add(data);
export const updateDoc = async (ref: SupabaseDocument, data: Record<string, unknown>) => ref.update(data);
export const deleteDoc = async (ref: SupabaseDocument) => ref.delete();
export const onSnapshot = (ref: SupabaseCollection, callback: (snapshot: { docs: unknown[] }) => void) => ref.onSnapshot(callback);

export const auth = supabase.auth;
export const storage = supabase.storage;

export { supabase, supabaseHelpers };
export type { SupabaseClient };

export default supabase;
