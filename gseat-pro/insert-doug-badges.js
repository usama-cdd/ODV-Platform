const { createClient } = require('@supabase/supabase-js');

const supabaseUrl = 'https://bmmfmmdpphbndezgugtx.supabase.co';
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImJtbWZtbWRwcGhibmRlemd1Z3R4Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTUxNzEzMzAsImV4cCI6MjA3MDc0NzMzMH0.esC_sPd7Hs79OmGPBMPxQRcB-bSFB4OV_x-B0wmFZCM';

const supabase = createClient(supabaseUrl, supabaseKey);

const DOUG_VALET_ID = 'f8877476-d40d-43af-9b1b-47132dc04615';

async function insertDougBadges() {
  console.log('🎫 Inserting badges for Doug...');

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

  console.log(`\n✅ Successfully inserted ${data.length} badges:`);
  console.log(JSON.stringify(data, null, 2));

  // Verify the insert
  console.log('\n🔍 Verifying badges were inserted...');
  const { data: verifyData, error: verifyError } = await supabase
    .from('badge_assignments')
    .select('*')
    .eq('valet_id', DOUG_VALET_ID);

  if (verifyError) {
    console.error('❌ Error verifying:', verifyError);
    return;
  }

  console.log(`\n✅ Doug now has ${verifyData.length} badge(s) in database`);
}

insertDougBadges();
