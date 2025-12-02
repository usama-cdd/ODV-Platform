// Test critical imports that were failing
require('dotenv').config();

console.log('🧪 Testing critical gseat-pro imports...\n');

const tests = [
  {
    name: 'UnifiedAuthService',
    path: './services/UnifiedAuthService.js'
  },
  {
    name: 'bricksOSService',
    path: './services/bricksOSService.js'
  },
  {
    name: 'ServiceContext',
    path: './contexts/ServiceContext.js'
  }
];

for (const test of tests) {
  try {
    const module = require(test.path);
    console.log(`✅ ${test.name}: Import successful`);
    if (module.default) {
      console.log(`   - Has default export: ${typeof module.default}`);
    }
    if (module.AuthService) {
      console.log(`   - Has AuthService export: ${typeof module.AuthService}`);
    }
  } catch (error) {
    console.log(`❌ ${test.name}: ${error.message}`);
    if (error.message.includes('Cannot resolve module')) {
      console.log(`   - This is the blocking import error!`);
    }
  }
  console.log('');
}