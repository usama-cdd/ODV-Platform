#!/usr/bin/env node

/**
 * Test Enhanced GSeat Pro Features
 * Verifies that all enhanced UI components and services are working
 */

const { supabase } = require('./utils/supabase');

console.log('🚗 Testing GSeat Pro Enhanced Features');
console.log('=' .repeat(50));

async function testEnhancedFeatures() {
  try {
    // Test 1: Check vehicle makes database
    console.log('\n1️⃣ Testing Vehicle Makes Database...');
    const { data: vehicleMakes, error: makesError } = await supabase
      .from('vehicle_makes')
      .select('*')
      .limit(5);

    if (makesError) {
      console.log('❌ Vehicle makes query failed:', makesError.message);
    } else {
      console.log(`✅ Found ${vehicleMakes.length} vehicle makes (showing first 5):`);
      vehicleMakes.forEach(make => {
        console.log(`   - ${make.make_name}: ${make.logo_svg ? 'Has Logo' : 'No Logo'}`);
      });
    }

    // Test 2: Check parking zones
    console.log('\n2️⃣ Testing Parking Zones...');
    const { data: parkingZones, error: zonesError } = await supabase
      .from('parking_zones')
      .select('*')
      .limit(5);

    if (zonesError) {
      console.log('❌ Parking zones query failed:', zonesError.message);
    } else {
      console.log(`✅ Found ${parkingZones.length} parking zones (showing first 5):`);
      parkingZones.forEach(zone => {
        console.log(`   - ${zone.zone_name} (${zone.zone_code}) at location ${zone.location_id?.slice(-8)}`);
      });
    }

    // Test 3: Check enhanced tickets
    console.log('\n3️⃣ Testing Enhanced Tickets...');
    const { data: tickets, error: ticketsError } = await supabase
      .from('tickets')
      .select('*')
      .not('photo_url', 'is', null)
      .limit(5);

    if (ticketsError) {
      console.log('❌ Enhanced tickets query failed:', ticketsError.message);
    } else {
      console.log(`✅ Found ${tickets.length} tickets with photos (showing first 5):`);
      tickets.forEach(ticket => {
        console.log(`   - ${ticket.vehicle_make} ${ticket.vehicle_model} (${ticket.license_plate})`);
        console.log(`     Photo: ${ticket.photo_url ? 'Yes' : 'No'}`);
        console.log(`     GPS: ${ticket.parking_coordinates ? 'Yes' : 'No'}`);
      });
    }

    // Test 4: Check parking sessions
    console.log('\n4️⃣ Testing Parking Sessions...');
    const { data: sessions, error: sessionsError } = await supabase
      .from('parking_sessions')
      .select('*')
      .limit(3);

    if (sessionsError) {
      console.log('❌ Parking sessions query failed:', sessionsError.message);
    } else {
      console.log(`✅ Found ${sessions.length} parking sessions (showing first 3):`);
      sessions.forEach(session => {
        console.log(`   - ${session.formatted_location} (${session.parking_method})`);
        if (session.coordinates) {
          console.log(`     GPS: ${session.coordinates.latitude}, ${session.coordinates.longitude}`);
        }
      });
    }

    // Test 5: Database statistics
    console.log('\n5️⃣ Database Statistics...');
    
    const { data: stats } = await supabase.rpc('get_enhanced_stats', {});
    
    if (!stats) {
      // Fallback to individual queries
      const { count: totalTickets } = await supabase
        .from('tickets')
        .select('*', { count: 'exact', head: true });
      
      const { count: ticketsWithPhotos } = await supabase
        .from('tickets')
        .select('*', { count: 'exact', head: true })
        .not('photo_url', 'is', null);
      
      const { count: totalMakes } = await supabase
        .from('vehicle_makes')
        .select('*', { count: 'exact', head: true });
      
      const { count: totalZones } = await supabase
        .from('parking_zones')
        .select('*', { count: 'exact', head: true });

      console.log(`   📊 Total Tickets: ${totalTickets}`);
      console.log(`   📸 Tickets with Photos: ${ticketsWithPhotos}`);
      console.log(`   🚗 Vehicle Makes: ${totalMakes}`);
      console.log(`   🅿️ Parking Zones: ${totalZones}`);
    }

    console.log('\n✅ All Enhanced Features Test Complete!');
    console.log('🎯 Ready for GSeat Pro testing');

  } catch (error) {
    console.error('❌ Test failed:', error);
  }
}

async function testComponentIntegration() {
  console.log('\n🧩 Testing Component Integration...');
  console.log('-'.repeat(40));

  const components = [
    'components/common/ActiveTicketCard.jsx',
    'components/common/VehicleLogo.jsx',
    'components/parking/ParkingLocationInput.jsx',
    'components/parking/ParkingLocationMapPicker.jsx',
    'services/VehicleLogoService.js',
    'services/ParkingLocationService.js',
    'screens/gseater/ParkingLocationDemoScreen.jsx'
  ];

  const fs = require('fs');
  const path = require('path');

  components.forEach(component => {
    const filePath = path.join(__dirname, component);
    if (fs.existsSync(filePath)) {
      console.log(`✅ ${component}`);
    } else {
      console.log(`❌ ${component} - Missing!`);
    }
  });

  console.log('\n📱 Navigation Integration:');
  const navPath = path.join(__dirname, 'navigation/AppNavigator.jsx');
  if (fs.existsSync(navPath)) {
    const navContent = fs.readFileSync(navPath, 'utf8');
    if (navContent.includes('ParkingLocationDemo')) {
      console.log('✅ ParkingLocationDemo screen added to navigation');
    } else {
      console.log('❌ ParkingLocationDemo screen not in navigation');
    }
  }
}

// Run tests
async function runAllTests() {
  await testEnhancedFeatures();
  await testComponentIntegration();
  
  console.log('\n🚀 Next Steps:');
  console.log('1. Start GSeat Pro app: npm run android or npm run ios');
  console.log('2. Navigate to Debug → Setup Architect');
  console.log('3. Tap "🗺️ Test Parking Location Maps"');
  console.log('4. Test enhanced ticket cards in ticket list');
  console.log('5. Try parking location map functionality');
  
  process.exit(0);
}

runAllTests().catch(console.error);
