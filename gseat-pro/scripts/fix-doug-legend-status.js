#!/usr/bin/env node

/**
 * Fix Doug's Legend Status
 * Set Doug to level 100 with god badges and maximum stats
 */

const { createClient } = require('@supabase/supabase-js');

// Use the same Supabase config as the app
const SUPABASE_URL = 'https://bmmfmmdpphbndezgugtx.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImJtbWZtbWRwcGhibmRlemd1Z3R4Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3MjgzMzQ4NzQsImV4cCI6MjA0MzkxMDg3NH0.YjJOJqALGjhOtmVOaOqR0WmkjfywVxVOcVKqYgQKJ_4';

const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

const DOUG_EMAIL = 'doug@opendoorvalet.com';
const DOUG_AUTH_ID = '9cb18689-659a-4cdb-a897-b5abacf7538f'; // From logcat

async function fixDougLegendStatus() {
  console.log('🔧 Fixing Doug\'s Legend Status...\n');

  try {
    // 1. Find Doug's valet record
    console.log('1️⃣ Finding Doug\'s valet record...');
    const { data: valets, error: valetsError } = await supabase
      .from('valets')
      .select('*')
      .eq('email', DOUG_EMAIL);

    if (valetsError) {
      console.log('❌ Error finding valet record:', valetsError.message);
      return;
    }

    if (!valets || valets.length === 0) {
      console.log('❌ No valet record found for Doug');
      return;
    }

    const dougValet = valets[0];
    console.log(`✅ Found Doug's valet record: ${dougValet.id}`);
    console.log(`   Current level: ${dougValet.level || 1}`);
    console.log(`   Current XP: ${dougValet.total_xp || 0}`);

    // 2. Update valet record to legend status
    console.log('\n2️⃣ Updating Doug to Legend status...');
    const legendUpdate = {
      level: 100,
      total_xp: 1000000, // 1 million XP
      total_earnings: 100000, // $100k earnings
      cash_tips: 50000,
      card_tips: 50000,
      status: 'active',
      auth_user_id: DOUG_AUTH_ID, // Ensure proper mapping
      display_name: 'Doug (ODV Legend)',
      updated_at: new Date().toISOString()
    };

    const { error: updateError } = await supabase
      .from('valets')
      .update(legendUpdate)
      .eq('id', dougValet.id);

    if (updateError) {
      console.log('❌ Error updating valet record:', updateError.message);
      return;
    }

    console.log('✅ Updated Doug to Legend status!');

    // 3. Add god/legend badges
    console.log('\n3️⃣ Adding god/legend badges...');
    
    const godBadges = [
      {
        user_id: dougValet.id,
        badge_type: 'god-mode',
        permissions: { '*': true, god_mode: true, bypass_all: true },
        status: 'active',
        granted_at: new Date().toISOString(),
        metadata: { 
          type: 'god', 
          level: 'maximum',
          granted_by: 'system',
          reason: 'Platform owner'
        }
      },
      {
        user_id: dougValet.id,
        badge_type: 'legend',
        permissions: { legend_access: true, max_level: true },
        status: 'active',
        granted_at: new Date().toISOString(),
        metadata: { 
          type: 'achievement', 
          level: 100,
          granted_by: 'system',
          reason: 'Level 100 achievement'
        }
      },
      {
        user_id: dougValet.id,
        badge_type: 'platform-owner',
        permissions: { 
          owner: true, 
          admin: true, 
          full_access: true,
          dev_access: true,
          schema_edit: true,
          manage_valets: true,
          approve_assignments: true,
          admin_panel: true,
          phone_access: true
        },
        status: 'active',
        granted_at: new Date().toISOString(),
        metadata: { 
          type: 'role', 
          level: 'owner',
          granted_by: 'system',
          reason: 'Platform owner and architect'
        }
      }
    ];

    // Check if badges already exist and add missing ones
    for (const badge of godBadges) {
      const { data: existing } = await supabase
        .from('user_badges')
        .select('id')
        .eq('user_id', dougValet.id)
        .eq('badge_type', badge.badge_type)
        .maybeSingle();

      if (!existing) {
        const { error: badgeError } = await supabase
          .from('user_badges')
          .insert(badge);

        if (badgeError) {
          console.log(`⚠️ Error adding ${badge.badge_type} badge:`, badgeError.message);
        } else {
          console.log(`✅ Added ${badge.badge_type} badge`);
        }
      } else {
        console.log(`ℹ️ ${badge.badge_type} badge already exists`);
      }
    }

    // 4. Add XP transaction for the level boost
    console.log('\n4️⃣ Recording XP transaction...');
    const xpTransaction = {
      user_id: dougValet.id,
      valet_id: dougValet.id,
      amount: 1000000,
      action: 'legend_status_grant',
      transaction_type: 'system_grant',
      source: 'admin_script',
      level_before: dougValet.level || 1,
      level_after: 100,
      created_at: new Date().toISOString(),
      metadata: {
        xp_source: 'system_grant',
        awarded_by: 'fix_doug_legend_status_script',
        reason: 'Platform owner legend status'
      }
    };

    const { error: xpError } = await supabase
      .from('xp_transactions')
      .insert(xpTransaction);

    if (xpError) {
      console.log('⚠️ Error recording XP transaction:', xpError.message);
    } else {
      console.log('✅ Recorded XP transaction');
    }

    // 5. Summary
    console.log('\n🎉 Doug\'s Legend Status Fixed!');
    console.log('📊 New Stats:');
    console.log('   • Level: 100 (Legend)');
    console.log('   • XP: 1,000,000');
    console.log('   • Earnings: $100,000');
    console.log('   • Badges: god-mode, legend, platform-owner + existing badges');
    console.log('   • Title: Should now show as Legend/God status');

    console.log('\n🔄 Next Steps:');
    console.log('1. Restart the GSEAT Pro app');
    console.log('2. Check that your profile shows Level 100');
    console.log('3. Verify you have god/legend badges');
    console.log('4. Test that all features are accessible');

  } catch (error) {
    console.error('❌ Error fixing Doug\'s legend status:', error);
  }
}

fixDougLegendStatus();
