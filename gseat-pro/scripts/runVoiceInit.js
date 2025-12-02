#!/usr/bin/env node

// Simple script to run voice channel initialization
// Usage: node scripts/runVoiceInit.js

const {initializeVoiceSystem} = require('./initializeVoiceChannels.js');

logger.debug('🚀 Starting voice system initialization...');

initializeVoiceSystem()
  .then(success => {
    if (success) {
      logger.debug('✅ Voice system initialization completed successfully!');
      logger.debug('📋 Summary:');
      logger.debug('  - ODV Central channel created');
      logger.debug('  - Operations channel created');
      logger.debug('  - Supervisors channel created');
      logger.debug('  - Architects channel created');
      logger.debug('  - Voice AI channel created');
      logger.debug('  - Voice presence collection initialized');
      logger.debug('  - Voice transmissions collection initialized');
      logger.debug('');
      logger.debug('🎯 Next steps:');
      logger.debug(
        '  1. Ensure users have appropriate badges for channel access',
      );
      logger.debug('  2. Test RealRap Radio functionality in the app');
      logger.debug('  3. Monitor voice channel usage and performance');
    } else {
      logger.debug('❌ Voice system initialization failed. Check logs above.');
    }
    process.exit(success ? 0 : 1);
  })
  .catch(error => {
    logger.error('💥 Fatal error during initialization:', error);
    process.exit(1);
  });
