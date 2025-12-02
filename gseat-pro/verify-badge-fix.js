const { createClient } = require('@supabase/supabase-js');

const supabaseUrl = 'https://bmmfmmdpphbndezgugtx.supabase.co';
const serviceKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImJtbWZtbWRwcGhibmRlemd1Z3R4Iiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc1NTE3MTMzMCwiZXhwIjoyMDcwNzQ3MzMwfQ.rUv9tm8bx4XBmbUSCQPheVdSMnofSfzvC9yM9c2bB3Q';

const supabase = createClient(supabaseUrl, serviceKey);

const DOUG_VALET_ID = 'f8877476-d40d-43af-9b1b-47132dc04615';

async function verifyBadgeFix() {
  console.log('🔍 Testing FIXED query (using correct column names)...\n');

  const { data: badgeAssignments, error: badgeError } = await supabase
    .from('badge_assignments')
    .select(`
      id,
      assigned_at,
      xp_earned,
      badge_definitions (
        id,
        badge_type,
        name,
        category,
        xp_value
      )
    `)
    .eq('valet_id', DOUG_VALET_ID)
    .eq('is_active', true);

  if (badgeError) {
    console.error('❌ Error with FIXED query:', badgeError);
    return;
  }

  console.log(`✅ SUCCESS! Found ${badgeAssignments.length} badge(s) with FIXED query:\n`);
  console.log(JSON.stringify(badgeAssignments, null, 2));

  // Map like ProfileHeader does
  const badgesData = (badgeAssignments || []).map(assignment => ({
    id: assignment.id,
    type: assignment.badge_definitions?.badge_type || 'unknown',
    badge_type: assignment.badge_definitions?.badge_type || 'unknown',
    name: assignment.badge_definitions?.name || 'Badge',
    category: assignment.badge_definitions?.category || 'achievement',
    xp: assignment.xp_earned || assignment.badge_definitions?.xp_value || 0,
    earned_at: assignment.assigned_at,
    source: 'badge_assignments'
  }));

  console.log('\n📋 Mapped badge data (as ProfileHeader will see it):');
  console.log(JSON.stringify(badgesData, null, 2));
}

verifyBadgeFix();
