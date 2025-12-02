/**
 * Schema Validation Script
 * Validates that the database schema matches code expectations
 * Run before builds to catch schema-code mismatches early
 */

import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
import { fileURLToPath } from 'url';
import { dirname, resolve } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

dotenv.config({ path: resolve(__dirname, '../.env') });

const SUPABASE_URL = process.env.SUPABASE_URL || process.env.EXPO_PUBLIC_SUPABASE_URL;
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!SUPABASE_URL || !SERVICE_KEY) {
  console.error('Missing environment variables');
  process.exit(1);
}

const supabase = createClient(SUPABASE_URL, SERVICE_KEY);

// Define expected schema
const EXPECTED_SCHEMA = {
  valets: {
    columns: ['id', 'auth_user_id', 'email', 'first_name', 'last_name', 'phone', 'status', 'total_xp', 'level', 'power_score', 'badges', 'created_at', 'updated_at'],
    required: ['id', 'auth_user_id', 'email', 'first_name', 'last_name', 'status', 'total_xp', 'level']
  },
  user_badges: {
    columns: ['id', 'user_id', 'badge_type', 'status', 'permissions', 'garage_access', 'granted_at', 'granted_by', 'metadata'],
    required: ['id', 'user_id', 'badge_type', 'status']
  },
  valet_badges: {
    columns: ['id', 'valet_id', 'badge_id', 'badge_type', 'earned_at', 'progress_when_earned', 'metadata'],
    required: ['id', 'valet_id', 'badge_type']
  },
  assignments: {
    columns: ['id', 'valet_id', 'client_id', 'date', 'start_time', 'end_time', 'status', 'check_in_time', 'check_out_time', 'location_id', 'service_type', 'created_at', 'updated_at'],
    required: ['id', 'valet_id', 'client_id', 'date', 'status']
  },
  tickets: {
    columns: ['id', 'assignment_id', 'customer_phone', 'customer_name', 'license_plate', 'vehicle_make', 'vehicle_model', 'vehicle_color', 'location_id', 'parking_spot', 'status', 'created_at', 'updated_at'],
    required: ['id', 'assignment_id', 'customer_phone', 'status']
  },
  clients: {
    columns: ['id', 'slug', 'name', 'status', 'active', 'address', 'city', 'state', 'created_at', 'updated_at'],
    required: ['id', 'slug', 'name', 'status']
  },
  locations: {
    columns: ['id', 'client_id', 'name', 'address', 'city', 'state', 'zip', 'created_at', 'updated_at'],
    required: ['id', 'client_id', 'name']
  }
};

async function getTableColumns(tableName) {
  try {
    // Try to query the table directly to get columns from actual data
    const { data: sampleData, error: queryError } = await supabase
      .from(tableName)
      .select('*')
      .limit(1);

    if (queryError) {
      // Check if it's a "table not found" error
      if (queryError.message.includes('does not exist') || queryError.code === 'PGRST204') {
        return { error: `Table '${tableName}' does not exist` };
      }
      return { error: queryError.message };
    }

    if (sampleData && sampleData.length > 0) {
      return { columns: Object.keys(sampleData[0]) };
    }

    // Table exists but is empty - need to use a different approach
    // Try HEAD request to get column metadata
    const response = await fetch(
      `${SUPABASE_URL}/rest/v1/${tableName}?select=*&limit=0`,
      {
        method: 'GET',
        headers: {
          'apikey': SERVICE_KEY,
          'Authorization': `Bearer ${SERVICE_KEY}`,
          'Prefer': 'return=representation'
        }
      }
    );

    if (!response.ok) {
      return { error: `HTTP ${response.status}: ${response.statusText}` };
    }

    // If we got a successful response, table exists but we need column info
    // This is a limitation - we'll mark it as warning
    return { columns: [], warning: 'Table exists but is empty - cannot verify columns' };

  } catch (err) {
    return { error: err.message };
  }
}

async function validateSchema() {
  console.log('🔍 Starting schema validation...\n');

  let hasErrors = false;
  const results = [];

  for (const [tableName, expectedSchema] of Object.entries(EXPECTED_SCHEMA)) {
    console.log(`Checking table: ${tableName}`);

    const { columns, error } = await getTableColumns(tableName);

    if (error) {
      console.error(`  ❌ Table not found or inaccessible: ${error}`);
      hasErrors = true;
      results.push({
        table: tableName,
        status: 'error',
        message: error
      });
      continue;
    }

    // Check for missing required columns
    const missingColumns = expectedSchema.required.filter(col => !columns.includes(col));

    if (missingColumns.length > 0) {
      console.error(`  ❌ Missing required columns: ${missingColumns.join(', ')}`);
      hasErrors = true;
      results.push({
        table: tableName,
        status: 'missing_columns',
        missing: missingColumns
      });
    } else {
      console.log(`  ✅ All required columns present`);
      results.push({
        table: tableName,
        status: 'ok',
        columns: columns.length
      });
    }

    // Check for extra columns (informational only)
    const extraColumns = columns.filter(col => !expectedSchema.columns.includes(col));
    if (extraColumns.length > 0) {
      console.log(`  ℹ️  Extra columns found: ${extraColumns.join(', ')}`);
    }

    console.log('');
  }

  console.log('═══════════════════════════════════════════════════════');
  console.log('📊 VALIDATION SUMMARY');
  console.log('═══════════════════════════════════════════════════════');

  const okTables = results.filter(r => r.status === 'ok').length;
  const errorTables = results.filter(r => r.status !== 'ok').length;

  console.log(`✅ Valid tables: ${okTables}`);
  console.log(`❌ Tables with issues: ${errorTables}`);

  if (hasErrors) {
    console.log('\n❌ SCHEMA VALIDATION FAILED');
    console.log('Fix schema issues before building the app');
    process.exit(1);
  } else {
    console.log('\n✅ SCHEMA VALIDATION PASSED');
    console.log('Database schema matches code expectations');
    process.exit(0);
  }
}

// Run validation
validateSchema().catch(error => {
  console.error('💥 Fatal error:', error);
  process.exit(1);
});
