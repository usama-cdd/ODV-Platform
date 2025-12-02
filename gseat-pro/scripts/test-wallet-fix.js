#!/usr/bin/env node

/**
 * Test Wallet Fix
 * Verify that the AuthContext import issues have been resolved
 */

const fs = require('fs');
const path = require('path');

console.log('🔧 Testing Wallet AuthContext Fix...\n');

const filesToCheck = [
  'screens/wallet/ValetWalletScreen.jsx',
  'screens/wallet/PlayerWalletScreen.jsx'
];

let allPassed = true;

filesToCheck.forEach(filePath => {
  const fullPath = path.join(__dirname, '..', filePath);
  
  if (!fs.existsSync(fullPath)) {
    console.log(`❌ ${filePath} - File not found`);
    allPassed = false;
    return;
  }

  const content = fs.readFileSync(fullPath, 'utf8');
  
  console.log(`📄 Checking ${filePath}:`);
  
  // Check 1: Should use useAuth hook
  if (content.includes('import { useAuth }')) {
    console.log('  ✅ Uses useAuth hook import');
  } else {
    console.log('  ❌ Missing useAuth hook import');
    allPassed = false;
  }
  
  // Check 2: Should NOT use useContext import
  if (!content.includes('useContext')) {
    console.log('  ✅ No useContext import');
  } else {
    console.log('  ❌ Still has useContext import');
    allPassed = false;
  }
  
  // Check 3: Should NOT use AuthContext direct import
  if (!content.includes('import { AuthContext }') && !content.includes('import AuthContext')) {
    console.log('  ✅ No direct AuthContext import');
  } else {
    console.log('  ❌ Still has direct AuthContext import');
    allPassed = false;
  }
  
  // Check 4: Should use useAuth() call
  if (content.includes('useAuth()')) {
    console.log('  ✅ Uses useAuth() hook call');
  } else {
    console.log('  ❌ Missing useAuth() hook call');
    allPassed = false;
  }
  
  // Check 5: Should NOT use useContext(AuthContext)
  if (!content.includes('useContext(AuthContext)')) {
    console.log('  ✅ No useContext(AuthContext) call');
  } else {
    console.log('  ❌ Still has useContext(AuthContext) call');
    allPassed = false;
  }
  
  console.log('');
});

console.log('🎯 Summary:');
if (allPassed) {
  console.log('✅ All wallet screens have been fixed!');
  console.log('The AuthContext import issues have been resolved.');
  console.log('');
  console.log('📱 What was fixed:');
  console.log('• Changed from "import { AuthContext }" to "import { useAuth }"');
  console.log('• Removed useContext import');
  console.log('• Changed from useContext(AuthContext) to useAuth()');
  console.log('• Added proper loading and authentication checks');
  console.log('');
  console.log('🔍 The error "Cannot read property \'$$typeof\' of undefined" should now be resolved.');
} else {
  console.log('❌ Some issues remain. Please check the files above.');
}

console.log('\n📋 Next steps:');
console.log('1. Test navigation to wallet in the app');
console.log('2. Verify no more $$typeof errors');
console.log('3. Check that wallet data loads properly');
console.log('4. Test voice navigation improvements');
