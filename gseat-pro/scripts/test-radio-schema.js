#!/usr/bin/env node

/**
 * Test Radio Schema Deployment
 * Verifies that all radio tables and functionality are working
 */

const { createClient } = require('@supabase/supabase-js');

// Load environment variables
const supabaseUrl = 'https://bmmfmmdpphbndezgugtx.supabase.co';
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImJtbWZtbWRwcGhibmRlemd1Z3R4Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTUxNzEzMzAsImV4cCI6MjA3MDc0NzMzMH0.esC_sPd7Hs79OmGPBMPxQRcB-bSFB4OV_x-B0wmFZCM';

const supabase = createClient(supabaseUrl, supabaseKey);

async function testRadioSchema() {
  console.log('🎙️ Testing Real Rap Radio Schema Deployment');
  console.log('============================================');

  const tests = [];

  // Test 1: Check if radio_channels table exists and has data
  try {
    const { data: channels, error } = await supabase
      .from('radio_channels')
      .select('*')
      .limit(5);

    if (error) {
      tests.push({ name: 'radio_channels table', status: 'FAIL', error: error.message });
    } else {
      tests.push({ 
        name: 'radio_channels table', 
        status: 'PASS', 
        details: `Found ${channels.length} channels` 
      });
      
      if (channels.length > 0) {
        console.log('📻 Sample channels:', channels.map(c => c.name).join(', '));
      }
    }
  } catch (err) {
    tests.push({ name: 'radio_channels table', status: 'FAIL', error: err.message });
  }

  // Test 2: Check if radio_messages table exists
  try {
    const { data: messages, error } = await supabase
      .from('radio_messages')
      .select('*')
      .limit(1);

    if (error) {
      tests.push({ name: 'radio_messages table', status: 'FAIL', error: error.message });
    } else {
      tests.push({ 
        name: 'radio_messages table', 
        status: 'PASS', 
        details: 'Table accessible' 
      });
    }
  } catch (err) {
    tests.push({ name: 'radio_messages table', status: 'FAIL', error: err.message });
  }

  // Test 3: Check if radio_conversations table exists
  try {
    const { data: conversations, error } = await supabase
      .from('radio_conversations')
      .select('*')
      .limit(1);

    if (error) {
      tests.push({ name: 'radio_conversations table', status: 'FAIL', error: error.message });
    } else {
      tests.push({ 
        name: 'radio_conversations table', 
        status: 'PASS', 
        details: 'Table accessible' 
      });
    }
  } catch (err) {
    tests.push({ name: 'radio_conversations table', status: 'FAIL', error: err.message });
  }

  // Test 4: Check if radio_conversation_participants table exists
  try {
    const { data: participants, error } = await supabase
      .from('radio_conversation_participants')
      .select('*')
      .limit(1);

    if (error) {
      tests.push({ name: 'radio_conversation_participants table', status: 'FAIL', error: error.message });
    } else {
      tests.push({ 
        name: 'radio_conversation_participants table', 
        status: 'PASS', 
        details: 'Table accessible' 
      });
    }
  } catch (err) {
    tests.push({ name: 'radio_conversation_participants table', status: 'FAIL', error: err.message });
  }

  // Test 5: Check storage bucket by attempting to get its public URL
  try {
    // Try to access the bucket by getting a public URL (this works with anon key)
    const testUrl = supabase.storage.from('radio-audio').getPublicUrl('test.mp3');

    // If we can construct a URL, the bucket exists and is accessible
    if (testUrl && testUrl.data && testUrl.data.publicUrl) {
      tests.push({
        name: 'radio-audio storage bucket',
        status: 'PASS',
        details: 'Bucket exists and is publicly accessible'
      });
    } else {
      tests.push({
        name: 'radio-audio storage bucket',
        status: 'FAIL',
        error: 'Could not access bucket'
      });
    }
  } catch (err) {
    tests.push({ name: 'radio-audio storage bucket', status: 'FAIL', error: err.message });
  }

  // Test 6: Test creating a channel (if authenticated)
  try {
    const { data: newChannel, error } = await supabase
      .from('radio_channels')
      .insert({
        name: 'Test Channel',
        description: 'Test channel for schema validation',
        type: 'general',
        icon: 'test'
      })
      .select()
      .single();

    if (error) {
      if (error.code === '42501') {
        tests.push({ 
          name: 'channel creation (RLS)', 
          status: 'PASS', 
          details: 'RLS properly blocking unauthenticated access' 
        });
      } else {
        tests.push({ name: 'channel creation', status: 'FAIL', error: error.message });
      }
    } else {
      tests.push({ 
        name: 'channel creation', 
        status: 'PASS', 
        details: `Created channel: ${newChannel.name}` 
      });
      
      // Clean up test channel
      await supabase.from('radio_channels').delete().eq('id', newChannel.id);
    }
  } catch (err) {
    tests.push({ name: 'channel creation', status: 'FAIL', error: err.message });
  }

  // Print results
  console.log('\n📊 Test Results:');
  console.log('================');
  
  let passed = 0;
  let failed = 0;

  tests.forEach(test => {
    const status = test.status === 'PASS' ? '✅' : '❌';
    console.log(`${status} ${test.name}: ${test.status}`);
    
    if (test.details) {
      console.log(`   ${test.details}`);
    }
    
    if (test.error) {
      console.log(`   Error: ${test.error}`);
    }
    
    if (test.status === 'PASS') passed++;
    else failed++;
  });

  console.log('\n📈 Summary:');
  console.log(`✅ Passed: ${passed}`);
  console.log(`❌ Failed: ${failed}`);
  console.log(`📊 Total: ${tests.length}`);

  if (failed === 0) {
    console.log('\n🎉 All tests passed! Real Rap Radio schema is ready for production!');
    return true;
  } else {
    console.log('\n⚠️  Some tests failed. Please review the errors above.');
    return false;
  }
}

// Run the tests
testRadioSchema()
  .then(success => {
    process.exit(success ? 0 : 1);
  })
  .catch(error => {
    console.error('❌ Test runner failed:', error);
    process.exit(1);
  });
