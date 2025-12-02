// Apply migration to fix ticket_number column type
const { createClient } = require('@supabase/supabase-js');
const fs = require('fs');
const path = require('path');

// Load environment variables
require('dotenv').config();

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
const supabaseKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseKey) {
  console.error('❌ Missing Supabase credentials in .env file');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);

async function applyMigration() {
  console.log('🔧 Applying ticket_number BIGINT migration...\n');

  // Read migration SQL
  const migrationPath = path.join(__dirname, 'supabase', 'migrations', '20251027_fix_ticket_number_bigint.sql');
  const sql = fs.readFileSync(migrationPath, 'utf8');

  console.log('📄 Migration SQL:');
  console.log(sql);
  console.log('\n');

  try {
    // Execute the ALTER TABLE command
    const alterSql = 'ALTER TABLE tickets ALTER COLUMN ticket_number TYPE BIGINT;';
    console.log('Executing:', alterSql);

    const { data, error } = await supabase.rpc('exec_sql', { sql_query: alterSql });

    if (error) {
      console.error('❌ Error executing migration:', error);

      // Try alternative method - direct query
      console.log('\n🔄 Trying alternative method...');
      const { error: error2 } = await supabase
        .from('tickets')
        .select('count', { count: 'exact', head: true });

      if (error2) {
        console.error('❌ Alternative method failed:', error2);
        process.exit(1);
      }

      console.log('⚠️  Cannot execute DDL via anon key. Please run this SQL manually in Supabase Dashboard:');
      console.log('\n' + alterSql + '\n');
      console.log('Go to: https://app.supabase.com/project/bmmfmmdpphbndezgugtx/sql');
      process.exit(1);
    }

    console.log('✅ Migration applied successfully!');

    // Verify the change
    const { data: columns, error: verifyError } = await supabase
      .from('information_schema.columns')
      .select('column_name, data_type')
      .eq('table_name', 'tickets')
      .eq('column_name', 'ticket_number');

    if (verifyError) {
      console.log('⚠️  Could not verify migration (but it may have succeeded)');
    } else {
      console.log('\n📊 Verification:', columns);
    }

  } catch (error) {
    console.error('❌ Unexpected error:', error);
    console.log('\n⚠️  Please run this SQL manually in Supabase Dashboard:');
    console.log('\nALTER TABLE tickets ALTER COLUMN ticket_number TYPE BIGINT;\n');
    console.log('Go to: https://app.supabase.com/project/bmmfmmdpphbndezgugtx/sql');
    process.exit(1);
  }
}

applyMigration();
