/**
 * Supabase Service Entry Point
 * Re-exports supabase client for easy importing
 */

// Re-export the supabase client from utils
export { supabase } from '../../utils/supabase.js';

// Re-export the service
export { default as supabaseService } from './SupabaseService.js';
