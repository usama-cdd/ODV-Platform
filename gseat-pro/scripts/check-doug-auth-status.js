#!/usr/bin/env node

/**
 * Check Doug's Authentication Status
 * Investigate current auth state, valet profile, and badge assignments
 */

const { createClient } = require('@supabase/supabase-js');

// Supabase configuration
const SUPABASE_URL = 'https://bmmfmmdpphbndezgugtx.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImJtbWZtbWRwcGhibmRlemd1Z3R4Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3MjgzMzQ4NzQsImV4cCI6MjA0MzkxMDg3NH0.YjJOJqALGjhOtmVOaOqR0WmkjfywVxVOcVKqYgQKJ_4';

const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

const DOUG_EMAIL = 'doug@opendoorvalet.com';

async function checkDougAuthStatus() {
  console.log('🔍 Checking Doug\'s Authentication Status...\n');

  try {
    // 1. Check auth.users table for Doug
    console.log('1️⃣ Checking auth.users table...');
    const { data: authUsers, error: authError } = await supabase.auth.admin.listUsers();
    
    if (authError) {
      console.log('❌ Cannot access auth.users (need service key)');
      console.log('   Using alternative method...\n');
    } else {
      const dougAuthUser = authUsers.users.find(u => u.email === DOUG_EMAIL);
      if (dougAuthUser) {
        console.log('✅ Found Doug in auth.users:');
        console.log(`   ID: ${dougAuthUser.id}`);
        console.log(`   Email: ${dougAuthUser.email}`);
        console.log(`   Created: ${dougAuthUser.created_at}`);
        console.log(`   Last Sign In: ${dougAuthUser.last_sign_in_at}`);
      } else {
        console.log('❌ Doug not found in auth.users');
      }
    }

    // 2. Check valets table
    console.log('\n2️⃣ Checking valets table...');
    const { data: valets, error: valetsError } = await supabase
      .from('valets')
      .select('*')
      .eq('email', DOUG_EMAIL);

    if (valetsError) {
      console.log('❌ Error querying valets:', valetsError.message);
    } else if (valets && valets.length > 0) {
      console.log(`✅ Found ${valets.length} valet record(s) for Doug:`);
      valets.forEach((valet, index) => {
        console.log(`   Valet ${index + 1}:`);
        console.log(`     ID: ${valet.id}`);
        console.log(`     Auth User ID: ${valet.auth_user_id || 'NOT SET'}`);
        console.log(`     Name: ${valet.first_name} ${valet.last_name}`);
        console.log(`     Display Name: ${valet.display_name || 'NOT SET'}`);
        console.log(`     Level: ${valet.level || 1}`);
        console.log(`     Total XP: ${valet.total_xp || 0}`);
        console.log(`     Status: ${valet.status || 'unknown'}`);
        console.log(`     Created: ${valet.created_at}`);
      });
    } else {
      console.log('❌ No valet records found for Doug');
    }

    // 3. Check user_badges table
    console.log('\n3️⃣ Checking user_badges table...');
    if (valets && valets.length > 0) {
      for (const valet of valets) {
        const { data: badges, error: badgesError } = await supabase
          .from('user_badges')
          .select('*')
          .eq('user_id', valet.id);

        if (badgesError) {
          console.log(`❌ Error querying badges for valet ${valet.id}:`, badgesError.message);
        } else {
          console.log(`🎖️ Badges for valet ${valet.id} (${valet.first_name}):`);
          if (badges && badges.length > 0) {
            badges.forEach(badge => {
              console.log(`     • ${badge.badge_type} (${badge.status})`);
              if (badge.permissions) {
                console.log(`       Permissions: ${JSON.stringify(badge.permissions)}`);
              }
            });
          } else {
            console.log('     No badges found');
          }
        }
      }
    }

    // 4. Check for "Douglas English" entries
    console.log('\n4️⃣ Checking for "Douglas English" entries...');
    const { data: douglasEntries, error: douglasError } = await supabase
      .from('valets')
      .select('*')
      .or('first_name.ilike.%douglas%,last_name.ilike.%english%,display_name.ilike.%douglas english%');

    if (douglasError) {
      console.log('❌ Error searching for Douglas English:', douglasError.message);
    } else if (douglasEntries && douglasEntries.length > 0) {
      console.log(`⚠️ Found ${douglasEntries.length} "Douglas English" entries:`);
      douglasEntries.forEach((entry, index) => {
        console.log(`   Entry ${index + 1}:`);
        console.log(`     ID: ${entry.id}`);
        console.log(`     Auth User ID: ${entry.auth_user_id || 'NOT SET'}`);
        console.log(`     Email: ${entry.email}`);
        console.log(`     Name: ${entry.first_name} ${entry.last_name}`);
        console.log(`     Display Name: ${entry.display_name || 'NOT SET'}`);
        console.log(`     Level: ${entry.level || 1}`);
        console.log(`     Total XP: ${entry.total_xp || 0}`);
      });
    } else {
      console.log('✅ No "Douglas English" entries found');
    }

    // 5. Summary and recommendations
    console.log('\n🎯 Summary and Recommendations:');
    
    if (valets && valets.length > 1) {
      console.log('⚠️ ISSUE: Multiple valet records found for Doug');
      console.log('   This could cause authentication confusion');
      console.log('   Recommendation: Merge or remove duplicate records');
    }

    if (valets && valets.length > 0) {
      const dougValet = valets[0];
      if (!dougValet.auth_user_id) {
        console.log('⚠️ ISSUE: Valet record missing auth_user_id');
        console.log('   This breaks the auth → valet mapping');
        console.log('   Recommendation: Set auth_user_id to Doug\'s auth.users.id');
      }

      if (dougValet.level !== 100) {
        console.log('⚠️ ISSUE: Doug is not at level 100 (Legend status)');
        console.log(`   Current level: ${dougValet.level || 1}`);
        console.log('   Recommendation: Update to level 100 with god badges');
      }
    }

    console.log('\n🔧 Next Steps:');
    console.log('1. Fix auth_user_id mapping if missing');
    console.log('2. Set Doug to level 100 with maximum XP');
    console.log('3. Grant god/legend badges');
    console.log('4. Remove any duplicate valet records');
    console.log('5. Test authentication flow');

  } catch (error) {
    console.error('❌ Error checking Doug\'s auth status:', error);
  }
}

checkDougAuthStatus();
