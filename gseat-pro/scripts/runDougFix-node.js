#!/usr/bin/env node

/**
 * Runner script to fix Doug's user role
 * Run this with: node scripts/runDougFix-node.js
 */

logger.debug('🔧 Doug User Role Fix Script');
logger.debug('============================');
logger.debug(
  'This script will ensure doug@opendoorvalet.com has proper architect access.',
);
logger.debug('');

// Check if firebase-admin is installed
try {
  require('firebase-admin');
} catch (error) {
  logger.error('❌ firebase-admin is not installed.');
  logger.debug('Please run: npm install firebase-admin');
  process.exit(1);
}

// Run the fix script
require('./fixDougUserRole-node.js');
