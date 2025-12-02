#!/usr/bin/env node

/**
 * Debug script to find Doug's profile across Supabase tables
 *
 * MIGRATION NOTE: Converted from Firebase Admin SDK to Supabase
 */

const { createClient } = require('@supabase/supabase-js');
require('dotenv').config();

// Initialize Supabase client
const supabaseUrl = process.env.SUPABASE_URL || 'https://bmmfmmdpphbndezgugtx.supabase.co';
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseServiceKey) {
  console.error('❌ Error: SUPABASE_SERVICE_ROLE_KEY environment variable not set');
  console.log('Please set it in your .env file or run:');
  console.log('export SUPABASE_SERVICE_ROLE_KEY=your-service-role-key');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseServiceKey, {
  auth: {
    autoRefreshToken: false,
    persistSession: false
  }
});

async function findDougEverywhere() {
  console.log('🔍 Searching for doug@opendoorvalet.com across all systems...\n');

  try {
    const DOUG_EMAIL = 'doug@opendoorvalet.com';

    // Step 1: Check Supabase Auth
    console.log('1️⃣ SUPABASE AUTHENTICATION');
    console.log('==========================');

    const { data: { users }, error: listError } = await supabase.auth.admin.listUsers();

    if (listError) {
      console.error('❌ Error listing users:', listError);
      return;
    }

    const dougAuthUser = users.find(u => u.email === DOUG_EMAIL);

    if (!dougAuthUser) {
      console.error('❌ NOT found in Supabase Auth');
      console.log('  This means you have never signed in with doug@opendoorvalet.com');
      return;
    }

    console.log('✅ Found in Supabase Auth:');
    console.log('  - ID:', dougAuthUser.id);
    console.log('  - Email:', dougAuthUser.email);
    console.log('  - Display Name:', dougAuthUser.user_metadata?.full_name || '(not set)');
    console.log('  - Photo URL:', dougAuthUser.user_metadata?.avatar_url || '(not set)');
    console.log('  - Created:', new Date(dougAuthUser.created_at).toLocaleString());
    console.log('  - Last Sign In:', dougAuthUser.last_sign_in_at ? new Date(dougAuthUser.last_sign_in_at).toLocaleString() : '(never)');
    console.log('  - Providers:', dougAuthUser.app_metadata?.providers?.join(', ') || 'email');

    // Step 2: Check various Supabase tables
    console.log('\n2️⃣ SUPABASE TABLES');
    console.log('========================');

    const tablesToCheck = [
      'users',
      'valets',
      'drivers',
      'employees',
      'admins',
      'architects',
      'profiles',
      'user_profiles',
      'accounts',
    ];

    let foundProfiles = [];

    for (const tableName of tablesToCheck) {
      console.log(`\nChecking '${tableName}' table...`);

      // Check by auth_id (ID from Supabase Auth)
      try {
        const { data: byAuthId, error: authIdError } = await supabase
          .from(tableName)
          .select('*')
          .eq('auth_id', dougAuthUser.id)
          .limit(1);

        if (!authIdError && byAuthId && byAuthId.length > 0) {
          const data = byAuthId[0];
          console.log(`  ✅ Found by auth_id in '${tableName}'`);
          console.log('     - Name:', data.name || data.display_name || '(not set)');
          console.log('     - Email:', data.email || '(not set)');
          console.log('     - Role:', data.role || '(not set)');
          foundProfiles.push({
            table: tableName,
            type: 'by auth_id',
            data,
          });
        }
      } catch (error) {
        // Table might not exist or not have auth_id column
      }

      // Check by ID
      try {
        const { data: byId, error: idError } = await supabase
          .from(tableName)
          .select('*')
          .eq('id', dougAuthUser.id)
          .limit(1);

        if (!idError && byId && byId.length > 0) {
          const data = byId[0];
          console.log(`  ✅ Found by id in '${tableName}'`);
          console.log('     - Name:', data.name || data.display_name || '(not set)');
          console.log('     - Email:', data.email || '(not set)');
          console.log('     - Role:', data.role || '(not set)');
          foundProfiles.push({
            table: tableName,
            type: 'by id',
            data,
          });
        }
      } catch (error) {
        // Table might not exist
      }

      // Check by email
      try {
        const { data: byEmail, error: emailError } = await supabase
          .from(tableName)
          .select('*')
          .eq('email', DOUG_EMAIL)
          .limit(5);

        if (!emailError && byEmail && byEmail.length > 0) {
          console.log(`  ✅ Found by email in '${tableName}': ${byEmail.length} record(s)`);
          byEmail.forEach(data => {
            console.log(`     Record ID: ${data.id}`);
            console.log('     - Name:', data.name || data.display_name || '(not set)');
            console.log('     - Role:', data.role || '(not set)');
            foundProfiles.push({
              table: tableName,
              type: 'by email',
              id: data.id,
              data,
            });
          });
        }
      } catch (error) {
        // Table might not exist
      }
    }

    // Summary
    console.log('\n3️⃣ SUMMARY');
    console.log('===========');
    if (foundProfiles.length === 0) {
      console.log('❌ No Supabase table profile found for doug@opendoorvalet.com');
      console.log('   This explains why you might see "Valet User" - no profile data exists!');
      console.log('\n💡 SOLUTION: Run `node scripts/createDougProfile.js` to create your profile');
    } else {
      console.log(`✅ Found ${foundProfiles.length} profile(s):`);
      foundProfiles.forEach(profile => {
        console.log(`   - ${profile.table} table (${profile.type})`);
      });
      console.log('\n⚠️  The app is looking in the "users" table with your auth_id');
      console.log(`   Make sure your profile exists at: users.auth_id = ${dougAuthUser.id}`);
    }
  } catch (error) {
    console.error('❌ Error during search:', error);
  }
}

// Run the search
findDougEverywhere()
  .then(() => {
    console.log('\n✅ Search completed');
    process.exit(0);
  })
  .catch(error => {
    console.error('\n❌ Search failed:', error);
    process.exit(1);
  });
