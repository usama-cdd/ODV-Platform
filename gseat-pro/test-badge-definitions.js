const { createClient } = require('@supabase/supabase-js');

const supabaseUrl = 'https://bmmfmmdpphbndezgugtx.supabase.co';
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImJtbWZtbWRwcGhibmRlemd1Z3R4Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTUxNzEzMzAsImV4cCI6MjA3MDc0NzMzMH0.esC_sPd7Hs79OmGPBMPxQRcB-bSFB4OV_x-B0wmFZCM';

const supabase = createClient(supabaseUrl, supabaseKey);

async function queryBadgeDefinitions() {
  console.log('🔍 Querying badge_definitions table...');

  const { data, error } = await supabase
    .from('badge_definitions')
    .select('*')
    .in('badge_type', ['odv-phone', 'architect'])
    .order('badge_type');

  if (error) {
    console.error('❌ Error:', error);
    return;
  }

  console.log(`\n✅ Found ${data.length} badge definition(s):`);
  console.log(JSON.stringify(data, null, 2));

  // Also check all badge_definitions
  console.log('\n🔍 Checking all badge_definitions...');
  const { data: allData, error: allError } = await supabase
    .from('badge_definitions')
    .select('badge_type, badge_name')
    .order('badge_type');

  if (allError) {
    console.error('❌ Error:', allError);
    return;
  }

  console.log(`\n✅ Total badge definitions: ${allData.length}`);
  console.log('Badge types available:');
  allData.forEach(b => console.log(`  - ${b.badge_type}: ${b.badge_name}`));
}

queryBadgeDefinitions();
