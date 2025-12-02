#!/usr/bin/env node

/**
 * Debug Phone Navigation Issues
 * Checks phone-related navigation setup and components
 */

const fs = require('fs');
const path = require('path');

console.log('📞 Debugging GSeat Pro Phone Navigation');
console.log('=' .repeat(50));

function checkFile(filePath, description) {
  const fullPath = path.join(__dirname, filePath);
  const exists = fs.existsSync(fullPath);
  console.log(`${exists ? '✅' : '❌'} ${description}`);
  return exists;
}

function checkPhoneComponents() {
  console.log('\n📱 Phone Components:');
  
  const components = [
    ['components/phone/PhoneButton.jsx', 'Phone Button (Floating Action)'],
    ['screens/phone/PhoneHomeScreen.jsx', 'Phone Home Screen'],
    ['screens/voice/PhoneScreen.jsx', 'Voice Phone Screen'],
    ['services/PhoneAccessService.js', 'Phone Access Service'],
    ['services/PhoneService.js', 'Phone Service'],
    ['services/TwilioVoiceService.js', 'Twilio Voice Service']
  ];

  let allExist = true;
  components.forEach(([file, desc]) => {
    const exists = checkFile(file, desc);
    if (!exists) allExist = false;
  });

  return allExist;
}

function checkNavigationSetup() {
  console.log('\n🧭 Navigation Setup:');
  
  const navPath = 'navigation/AppNavigator.jsx';
  if (checkFile(navPath, 'App Navigator')) {
    try {
      const content = fs.readFileSync(path.join(__dirname, navPath), 'utf8');
      
      // Check imports
      const hasPhoneHomeImport = content.includes('PhoneHomeScreen');
      const hasPhoneScreenImport = content.includes('PhoneScreen');
      
      // Check routes
      const hasPhoneHomeRoute = content.includes('name="PhoneHome"');
      const hasGSeatLineRoute = content.includes('name="GSeatLine"');
      
      console.log(`${hasPhoneHomeImport ? '✅' : '❌'} PhoneHomeScreen Import`);
      console.log(`${hasPhoneScreenImport ? '✅' : '❌'} PhoneScreen Import`);
      console.log(`${hasPhoneHomeRoute ? '✅' : '❌'} PhoneHome Route`);
      console.log(`${hasGSeatLineRoute ? '✅' : '❌'} GSeatLine Route`);
      
      return hasPhoneHomeImport && hasPhoneHomeRoute;
    } catch (e) {
      console.log('❌ Could not read navigation file');
      return false;
    }
  }
  return false;
}

function checkPhoneButtonNavigation() {
  console.log('\n🔘 Phone Button Navigation:');
  
  const buttonPath = 'components/phone/PhoneButton.jsx';
  if (checkFile(buttonPath, 'Phone Button')) {
    try {
      const content = fs.readFileSync(path.join(__dirname, buttonPath), 'utf8');
      
      // Check navigation call
      const navigationCall = content.match(/navigation\.navigate\(['"`]([^'"`]+)['"`]\)/);
      if (navigationCall) {
        const routeName = navigationCall[1];
        console.log(`📍 Button navigates to: "${routeName}"`);
        
        // Check if this route exists in navigation
        const navContent = fs.readFileSync(path.join(__dirname, 'navigation/AppNavigator.jsx'), 'utf8');
        const routeExists = navContent.includes(`name="${routeName}"`);
        
        console.log(`${routeExists ? '✅' : '❌'} Route "${routeName}" exists in navigation`);
        return routeExists;
      } else {
        console.log('❌ No navigation call found in PhoneButton');
        return false;
      }
    } catch (e) {
      console.log('❌ Could not read phone button file');
      return false;
    }
  }
  return false;
}

function checkPhoneServices() {
  console.log('\n🔧 Phone Services:');
  
  const services = [
    'services/PhoneAccessService.js',
    'services/PhoneService.js',
    'services/TwilioVoiceService.js'
  ];

  services.forEach(service => {
    if (checkFile(service, service.split('/').pop())) {
      try {
        const content = fs.readFileSync(path.join(__dirname, service), 'utf8');
        const hasSupabaseImport = content.includes('supabase');
        const hasExport = content.includes('export default') || content.includes('module.exports');
        
        console.log(`    ${hasSupabaseImport ? '✅' : '⚠️'} Supabase integration`);
        console.log(`    ${hasExport ? '✅' : '❌'} Proper export`);
      } catch (e) {
        console.log(`    ❌ Could not analyze ${service}`);
      }
    }
  });
}

function generateFixSuggestions() {
  console.log('\n🔧 Fix Suggestions:');
  console.log('-'.repeat(40));
  
  const componentsReady = checkPhoneComponents();
  const navigationReady = checkNavigationSetup();
  const buttonNavigationReady = checkPhoneButtonNavigation();
  
  if (!componentsReady) {
    console.log('❌ Missing phone components - check file paths');
  }
  
  if (!navigationReady) {
    console.log('❌ Navigation setup incomplete');
    console.log('   Fix: Add PhoneHomeScreen import and route to AppNavigator.jsx');
  }
  
  if (!buttonNavigationReady) {
    console.log('❌ Phone button navigation mismatch');
    console.log('   Fix: Update PhoneButton.jsx navigation call to match route name');
  }
  
  if (componentsReady && navigationReady && buttonNavigationReady) {
    console.log('✅ All phone navigation setup looks correct!');
    console.log('\n📱 Test Steps:');
    console.log('1. Start GSeat Pro app');
    console.log('2. Look for floating phone button (bottom right)');
    console.log('3. Tap phone button to test navigation');
    console.log('4. Check logcat for any remaining errors');
  }
}

function checkLogcatErrors() {
  console.log('\n📋 Common Logcat Errors & Solutions:');
  console.log('-'.repeat(40));
  
  console.log('🔍 If you see navigation errors, check for:');
  console.log('   • "The action \'NAVIGATE\' with payload {\"name\":\"PhoneHome\"} was not handled"');
  console.log('   • "There is no route defined for key PhoneHome"');
  console.log('   • Import/export errors in phone components');
  console.log('   • Missing dependencies (lucide-react-native, etc.)');
  
  console.log('\n🛠️ Quick Fixes:');
  console.log('   1. Restart Metro bundler: npm start --reset-cache');
  console.log('   2. Rebuild app: npm run android or npm run ios');
  console.log('   3. Check phone access permissions in badges table');
  console.log('   4. Verify Twilio configuration in environment');
}

// Run all checks
console.log('Starting phone navigation debug...\n');

checkPhoneServices();
generateFixSuggestions();
checkLogcatErrors();

console.log('\n' + '='.repeat(50));
console.log('📞 Phone Navigation Debug Complete!');
console.log('\n💡 Next: Test the phone button in GSeat Pro app');
console.log('   If still having issues, share the logcat output for specific error analysis');
