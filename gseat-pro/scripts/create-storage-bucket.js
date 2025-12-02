#!/usr/bin/env node

/**
 * Create Radio Audio Storage Bucket
 * Creates the storage bucket needed for radio audio files
 */

const { createClient } = require('@supabase/supabase-js');
require('dotenv').config();

// Load environment variables - use SERVICE_ROLE_KEY for admin operations
const supabaseUrl = process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseKey) {
  console.error('❌ SUPABASE_SERVICE_ROLE_KEY not found in environment variables');
  console.error('Please add it to your .env file');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);

async function createRadioStorageBucket() {
  console.log('🎵 Creating Radio Audio Storage Bucket');
  console.log('=====================================');

  try {
    // Check if bucket already exists
    const { data: buckets, error: listError } = await supabase.storage.listBuckets();
    
    if (listError) {
      console.error('❌ Failed to list buckets:', listError.message);
      return false;
    }

    const existingBucket = buckets.find(b => b.id === 'radio-audio');
    
    if (existingBucket) {
      console.log('✅ radio-audio bucket already exists');
      return true;
    }

    // Create the bucket
    const { data, error } = await supabase.storage.createBucket('radio-audio', {
      public: true,
      allowedMimeTypes: ['audio/wav', 'audio/mp3', 'audio/m4a', 'audio/webm'],
      fileSizeLimit: 10485760 // 10MB
    });

    if (error) {
      console.error('❌ Failed to create bucket:', error.message);
      return false;
    }

    console.log('✅ radio-audio bucket created successfully!');
    console.log('📋 Bucket configuration:');
    console.log('  - Public: true');
    console.log('  - Allowed types: audio/wav, audio/mp3, audio/m4a, audio/webm');
    console.log('  - Size limit: 10MB');
    
    return true;

  } catch (err) {
    console.error('❌ Unexpected error:', err.message);
    return false;
  }
}

// Run the bucket creation
createRadioStorageBucket()
  .then(success => {
    if (success) {
      console.log('\n🎉 Storage bucket setup complete!');
      console.log('Real Rap Radio can now upload and store audio files.');
    } else {
      console.log('\n⚠️  Storage bucket creation failed.');
      console.log('You may need to create it manually in the Supabase dashboard.');
    }
    process.exit(success ? 0 : 1);
  })
  .catch(error => {
    console.error('❌ Script failed:', error);
    process.exit(1);
  });
