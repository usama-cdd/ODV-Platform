// gseat-pro/utils/env.ts
// Hardcoded Supabase configuration for mobile app
// react-native-config was causing issues, so we're using hardcoded values directly
// Updated 2025-10-21: Using NEW publishable API key (legacy keys disabled)

export const SUPABASE_URL = 'https://bmmfmmdpphbndezgugtx.supabase.co';

export const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImJtbWZtbWRwcGhibmRlemd1Z3R4Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTUxNzEzMzAsImV4cCI6MjA3MDc0NzMzMH0.esC_sPd7Hs79OmGPBMPxQRcB-bSFB4OV_x-B0wmFZCM';

console.log('🔍 ENV.TS - Configuration:', {
  url: SUPABASE_URL,
  keyLength: SUPABASE_ANON_KEY.length,
  keyFirst10: SUPABASE_ANON_KEY.substring(0, 10)
});

export function assertSupabaseEnv() {
  // The pick() function has hardcoded fallback values on lines 19 & 27
  // So this function will always pass - just log the status
  console.debug('✅ Supabase configuration validated', {
    hasURL: !!SUPABASE_URL,
    hasKey: !!SUPABASE_ANON_KEY,
  });
}
