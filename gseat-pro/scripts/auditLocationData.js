/**
 * Location Data Audit Tool
 * Verifies all location addresses and coordinates for navigation accuracy
 *
 * Usage: node gseat-pro/scripts/auditLocationData.js
 */

const { createClient } = require('@supabase/supabase-js');

const SUPABASE_URL = process.env.SUPABASE_URL || 'https://bmmfmmdpphbndezgugtx.supabase.co';
const SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY || 'your-anon-key';

const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

/**
 * Reverse geocode coordinates to verify address
 * (For now, just validates that coordinates are reasonable)
 */
function validateCoordinates(lat, lon) {
  if (!lat || !lon) {
    return { valid: false, issue: 'Missing coordinates' };
  }

  // Basic validation: coordinates should be within valid ranges
  if (lat < -90 || lat > 90 || lon < -180 || lon > 180) {
    return { valid: false, issue: 'Coordinates out of valid range' };
  }

  // Check if coordinates are not zero (common placeholder)
  if (lat === 0 && lon === 0) {
    return { valid: false, issue: 'Coordinates are (0,0) - likely placeholder' };
  }

  return { valid: true, issue: null };
}

/**
 * Format address for display
 */
function formatAddress(location) {
  const parts = [
    location.street_address,
    location.city,
    location.state,
    location.zip_code
  ].filter(Boolean);

  return parts.join(', ') || 'No address';
}

/**
 * Audit all locations
 */
async function auditLocations() {
  console.log('🔍 Starting location data audit...\n');

  try {
    // Fetch all locations
    const { data: locations, error } = await supabase
      .from('locations')
      .select(`
        id,
        location_name,
        street_address,
        city,
        state,
        zip_code,
        latitude,
        longitude,
        status,
        client_id,
        clients (
          id,
          name,
          display_name
        )
      `)
      .order('location_name');

    if (error) throw error;

    console.log(`📊 Total locations: ${locations.length}\n`);

    const issues = [];
    const valid = [];

    locations.forEach((location) => {
      const coordValidation = validateCoordinates(location.latitude, location.longitude);
      const address = formatAddress(location);
      const clientName = location.clients?.display_name || location.clients?.name || 'Unknown';

      const locationInfo = {
        id: location.id,
        name: location.location_name,
        client: clientName,
        address: address,
        coordinates: {
          lat: location.latitude,
          lon: location.longitude
        },
        status: location.status,
        hasIssue: !coordValidation.valid || !location.street_address,
        issues: []
      };

      // Check for issues
      if (!coordValidation.valid) {
        locationInfo.issues.push(`❌ COORDINATES: ${coordValidation.issue}`);
      }

      if (!location.street_address) {
        locationInfo.issues.push('⚠️  MISSING: Street address');
      }

      if (!location.city) {
        locationInfo.issues.push('⚠️  MISSING: City');
      }

      if (!location.state) {
        locationInfo.issues.push('⚠️  MISSING: State');
      }

      if (locationInfo.hasIssue) {
        issues.push(locationInfo);
      } else {
        valid.push(locationInfo);
      }
    });

    // Print results
    console.log('═══════════════════════════════════════════════════════════');
    console.log(`✅ VALID LOCATIONS: ${valid.length}`);
    console.log('═══════════════════════════════════════════════════════════\n');

    valid.forEach((loc) => {
      console.log(`📍 ${loc.name}`);
      console.log(`   Client: ${loc.client}`);
      console.log(`   Address: ${loc.address}`);
      console.log(`   Coords: (${loc.coordinates.lat}, ${loc.coordinates.lon})`);
      console.log('');
    });

    console.log('\n═══════════════════════════════════════════════════════════');
    console.log(`❌ LOCATIONS WITH ISSUES: ${issues.length}`);
    console.log('═══════════════════════════════════════════════════════════\n');

    if (issues.length > 0) {
      issues.forEach((loc) => {
        console.log(`📍 ${loc.name} (${loc.client})`);
        console.log(`   ID: ${loc.id}`);
        console.log(`   Address: ${loc.address}`);
        console.log(`   Coords: (${loc.coordinates.lat}, ${loc.coordinates.lon})`);
        loc.issues.forEach(issue => console.log(`   ${issue}`));
        console.log('');
      });

      // Generate SQL fix template
      console.log('\n═══════════════════════════════════════════════════════════');
      console.log('📝 SQL FIX TEMPLATE');
      console.log('═══════════════════════════════════════════════════════════\n');

      console.log('-- Copy this template and fill in correct values:');
      issues.forEach((loc) => {
        console.log(`
-- Fix: ${loc.name}
UPDATE locations SET
  street_address = 'CORRECT_ADDRESS_HERE',
  city = 'CORRECT_CITY_HERE',
  state = 'CORRECT_STATE_HERE',
  zip_code = 'CORRECT_ZIP_HERE',
  latitude = 0.000000,  -- CORRECT_LATITUDE_HERE
  longitude = 0.000000  -- CORRECT_LONGITUDE_HERE
WHERE id = '${loc.id}';
        `);
      });
    }

    // Summary
    console.log('\n═══════════════════════════════════════════════════════════');
    console.log('📊 SUMMARY');
    console.log('═══════════════════════════════════════════════════════════');
    console.log(`Total Locations: ${locations.length}`);
    console.log(`✅ Valid: ${valid.length} (${Math.round(valid.length / locations.length * 100)}%)`);
    console.log(`❌ Issues: ${issues.length} (${Math.round(issues.length / locations.length * 100)}%)`);
    console.log('═══════════════════════════════════════════════════════════\n');

    // Check assignments with problematic locations
    if (issues.length > 0) {
      console.log('🔍 Checking assignments using locations with issues...\n');

      const issueLocationIds = issues.map(loc => loc.id);
      const { data: assignments, error: assignError } = await supabase
        .from('assignments')
        .select('id, date, status, valet_id, location_id, locations(location_name)')
        .in('location_id', issueLocationIds)
        .gte('date', new Date().toISOString().split('T')[0]) // Future assignments
        .order('date');

      if (!assignError && assignments.length > 0) {
        console.log(`⚠️  Found ${assignments.length} upcoming assignments with problematic locations:\n`);
        assignments.forEach((assignment) => {
          console.log(`   • ${assignment.date} - ${assignment.locations?.location_name || 'Unknown'} (Status: ${assignment.status})`);
        });
        console.log('');
      }
    }

    console.log('✅ Audit complete!\n');

  } catch (error) {
    console.error('❌ Error during audit:', error);
    process.exit(1);
  }
}

// Run audit
auditLocations()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error('Fatal error:', error);
    process.exit(1);
  });
