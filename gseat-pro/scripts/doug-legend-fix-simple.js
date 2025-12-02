#!/usr/bin/env node

/**
 * Simple Doug Legend Fix
 * Use the app's existing Supabase client to fix Doug's profile
 */

// Import the app's Supabase client
const path = require('path');
const fs = require('fs');

console.log('🔧 Doug Legend Status Fix - Simple Version\n');

// Check if we can access the Supabase config
const supabaseConfigPath = path.join(__dirname, '../utils/supabase.js');
if (fs.existsSync(supabaseConfigPath)) {
  console.log('✅ Found Supabase config file');
  console.log('📋 Manual steps to fix Doug\'s profile:\n');

  console.log('1️⃣ Open Supabase Studio (https://supabase.com/dashboard)');
  console.log('2️⃣ Navigate to your project: APPERATION:GSEAT');
  console.log('3️⃣ Go to Table Editor → valets table');
  console.log('4️⃣ Find Doug\'s record (email: doug@opendoorvalet.com)');
  console.log('5️⃣ Update the following fields:');
  console.log('   • level: 100');
  console.log('   • total_xp: 1000000');
  console.log('   • total_earnings: 100000');
  console.log('   • display_name: "Doug (ODV Legend)"');
  console.log('   • status: "active"');

  console.log('\n6️⃣ Go to Table Editor → user_badges table');
  console.log('7️⃣ Add these badges for Doug\'s valet ID:');
  console.log('   • badge_type: "god-mode"');
  console.log('   • badge_type: "legend"');
  console.log('   • badge_type: "platform-owner"');
  console.log('   • status: "active" for all');

  console.log('\n8️⃣ Alternative: Use SQL Editor with this query:');
  console.log(`
-- Update Doug's valet profile to legend status
UPDATE valets 
SET 
  level = 100,
  total_xp = 1000000,
  total_earnings = 100000,
  cash_tips = 50000,
  card_tips = 50000,
  display_name = 'Doug (ODV Legend)',
  status = 'active',
  updated_at = NOW()
WHERE email = 'doug@opendoorvalet.com';

-- Add god mode badge
INSERT INTO user_badges (user_id, badge_type, permissions, status, granted_at, metadata)
SELECT 
  id as user_id,
  'god-mode' as badge_type,
  '{"*": true, "god_mode": true, "bypass_all": true}'::jsonb as permissions,
  'active' as status,
  NOW() as granted_at,
  '{"type": "god", "level": "maximum", "reason": "Platform owner"}'::jsonb as metadata
FROM valets 
WHERE email = 'doug@opendoorvalet.com'
AND NOT EXISTS (
  SELECT 1 FROM user_badges 
  WHERE user_id = valets.id AND badge_type = 'god-mode'
);

-- Add legend badge
INSERT INTO user_badges (user_id, badge_type, permissions, status, granted_at, metadata)
SELECT 
  id as user_id,
  'legend' as badge_type,
  '{"legend_access": true, "max_level": true}'::jsonb as permissions,
  'active' as status,
  NOW() as granted_at,
  '{"type": "achievement", "level": 100, "reason": "Level 100 achievement"}'::jsonb as metadata
FROM valets 
WHERE email = 'doug@opendoorvalet.com'
AND NOT EXISTS (
  SELECT 1 FROM user_badges 
  WHERE user_id = valets.id AND badge_type = 'legend'
);

-- Add platform owner badge
INSERT INTO user_badges (user_id, badge_type, permissions, status, granted_at, metadata)
SELECT 
  id as user_id,
  'platform-owner' as badge_type,
  '{"owner": true, "admin": true, "full_access": true, "dev_access": true}'::jsonb as permissions,
  'active' as status,
  NOW() as granted_at,
  '{"type": "role", "level": "owner", "reason": "Platform owner"}'::jsonb as metadata
FROM valets 
WHERE email = 'doug@opendoorvalet.com'
AND NOT EXISTS (
  SELECT 1 FROM user_badges 
  WHERE user_id = valets.id AND badge_type = 'platform-owner'
);
`);

  console.log('\n9️⃣ After making changes:');
  console.log('   • Restart the GSEAT Pro app');
  console.log('   • Check your profile shows Level 100');
  console.log('   • Verify you have legend/god badges');
  console.log('   • Test wallet and other features');

  console.log('\n🔍 Current Issue Summary:');
  console.log('• You are properly authenticated as Doug ✅');
  console.log('• You have the right admin badges ✅');
  console.log('• BUT you\'re only level 1 instead of level 100 ❌');
  console.log('• Your title shows "Rookie" instead of "Legend" ❌');
  console.log('• Missing god-mode and legend badges ❌');

  console.log('\n💡 Why this happened:');
  console.log('• Your valet profile was created with default stats');
  console.log('• The level and XP weren\'t set to maximum');
  console.log('• Missing the special god/legend badges');
  console.log('• This is just a data issue, not an auth issue');

} else {
  console.log('❌ Could not find Supabase config file');
  console.log('Please run this script from the gseat-pro directory');
}

console.log('\n🎯 Expected Result:');
console.log('After the fix, you should see:');
console.log('• Level: 100 (Legend)');
console.log('• Title: "🏆 Legend" or similar');
console.log('• XP: 1,000,000');
console.log('• Badges: god-mode, legend, platform-owner + existing');
console.log('• Full access to all features');
