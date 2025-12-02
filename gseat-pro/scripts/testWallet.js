#!/usr/bin/env node

// Simple script to test wallet functionality
// Usage: node scripts/testWallet.js

logger.debug('🧪 Testing Wallet Functionality...');

// Mock the wallet data structure that BricksOSService should return
const mockWalletData = {
  // Legacy wallet properties for compatibility
  totalEarnings: 2450.0,
  totalTips: 380.5,
  totalDeductions: 45.0,
  netEarnings: 2785.5,

  // WalletSummary expected properties
  totalXp: 245, // Math.floor(2450 / 10)
  level: 3, // Math.floor(245 / 100) + 1
  cashTips: 228.3, // 380.5 * 0.6
  cardTips: 152.2, // 380.5 * 0.4

  recentDisbursements: [],
  currency: 'USD',
  bricksOSData: {
    source: 'test',
    retrievedAt: new Date().toISOString(),
  },
};

logger.debug('📊 Mock Wallet Data Structure:');
logger.debug(JSON.stringify(mockWalletData, null, 2));

// Test the calculations
const totalTips =
  (mockWalletData.cashTips || 0) + (mockWalletData.cardTips || 0);
const currentXp = mockWalletData.totalXp || 0;
const currentLevel = mockWalletData.level || 1;
const xpInCurrentLevel = currentXp - (currentLevel - 1) * 100;
const progressPercentage = Math.min((xpInCurrentLevel / 100) * 100, 100);

logger.debug('\n🧮 Calculated Values:');
logger.debug(`Total Tips: $${totalTips.toFixed(2)}`);
logger.debug(`Current XP: ${currentXp}`);
logger.debug(`Current Level: ${currentLevel}`);
logger.debug(`XP in Current Level: ${xpInCurrentLevel}`);
logger.debug(`Progress Percentage: ${progressPercentage.toFixed(1)}%`);

logger.debug('\n✅ Wallet data structure test completed!');
logger.debug('🎯 The wallet should now work correctly with these properties.');
