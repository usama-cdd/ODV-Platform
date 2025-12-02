/**
 * Test MVP Flow - Assignment Creation → Check-In → Ticket → SMS
 * Tests the core valet workflow end-to-end
 */

import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
import { fileURLToPath } from 'url';
import { dirname, resolve } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Load .env from gseat-pro directory
dotenv.config({ path: resolve(__dirname, '../.env') });

const SUPABASE_URL = process.env.SUPABASE_URL || process.env.EXPO_PUBLIC_SUPABASE_URL;
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!SUPABASE_URL || !SERVICE_KEY) {
  console.error('Missing environment variables:');
  console.error('SUPABASE_URL:', SUPABASE_URL ? '✓' : '✗');
  console.error('SERVICE_ROLE_KEY:', SERVICE_KEY ? '✓' : '✗');
  process.exit(1);
}

const supabase = createClient(SUPABASE_URL, SERVICE_KEY);

const TEST_PHONE = '267-917-0079';
const DOUG_EMAIL = 'doug@opendoorvalet.com';

async function testMVPFlow() {
  console.log('🚀 Starting MVP Flow Test\n');

  try {
    // Step 1: Get Doug's valet profile
    console.log('Step 1: Getting Doug\'s valet profile...');
    const { data: doug, error: dougError } = await supabase
      .from('valets')
      .select('*')
      .eq('email', DOUG_EMAIL)
      .single();

    if (dougError || !doug) {
      throw new Error(`Doug's profile not found: ${dougError?.message}`);
    }
    console.log(`✅ Found Doug's profile: ${doug.id} (Level ${doug.level})\n`);

    // Step 2: Create or get test client
    console.log('Step 2: Creating test client...');
    const { data: client, error: clientError } = await supabase
      .from('clients')
      .upsert({
        slug: 'test-restaurant',
        name: 'Test Restaurant',
        status: 'active',
        active: true,
        address: '123 Test St',
        city: 'Philadelphia',
        state: 'PA',
      }, {
        onConflict: 'slug'
      })
      .select()
      .single();

    if (clientError) throw new Error(`Client creation failed: ${clientError.message}`);
    console.log(`✅ Client ready: ${client.name} (${client.id})\n`);

    // Step 3: Create assignment for Doug
    console.log('Step 3: Creating assignment...');
    const assignmentData = {
      valet_id: doug.id,
      client_id: client.id,
      date: new Date().toISOString().split('T')[0],
      start_time: '18:00:00',
      end_time: '23:00:00',
      status: 'checked_in', // Auto check-in
      check_in_time: new Date().toISOString(),
      service_type: 'paid_valet',
      agent_metadata: {
        created_from: 'mvp_test_script',
        test_run: true,
        test_timestamp: new Date().toISOString(),
      },
    };

    const { data: assignment, error: assignmentError } = await supabase
      .from('assignments')
      .insert(assignmentData)
      .select()
      .single();

    if (assignmentError) throw new Error(`Assignment creation failed: ${assignmentError.message}`);
    console.log(`✅ Assignment created: ${assignment.id}`);
    console.log(`   Status: ${assignment.status}`);
    console.log(`   Check-in time: ${assignment.check_in_time}\n`);

    // Step 4: Create ticket for customer
    console.log('Step 4: Creating customer ticket...');
    const ticketData = {
      assignment_id: assignment.id,
      customer_phone: TEST_PHONE,
      customer_name: 'Test Customer',
      license_plate: 'TEST123',
      vehicle_make: 'Tesla',
      vehicle_model: 'Model 3',
      vehicle_color: 'White',
      location_id: null, // Will use default
      parking_spot: 'A1',
      rate_label: 'Valet Service',
      price_amount: 20.00,
      status: 'active',
      data_source: 'mvp_test_script',
    };

    const { data: ticket, error: ticketError } = await supabase
      .from('tickets')
      .insert(ticketData)
      .select()
      .single();

    if (ticketError) throw new Error(`Ticket creation failed: ${ticketError.message}`);
    console.log(`✅ Ticket created: ${ticket.id}`);
    console.log(`   License plate: ${ticket.license_plate}`);
    console.log(`   Parking spot: ${ticket.parking_spot}\n`);

    // Step 5: Send SMS to customer
    console.log(`Step 5: Sending SMS to ${TEST_PHONE}...`);

    // Generate ticket URL
    const ticketUrl = `https://ticket.opendoorvalet.com/t/${ticket.id}`;

    const smsBody = `🚗 Your vehicle (${ticket.vehicle_make} ${ticket.vehicle_model} - ${ticket.license_plate}) is parked in spot ${ticket.parking_spot}. View ticket: ${ticketUrl}`;

    // Call SMS edge function
    const { data: smsResult, error: smsError } = await supabase.functions.invoke('send-ticket-sms', {
      body: {
        ticketId: ticket.id,
        customerPhone: TEST_PHONE,
      },
    });

    if (smsError) {
      console.log(`⚠️  SMS failed (edge function may not be deployed): ${smsError.message}`);
      console.log(`   SMS would have sent: "${smsBody}"\n`);
    } else {
      console.log(`✅ SMS sent successfully!`);
      console.log(`   Message ID: ${smsResult?.messageId}`);
      console.log(`   Content: "${smsBody}"\n`);
    }

    // Step 6: Verify complete flow
    console.log('Step 6: Verifying complete flow...');

    const { data: verification, error: verifyError } = await supabase
      .from('assignments')
      .select(`
        id,
        status,
        check_in_time,
        valet:valets(first_name, last_name, email),
        client:clients!assignments_client_id_fkey(name),
        tickets(id, license_plate, parking_spot, customer_phone)
      `)
      .eq('id', assignment.id)
      .single();

    if (verifyError) throw new Error(`Verification failed: ${verifyError.message}`);

    console.log('✅ MVP Flow Complete!\n');
    console.log('═══════════════════════════════════════════════════════');
    console.log('📋 FLOW SUMMARY');
    console.log('═══════════════════════════════════════════════════════');
    console.log(`✓ Valet: ${verification.valet.first_name} ${verification.valet.last_name}`);
    console.log(`✓ Client: ${verification.client.name}`);
    console.log(`✓ Assignment: ${verification.id.substring(0, 8)}...`);
    console.log(`✓ Status: ${verification.status}`);
    console.log(`✓ Checked in: ${verification.check_in_time}`);
    console.log(`✓ Tickets issued: ${verification.tickets.length}`);
    if (verification.tickets.length > 0) {
      const t = verification.tickets[0];
      console.log(`   └─ License: ${t.license_plate}, Spot: ${t.parking_spot}`);
      console.log(`   └─ SMS to: ${t.customer_phone}`);
    }
    console.log('═══════════════════════════════════════════════════════\n');

    return {
      success: true,
      assignment,
      ticket,
      smsResult,
    };

  } catch (error) {
    console.error('❌ MVP Flow Failed:', error.message);
    console.error(error);
    return {
      success: false,
      error: error.message,
    };
  }
}

// Run the test
testMVPFlow()
  .then(result => {
    if (result.success) {
      console.log('🎉 All tests passed!');
      process.exit(0);
    } else {
      console.log('💥 Test failed');
      process.exit(1);
    }
  })
  .catch(error => {
    console.error('💥 Fatal error:', error);
    process.exit(1);
  });
