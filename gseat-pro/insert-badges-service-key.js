const { createClient } = require('@supabase/supabase-js');

const supabaseUrl = 'https://api.opendoorvalet.com';
const serviceKey = 'sb_secret_z57yGN2b8mcTaNB2Cn2aYw_9wahzKuZ';

// Create Supabase client with SERVICE ROLE key (bypasses RLS)
const supabase = createClient(supabaseUrl, serviceKey);

const DOUG_VALET_ID = 'f8877476-d40d-43af-9b1b-47132dc04615';

async function insertBadges() {
  console.log('🎫 Inserting badges with SERVICE ROLE key (bypasses RLS)...\n');

  const badgesToInsert = [
    {
      valet_id: DOUG_VALET_ID,
      badge_type: 'architect',
      xp_earned: 100000,
      is_active: true,
      assignment_context: {
        reason: 'Platform architect role',
        granted_by: 'claude',
        granted_at: new Date().toISOString()
      }
    },
    {
      valet_id: DOUG_VALET_ID,
      badge_type: 'odv-phone',
      xp_earned: 500,
      is_active: true,
      assignment_context: {
        reason: 'Phone system access',
        granted_by: 'claude',
        granted_at: new Date().toISOString()
      }
    }
  ];

  const { data, error } = await supabase
    .from('badge_assignments')
    .insert(badgesToInsert)
    .select();

  if (error) {
    console.error('❌ Error inserting badges:', error);
    return;
  }

  console.log(`✅ Successfully inserted ${data.length} badges!`);
  console.log(JSON.stringify(data, null, 2));

  // Verify
  console.log('\n🔍 Verifying badges in database...');
  const { data: verifyData, error: verifyError } = await supabase
    .from('badge_assignments')
    .select(`
      id,
      valet_id,
      badge_type,
      xp_earned,
      assigned_at,
      is_active
    `)
    .eq('valet_id', DOUG_VALET_ID);

  if (verifyError) {
    console.error('❌ Error verifying:', verifyError);
    return;
  }

  console.log(`\n✅ Doug now has ${verifyData.length} badge(s) in database:`);
  verifyData.forEach(b => {
    console.log(`  - ${b.badge_type} (${b.xp_earned} XP)`);
  });
}

insertBadges();
