#!/usr/bin/env node

/**
 * Test Voice Navigation Fix
 * Run this script to test the voice navigation improvements
 */

const { execSync } = require('child_process');
const path = require('path');

console.log('🎤 Testing Voice Navigation Fix...\n');

// Test 1: Run the Jest test
console.log('1. Running Jest tests...');
try {
  execSync('npm test -- voice-navigation-fix.test.js', { 
    stdio: 'inherit',
    cwd: path.join(__dirname, '..')
  });
  console.log('✅ Jest tests passed\n');
} catch (error) {
  console.log('❌ Jest tests failed:', error.message);
  console.log('Note: This is expected if Jest is not set up\n');
}

// Test 2: Check if the AudioService file has the new methods
console.log('2. Checking AudioService improvements...');
const fs = require('fs');
const audioServicePath = path.join(__dirname, '../services/voice/AudioService.js');

if (fs.existsSync(audioServicePath)) {
  const content = fs.readFileSync(audioServicePath, 'utf8');
  
  const checks = [
    { name: 'Recovery flag', pattern: 'this.isRecovering = false' },
    { name: 'Prepare for navigation method', pattern: 'prepareForNavigation()' },
    { name: 'Improved error handling', pattern: 'Client error context' },
    { name: 'Enhanced recovery', pattern: 'removeAllListeners' },
  ];

  checks.forEach(check => {
    if (content.includes(check.pattern)) {
      console.log(`✅ ${check.name} - Found`);
    } else {
      console.log(`❌ ${check.name} - Missing`);
    }
  });
} else {
  console.log('❌ AudioService.js not found');
}

console.log('\n3. Checking VoiceFooterTrayScreen improvements...');
const footerTrayPath = path.join(__dirname, '../screens/voice/VoiceFooterTrayScreen.jsx');

if (fs.existsSync(footerTrayPath)) {
  const content = fs.readFileSync(footerTrayPath, 'utf8');
  
  const checks = [
    { name: 'Wallet navigation fix', pattern: 'AudioService.prepareForNavigation()' },
    { name: 'Async wallet handler', pattern: 'const handleWalletPress = async' },
    { name: 'Error handling', pattern: 'Wallet navigation error' },
  ];

  checks.forEach(check => {
    if (content.includes(check.pattern)) {
      console.log(`✅ ${check.name} - Found`);
    } else {
      console.log(`❌ ${check.name} - Missing`);
    }
  });
} else {
  console.log('❌ VoiceFooterTrayScreen.jsx not found');
}

console.log('\n🎯 Summary:');
console.log('The voice navigation fix includes:');
console.log('• Enhanced error recovery for client errors (code 5)');
console.log('• Prevention of multiple simultaneous recoveries');
console.log('• Graceful audio session preparation before navigation');
console.log('• Improved error logging and context');
console.log('• Fallback navigation if audio preparation fails');

console.log('\n📱 To test in the app:');
console.log('1. Navigate to wallet multiple times');
console.log('2. Check console logs for recovery messages');
console.log('3. Verify speech recognition continues working after navigation');
console.log('4. Test other navigation buttons (Gseater, Phone)');

console.log('\n🔧 If issues persist:');
console.log('1. Check microphone permissions');
console.log('2. Restart the app completely');
console.log('3. Clear app cache/data');
console.log('4. Check device audio settings');
