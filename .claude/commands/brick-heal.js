#!/usr/bin/env node

/**
 * BRICK-HEAL: Claude Code Slash Command for Systematic Brick Refactoring
 * Usage: /brick-heal [brick-name] [--dry-run]
 * 
 * This command delegates to Claude agents for intelligent, context-aware fixes
 * following NO-MORE-SCRIPTS policy with immediate commits.
 */

const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const BRICK_NAME = process.argv[2];
const DRY_RUN = process.argv.includes('--dry-run');

// ANSI colors for terminal output
const colors = {
  reset: '\x1b[0m',
  bright: '\x1b[1m',
  red: '\x1b[31m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  magenta: '\x1b[35m',
  cyan: '\x1b[36m'
};

function log(message, color = 'reset') {
  console.log(`${colors[color]}${message}${colors.reset}`);
}

function logHeader(title) {
  log(`\n🚀 ${title}`, 'cyan');
  log('='.repeat(title.length + 4), 'cyan');
}

function validateBrick(brickName) {
  const brickPath = path.join('bricksOS', brickName);
  if (!fs.existsSync(brickPath)) {
    log(`❌ ERROR: Brick 'bricksOS/${brickName}' does not exist`, 'red');
    return false;
  }
  return true;
}

function getCurrentErrorCount(brickName) {
  try {
    log(`📊 Running LIFT analysis on ${brickName}...`, 'yellow');
    const result = execSync(`./lift --brick ${brickName} --analyze`, { 
      encoding: 'utf8',
      stdio: 'pipe'
    });
    
    // Extract error count from LIFT output
    const errorMatch = result.match(/Total errors: (\d+)/);
    return errorMatch ? parseInt(errorMatch[1]) : 0;
  } catch (error) {
    log(`⚠️  Could not get error count via LIFT, proceeding anyway`, 'yellow');
    return null;
  }
}

function showPriorities() {
  logHeader('CURRENT ERROR PRIORITIES');
  log('1. finance (107 errors - 64% of total) - CRITICAL', 'red');
  log('2. badges (17 errors - 10%)', 'yellow');
  log('3. clients (17 errors - 10%)', 'yellow'); 
  log('4. products (8 errors - 5%)', 'blue');
  log('5. scheduler (6 errors - 4%)', 'blue');
  log('\n💡 Recommendation: Start with highest error count for maximum impact', 'green');
}

function main() {
  logHeader('BRICK-HEAL: Systematic Brick Refactoring');
  
  if (!BRICK_NAME) {
    log('❌ Usage: /brick-heal [brick-name] [--dry-run]', 'red');
    log('   or: node .claude/commands/brick-heal.js [brick-name]', 'red');
    showPriorities();
    process.exit(1);
  }

  if (!validateBrick(BRICK_NAME)) {
    process.exit(1);
  }

  log(`🎯 Target: ${BRICK_NAME} brick`, 'bright');
  log(`📋 Mode: Following NO-MORE-SCRIPTS policy`, 'blue');

  const preErrors = getCurrentErrorCount(BRICK_NAME);
  
  if (preErrors !== null) {
    log(`📈 Current errors in ${BRICK_NAME}: ${preErrors}`, 'yellow');
    
    if (preErrors === 0) {
      log(`✅ ${BRICK_NAME} brick already clean! No errors detected.`, 'green');
      process.exit(0);
    }
  }

  if (DRY_RUN) {
    logHeader('DRY RUN MODE - Analysis Only');
    log('Would execute:', 'blue');
    log('1. Launch lot-master agent on ' + BRICK_NAME, 'blue');
    log('2. Create shared /logic architecture', 'blue');
    log(`3. Fix ${preErrors || 'detected'} syntax errors systematically`, 'blue');
    log('4. Implement cross-platform patterns', 'blue');
    log('5. Commit fixes immediately (NO-MORE-SCRIPTS policy)', 'blue');
    log('\nRun without --dry-run to execute', 'green');
    process.exit(0);
  }

  logHeader('BRICK-HEAL EXECUTION PLAN');
  log(`1. ✅ Target identified: ${BRICK_NAME} (${preErrors || 'unknown'} errors)`, 'green');
  log('2. 🤖 Ready to launch lot-master agent', 'blue');
  log('3. 📋 Will follow NO-MORE-SCRIPTS policy', 'blue');
  log('4. 🔄 Will commit fixes immediately', 'blue');
  log('5. 📊 Will validate results with LIFT', 'blue');
  
  log('\n💡 This command delegates to Claude agents for intelligent,', 'cyan');
  log('   context-aware fixes following the proven pattern that', 'cyan');
  log('   achieved 60-70% code reduction in claims brick.', 'cyan');
  
  log('\n⚠️  NEXT: This command should be executed from Claude Code interface', 'yellow');
  log(`   to launch the lot-master agent on ${BRICK_NAME}`, 'yellow');

  // Create a marker file for Claude Code to detect
  const markerPath = `.claude/commands/brick-heal-${BRICK_NAME}-request.json`;
  const requestData = {
    brick: BRICK_NAME,
    preErrors: preErrors,
    timestamp: new Date().toISOString(),
    mode: 'systematic-refactor',
    policy: 'NO-MORE-SCRIPTS'
  };
  
  fs.writeFileSync(markerPath, JSON.stringify(requestData, null, 2));
  log(`\n📝 Created request marker: ${markerPath}`, 'green');
  log('🎯 Ready for Claude Code lot-master agent execution!', 'bright');
}

if (require.main === module) {
  main();
}