#!/usr/bin/env node

const fs = require('fs');
const path = require('path');

// List of all files that need to be fixed
const filesToFix = [
  './services/PerformanceOptimizationService.js',
  './components/common/ProfileHeader.jsx',
  './services/GeofencingService.js',
  './services/OfflineStorageManager.js',
  './contexts/ServiceContext.js',
  './services/CameraVisionService.js',
  './screens/voice/VoiceRadioExpandedScreen.jsx',
  './components/voice/PTTButton.jsx',
  './utils/saveTokenToFirestore.js',
  './services/FirebaseService.js',
  './services/bricksOSService.js',
  './screens/wallet/WalletScreen.jsx',
  './screens/assignments/AssignmentsScreen.js',
  './components/AppLayout.jsx',
  './screens/auth/LoginScreen.jsx',
  './screens/gseater/GseaterScreen.jsx',
  './services/firebase/firebaseInit.js',
  './navigation/AppNavigator.jsx',
  './services/voice/sendTextService.js',
  './services/voice/unifiedFeedService.js',
  './services/voice/voiceLoggerService.js',
  './services/voice/AudioService.js',
  './services/voice/InstantPayoutService.js',
  './services/voice/OpalVoiceService.js',
  './services/voice/VoiceChannelAccessService.js',
  './services/voice/VoiceCommandTester.js',
  './services/voice/VoiceFieldOperationsService.js',
  './services/voice/WisdomCaptureService.js',
  './services/voice/WisdomDistributionManager.js',
  './services/notifications/NotificationService.js',
  './services/performanceMonitorService.js',
  './services/realTimeSyncService.js',
  './services/voice/AgentRoutingService.js',
  './services/intelligence/AssignmentIntelligenceService.js',
  './services/intelligence/ClientIntegrationIntelligence.js',
  './services/intelligence/CoverageGapAnalysis.js',
  './services/intelligence/RealTimeResponseTracker.js',
  './services/maintenance/PredictiveMaintenance.js',
  './services/enterprise/EnterpriseScaling.js',
  './services/fieldOperationsService.js',
  './services/fieldops/CheckInOutService.js',
  './services/firebase.js',
  './services/firebase/firebaseAuth.js',
  './services/getUserAssignments.js',
  './services/integration/CrossPlatformIntegration.js',
  './services/auth/RoleBasedAccessService.js',
  './services/autonomous/AutonomousOperations.js',
  './services/componentRegistryService.js',
  './services/emergency/EmergencyProtocolService.js',
  './services/ai/ClientBehaviorAnalysis.js',
  './services/ai/DynamicPricingIntelligence.js',
  './services/ai/PerformancePrediction.js',
  './services/ai/PredictiveAssignmentAI.js',
  './services/assignments/AssignmentListenerService.js',
  './services/assignmentService.js',
  './services/assignmentServiceFix.js',
  './services/advancedCacheService.js',
  './services/ai/AdvancedLearning.js',
  './services/ai/AutomatedOptimization.js',
  './services/UnifiedMobileDataService.js',
  './services/VehicleManagementService.js',
  './services/WalletService.js',
  './services/WorkHistoryService.js',
  './services/XpService.js',
  './services/QueueSyncEngine.js',
  './services/RadioChannelService.js',
  './services/RatingService.js',
  './services/SearchService.js',
  './services/TicketRoleService.js',
  './services/TicketWorkflowService.js',
  './services/TwilioVoiceService.js',
  './services/UnifiedAIBrainService.js',
  './services/LeaderboardService.js',
  './services/MockDataService.js',
  './services/NotificationService.js',
  './services/ODVIntelligenceService.js',
  './services/PhoneAccessService.js',
  './services/PushNotificationService.js',
  './services/FieldOperationsTelemetryService.js',
  './services/ImageUploadService.js',
  './services/PhoneMonitoringService.js',
  './services/PhoneService.js',
  './services/AIAssistantService.js',
  './services/AIOperatorService.js',
  './services/BadgeAccessService.js',
  './services/BadgeService.js',
  './services/CalendarBridge.js',
  './services/CalendarSyncService.js',
  './services/CustomerService.js',
  './services/DeepLinkingService.js',
  './screens/work/WorkHistoryScreen.jsx',
  './scripts/createDougProfile.js',
  './scripts/findDougProfile.js',
  './scripts/fix-vector-icons.js',
  './scripts/fixDougUserRole-node.js',
  './scripts/fixDougUserRole.js',
  './scripts/initializeVoiceChannels.js',
  './scripts/runDougFix-node.js',
  './scripts/runDougFix.js',
  './scripts/runVoiceInit.js',
  './scripts/testWallet.js',
  './screens/performance/PerformanceDashboard.jsx',
  './screens/profile/ProfileScreen.jsx',
  './screens/test/BricksOSTestScreen.jsx',
  './screens/voice/PhoneScreen.jsx',
  './screens/voice/VoiceFooterTrayScreen.jsx',
  './screens/wallet/DeductionsTab.jsx',
  './screens/guest/TipScreen.jsx',
  './screens/migration/PaymentSetupScreen.jsx',
  './screens/onboarding/DocumentUpload.tsx',
  './screens/onboarding/ValetContract.tsx',
  './screens/parkology/ParkologyDashboard.jsx',
  './screens/gseater/GuestReturnScreen.jsx',
  './screens/gseater/TicketCreationScreen.jsx',
  './screens/gseater/TicketDetailScreen.jsx',
  './screens/gseater/TicketListScreen.jsx',
  './screens/gseater/TicketMainScreen.jsx',
  './screens/guest/GuestTicketScreen.jsx',
  './screens/equipment/EquipmentRequestScreen.js',
  './screens/gseater/EnhancedTicketListScreen.jsx',
  './screens/gseater/GuestArrivalMapScreen.jsx',
  './screens/badges/EnhancedBadgeExplorer.jsx',
  './screens/badges/XpLeaderboardScreen.jsx',
  './screens/equipment/EquipmentDocumentationScreen.js',
  './screens/assignments/EnhancedAssignmentsScreen.jsx',
  './screens/assignments/MyAssignmentsScreen.jsx',
  './screens/assistant/AIAssistantScreen.jsx',
  './screens/availability/AvailabilityScreen.jsx',
  './screens/badges/BadgeExplorerScreen.jsx',
  './screens/ComponentRegistryScreen.jsx',
  './screens/HomeScreen.jsx',
  './hooks/useOfflineSync.js',
  './contexts/ThemeContext.tsx',
  './fix_syntax.js',
  './fix-syntax-errors.js',
  './functions/twilio/TwilioSMSFunction.js',
  './hooks/useLocationContext.js',
  './hooks/useNotifications.js',
  './components/wallet/TipRecordForm.jsx',
  './components/wallet/TipRecordItem.jsx',
  './components/wisdom/RandomWisdomTip.jsx',
  './contexts/AssignmentContext.js',
  './contexts/AuthContext.js',
  './contexts/LocationContext.js',
  './components/voice/TransmissionPlayer.jsx',
  './components/voice/UnifiedFeed.jsx',
  './components/voice/VoiceAIAssistant.jsx',
  './components/voice/VoiceInterface.jsx',
  './components/voice/WisdomModeButton.jsx',
  './components/wallet/PayoutItem.jsx',
  './components/sop/SOPChecklist.jsx',
  './components/sync/SyncStatusIndicator.jsx',
  './components/radio/ChannelCreator.jsx',
  './components/ratings/RatingAnalyticsDashboard.jsx',
  './components/ratings/UniversalRatingComponent.jsx',
  './components/ratings/ValetRatingProfile.jsx',
  './components/leaderboard/LeaderboardCard.jsx',
  './components/leaderboard/LeaderboardScreen.jsx',
  './components/location/LocationSwitcher.jsx',
  './components/parking/ParkVehicleModal.jsx',
  './components/gseater/GuestMessagesIndicator.jsx',
  './components/guest/GuestMessagingComponent.jsx',
  './components/guest/GuestRatingComponent.jsx',
  './components/home/QuickActionsWidget.jsx',
  './components/jack/DialerComponent.jsx',
  './components/earnings/DotsEarningsDashboard.jsx',
  './components/fieldops/SupervisorOverridePanel.jsx',
  './components/common/TicketQRCode.jsx',
  './components/crm/CallNotesModal.jsx',
  './components/common/GuestReturnTrigger.jsx',
  './components/common/HeaderDropdownMenu.jsx',
  './components/advanced/Phase3Dashboard.jsx',
  './components/assistance/GSeatAssistanceChat.jsx',
  './components/calendar/CalendarSetupModal.jsx',
  './components/common/FeatureAccessIndicator.jsx',
  './components/advanced/AdvancedUXProvider.jsx',
  './App.tsx',
  './TestSyntaxError.js',
];

