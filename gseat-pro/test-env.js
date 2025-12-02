// Test script to check if environment variables are loaded correctly
const Config = require('react-native-config').default;

console.log('🧪 Testing Environment Variables:');
console.log('SUPABASE_URL:', Config.SUPABASE_URL);
console.log('SUPABASE_ANON_KEY:', Config.SUPABASE_ANON_KEY ? '***PRESENT***' : 'MISSING');
console.log('REACT_APP_SUPABASE_URL:', Config.REACT_APP_SUPABASE_URL);
console.log('REACT_APP_SUPABASE_ANON_KEY:', Config.REACT_APP_SUPABASE_ANON_KEY ? '***PRESENT***' : 'MISSING');

// Test the env.ts file
try {
  const { SUPABASE_URL: envUrl, SUPABASE_ANON_KEY: envKey } = require('./utils/env.ts');
  console.log('📁 env.ts SUPABASE_URL:', envUrl);
  console.log('📁 env.ts SUPABASE_ANON_KEY:', envKey ? '***PRESENT***' : 'MISSING');
} catch (error) {
  console.log('❌ Error loading env.ts:', error.message);
}
