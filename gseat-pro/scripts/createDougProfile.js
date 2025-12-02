#!/usr/bin/env node

/**
 * Script to create/update Doug's profile in Supabase
 * This ensures doug@opendoorvalet.com has the proper profile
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

async function createOrUpdateDougProfile() {
  console.log("🔧 Creating/Updating Doug's profile...");

  try {
    const DOUG_EMAIL = 'doug@opendoorvalet.com';

    // First, try to get Doug's user from Supabase Auth
    console.log("🔍 Looking for Doug's auth account...");

    const { data: { users }, error: listError } = await supabase.auth.admin.listUsers();

    if (listError) {
      console.error('❌ Error listing users:', listError);
      return;
    }

    const dougAuthUser = users.find(u => u.email === DOUG_EMAIL);

    if (!dougAuthUser) {
      console.error('❌ Could not find doug@opendoorvalet.com in Supabase Auth');
      console.log('Please ensure Doug has logged in at least once with doug@opendoorvalet.com');
      return;
    }

    console.log("✅ Found Doug's Supabase Auth account:", {
      id: dougAuthUser.id,
      email: dougAuthUser.email,
      created_at: dougAuthUser.created_at,
    });

    // Now create/update the profile in users table
    const profileData = {
      id: dougAuthUser.id,
      auth_id: dougAuthUser.id,
      email: DOUG_EMAIL,
      name: dougAuthUser.user_metadata?.full_name || 'Doug',
      display_name: dougAuthUser.user_metadata?.full_name || 'Doug',
      role: 'architect',
      badges: [
        'architect-001',
        'council-member',
        'garage-all',
        'cert-valet-base',
        'real_rap_radio_member',
        'realrap_radio_certified',
        'garage-ops',
        'admin-access',
        'vegas-jack-access',
        'full-system-access',
      ],
      access_level: 'architect',
      is_owner: true,
      is_admin: true,
      platform: 'gseat-pro',
      mobile_user: true,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      last_login_at: new Date().toISOString(),
    };

    // Upsert in users table
    const { data, error } = await supabase
      .from('users')
      .upsert(profileData, { onConflict: 'id' })
      .select()
      .single();

    if (error) {
      console.error('❌ Error creating/updating profile:', error);
      return;
    }

    console.log('✅ Profile created/updated in users table');

    // Verify the profile
    const { data: verifyData, error: verifyError } = await supabase
      .from('users')
      .select('*')
      .eq('id', dougAuthUser.id)
      .single();

    if (verifyError || !verifyData) {
      console.error('❌ Failed to verify profile creation');
      return;
    }

    console.log('\n📊 Profile Verification:');
    console.log('  - ID:', verifyData.id);
    console.log('  - Email:', verifyData.email);
    console.log('  - Name:', verifyData.name);
    console.log('  - Role:', verifyData.role);
    console.log('  - Badges:', verifyData.badges?.length || 0);
    console.log('  - Is Owner:', verifyData.is_owner);
    console.log('  - Is Admin:', verifyData.is_admin);

    console.log("\n🎉 Doug's profile is ready!");
    console.log('📱 You can now sign in and see your real data.');
  } catch (error) {
    console.error('❌ Error creating/updating profile:', error);
  }
}

// Run the script
createOrUpdateDougProfile()
  .then(() => {
    console.log('\n✅ Script completed');
    process.exit(0);
  })
  .catch(error => {
    console.error('\n❌ Script failed:', error);
    process.exit(1);
  });
