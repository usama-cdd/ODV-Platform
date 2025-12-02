#!/usr/bin/env node

/**
 * Create user WITHOUT automatic valet profile creation
 * (bypasses the auth trigger for manual control)
 * 
 * Usage:
 * node scripts/createUserWithoutTrigger.js email@example.com "User Name" role
 */

const { createClient } = require('@supabase/supabase-js');
require('dotenv').config();

const supabaseUrl = process.env.SUPABASE_URL || 'https://bmmfmmdpphbndezgugtx.supabase.co';
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseServiceKey) {
  console.error('❌ Error: SUPABASE_SERVICE_ROLE_KEY not set');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseServiceKey, {
  auth: {
    autoRefreshToken: false,
    persistSession: false
  }
});

const args = process.argv.slice(2);

if (args.length < 3) {
  console.error('❌ Missing required arguments!');
  console.log('\nUsage: node scripts/createUserWithoutTrigger.js <email> <name> <role> [password] [phone]\n');
  console.log('Roles: valet, kot, admin, council, client');
  process.exit(1);
}

const [email, name, role, password, phone] = args;
const validRoles = ['valet', 'kot', 'admin', 'council', 'client'];

if (!validRoles.includes(role)) {
  console.error(`❌ Invalid role: ${role}`);
  console.log('Available roles:', validRoles.join(', '));
  process.exit(1);
}

async function createUserWithoutTrigger() {
  console.log('🚀 Creating user (bypassing auto-valet trigger)...\n');

  try {
    // Step 1: Temporarily disable the trigger
    console.log('1️⃣ Disabling auth trigger...');
    
    const { error: disableError } = await supabase.rpc('disable_auth_trigger');
    
    if (disableError) {
      console.log('⚠️  Could not disable trigger (might not exist):', disableError.message);
      console.log('   Continuing anyway...\n');
    } else {
      console.log('✅ Trigger disabled\n');
    }

    // Step 2: Create auth user
    console.log('2️⃣ Creating authentication account...');
    
    const nameParts = name.trim().split(' ');
    const firstName = nameParts[0] || name;
    const lastName = nameParts.slice(1).join(' ') || '';
    const generatedPassword = password || generateRandomPassword();
    
    const { data: authData, error: authError } = await supabase.auth.admin.createUser({
      email,
      password: generatedPassword,
      email_confirm: true,
      user_metadata: {
        full_name: name,
        first_name: firstName,
        last_name: lastName,
        role: role
      }
    });

    if (authError) {
      console.error('❌ Auth creation failed:', authError);
      // Try to re-enable trigger before exiting
      await supabase.rpc('enable_auth_trigger');
      return;
    }

    if (!password) {
      console.log('   🔑 Generated Password:', generatedPassword);
    }
    console.log('✅ Auth account created:', authData.user.id);

    // Step 3: Create users table entry
    console.log('\n3️⃣ Creating user profile...');
    
    const { data: userData, error: userError } = await supabase
      .from('users')
      .upsert({
        id: authData.user.id,
        email: email,
        name: name,
        role: role,
        phone: phone || null,
        is_active: true,
        active: true,
        is_admin: role === 'admin' || role === 'council',
        is_kot: role === 'kot',
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      }, { onConflict: 'id' })
      .select()
      .single();

    if (userError) {
      console.error('❌ User profile creation failed:', userError);
    } else {
      console.log('✅ User profile created');
    }

    // Step 4: Create valet profile if role is valet
    if (role === 'valet') {
      console.log('\n4️⃣ Creating valet profile...');
      
      const { error: valetError } = await supabase
        .from('valets')
        .upsert({
          auth_user_id: authData.user.id,
          email: email,
          first_name: firstName,
          last_name: lastName,
          status: 'active',
          total_xp: 0,
          level: 1,
          power_score: 0
        }, { onConflict: 'auth_user_id' });

      if (valetError) {
        console.error('❌ Valet profile creation failed:', valetError);
      } else {
        console.log('✅ Valet profile created');
        
        // Grant starter badge
        const { data: valetData } = await supabase
          .from('valets')
          .select('id')
          .eq('auth_user_id', authData.user.id)
          .single();
        
        if (valetData) {
          await supabase.from('user_badges').upsert({
            user_id: valetData.id,
            badge_type: 'odv-phone',
            status: 'active',
            permissions: { phone_access: true },
            garage_access: []
          }, { onConflict: 'user_id,badge_type' });
          console.log('✅ Starter badge granted');
        }
      }
    }

    // Step 5: Re-enable trigger
    console.log('\n5️⃣ Re-enabling auth trigger...');
    const { error: enableError } = await supabase.rpc('enable_auth_trigger');
    
    if (enableError) {
      console.log('⚠️  Could not re-enable trigger:', enableError.message);
    } else {
      console.log('✅ Trigger re-enabled');
    }

    // Final verification
    console.log('\n═══════════════════════════════════════');
    console.log('✅ USER CREATED SUCCESSFULLY!');
    console.log('═══════════════════════════════════════');
    console.log('ID:       ', authData.user.id);
    console.log('Email:    ', email);
    console.log('Name:     ', name);
    console.log('Role:     ', role);
    console.log('Phone:    ', phone || '(not set)');
    if (!password) {
      console.log('Password: ', generatedPassword);
      console.log('⚠️  SAVE THIS PASSWORD!');
    }
    console.log('═══════════════════════════════════════\n');

  } catch (error) {
    console.error('❌ Unexpected error:', error);
    // Try to re-enable trigger
    await supabase.rpc('enable_auth_trigger');
  }
}

function generateRandomPassword(length = 12) {
  const charset = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!@#$%^&*';
  let password = '';
  for (let i = 0; i < length; i++) {
    password += charset.charAt(Math.floor(Math.random() * charset.length));
  }
  return password;
}

createUserWithoutTrigger()
  .then(() => process.exit(0))
  .catch(error => {
    console.error('\n❌ Script failed:', error);
    process.exit(1);
  });

