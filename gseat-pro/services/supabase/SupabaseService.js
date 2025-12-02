/**
 * Pure Supabase Service - No Firebase Dependencies
 * Clean, modern database service using only Supabase
 * Replaces all Firebase/Firestore functionality
 */

import { supabase } from '../../utils/supabase.js';
import logger from '../../utils/logger/LoggerService.js';

class SupabaseService {
  constructor() {
    this.client = supabase;
  }

  /**
   * Get a single record by ID
   */
  async getById(table, id) {
    try {
      const { data, error } = await this.client
        .from(table)
        .select('*')
        .eq('id', id)
        .maybeSingle();

      if (error) {
        logger.error(`Error getting ${table} by ID ${id}:`, error);
        throw error;
      }

      return data;
    } catch (error) {
      logger.error(`Error in getById for ${table}:`, error);
      throw error;
    }
  }

  /**
   * Get multiple records with optional filters
   */
  async getMany(table, filters = {}, options = {}) {
    try {
      let query = this.client.from(table).select('*');

      // Apply filters
      Object.entries(filters).forEach(([key, value]) => {
        if (value !== undefined && value !== null) {
          query = query.eq(key, value);
        }
      });

      // Apply options
      if (options.orderBy) {
        query = query.order(options.orderBy.field, { 
          ascending: options.orderBy.ascending !== false 
        });
      }

      if (options.limit) {
        query = query.limit(options.limit);
      }

      const { data, error } = await query;

      if (error) {
        logger.error(`Error getting ${table} records:`, error);
        throw error;
      }

      return data || [];
    } catch (error) {
      logger.error(`Error in getMany for ${table}:`, error);
      throw error;
    }
  }

  /**
   * Create a new record
   */
  async create(table, data) {
    try {
      const record = {
        ...data,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      };

      const { data: result, error } = await this.client
        .from(table)
        .insert(record)
        .select()
        .single();

      if (error) {
        logger.error(`Error creating ${table} record:`, error);
        throw error;
      }

      logger.debug(`✅ Created ${table} record:`, result.id);
      return result;
    } catch (error) {
      logger.error(`Error in create for ${table}:`, error);
      throw error;
    }
  }

  /**
   * Update a record by ID
   */
  async update(table, id, updates) {
    try {
      const record = {
        ...updates,
        updated_at: new Date().toISOString()
      };

      const { data, error } = await this.client
        .from(table)
        .update(record)
        .eq('id', id)
        .select()
        .single();

      if (error) {
        logger.error(`Error updating ${table} record ${id}:`, error);
        throw error;
      }

      logger.debug(`✅ Updated ${table} record:`, id);
      return data;
    } catch (error) {
      logger.error(`Error in update for ${table}:`, error);
      throw error;
    }
  }

  /**
   * Upsert (insert or update) a record
   */
  async upsert(table, data) {
    try {
      const record = {
        ...data,
        updated_at: new Date().toISOString()
      };

      if (!record.created_at) {
        record.created_at = new Date().toISOString();
      }

      const { data: result, error } = await this.client
        .from(table)
        .upsert(record, { onConflict: 'id' })
        .select()
        .single();

      if (error) {
        logger.error(`Error upserting ${table} record:`, error);
        throw error;
      }

      logger.debug(`✅ Upserted ${table} record:`, result.id);
      return result;
    } catch (error) {
      logger.error(`Error in upsert for ${table}:`, error);
      throw error;
    }
  }

  /**
   * Delete a record by ID
   */
  async delete(table, id) {
    try {
      const { error } = await this.client
        .from(table)
        .delete()
        .eq('id', id);

      if (error) {
        logger.error(`Error deleting ${table} record ${id}:`, error);
        throw error;
      }

      logger.debug(`✅ Deleted ${table} record:`, id);
      return true;
    } catch (error) {
      logger.error(`Error in delete for ${table}:`, error);
      throw error;
    }
  }

  /**
   * Subscribe to real-time changes
   */
  subscribe(table, callback, filters = {}) {
    try {
      let subscription = this.client
        .channel(`${table}_changes`)
        .on(
          'postgres_changes',
          {
            event: '*',
            schema: 'public',
            table: table,
            ...filters
          },
          callback
        )
        .subscribe();

      logger.debug(`📡 Subscribed to ${table} changes`);

      // Return unsubscribe function
      return () => {
        subscription.unsubscribe();
        logger.debug(`📡 Unsubscribed from ${table} changes`);
      };
    } catch (error) {
      logger.error(`Error subscribing to ${table}:`, error);
      return () => {}; // Return empty unsubscribe function
    }
  }

  /**
   * Execute custom SQL query
   */
  async query(sql, params = []) {
    try {
      const { data, error } = await this.client.rpc('execute_sql', {
        query: sql,
        params: params
      });

      if (error) {
        logger.error('Error executing SQL query:', error);
        throw error;
      }

      return data;
    } catch (error) {
      logger.error('Error in custom query:', error);
      throw error;
    }
  }

  /**
   * Increment a numeric field
   */
  async increment(table, id, field, amount = 1) {
    try {
      // First get current value
      const current = await this.getById(table, id);
      if (!current) {
        throw new Error(`Record ${id} not found in ${table}`);
      }

      const newValue = (current[field] || 0) + amount;
      
      return await this.update(table, id, { [field]: newValue });
    } catch (error) {
      logger.error(`Error incrementing ${field} in ${table}:`, error);
      throw error;
    }
  }

  /**
   * Get count of records
   */
  async count(table, filters = {}) {
    try {
      let query = this.client.from(table).select('*', { count: 'exact', head: true });

      // Apply filters
      Object.entries(filters).forEach(([key, value]) => {
        if (value !== undefined && value !== null) {
          query = query.eq(key, value);
        }
      });

      const { count, error } = await query;

      if (error) {
        logger.error(`Error counting ${table} records:`, error);
        throw error;
      }

      return count || 0;
    } catch (error) {
      logger.error(`Error in count for ${table}:`, error);
      throw error;
    }
  }

  /**
   * Firestore compatibility layer - collection() method
   * Returns an object that mimics Firestore's collection API
   */
  collection(tableName) {
    const self = this;
    return {
      // Get a document by ID
      doc(id) {
        return {
          get: async () => {
            const data = await self.getById(tableName, id);
            return {
              exists: () => !!data,
              data: () => data,
              id: id
            };
          },
          set: async (data, options = {}) => {
            if (options.merge) {
              return await self.upsert(tableName, { ...data, id });
            }
            return await self.create(tableName, { ...data, id });
          },
          update: async (data) => {
            return await self.update(tableName, id, data);
          },
          delete: async () => {
            return await self.delete(tableName, id);
          }
        };
      },
      // Get multiple documents
      get: async () => {
        const data = await self.getMany(tableName);
        return {
          docs: data.map(item => ({
            id: item.id,
            data: () => item,
            exists: true
          })),
          forEach: (callback) => {
            data.forEach((item, index) => {
              callback({
                id: item.id,
                data: () => item,
                exists: true
              }, index);
            });
          }
        };
      },
      // Where clause
      where: (field, operator, value) => {
        const filters = { [field]: value };
        return {
          get: async () => {
            const data = await self.getMany(tableName, filters);
            return {
              docs: data.map(item => ({
                id: item.id,
                data: () => item,
                exists: true
              })),
              empty: data.length === 0,
              size: data.length
            };
          }
        };
      },
      // Add a new document
      add: async (data) => {
        const result = await self.create(tableName, data);
        return {
          id: result.id
        };
      }
    };
  }
}

// Export singleton instance
export const supabaseService = new SupabaseService();
export default supabaseService;
