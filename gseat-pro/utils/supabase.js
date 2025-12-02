/**
 * Supabase Client for GSeat Pro Native App
 * Handles authentication and database operations
 */

import { setupURLPolyfill } from 'react-native-url-polyfill';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';
import { SUPABASE_URL, SUPABASE_ANON_KEY, assertSupabaseEnv } from './env.ts';
import logger from './logger/LoggerService.js';

if (typeof global !== 'undefined' && !global.__urlPolyfillSetup) {
  setupURLPolyfill();
  global.__urlPolyfillSetup = true;
}

const createSupabaseClient = () => {
  try {
    assertSupabaseEnv();

    console.log('🔧 Creating Supabase client with:', {
      url: SUPABASE_URL,
      keyFirst10: SUPABASE_ANON_KEY?.substring(0, 10),
      keyLength: SUPABASE_ANON_KEY?.length,
      hasUrl: !!SUPABASE_URL,
      hasKey: !!SUPABASE_ANON_KEY,
      keyType: typeof SUPABASE_ANON_KEY
    });

    // Guard against undefined values BEFORE calling createClient
    if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
      console.warn('⚠️ Supabase credentials not yet loaded, deferring client creation');
      return null;
    }

    console.log('🔧 About to call createClient(url, key, options)');
    const client = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: {
        storage: AsyncStorage,
        autoRefreshToken: true,
        persistSession: true,
        detectSessionInUrl: false,
      },
      realtime: {
        params: {
          eventsPerSecond: 10,
        },
      },
    });
    console.log('✅ createClient() succeeded!');
    return client;
  } catch (error) {
    console.error('❌ createClient() failed:', error.message);
    logger.warn('Failed to create Supabase client:', error.message);
    return null;
  }
};

// Create client immediately - errors are caught and logged
export const supabase = createSupabaseClient();

const requireClient = () => {
  if (!supabase) {
    throw new Error(
      'Supabase client is not configured. Check environment variables and try again.',
    );
  }

  return supabase;
};

// Helper functions for common operations
export const supabaseHelpers = {
  /**
   * Sign in a valet
  */
  async signIn(email, password) {
    const client = requireClient();

    const { data, error } = await client.auth.signInWithPassword({
      email,
      password
    });
    
    if (error) throw error;
    
    // Get valet profile
    const { data: valet } = await client
      .from('valets')
      .select('*')
      .eq('email', email)
      .single();
    
    return { user: data.user, valet };
  },

  /**
   * Sign out
   */
  async signOut() {
    const client = requireClient();
    const { error } = await client.auth.signOut();
    if (error) throw error;
  },

  /**
   * Get current user
   */
  async getCurrentUser() {
    const client = requireClient();

    try {
      const {
        data: { user },
        error,
      } = await client.auth.getUser();

      if (error) {
        logger.error('Error getting user from Supabase:', error);
        return null;
      }

      logger.debug('User from Supabase:', user);

      if (!user) return null;

      // Get valet profile
      const { data: valet, error: valetError } = await client
        .from('valets')
        .select('*')
        .eq('auth_id', user.id)
        .single();

      if (valetError) {
        logger.error('Error getting valet profile:', valetError);
      }

      logger.debug('Valet from Supabase:', valet);

      return { user, valet };
    } catch (error) {
      logger.error('Error in getCurrentUser:', error);
      return null;
    }
  },

  /**
   * Subscribe to auth changes
   */
  onAuthStateChange(callback) {
    const client = requireClient();

    return client.auth.onAuthStateChange((event, session) => {
      callback(event, session);
    });
  },

  /**
   * Upload a file to storage
   */
  async uploadFile(bucket, path, file) {
    const client = requireClient();

    const { data, error } = await client.storage
      .from(bucket)
      .upload(path, file);
    
    if (error) throw error;
    
    // Get public URL
    const { data: urlData } = client.storage
      .from(bucket)
      .getPublicUrl(path);
    
    return urlData.publicUrl;
  },

  /**
   * Subscribe to real-time changes
   */
  subscribeToTable(table, filters = {}, callback) {
    const client = requireClient();

    let query = client
      .channel(`public:${table}`)
      .on('postgres_changes', 
        { 
          event: '*', 
          schema: 'public', 
          table,
          ...filters 
        },
        payload => callback(payload)
      );
    
    return query.subscribe();
  },

  /**
   * Batch insert with error handling
   */
  async batchInsert(table, records) {
    const client = requireClient();

    const { data, error } = await client
      .from(table)
      .insert(records)
      .select();
    
    if (error) throw error;
    return data;
  },

  /**
   * Upsert with conflict handling
   */
  async upsert(table, record, onConflict = 'id') {
    const client = requireClient();

    const { data, error } = await client
      .from(table)
      .upsert(record, { onConflict })
      .select()
      .single();
    
    if (error) throw error;
    return data;
  }
};

export default supabase;
