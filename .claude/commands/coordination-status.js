#!/usr/bin/env node

/**
 * ODV Platform Coordination Dashboard
 * Shows real-time status of codebase healing process
 */

const fs = require('fs');
const path = require('path');

const COORDINATION_DIR = path.join(process.cwd(), 'coordination');
const LIFT_STATE = path.join(process.cwd(), '.claude/commands/lift/lift-state.json');
const NOW_FILE = path.join(process.cwd(), 'docs/NOW.md');

function loadLiftState() {
  try {
    const data = fs.readFileSync(LIFT_STATE, 'utf8');
    return JSON.parse(data);
  } catch (error) {
    return { total_errors: 'N/A', errors_by_brick: {} };
  }
}

function getActiveTasks() {
  const activeDir = path.join(COORDINATION_DIR, 'active');
  if (!fs.existsSync(activeDir)) return [];
  
  return fs.readdirSync(activeDir)
    .filter(file => file.endsWith('.md'))
    .map(file => file.replace('.md', ''));
}

function displayStatus() {
  const liftState = loadLiftState();
  const activeTasks = getActiveTasks();
  
  console.log('🔧 ODV PLATFORM COORDINATION STATUS');
  console.log('=====================================');
  console.log();
  
  // Error Overview
  console.log('📊 ERROR OVERVIEW');
  console.log(`   Total Errors: ${liftState.total_errors}`);
  console.log(`   Last Updated: ${new Date(liftState.last_update).toLocaleString()}`);
  console.log();
  
  // Brick Breakdown
  console.log('🧱 BRICK STATUS');
  if (liftState.prioritized_bricks) {
    liftState.prioritized_bricks.slice(0, 5).forEach(brick => {
      const priority = brick.error_count > 50 ? '🔴' : 
                     brick.error_count > 20 ? '🟡' : '🟢';
      console.log(`   ${priority} ${brick.name}: ${brick.error_count} errors`);
    });
  }
  console.log();
  
  // Active Tasks  
  console.log('⚡ ACTIVE COORDINATION');
  if (activeTasks.length === 0) {
    console.log('   No active tasks');
  } else {
    activeTasks.forEach(task => {
      console.log(`   🔄 ${task}`);
    });
  }
  console.log();
  
  // Quick Actions
  console.log('🚀 QUICK ACTIONS');
  console.log('   npm run build          - Test current build status');
  console.log('   cat coordination/COORDINATION-MASTER.md - Full status');
  console.log('   ls coordination/active/ - View active tasks');
  console.log();
  
  // Business Impact
  const dailyCost = 291;
  console.log('💰 BUSINESS IMPACT');
  console.log(`   Daily Cost: $${dailyCost} until launch`);
  console.log('   Services at Risk: Payout system ($2,700/month)');
  console.log('   Dependencies: 160 contractors, 60+ locations');
}

// Run if called directly
if (require.main === module) {
  displayStatus();
}

module.exports = { displayStatus, loadLiftState, getActiveTasks };