#!/usr/bin/env node

/**
 * 🚀 LIFT Command - Claude Code Integration
 * Live Iteration Fix Targeting for odv-miracles
 */

const { execSync, spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

// Command configuration
const LIFT_DIR = path.join(__dirname, 'lift');
const LIFT_SCRIPT = path.join(process.cwd(), 'lift');

// Colors for output
const colors = {
    reset: '\x1b[0m',
    red: '\x1b[31m',
    green: '\x1b[32m',
    yellow: '\x1b[33m',
    blue: '\x1b[34m',
    purple: '\x1b[35m',
    cyan: '\x1b[36m'
};

function log(message, color = 'reset') {
    console.log(`${colors[color]}${message}${colors.reset}`);
}

// Parse command arguments
const args = process.argv.slice(2);
const command = args[0] || 'run';

// Execute LIFT commands
switch (command) {
    case 'analyze':
    case 'analysis':
        log('📊 Analyzing npm run dev errors...', 'blue');
        execSync(`${LIFT_SCRIPT} --analyze`, { stdio: 'inherit' });
        break;

    case 'status':
    case 'state':
        log('📊 LIFT System Status', 'cyan');
        execSync(`${LIFT_SCRIPT} --status`, { stdio: 'inherit' });
        break;

    case 'reset':
    case 'restart':
        log('🔄 Resetting LIFT state...', 'yellow');
        execSync(`${LIFT_SCRIPT} --reset`, { stdio: 'inherit' });
        break;

    case 'help':
    case '--help':
    case '-h':
        showHelp();
        break;

    case 'run':
        log('🚀 Starting LIFT error resolution cycle...', 'green');
        execSync(`${LIFT_SCRIPT}`, { stdio: 'inherit' });
        break;

    default:
        // If argument is a brick name, process that brick
        if (args[0] && !args[0].startsWith('-')) {
            log(`🎯 Processing brick: ${args[0]}`, 'purple');
            execSync(`${LIFT_SCRIPT} --brick ${args[0]}`, { stdio: 'inherit' });
        } else {
            log('❌ Unknown command. Use /lift help for usage.', 'red');
            showHelp();
        }
}

function showHelp() {
    console.log(`
${colors.cyan}🚀 LIFT - Live Iteration Fix Targeting${colors.reset}

${colors.green}Usage:${colors.reset}
  /lift              Run full error resolution cycle
  /lift analyze      Analyze current errors without fixing
  /lift status       Show current progress and statistics
  /lift reset        Reset LIFT state and start fresh
  /lift [brick]      Focus on specific brick (e.g., /lift finance)
  /lift help         Show this help message

${colors.green}Examples:${colors.reset}
  /lift                    # Start fixing errors systematically
  /lift analyze            # Just see what errors exist
  /lift finance            # Focus on finance brick
  /lift status             # Check progress

${colors.green}Current Priority Bricks:${colors.reset}
  1. finance     (117 errors) 🚨
  2. assignments (100 errors) 🚨
  3. valets      (35 errors)
  4. badges      (28 errors)
  5. clients     (16 errors)

${colors.yellow}Note:${colors.reset} Voice brick is automatically excluded (React Native only)

${colors.blue}Success = 0 errors in npm run dev${colors.reset}
`);
}