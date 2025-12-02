const { createClient } = require('@supabase/supabase-js');

const supabaseUrl = 'https://bmmfmmdpphbndezgugtx.supabase.co';
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImJtbWZtbWRwcGhibmRlemd1Z3R4Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTUxNzEzMzAsImV4cCI6MjA3MDc0NzMzMH0.esC_sPd7Hs79OmGPBMPxQRcB-bSFB4OV_x-B0wmFZCM';

const supabase = createClient(supabaseUrl, supabaseKey);

const DOUG_VALET_ID = 'f8877476-d40d-43af-9b1b-47132dc04615';

async function queryDougBadges() {
  console.log('🔍 Querying badge_assignments for Doug...');

  const { data, error } = await supabase
    .from('badge_assignments')
    .select('*')
    .eq('valet_id', DOUG_VALET_ID)
    .order('assigned_at', { ascending: false });

  if (error) {
    console.error('❌ Error:', error);
    return;
  }

  console.log(`\\n✅ Found ${data.length} badge assignment(s):`);
  console.log(JSON.stringify(data, null, 2));
}

queryDougBadges();
