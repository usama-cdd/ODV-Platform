#!/usr/bin/env node

/**
 * Check Enhanced GSeat Pro Features
 * Simple file system check for enhanced components
 */

const fs = require('fs');
const path = require('path');

console.log('🚗 Checking GSeat Pro Enhanced Features');
console.log('=' .repeat(50));

function checkFile(filePath, description) {
  const fullPath = path.join(__dirname, filePath);
  const exists = fs.existsSync(fullPath);
  console.log(`${exists ? '✅' : '❌'} ${description}`);
  
  if (exists && filePath.endsWith('.jsx')) {
    try {
      const content = fs.readFileSync(fullPath, 'utf8');
      const lines = content.split('\n').length;
      console.log(`    📄 ${lines} lines`);
    } catch (e) {
      console.log(`    ⚠️ Could not read file`);
    }
  }
  
  return exists;
}

function checkEnhancedComponents() {
  console.log('\n🧩 Enhanced Components:');
  
  const components = [
    ['components/common/ActiveTicketCard.jsx', 'Enhanced Ticket Cards with Photos & Logos'],
    ['components/common/VehicleLogo.jsx', 'Vehicle Logo Component'],
    ['components/parking/ParkingLocationInput.jsx', 'Parking Location Input (Hybrid)'],
    ['components/parking/ParkingLocationMapPicker.jsx', 'Interactive Map Picker'],
    ['services/VehicleLogoService.js', 'Vehicle Logo Service'],
    ['services/ParkingLocationService.js', 'Parking Location Service'],
    ['screens/gseater/ParkingLocationDemoScreen.jsx', 'Parking Location Demo Screen']
  ];

  let allExist = true;
  components.forEach(([file, desc]) => {
    const exists = checkFile(file, desc);
    if (!exists) allExist = false;
  });

  return allExist;
}

function checkNavigation() {
  console.log('\n🧭 Navigation Integration:');
  
  const navPath = 'navigation/AppNavigator.jsx';
  if (checkFile(navPath, 'App Navigator')) {
    try {
      const content = fs.readFileSync(path.join(__dirname, navPath), 'utf8');
      
      const hasImport = content.includes('ParkingLocationDemoScreen');
      const hasRoute = content.includes('name="ParkingLocationDemo"');
      
      console.log(`${hasImport ? '✅' : '❌'} ParkingLocationDemoScreen Import`);
      console.log(`${hasRoute ? '✅' : '❌'} ParkingLocationDemo Route`);
      
      return hasImport && hasRoute;
    } catch (e) {
      console.log('❌ Could not read navigation file');
      return false;
    }
  }
  return false;
}

function checkDebugAccess() {
  console.log('\n🔧 Debug Access:');
  
  const debugPath = 'screens/debug/SetupArchitectScreen.jsx';
  if (checkFile(debugPath, 'Setup Architect Screen')) {
    try {
      const content = fs.readFileSync(path.join(__dirname, debugPath), 'utf8');
      const hasMapButton = content.includes('Test Parking Location Maps');
      
      console.log(`${hasMapButton ? '✅' : '❌'} Parking Map Test Button`);
      return hasMapButton;
    } catch (e) {
      console.log('❌ Could not read debug screen');
      return false;
    }
  }
  return false;
}

function checkDatabaseMigrations() {
  console.log('\n🗃️ Database Migrations:');
  
  const migrations = [
    ['database/migrations/enhance_parking_locations.sql', 'Enhanced Parking Tables Migration'],
    ['scripts/add-popular-car-makes.sql', 'Car Makes Data Script']
  ];

  let allExist = true;
  migrations.forEach(([file, desc]) => {
    const exists = checkFile(file, desc);
    if (!exists) allExist = false;
  });

  return allExist;
}

function checkTestFiles() {
  console.log('\n🧪 Test Files:');
  
  const tests = [
    ['test-parking-map-system.js', 'Parking Map System Test'],
    ['test-enhanced-tickets.js', 'Enhanced Tickets Test'],
    ['PARKING_LOCATION_MAP_SYSTEM.md', 'Parking System Documentation'],
    ['PARKING_MAP_INTEGRATION_GUIDE.md', 'Integration Guide']
  ];

  tests.forEach(([file, desc]) => {
    checkFile(file, desc);
  });
}

function generateStatusReport() {
  console.log('\n📊 Status Report:');
  console.log('-'.repeat(40));
  
  const componentsReady = checkEnhancedComponents();
  const navigationReady = checkNavigation();
  const debugReady = checkDebugAccess();
  const migrationsReady = checkDatabaseMigrations();
  
  console.log('\n🎯 Summary:');
  console.log(`Enhanced Components: ${componentsReady ? '✅ Ready' : '❌ Missing'}`);
  console.log(`Navigation Setup: ${navigationReady ? '✅ Ready' : '❌ Missing'}`);
  console.log(`Debug Access: ${debugReady ? '✅ Ready' : '❌ Missing'}`);
  console.log(`Database Migrations: ${migrationsReady ? '✅ Ready' : '❌ Missing'}`);
  
  const overallReady = componentsReady && navigationReady && debugReady;
  
  console.log('\n🚀 Overall Status:');
  if (overallReady) {
    console.log('✅ GSeat Pro Enhanced Features are READY!');
    console.log('\n📱 How to Test:');
    console.log('1. Start GSeat Pro: npm run android or npm run ios');
    console.log('2. Navigate to: Settings → Debug → Setup Architect');
    console.log('3. Tap: "🗺️ Test Parking Location Maps"');
    console.log('4. Test enhanced ticket cards in ticket lists');
    console.log('5. Try GPS pin drop parking functionality');
  } else {
    console.log('⚠️ Some features need integration');
    console.log('\n🔧 Next Steps:');
    if (!componentsReady) console.log('- Fix missing components');
    if (!navigationReady) console.log('- Add navigation routes');
    if (!debugReady) console.log('- Add debug access');
  }
}

// Run all checks
console.log('Starting comprehensive feature check...\n');

checkTestFiles();
generateStatusReport();

console.log('\n' + '='.repeat(50));
console.log('🎯 Enhanced GSeat Pro Feature Check Complete!');
