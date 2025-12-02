// Test script to check if Supabase config works
require('dotenv').config();

console.log('Environment variables:');
console.log('REACT_APP_SUPABASE_URL:', process.env.REACT_APP_SUPABASE_URL);
console.log('EXPO_PUBLIC_SUPABASE_URL:', process.env.EXPO_PUBLIC_SUPABASE_URL);
console.log('REACT_APP_SUPABASE_ANON_KEY:', process.env.REACT_APP_SUPABASE_ANON_KEY ? '***PRESENT***' : 'MISSING');

try {
  const supabaseUtil = require('./utils/supabase.js');
  console.log('✅ Supabase import successful');
  console.log('Supabase client created:', !!supabaseUtil.supabase);
} catch (error) {
  console.log('❌ Supabase import error:', error.message);
}