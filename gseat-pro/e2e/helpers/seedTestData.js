/**
 * Test Data Seeder for E2E Tests
 * Populates Supabase with test assignments, clients, locations
 */

import {createClient} from '@supabase/supabase-js';

// Load environment variables
const SUPABASE_URL = process.env.SUPABASE_URL || 'https://gfxymypqptgrktvbxfic.supabase.co';
const SUPABASE_SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!SUPABASE_SERVICE_KEY) {
  console.error('❌ SUPABASE_SERVICE_ROLE_KEY environment variable required');
  process.exit(1);
}

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_KEY);

const TEST_CLIENT_DATA = {
  id: 'test-client-001',
  name: 'Test Casino & Resort',
  display_name: 'Test Casino',
  logo_url: 'https://example.com/test-logo.png',
  status: 'active',
  metadata: {
    test: true,
    created_by: 'e2e-test-suite'
  }
};

const TEST_LOCATION_DATA = {
  id: 'test-location-001',
  client_id: 'test-client-001',
  location_name: 'Main Valet Stand',
  street_address: '1234 Test Blvd',
  city: 'Las Vegas',
  state: 'NV',
  zip_code: '89109',
  latitude: 36.1129,
  longitude: -115.1765,
  status: 'active',
  metadata: {
    test: true,
    geofence_radius: 100
  }
};

const TEST_VALET_DATA = {
  id: 'test-valet-001',
  email: 'testvalet@odv.com',
  first_name: 'Test',
  last_name: 'Valet',
  phone: '+15551234567',
  status: 'active',
  metadata: {
    test: true
  }
};

const TEST_ASSIGNMENT_DATA = {
  id: 'test-assignment-001',
  client_id: 'test-client-001',
  location_id: 'test-location-001',
  valet_id: null, // Available for pickup
  status: 'published',
  date: new Date().toISOString().split('T')[0],
  start_time: '18:00:00',
  end_time: '02:00:00',
  service_type: 'Valet Service',
  rate_amount: 150.00,
  rate_currency: 'USD',
  metadata: {
    test: true,
    description: 'Evening shift - High volume expected',
    requirements: ['Professional attire', 'Experience with luxury vehicles']
  }
};

/**
 * Seed all test data
 */
async function seedAllTestData() {
  console.log('🌱 Seeding test data for E2E tests...\n');

  try {
    // 1. Create test client
    console.log('Creating test client...');
    const {data: client, error: clientError} = await supabase
      .from('clients')
      .upsert(TEST_CLIENT_DATA, {onConflict: 'id'})
      .select()
      .single();

    if (clientError) {
      console.error('❌ Failed to create client:', clientError);
      throw clientError;
    }
    console.log('✅ Test client created:', client.id);

    // 2. Create test location
    console.log('Creating test location...');
    const {data: location, error: locationError} = await supabase
      .from('locations')
      .upsert(TEST_LOCATION_DATA, {onConflict: 'id'})
      .select()
      .single();

    if (locationError) {
      console.error('❌ Failed to create location:', locationError);
      throw locationError;
    }
    console.log('✅ Test location created:', location.id);

    // 3. Create test valet
    console.log('Creating test valet...');
    const {data: valet, error: valetError} = await supabase
      .from('valets')
      .upsert(TEST_VALET_DATA, {onConflict: 'id'})
      .select()
      .single();

    if (valetError) {
      console.error('❌ Failed to create valet:', valetError);
      throw valetError;
    }
    console.log('✅ Test valet created:', valet.id);

    // 4. Create test assignment (published, available for pickup)
    console.log('Creating test assignment...');
    const {data: assignment, error: assignmentError} = await supabase
      .from('assignments')
      .upsert(TEST_ASSIGNMENT_DATA, {onConflict: 'id'})
      .select()
      .single();

    if (assignmentError) {
      console.error('❌ Failed to create assignment:', assignmentError);
      throw assignmentError;
    }
    console.log('✅ Test assignment created:', assignment.id);

    // 5. Create additional test assignments for different statuses
    const additionalAssignments = [
      {
        ...TEST_ASSIGNMENT_DATA,
        id: 'test-assignment-002',
        valet_id: 'test-valet-001',
        status: 'accepted',
        metadata: {...TEST_ASSIGNMENT_DATA.metadata, test_status: 'accepted'}
      },
      {
        ...TEST_ASSIGNMENT_DATA,
        id: 'test-assignment-003',
        valet_id: 'test-valet-001',
        status: 'in_progress',
        check_in_time: new Date().toISOString(),
        metadata: {...TEST_ASSIGNMENT_DATA.metadata, test_status: 'in_progress'}
      }
    ];

    console.log('Creating additional test assignments...');
    for (const additionalAssignment of additionalAssignments) {
      const {data, error} = await supabase
        .from('assignments')
        .upsert(additionalAssignment, {onConflict: 'id'})
        .select()
        .single();

      if (error) {
        console.error(`❌ Failed to create assignment ${additionalAssignment.id}:`, error);
      } else {
        console.log(`✅ Test assignment created: ${data.id} (${data.status})`);
      }
    }

    console.log('\n✅ All test data seeded successfully!');
    console.log('\nTest Credentials:');
    console.log('  Email: testvalet@odv.com');
    console.log('  Password: testpass123');
    console.log('\nTest Data:');
    console.log('  Client ID:', client.id);
    console.log('  Location ID:', location.id);
    console.log('  Valet ID:', valet.id);
    console.log('  Assignment IDs: test-assignment-001, test-assignment-002, test-assignment-003');

  } catch (error) {
    console.error('\n❌ Error seeding test data:', error);
    process.exit(1);
  }
}

/**
 * Clean up all test data
 */
async function cleanupTestData() {
  console.log('🧹 Cleaning up test data...\n');

  try {
    // Delete in reverse order due to foreign keys
    console.log('Deleting test assignments...');
    const {error: assignmentError} = await supabase
      .from('assignments')
      .delete()
      .like('id', 'test-assignment-%');

    if (assignmentError) console.error('Warning:', assignmentError.message);
    else console.log('✅ Test assignments deleted');

    console.log('Deleting test valets...');
    const {error: valetError} = await supabase
      .from('valets')
      .delete()
      .like('id', 'test-valet-%');

    if (valetError) console.error('Warning:', valetError.message);
    else console.log('✅ Test valets deleted');

    console.log('Deleting test locations...');
    const {error: locationError} = await supabase
      .from('locations')
      .delete()
      .like('id', 'test-location-%');

    if (locationError) console.error('Warning:', locationError.message);
    else console.log('✅ Test locations deleted');

    console.log('Deleting test clients...');
    const {error: clientError} = await supabase
      .from('clients')
      .delete()
      .like('id', 'test-client-%');

    if (clientError) console.error('Warning:', clientError.message);
    else console.log('✅ Test clients deleted');

    console.log('\n✅ Test data cleanup complete!');

  } catch (error) {
    console.error('\n❌ Error cleaning up test data:', error);
    process.exit(1);
  }
}

// CLI commands
if (require.main === module) {
  const command = process.argv[2];

  if (command === 'seed') {
    seedAllTestData().then(() => process.exit(0));
  } else if (command === 'cleanup') {
    cleanupTestData().then(() => process.exit(0));
  } else {
    console.log('Usage:');
    console.log('  node seedTestData.js seed     - Seed test data');
    console.log('  node seedTestData.js cleanup  - Remove test data');
    process.exit(1);
  }
}

export {seedAllTestData, cleanupTestData};
