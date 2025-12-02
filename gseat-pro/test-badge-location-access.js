/**
 * Test Badge-Based Location Access System
 * Run this to verify the location filtering works correctly
 */

import { supabase } from './utils/supabase';
import LocationAccessService from './services/LocationAccessService';

async function testLocationAccess() {
  console.log('🧪 Testing Badge-Based Location Access System...\n');

  try {
    // Get current user
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      console.log('❌ No authenticated user found');
      return;
    }

    console.log(`👤 Testing for user: ${user.email}`);

    // Get valet profile
    const { data: valetProfile } = await supabase
      .from('valets')
      .select('id, first_name, last_name')
      .eq('user_id', user.id)
      .single();

    if (!valetProfile) {
      console.log('❌ No valet profile found');
      return;
    }

    console.log(`🎫 Valet: ${valetProfile.first_name} ${valetProfile.last_name} (${valetProfile.id})\n`);

    // Test location access
    const locationAccess = await LocationAccessService.getAccessibleLocations(
      valetProfile.id,
      { includeOverride: true }
    );

    console.log('📊 Location Access Results:');
    console.log(`   Authorized Locations: ${locationAccess.authorizedLocations?.length || 0}`);
    console.log(`   Total Locations: ${locationAccess.allLocations?.length || 0}`);
    console.log(`   Has Override Access: ${locationAccess.hasOverrideAccess}`);
    console.log(`   Can Override: ${locationAccess.canOverride}\n`);

    if (locationAccess.error) {
      console.log(`❌ Error: ${locationAccess.error}\n`);
      return;
    }

    // Show authorized locations
    if (locationAccess.authorizedLocations?.length > 0) {
      console.log('✅ Authorized Locations (Badge Access):');
      locationAccess.authorizedLocations.forEach(loc => {
        console.log(`   • ${loc.display_name || loc.location_name} (${loc.id})`);
        if (loc.clients?.length > 0) {
          console.log(`     Clients: ${loc.clients.map(c => c.display_name || c.name).join(', ')}`);
        }
      });
      console.log('');
    } else {
      console.log('❌ No authorized locations found\n');
    }

    // Show override locations
    const overrideLocations = locationAccess.allLocations?.filter(
      loc => !locationAccess.authorizedLocations?.some(authLoc => authLoc.id === loc.id)
    ) || [];

    if (overrideLocations.length > 0 && locationAccess.canOverride) {
      console.log('⚠️ Override Locations (Requires Approval):');
      overrideLocations.forEach(loc => {
        console.log(`   • ${loc.display_name || loc.location_name} (${loc.id})`);
      });
      console.log('');
    }

    // Test elevated access
    const hasElevated = await LocationAccessService.hasElevatedAccess(valetProfile.id);
    console.log(`🔑 Elevated Access (Council/KOT/Admin): ${hasElevated ? '✅ Yes' : '❌ No'}`);

    // Test specific location override requirement
    if (locationAccess.allLocations?.length > 0) {
      const testLocationId = locationAccess.allLocations[0].id;
      const requiresOverride = await LocationAccessService.requiresOverride(valetProfile.id, testLocationId);
      console.log(`🧪 Test Location Override Required: ${requiresOverride ? '⚠️ Yes' : '✅ No'}`);
    }

    console.log('\n✅ Badge-based location access test completed successfully!');

  } catch (error) {
    console.error('❌ Test failed:', error);
  }
}

// Run the test
testLocationAccess();
