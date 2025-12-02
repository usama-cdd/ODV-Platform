#!/usr/bin/env node

/**
 * OpenAI Setup Test Script
 * Simple Node.js script to test OpenAI configuration
 * Run with: node scripts/test-openai-setup.js
 */

const fs = require('fs');
const path = require('path');

// Colors for console output
const colors = {
  green: '\x1b[32m',
  red: '\x1b[31m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  reset: '\x1b[0m',
};

function log(message, color = 'reset') {
  console.log(`${colors[color]}${message}${colors.reset}`);
}

function checkFile(filePath, description) {
  const fullPath = path.join(__dirname, '..', filePath);
  const exists = fs.existsSync(fullPath);
  
  if (exists) {
    log(`✅ ${description}: ${filePath}`, 'green');
    return true;
  } else {
    log(`❌ ${description}: ${filePath}`, 'red');
    return false;
  }
}

function checkPackageJson() {
  const packagePath = path.join(__dirname, '..', 'package.json');
  
  try {
    const packageJson = JSON.parse(fs.readFileSync(packagePath, 'utf8'));
    const hasOpenAI = packageJson.dependencies && packageJson.dependencies.openai;
    
    if (hasOpenAI) {
      log(`✅ OpenAI package installed: ${packageJson.dependencies.openai}`, 'green');
      return true;
    } else {
      log('❌ OpenAI package not found in dependencies', 'red');
      return false;
    }
  } catch (error) {
    log(`❌ Error reading package.json: ${error.message}`, 'red');
    return false;
  }
}

function checkFunctionsPackageJson() {
  const packagePath = path.join(__dirname, '..', 'functions', 'package.json');
  
  try {
    const packageJson = JSON.parse(fs.readFileSync(packagePath, 'utf8'));
    const hasOpenAI = packageJson.dependencies && packageJson.dependencies.openai;
    
    if (hasOpenAI) {
      log(`✅ OpenAI package installed in functions: ${packageJson.dependencies.openai}`, 'green');
      return true;
    } else {
      log('❌ OpenAI package not found in functions dependencies', 'red');
      return false;
    }
  } catch (error) {
    log(`❌ Error reading functions/package.json: ${error.message}`, 'red');
    return false;
  }
}

function checkEnvironmentVariables() {
  const envPath = path.join(__dirname, '..', '.env');
  
  try {
    const envContent = fs.readFileSync(envPath, 'utf8');
    const hasOpenAIKey = envContent.includes('OPENAI_API_KEY=');
    const hasReactAppKey = envContent.includes('REACT_APP_OPENAI_API_KEY=');
    
    if (hasOpenAIKey && hasReactAppKey) {
      log('✅ OpenAI API keys found in .env file', 'green');
      return true;
    } else {
      log('❌ OpenAI API keys not properly configured in .env file', 'red');
      if (!hasOpenAIKey) log('  Missing: OPENAI_API_KEY', 'yellow');
      if (!hasReactAppKey) log('  Missing: REACT_APP_OPENAI_API_KEY', 'yellow');
      return false;
    }
  } catch (error) {
    log(`❌ Error reading .env file: ${error.message}`, 'red');
    return false;
  }
}

function testOpenAIImport() {
  try {
    // Test if OpenAI can be imported
    const OpenAI = require('openai');
    log('✅ OpenAI module can be imported', 'green');
    return true;
  } catch (error) {
    log(`❌ Error importing OpenAI module: ${error.message}`, 'red');
    return false;
  }
}

async function testOpenAIConnection() {
  try {
    // Load environment variables
    require('dotenv').config({ path: path.join(__dirname, '..', '.env') });
    
    const apiKey = process.env.OPENAI_API_KEY || process.env.REACT_APP_OPENAI_API_KEY;
    
    if (!apiKey) {
      log('❌ No API key found in environment variables', 'red');
      return false;
    }
    
    if (apiKey.startsWith('sk-') && apiKey.length > 20) {
      log('✅ API key format appears valid', 'green');
    } else {
      log('⚠️  API key format may be invalid', 'yellow');
    }
    
    // Test actual connection (optional - requires valid API key)
    const OpenAI = require('openai');
    const openai = new OpenAI({ apiKey });
    
    log('🔄 Testing OpenAI connection...', 'blue');
    
    const response = await openai.chat.completions.create({
      model: 'gpt-3.5-turbo',
      messages: [{ role: 'user', content: 'Hello' }],
      max_tokens: 5,
    });
    
    if (response && response.choices && response.choices[0]) {
      log('✅ OpenAI connection test successful', 'green');
      return true;
    } else {
      log('❌ OpenAI connection test failed - invalid response', 'red');
      return false;
    }
    
  } catch (error) {
    if (error.message.includes('API key')) {
      log('❌ OpenAI connection test failed - invalid API key', 'red');
    } else if (error.message.includes('network') || error.message.includes('timeout')) {
      log('❌ OpenAI connection test failed - network error', 'red');
    } else {
      log(`❌ OpenAI connection test failed: ${error.message}`, 'red');
    }
    return false;
  }
}

async function main() {
  log('🚀 OpenAI Setup Test', 'blue');
  log('==================', 'blue');
  
  const results = [];
  
  // Check file structure
  log('\n📁 File Structure:', 'blue');
  results.push(checkFile('services/OpenAIService.js', 'OpenAI Service'));
  results.push(checkFile('hooks/useOpenAI.js', 'OpenAI Hook'));
  results.push(checkFile('functions/openai/OpenAIFunctions.js', 'OpenAI Functions'));
  results.push(checkFile('src/config/openai.config.js', 'OpenAI Config'));
  results.push(checkFile('components/ai/OpenAITestComponent.jsx', 'Test Component'));
  
  // Check dependencies
  log('\n📦 Dependencies:', 'blue');
  results.push(checkPackageJson());
  results.push(checkFunctionsPackageJson());
  
  // Check environment
  log('\n🔧 Environment:', 'blue');
  results.push(checkEnvironmentVariables());
  results.push(testOpenAIImport());
  
  // Test connection (optional)
  log('\n🌐 Connection Test:', 'blue');
  const connectionResult = await testOpenAIConnection();
  results.push(connectionResult);
  
  // Summary
  log('\n📊 Summary:', 'blue');
  const passed = results.filter(Boolean).length;
  const total = results.length;
  
  if (passed === total) {
    log(`✅ All tests passed (${passed}/${total})`, 'green');
    log('\n🎉 OpenAI setup is complete and ready for use!', 'green');
  } else {
    log(`⚠️  ${passed}/${total} tests passed`, 'yellow');
    log('\n📝 Please address the failed checks above.', 'yellow');
  }
  
  // Next steps
  log('\n🔄 Next Steps:', 'blue');
  log('1. Import OpenAI components in your app:', 'reset');
  log('   import { useOpenAI } from "./hooks/useOpenAI";', 'reset');
  log('2. Test with OpenAITestComponent:', 'reset');
  log('   <OpenAITestComponent />', 'reset');
  log('3. Deploy Firebase Functions:', 'reset');
  log('   cd functions && firebase deploy --only functions', 'reset');
  
  process.exit(passed === total ? 0 : 1);
}

// Run the test
main().catch(error => {
  log(`💥 Test script failed: ${error.message}`, 'red');
  process.exit(1);
});
