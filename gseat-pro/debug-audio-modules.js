#!/usr/bin/env node

/**
 * Debug Audio Modules Script
 * 
 * This script helps diagnose audio recording issues in the GSEAT Pro app.
 * Run this to check if native audio modules are properly linked.
 */

const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

console.log('🔍 GSEAT Pro Audio Module Diagnostics\n');

// Check if we're in the right directory
if (!fs.existsSync('./android') || !fs.existsSync('./ios')) {
  console.error('❌ Please run this script from the gseat-pro directory');
  process.exit(1);
}

console.log('📱 Checking React Native project structure...');

// Check package.json for audio dependencies
console.log('\n📦 Checking audio dependencies in package.json:');
const packageJson = JSON.parse(fs.readFileSync('./package.json', 'utf8'));
const audioDeps = Object.keys(packageJson.dependencies || {})
  .filter(dep => dep.includes('audio') || dep.includes('sound') || dep.includes('voice'))
  .map(dep => `  ✅ ${dep}: ${packageJson.dependencies[dep]}`);

if (audioDeps.length > 0) {
  audioDeps.forEach(dep => console.log(dep));
} else {
  console.log('  ⚠️ No audio dependencies found');
}

// Check Android native module linking
console.log('\n🤖 Checking Android native module linking:');
try {
  const settingsGradle = fs.readFileSync('./android/settings.gradle', 'utf8');
  const buildGradle = fs.readFileSync('./android/app/build.gradle', 'utf8');
  
  if (settingsGradle.includes('react-native-audio-record')) {
    console.log('  ✅ react-native-audio-record found in settings.gradle');
  } else {
    console.log('  ⚠️ react-native-audio-record NOT found in settings.gradle');
  }
  
  if (buildGradle.includes('autolinkLibrariesWithApp')) {
    console.log('  ✅ Auto-linking enabled in build.gradle');
  } else {
    console.log('  ⚠️ Auto-linking NOT enabled in build.gradle');
  }
} catch (error) {
  console.log('  ❌ Error reading Android files:', error.message);
}

// Check iOS native module linking
console.log('\n🍎 Checking iOS native module linking:');
try {
  const podfileLock = fs.readFileSync('./ios/Podfile.lock', 'utf8');
  
  if (podfileLock.includes('RNAudioRecord')) {
    console.log('  ✅ RNAudioRecord found in Podfile.lock');
  } else {
    console.log('  ⚠️ RNAudioRecord NOT found in Podfile.lock');
  }
  
  if (podfileLock.includes('react-native-audio-record')) {
    console.log('  ✅ react-native-audio-record pod installed');
  } else {
    console.log('  ⚠️ react-native-audio-record pod NOT installed');
  }
} catch (error) {
  console.log('  ❌ Error reading iOS files:', error.message);
}

// Check node_modules
console.log('\n📁 Checking node_modules:');
const audioRecordPath = './node_modules/react-native-audio-record';
if (fs.existsSync(audioRecordPath)) {
  console.log('  ✅ react-native-audio-record module exists');
  
  // Check if native files exist
  const androidPath = path.join(audioRecordPath, 'android');
  const iosPath = path.join(audioRecordPath, 'ios');
  
  if (fs.existsSync(androidPath)) {
    console.log('  ✅ Android native files exist');
  } else {
    console.log('  ❌ Android native files missing');
  }
  
  if (fs.existsSync(iosPath)) {
    console.log('  ✅ iOS native files exist');
  } else {
    console.log('  ❌ iOS native files missing');
  }
} else {
  console.log('  ❌ react-native-audio-record module NOT found');
}

console.log('\n🔧 Recommended fixes:');
console.log('1. Clean and reinstall dependencies:');
console.log('   rm -rf node_modules package-lock.json');
console.log('   npm install');
console.log('');
console.log('2. For iOS, reinstall pods:');
console.log('   cd ios && rm -rf Pods Podfile.lock');
console.log('   pod install');
console.log('');
console.log('3. For Android, clean build:');
console.log('   cd android && ./gradlew clean');
console.log('');
console.log('4. Rebuild the app:');
console.log('   npx react-native run-android');
console.log('   # or');
console.log('   npx react-native run-ios');

console.log('\n📋 If issues persist, check:');
console.log('• Microphone permissions in device settings');
console.log('• React Native version compatibility');
console.log('• Device-specific audio limitations');
console.log('• Alternative audio libraries (react-native-sound, expo-av)');

console.log('\n✅ Diagnostics complete!');