function getCorrectLoggerImportPath(filePath) {
  const depth = filePath.split('/').length - 1;
  const relativePath = '../'.repeat(depth) + 'utils/logger/LoggerService';
  return relativePath;
}

function fixLoggerImport(filePath) {
  console.log(`Fixing ${filePath}...`);

  try {
    let content = fs.readFileSync(filePath, 'utf8');
    const originalContent = content;

    // Get the correct import path for this file
    const correctImportPath = getCorrectLoggerImportPath(filePath);

    // Pattern 1: Import inside React Native import block
    const reactNativeImportPattern =
      /(import\s+{[^}]*)\nimport logger from[^;]+;([^}]*}\s+from\s+['"]react-native['"];)/gs;
    content = content.replace(
      reactNativeImportPattern,
      (match, beforeLogger, afterLogger) => {
        return beforeLogger + afterLogger;
      },

    // Pattern 2: Import inside function or other blocks
    const functionImportPattern = /(\s+)import logger from[^;]+;/g;
    content = content.replace(functionImportPattern, '');

    // Pattern 3: Import inside context creation
    const contextImportPattern =
      /(const\s+\w+Context\s*=\s*createContext\s*\(\s*{)\nimport logger from[^;]+;/gs;
    content = content.replace(contextImportPattern, '$1');

    // Pattern 4: Import inside other blocks
    const generalPattern = /^(\s*)import logger from[^;]+;$/gm;
    content = content.replace(generalPattern, '');

    // Add the correct import at the top (after other imports)
    const importLines = content.split('\n');
    let insertIndex = -1;
    let hasLoggerImport = false;

    // Find where to insert the import and check if it already exists correctly
    for (let i = 0; i < importLines.length; i++) {
      const line = importLines[i].trim();
      if (
        line.startsWith('import logger from') &&
        line.includes('LoggerService')
      ) {
        hasLoggerImport = true;
        // Check if it's the correct path
        if (!line.includes(correctImportPath)) {
          importLines[i] = `import logger from '${correctImportPath}';`;
        }
        break;
      } else if (line.startsWith('import ') && !line.includes('logger')) {
        insertIndex = i + 1;
      } else if (line === '' && insertIndex > -1) {
        break;
      }
    }

    // If no logger import exists, add it
    if (!hasLoggerImport && insertIndex > -1) {
      importLines.splice(
        insertIndex,
        0,
        `import logger from '${correctImportPath}';`,
      );
    }

    content = importLines.join('\n');

    // Only write if content changed
    if (content !== originalContent) {
      fs.writeFileSync(filePath, content, 'utf8');
      console.log(`✓ Fixed ${filePath}`);
    } else {
      console.log(`- No changes needed for ${filePath}`);
    }

  } catch (error) {
    console.error(`✗ Error fixing ${filePath}:`, error.message);
  }
}

function main() {
  console.log('Starting logger import fixes...');
  console.log(`Processing ${filesToFix.length} files...`);

  let fixed = 0;
  let errors = 0;

  filesToFix.forEach(filePath => {
    try {
      if (fs.existsSync(filePath)) {
        fixLoggerImport(filePath);
        fixed++;
      } else {
        console.log(`⚠ File not found: ${filePath}`);
      }
    } catch (error) {
      console.error(`✗ Error processing ${filePath}:`, error.message);
      errors++;
    }
  });

  console.log('\nSummary:');
  console.log(`✓ Processed: ${fixed} files`);
  console.log(`✗ Errors: ${errors} files`);
  console.log('Done!');
}

main();
