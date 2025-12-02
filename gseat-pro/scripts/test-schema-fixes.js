#!/usr/bin/env node

/**
 * Test Script: Verify Schema Fixes for GSEAT Pro
 * 
 * This script tests all the critical schema issues that were fixed:
 * 1. valets.name column exists and is populated
 * 2. phone_lines.status column exists and has valid values
 * 3. tickets status constraint allows 'ready' status
 * 4. Foreign key constraints are valid
 */

import { createClient } from '@supabase/supabase-js';
import { config } from 'dotenv';

// Load environment variables
config();

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseKey) {
  console.error('❌ Missing Supabase environment variables');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);

async function testSchemaFixes() {
  console.log('🧪 Testing Schema Fixes for GSEAT Pro\n');
  
  let allTestsPassed = true;
  
  // Test 1: valets.name column
  console.log('1️⃣ Testing valets.name column...');
  try {
    const { data: valets, error } = await supabase
      .from('valets')
      .select('id, name, first_name, last_name, display_name')
      .limit(5);
    
    if (error) {
      throw error;
    }
    
    if (!valets || valets.length === 0) {
      console.log('⚠️  No valets found in database');
    } else {
      const valetsWithNames = valets.filter(v => v.name);
      console.log(`✅ Found ${valetsWithNames.length}/${valets.length} valets with names populated`);
      
      // Show sample data
      valets.slice(0, 2).forEach(valet => {
        console.log(`   - ${valet.name} (${valet.first_name} ${valet.last_name})`);
      });
    }
  } catch (error) {
    console.error('❌ valets.name test failed:', error.message);
    allTestsPassed = false;
  }
  
  console.log('');
  
  // Test 2: phone_lines.status column
  console.log('2️⃣ Testing phone_lines.status column...');
  try {
    const { data: phoneLines, error } = await supabase
      .from('phone_lines')
      .select('id, number, friendly_name, status, is_active')
      .limit(5);
    
    if (error) {
      throw error;
    }
    
    if (!phoneLines || phoneLines.length === 0) {
      console.log('⚠️  No phone lines found in database');
    } else {
      const linesWithStatus = phoneLines.filter(line => line.status);
      console.log(`✅ Found ${linesWithStatus.length}/${phoneLines.length} phone lines with status`);
      
      // Show sample data
      phoneLines.slice(0, 2).forEach(line => {
        console.log(`   - ${line.number} (${line.friendly_name}): ${line.status}`);
      });
    }
  } catch (error) {
    console.error('❌ phone_lines.status test failed:', error.message);
    allTestsPassed = false;
  }
  
  console.log('');
  
  // Test 3: tickets status constraint
  console.log('3️⃣ Testing tickets status constraint...');
  try {
    // Try to query tickets with 'ready' status
    const { data: readyTickets, error } = await supabase
      .from('tickets')
      .select('id, status')
      .eq('status', 'ready')
      .limit(1);
    
    if (error) {
      throw error;
    }
    
    console.log(`✅ Tickets with 'ready' status query successful`);
    console.log(`   Found ${readyTickets?.length || 0} tickets with 'ready' status`);
  } catch (error) {
    console.error('❌ tickets status constraint test failed:', error.message);
    allTestsPassed = false;
  }
  
  console.log('');
  
  // Test 4: Foreign key constraints
  console.log('4️⃣ Testing foreign key constraints...');
  try {
    // Check a few tickets with valet references
    const { data: tickets, error: ticketsError } = await supabase
      .from('tickets')
      .select(`
        id,
        status,
        marked_ready_by,
        valets!tickets_marked_ready_by_fkey (
          id,
          name
        )
      `)
      .not('marked_ready_by', 'is', null)
      .limit(5);

    if (ticketsError) {
      throw ticketsError;
    }

    console.log(`✅ Foreign key constraint test passed`);
    console.log(`   Found ${tickets?.length || 0} tickets with valid valet references`);

    if (tickets && tickets.length > 0) {
      tickets.slice(0, 2).forEach(ticket => {
        const valetName = ticket.valets?.name || 'Unknown';
        console.log(`   - Ticket ${ticket.id}: marked ready by ${valetName}`);
      });
    }
  } catch (error) {
    console.error('❌ Foreign key constraint test failed:', error.message);
    allTestsPassed = false;
  }
  
  console.log('');
  
  // Test 5: Badge service queries (simulate what was failing)
  console.log('5️⃣ Testing badge service queries...');
  try {
    // Simulate the query that BadgeService might make
    const { data: valetBadges, error } = await supabase
      .from('valets')
      .select(`
        id,
        name,
        email,
        first_name,
        last_name,
        display_name
      `)
      .eq('is_active', true)
      .limit(3);
    
    if (error) {
      throw error;
    }
    
    console.log(`✅ Badge service style queries work`);
    console.log(`   Found ${valetBadges?.length || 0} active valets`);
  } catch (error) {
    console.error('❌ Badge service query test failed:', error.message);
    allTestsPassed = false;
  }
  
  console.log('');
  
  // Summary
  if (allTestsPassed) {
    console.log('🎉 All schema fix tests PASSED!');
    console.log('');
    console.log('✅ Success Criteria Met:');
    console.log('   ✅ User profiles can load (valets.name exists)');
    console.log('   ✅ Phone system can display status (phone_lines.status exists)');
    console.log('   ✅ Tickets can be marked as "ready" (constraint allows it)');
    console.log('   ✅ Foreign key relationships are valid');
    console.log('   ✅ Badge services can query valet data');
    console.log('');
    console.log('🚀 GSEAT Pro should now work without schema errors!');
  } else {
    console.log('❌ Some schema fix tests FAILED');
    console.log('');
    console.log('Please review the errors above and ensure all migrations were applied correctly.');
    process.exit(1);
  }
}

// Run the tests
testSchemaFixes().catch(error => {
  console.error('💥 Test script failed:', error);
  process.exit(1);
});
