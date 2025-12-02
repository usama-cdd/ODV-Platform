const { createClient } = require('@supabase/supabase-js');

const supabaseUrl = 'https://bmmfmmdpphbndezgugtx.supabase.co';
const serviceKey = 'sb_secret_z57yGN2b8mcTaNB2Cn2aYw_9wahzKuZ';

// Create Supabase client with SERVICE ROLE key (bypasses RLS)
const supabase = createClient(supabaseUrl, serviceKey);

const DOUG_VALET_ID = 'f8877476-d40d-43af-9b1b-47132dc04615';

async function queryDougBadges() {
  console.log('🔍 Querying badge_assignments for Doug...\n');

  // Query 1: Raw badge_assignments data
  const { data: assignments, error: assignError } = await supabase
    .from('badge_assignments')
    .select('*')
    .eq('valet_id', DOUG_VALET_ID);

  if (assignError) {
    console.error('❌ Error querying badge_assignments:', assignError);
  } else {
    console.log(`✅ Found ${assignments.length} badge assignment(s):`);
    console.log(JSON.stringify(assignments, null, 2));
  }

  // Query 2: Badge assignments with joined badge_definitions (like ProfileHeader does)
  console.log('\n\n🔍 Querying with JOIN like ProfileHeader...\n');
  const { data: joinedData, error: joinError } = await supabase
    .from('badge_assignments')
    .select(`
      id,
      assigned_at,
      xp_earned,
      badge_definitions (
        id,
        badge_key,
        badge_name,
        badge_type,
        xp_reward
      )
    `)
    .eq('valet_id', DOUG_VALET_ID)
    .eq('is_active', true);

  if (joinError) {
    console.error('❌ Error with JOIN query:', joinError);
  } else {
    console.log(`✅ Found ${joinedData.length} badge(s) with JOIN:`);
    console.log(JSON.stringify(joinedData, null, 2));
  }

  // Query 3: Check badge_definitions
  console.log('\n\n🔍 Checking badge_definitions for architect and odv-phone...\n');
  const { data: definitions, error: defError } = await supabase
    .from('badge_definitions')
    .select('*')
    .in('badge_type', ['architect', 'odv-phone']);

  if (defError) {
    console.error('❌ Error querying badge_definitions:', defError);
  } else {
    console.log(`✅ Found ${definitions.length} badge definition(s):`);
    console.log(JSON.stringify(definitions, null, 2));
  }
}

queryDougBadges();
