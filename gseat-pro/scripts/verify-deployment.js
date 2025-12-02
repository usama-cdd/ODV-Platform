#!/usr/bin/env node

/**
 * Deployment Verification Script
 * Verifies that OpenAI infrastructure is ready for deployment
 */

const fs = require('fs');
const path = require('path');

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

function checkDeploymentReadiness() {
  log('🚀 OpenAI Deployment Verification', 'blue');
  log('================================', 'blue');
  
  const checks = [
    {
      name: 'Mobile Dependencies',
      check: () => {
        const pkg = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'package.json'), 'utf8'));
        return pkg.dependencies && pkg.dependencies.openai;
      }
    },
    {
      name: 'Functions Dependencies',
      check: () => {
        const pkg = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'functions', 'package.json'), 'utf8'));
        return pkg.dependencies && pkg.dependencies.openai;
      }
    },
    {
      name: 'Environment Variables',
      check: () => {
        const env = fs.readFileSync(path.join(__dirname, '..', '.env'), 'utf8');
        return env.includes('OPENAI_API_KEY=') && env.includes('REACT_APP_OPENAI_API_KEY=');
      }
    },
    {
      name: 'OpenAI Service',
      check: () => fs.existsSync(path.join(__dirname, '..', 'services', 'OpenAIService.js'))
    },
    {
      name: 'OpenAI Hook',
      check: () => fs.existsSync(path.join(__dirname, '..', 'hooks', 'useOpenAI.js'))
    },
    {
      name: 'OpenAI Functions',
      check: () => fs.existsSync(path.join(__dirname, '..', 'functions', 'openai', 'OpenAIFunctions.js'))
    },
    {
      name: 'Configuration',
      check: () => fs.existsSync(path.join(__dirname, '..', 'src', 'config', 'openai.config.js'))
    },
    {
      name: 'Test Component',
      check: () => fs.existsSync(path.join(__dirname, '..', 'components', 'ai', 'OpenAITestComponent.jsx'))
    },
    {
      name: 'Functions Export',
      check: () => {
        const indexContent = fs.readFileSync(path.join(__dirname, '..', 'functions', 'index.js'), 'utf8');
        return indexContent.includes('processChatCompletion') && 
               indexContent.includes('generateEmbeddings') &&
               indexContent.includes('processVoiceCommand');
      }
    }
  ];
  
  let passed = 0;
  
  checks.forEach(check => {
    try {
      if (check.check()) {
        log(`✅ ${check.name}`, 'green');
        passed++;
      } else {
        log(`❌ ${check.name}`, 'red');
      }
    } catch (error) {
      log(`❌ ${check.name} - Error: ${error.message}`, 'red');
    }
  });
  
  log(`\n📊 Results: ${passed}/${checks.length} checks passed`, passed === checks.length ? 'green' : 'yellow');
  
  if (passed === checks.length) {
    log('\n🎉 Ready for deployment!', 'green');
    log('\nDeployment commands:', 'blue');
    log('1. Mobile app: npm start', 'reset');
    log('2. Firebase Functions: cd functions && firebase deploy --only functions', 'reset');
  } else {
    log('\n⚠️  Please fix the failed checks before deployment', 'yellow');
  }
  
  return passed === checks.length;
}

if (require.main === module) {
  const ready = checkDeploymentReadiness();
  process.exit(ready ? 0 : 1);
}

module.exports = { checkDeploymentReadiness };
