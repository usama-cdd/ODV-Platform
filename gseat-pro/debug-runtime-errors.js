#!/usr/bin/env node

/**
 * Runtime Error Debugging Script
 * Monitors React Native app for runtime errors and provides debugging info
 */

const fs = require('fs');
const path = require('path');

console.log('🚀 G-Seat Pro Runtime Error Monitor');
console.log('=====================================');

// Common error patterns and their solutions
const errorPatterns = [
  {
    pattern: /Cannot resolve module|Module .* does not exist/i,
    solution: 'Missing import/module - check file paths and npm packages',
    priority: 'HIGH',
  },
  {
    pattern: /TypeError.*undefined is not an object/i,
    solution: 'Undefined property access - add null checks or default values',
    priority: 'HIGH',
  },
  {
    pattern: /ReferenceError.*is not defined/i,
    solution: 'Variable/function not imported or declared - check imports',
    priority: 'HIGH',
  },
  {
    pattern: /firebase/i,
    solution: 'Firebase configuration or service issue - check firebaseInit.js',
    priority: 'MEDIUM',
  },
  {
    pattern: /navigation/i,
    solution:
      'Navigation error - check screen registration and navigation structure',
    priority: 'MEDIUM',
  },
  {
    pattern: /Component Exception.*Element type is invalid/i,
    solution: 'Invalid React component - check component exports and imports',
    priority: 'HIGH',
  },
];

// Check for common issues
console.log('\n📋 Pre-flight Checks:');

// 1. Check Firebase config
const firebaseConfigPath = path.join(
  __dirname,
  'services/firebase/firebaseInit.js',
);
if (fs.existsSync(firebaseConfigPath)) {
  console.log('✅ Firebase config found');
} else {
  console.log('❌ Firebase config missing at', firebaseConfigPath);
}

// 2. Check main navigation
const navPath = path.join(__dirname, 'navigation/AppNavigation.jsx');
if (fs.existsSync(navPath)) {
  console.log('✅ Main navigation found');
} else {
  console.log('❌ Main navigation missing at', navPath);
}

// 3. Check App.jsx
const appPath = path.join(__dirname, 'App.jsx');
if (fs.existsSync(appPath)) {
  console.log('✅ App.jsx found');

  // Check for common issues in App.jsx
  const appContent = fs.readFileSync(appPath, 'utf8');
  if (appContent.includes('import') && appContent.includes('export')) {
    console.log('✅ App.jsx has proper imports/exports');
  } else {
    console.log('❌ App.jsx may have import/export issues');
  }
} else {
  console.log('❌ App.jsx missing');
}

console.log('\n🔍 Error Pattern Analysis:');
console.log('When you encounter an error, match it against these patterns:\n');

errorPatterns.forEach((pattern, index) => {
  console.log(`${index + 1}. Priority: ${pattern.priority}`);
  console.log(`   Pattern: ${pattern.pattern}`);
  console.log(`   Solution: ${pattern.solution}\n`);
});

console.log('💡 Quick Debug Commands:');
console.log('- npx react-native log-android    # View real-time logs');
console.log('- adb shell input keyevent 82     # Open dev menu on emulator');
console.log('- curl -X POST http://localhost:8081/reload # Reload bundle');
console.log(
  '- npx react-native run-android --reset-cache # Clear cache and rebuild',
);

console.log('\n📱 Next Steps:');
console.log('1. Run the app: npx react-native run-android');
console.log('2. If error occurs, check the pattern above');
console.log('3. Apply the suggested solution');
console.log('4. Test the fix');
console.log('5. Repeat until all errors are resolved');

console.log(
  '\n🎯 Current Status: Android build system fixed, now debugging JavaScript runtime errors',
);
