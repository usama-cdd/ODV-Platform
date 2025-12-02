/**
 * Runner script to fix Doug's user role
 * Run this with: node scripts/runDougFix.js
 */

import {fixDougUserRole} from './fixDougUserRole.js';
import logger from '../utils/logger/LoggerService.js';

logger.debug('🔧 Doug User Role Fix Script');
logger.debug('============================');
logger.debug(
  'This script will ensure doug@opendoorvalet.com has proper architect access.',
);
logger.debug('');

// Run the fix
fixDougUserRole()
  .then(() => {
    logger.debug('');
    logger.debug('🎉 Script completed successfully!');
    logger.debug('📱 Please restart the GSeat-Pro app to see the changes.');
    process.exit(0);
  })
  .catch(error => {
    logger.error('❌ Script failed:', error);
    process.exit(1);
  });
