/**
 * Pure Supabase Configuration - No Firebase Dependencies
 *
 * This file provides clean Supabase access without any Firebase compatibility layers.
 * Use supabaseService for all new development.
 */

import {supabase, supabaseHelpers} from '../utils/supabase.js';
import supabaseService from '../services/supabase/SupabaseService.js';

// Export the pure Supabase client and service
export { supabase, supabaseService, supabaseHelpers };

export default supabase;

// For legacy compatibility - use supabaseService for new code
export const collection = (table) => supabase.from(table);
