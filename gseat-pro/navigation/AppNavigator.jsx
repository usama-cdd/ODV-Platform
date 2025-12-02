// 📂 navigation/AppNavigator.jsx

import React from 'react';
import {TouchableOpacity, Text, View, Image} from 'react-native';
import {NavigationContainer, CommonActions} from '@react-navigation/native';
import {createNativeStackNavigator} from '@react-navigation/native-stack';
import {Ionicons} from '../utils/VectorIcons';
import {COLORS} from '../constants/colors';
import HeaderDropdownMenu from '../components/common/HeaderDropdownMenu';
import logger from '../utils/logger/LoggerService.js';
import {navigationRef} from '../services/NavigationService';

// Import AppLayout for persistent VoiceFooterTray
import AppLayout from '../components/layout/AppLayout';

// Removed FloatingPTTButton - using persistent footer instead
// import FloatingPTTButton from '../components/voice/FloatingPTTButton';

// Home Screen
import HomeScreen from '../screens/HomeScreen';

// RealRap Screen (Messages + Radio)
import RealRapScreen from '../screens/RealRapScreen';
import RealRapRadioScreen from '../screens/RealRapRadioScreen';

// Assignments Screen
import EnhancedAssignmentsScreen from '../screens/assignments/EnhancedAssignmentsScreen';
import AssignmentDetailScreen from '../screens/assignments/AssignmentDetailScreen';
import QuickCreateAssignmentScreen from '../screens/assignments/QuickCreateAssignmentScreen';

// GSEATer Screens
import EnhancedGseaterScreen from '../screens/gseater/EnhancedGseaterScreen';
import TicketCreationScreen from '../screens/gseater/TicketCreationScreen';
import TicketDetailScreen from '../screens/gseater/TicketDetailScreen';
import GuestReturnScreen from '../screens/gseater/GuestReturnScreen';
import LocationConfigScreen from '../screens/gseater/LocationConfigScreen';
import RateCalculationHistoryScreen from '../screens/gseater/RateCalculationHistoryScreen';
import ParkingMapEditorScreen from '../screens/gseater/ParkingMapEditorScreen';
import ParkingLocationDemoScreen from '../screens/gseater/ParkingLocationDemoScreen';
import TicketPerformanceDashboard from '../components/analytics/TicketPerformanceDashboard';

// Wallet Screens
import ValetWalletScreen from '../screens/wallet/ValetWalletScreen';
import EnhancedBadgeExplorer from '../screens/badges/EnhancedBadgeExplorer';

// Parkology Screens
import ParkologyDashboard from '../screens/parkology/ParkologyDashboard';
import LessonScreen from '../screens/parkology/LessonScreen';
import LessonListScreen from '../screens/parkology/LessonListScreen';
import QuizScreen from '../screens/parkology/QuizScreen';
import CertificationTrackerScreen from '../screens/parkology/CertificationTrackerScreen';
import ChallengeDetailScreen from '../screens/parkology/ChallengeDetailScreen';

// Voice Screens
import VoiceRadioScreen from '../screens/voice/VoiceRadioScreen';
import PhoneScreen from '../screens/voice/PhoneScreen';

// Phone Screens
import PhoneHomeScreen from '../screens/phone/PhoneHomeScreen';
import EnhancedPhoneHomeScreen from '../screens/phone/EnhancedPhoneHomeScreen';

// Guest Screens
import TipScreen from '../screens/guest/TipScreen';
import TipThankYouScreen from '../screens/guest/TipThankYouScreen';

// Profile Screen
import ProfileScreen from '../screens/profile/ProfileScreen';

// Settings Screen
import SettingsScreen from '../screens/SettingsScreen';

// Valet Management Screens
import CoValetsManagementScreen from '../screens/valet/CoValetsManagementScreen';
import AvailabilitySettingsScreen from '../screens/valet/AvailabilitySettingsScreen';
import RosterViewScreen from '../screens/valet/RosterViewScreen';

// Availability Screen
import AvailabilityScreen from '../screens/availability/AvailabilityScreen';

// Performance Screen
import PerformanceDashboard from '../screens/performance/PerformanceDashboard';

// Test Screen
import BricksOSTestScreen from '../screens/test/BricksOSTestScreen';

// Work History Screen
import WorkHistoryScreen from '../screens/work/WorkHistoryScreen';

// Assignment History Screen
import AssignmentHistoryScreen from '../screens/assignments/AssignmentHistoryScreen';

// AI Assistant Screen
import AIAssistantScreen from '../screens/assistant/AIAssistantScreen';

// Manager Tools Screen
import ManagerToolsScreen from '../screens/manager/ManagerToolsScreen';

// Equipment Screens
import EquipmentScreen from '../screens/equipment/EquipmentScreen';
import EquipmentRequestScreen from '../screens/equipment/EquipmentRequestScreen';
import EquipmentDocumentationScreen from '../screens/equipment/EquipmentDocumentationScreen';
import EquipmentInventoryScreen from '../screens/equipment/EquipmentInventoryScreen';
import EquipmentHistoryScreen from '../screens/equipment/EquipmentHistoryScreen';

// Swag Shop Screens
import SwagShopScreen from '../screens/swag/SwagShopScreen';
import SwagAdminScreen from '../screens/swag/SwagAdminScreen';
import SwagItemDetailScreen from '../screens/swag/SwagItemDetailScreen';
import SwagCartScreen from '../screens/swag/SwagCartScreen';

// Valet Management Screen
import ValetManagementScreen from '../screens/valet/ValetManagementScreen';

// Client Configuration Screen
import ClientConfigScreen from '../screens/client/ClientConfigScreen';

// Coming Soon Screen
import ComingSoonScreen from '../components/common/ComingSoonScreen';

// Management Screens (KOT/Council Only)
import ClientsManagementScreen from '../screens/management/ClientsManagementScreen';
import ValetsManagementScreen from '../screens/management/ValetsManagementScreen';

// Group Billing Screens
import GroupBillingScreen from '../src/screens/GroupBillingScreen';
import VehicleAssignmentScreen from '../src/screens/VehicleAssignmentScreen';
import GroupInvoiceScreen from '../src/screens/GroupInvoiceScreen';

// Hotel In/Out Screens
import HotelGuestCheckInScreen from '../screens/hotel/HotelGuestCheckInScreen';
import HotelGuestReturnScreen from '../screens/hotel/HotelGuestReturnScreen';
import HotelGuestCheckoutScreen from '../screens/hotel/HotelGuestCheckoutScreen';
import HotelInvoiceScreen from '../screens/hotel/HotelInvoiceScreen';

// Brick Screens (Dynamic Discovery)
import EventsScreen from '../screens/bricks/EventsScreen';
import RecruitingScreen from '../screens/bricks/RecruitingScreen';
import TrainingScreen from '../screens/bricks/TrainingScreen';
import ShuttleManagerScreen from '../screens/ShuttleManagerScreen';

// Create component references to avoid inline functions
const ClaimsComingSoonScreen = () => <ComingSoonScreen feature="Claims Management" />;
const InvoicingComingSoonScreen = () => <ComingSoonScreen feature="Invoicing" />;
const SquarePOSComingSoonScreen = () => <ComingSoonScreen feature="Square POS" />;
const OnboardingComingSoonScreen = () => <ComingSoonScreen feature="Onboarding" />;

// Debug Screens
import SetupArchitectScreen from '../screens/debug/SetupArchitectScreen';

// Auth Screens
import LoginScreen from '../screens/auth/LoginScreen';

// Migration Screens
import ContractSigningScreen from '../screens/migration/ContractSigningScreen';
import PaymentSetupScreen from '../screens/migration/PaymentSetupScreen';

// Team Map Screen
import TeamMapScreen from '../screens/maps/TeamMapScreen';
import SnapMapScreen from '../screens/maps/SnapMapScreen';

// Firebase - temporarily disabled during Supabase migration
// import { auth } from '../services/auth/authAdapter';
import {AuthService as UnifiedAuthService} from '../services/UnifiedAuthService.js';
import {useAuth} from '../contexts/AuthContext';

// Create navigator
const Stack = createNativeStackNavigator();

// Force logout function for development
const ForceLogoutButton = ({navigation}) => {
  const {signOut} = useAuth();

  const handleLogout = async () => {
    try {
      logger.debug('DEV: Force logout initiated');
      const result = await signOut();
      if (result?.success !== false) {
        logger.debug('✅ DEV: User signed out successfully');
        // Auth state change will automatically navigate to Login
      } else {
        logger.error('❌ DEV: Logout failed:', result?.error);
      }
    } catch (error) {
      logger.error('❌ DEV: Error during logout:', error);
    }
  };

  return (
    <TouchableOpacity
      onPress={handleLogout}
      style={{
        backgroundColor: '#AEA36D',
        paddingHorizontal: 10,
        paddingVertical: 5,
        borderRadius: 5,
        marginRight: 10,
      }}>
      <Text style={{color: '#000', fontWeight: 'bold'}}>DEV: LOGOUT</Text>
    </TouchableOpacity>
  );
};

// Main navigator for authenticated screens
const MainNavigator = ({currentUser}) => {
  return (
    <Stack.Navigator
      screenOptions={({navigation}) => ({
        headerStyle: {
          backgroundColor: COLORS.darkBg,
        },
        headerTintColor: COLORS.vegasGold,
        headerTitleStyle: {
          fontWeight: 'bold',
        },
        contentStyle: {
          backgroundColor: COLORS.darkBg,
        },
        headerRight: () => <HeaderDropdownMenu navigation={navigation} />,
      })}>
      <Stack.Screen
        name="HomeScreen"
        options={({navigation}) => ({
          headerTitle: () => (
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 8,
              }}>
              <Image
                source={require('../assets/images/odv-logo.png')}
                style={{
                  height: 24,
                  width: 60,
                }}
                resizeMode="contain"
              />
              <Text
                style={{
                  color: COLORS.vegasGold,
                  fontWeight: 'bold',
                  letterSpacing: 2.5,
                  fontSize: 16,
                  textTransform: 'uppercase',
                }}>
                ODV's GSEAT PRO™
              </Text>
            </View>
          ),
        })}>
        {props => <HomeScreen {...props} currentUser={currentUser} />}
      </Stack.Screen>
      <Stack.Screen name="RealRap" options={{title: 'RealRap'}}>
        {props => <RealRapScreen {...props} currentUser={currentUser} />}
      </Stack.Screen>
      <Stack.Screen
        name="Assignments"
        component={EnhancedAssignmentsScreen}
        options={{headerShown: false}}
      />
      <Stack.Screen
        name="AssignmentDetail"
        component={AssignmentDetailScreen}
        options={{
          headerShown: false,
          presentation: 'card',
        }}
      />
      <Stack.Screen
        name="QuickCreateAssignment"
        component={QuickCreateAssignmentScreen}
        options={{
          headerShown: false, // Using custom header in component
        }}
      />
      <Stack.Screen
        name="Gseater"
        component={EnhancedGseaterScreen}
        options={{headerShown: false}}
      />
      <Stack.Screen
        name="CreateTicket"
        component={TicketCreationScreen}
        options={{headerShown: false}}
        initialParams={{assignmentId: 'default-assignment'}}
      />
      <Stack.Screen
        name="TicketDetail"
        component={TicketDetailScreen}
        options={{headerShown: false}}
      />
      <Stack.Screen
        name="GuestReturn"
        component={GuestReturnScreen}
        options={{headerShown: false}}
      />
      <Stack.Screen
        name="LocationConfig"
        component={LocationConfigScreen}
        options={{headerShown: false}}
      />
      <Stack.Screen
        name="RateCalculationHistory"
        component={RateCalculationHistoryScreen}
        options={{headerShown: false}}
      />
      <Stack.Screen
        name="ParkingMapEditorScreen"
        component={ParkingMapEditorScreen}
        options={{headerShown: false}}
      />
      <Stack.Screen
        name="ParkingLocationDemo"
        component={ParkingLocationDemoScreen}
        options={{
          headerShown: true,
          headerStyle: { backgroundColor: COLORS.darkBg },
          headerTintColor: COLORS.vegasGold,
          headerTitle: 'Parking Location Demo'
        }}
      />
      <Stack.Screen
        name="TicketPerformanceDashboard"
        component={TicketPerformanceDashboard}
        options={{
          title: 'Ticket Performance',
          headerShown: true,
          headerStyle: {
            backgroundColor: COLORS.darkBg,
          },
          headerTintColor: COLORS.vegasGold,
        }}
      />
      <Stack.Screen
        name="WalletHome"
        component={ValetWalletScreen}
        options={{headerShown: false}}
      />
      <Stack.Screen
        name="BadgeExplorer"
        component={EnhancedBadgeExplorer}
        options={{headerShown: false}}
      />
      <Stack.Screen
        name="ParkologyDashboard"
        component={ParkologyDashboard}
        options={{headerShown: false}}
      />
      <Stack.Screen
        name="LessonDetail"
        component={LessonScreen}
        options={{
          title: 'Lesson Detail',
          headerShown: true,
        }}
      />
      <Stack.Screen
        name="LessonList"
        component={LessonListScreen}
        options={{
          title: 'Lessons',
          headerShown: true,
        }}
      />
      <Stack.Screen
        name="Quiz"
        component={QuizScreen}
        options={{
          title: 'Quiz',
          headerShown: true,
        }}
      />
      <Stack.Screen
        name="CertificationTracker"
        component={CertificationTrackerScreen}
        options={{
          title: 'Certifications',
          headerShown: true,
        }}
      />
      <Stack.Screen
        name="ChallengeDetail"
        component={ChallengeDetailScreen}
        options={{
          title: 'Challenge Details',
          headerShown: true,
        }}
      />

      <Stack.Screen
        name="VoiceRadio"
        component={VoiceRadioScreen}
        options={{
          title: 'Voice Radio',
          headerStyle: {
            backgroundColor: COLORS.darkBg,
          },
          headerTintColor: COLORS.vegasGold,
        }}
      />

      <Stack.Screen
        name="Profile"
        component={ProfileScreen}
        options={{title: 'Profile'}}
      />
      <Stack.Screen
        name="Settings"
        options={{headerShown: false}}>
        {props => <SettingsScreen {...props} currentUser={currentUser} />}
      </Stack.Screen>
      <Stack.Screen
        name="Availability"
        component={AvailabilityScreen}
        options={{title: 'My Availability'}}
      />

      {/* Valet Management Screens */}
      <Stack.Screen
        name="CoValetsManagement"
        component={CoValetsManagementScreen}
        options={{
          title: 'Preferred Co-Valets',
          headerShown: false,
        }}
      />
      <Stack.Screen
        name="AvailabilitySettings"
        component={AvailabilitySettingsScreen}
        options={{
          title: 'My Availability',
          headerShown: false,
        }}
      />
      <Stack.Screen
        name="RosterView"
        component={RosterViewScreen}
        options={{
          title: 'Roster',
          headerShown: false,
        }}
      />
      <Stack.Screen
        name="Performance"
        component={PerformanceDashboard}
        options={{title: 'My Performance'}}
      />
      <Stack.Screen
        name="TeamMap"
        component={TeamMapScreen}
        options={{headerShown: false}}
      />
      <Stack.Screen
        name="SnapMap"
        component={SnapMapScreen}
        options={{headerShown: false}}
      />
      <Stack.Screen
        name="BricksOSTest"
        component={BricksOSTestScreen}
        options={{title: 'BricksOS Integration Test'}}
      />
      <Stack.Screen
        name="WorkHistory"
        component={WorkHistoryScreen}
        options={{headerShown: false}}
      />
      <Stack.Screen
        name="AssignmentHistory"
        component={AssignmentHistoryScreen}
        options={{headerShown: false}}
      />
      <Stack.Screen
        name="AIAssistant"
        component={AIAssistantScreen}
        options={{headerShown: false}}
      />
      <Stack.Screen
        name="ManagerTools"
        options={{
          title: 'Manager Tools',
          headerStyle: {
            backgroundColor: COLORS.darkBg,
          },
          headerTintColor: COLORS.vegasGold,
        }}>
        {props => <ManagerToolsScreen {...props} currentUser={currentUser} />}
      </Stack.Screen>
      
      {/* Equipment Management */}
      <Stack.Screen
        name="Equipment"
        component={EquipmentScreen}
        options={{
          title: 'Equipment Management',
          headerShown: true,
          headerStyle: {
            backgroundColor: COLORS.darkBg,
          },
          headerTintColor: COLORS.vegasGold,
        }}
      />

      {/* Equipment Request */}
      <Stack.Screen
        name="EquipmentRequest"
        component={EquipmentRequestScreen}
        options={{
          title: 'Request Equipment',
          headerShown: true,
          headerStyle: {
            backgroundColor: COLORS.darkBg,
          },
          headerTintColor: COLORS.vegasGold,
        }}
      />

      {/* Equipment Documentation */}
      <Stack.Screen
        name="EquipmentDocumentation"
        component={EquipmentDocumentationScreen}
        options={{
          title: 'Equipment Documentation',
          headerShown: true,
          headerStyle: {
            backgroundColor: COLORS.darkBg,
          },
          headerTintColor: COLORS.vegasGold,
        }}
      />

      {/* Equipment Inventory */}
      <Stack.Screen
        name="EquipmentInventory"
        component={EquipmentInventoryScreen}
        options={{
          title: 'Equipment Inventory',
          headerShown: true,
          headerStyle: {
            backgroundColor: COLORS.darkBg,
          },
          headerTintColor: COLORS.vegasGold,
        }}
      />
      <Stack.Screen
        name="EquipmentHistory"
        component={EquipmentHistoryScreen}
        options={{
          title: 'Equipment History',
          headerShown: true,
        }}
      />

      {/* Valet Management */}
      <Stack.Screen
        name="ValetManagement"
        component={ValetManagementScreen}
        options={{
          title: 'Manage Valets',
          headerShown: true,
          headerStyle: {
            backgroundColor: COLORS.darkBg,
          },
          headerTintColor: COLORS.vegasGold,
        }}
      />

      {/* Client Configuration */}
      <Stack.Screen
        name="ClientConfig"
        component={ClientConfigScreen}
        options={{
          title: 'Client Configuration',
          headerShown: false,
          presentation: 'card',
        }}
      />

      {/* Management Screens - KOT/Council Only */}
      <Stack.Screen
        name="ClientsManagement"
        component={ClientsManagementScreen}
        options={{
          headerShown: false,
        }}
      />
      <Stack.Screen
        name="ValetsManagement"
        component={ValetsManagementScreen}
        options={{
          headerShown: false,
        }}
      />

      {/* Swag Shop */}
      <Stack.Screen
        name="SwagShop"
        component={SwagShopScreen}
        options={{
          title: 'ODV SWAG',
          headerShown: true,
          headerStyle: {
            backgroundColor: COLORS.darkBg,
          },
          headerTintColor: COLORS.vegasGold,
          headerTitleStyle: {
            fontFamily: 'Rokkitt-Regular',
            letterSpacing: 5,
          },
        }}
      />

      {/* Swag Admin */}
      <Stack.Screen
        name="SwagAdmin"
        component={SwagAdminScreen}
        options={{
          title: 'Manage Swag',
          headerShown: true,
          headerStyle: {
            backgroundColor: COLORS.darkBg,
          },
          headerTintColor: COLORS.vegasGold,
        }}
      />
      <Stack.Screen
        name="SwagItemDetail"
        component={SwagItemDetailScreen}
        options={{
          title: 'Item Details',
          headerShown: true,
        }}
      />
      <Stack.Screen
        name="SwagCart"
        component={SwagCartScreen}
        options={{
          title: 'Shopping Cart',
          headerShown: true,
        }}
      />

      {/* Claims - TODO: Implement */}
      <Stack.Screen
        name="Claims"
        component={ClaimsComingSoonScreen}
        options={{
          title: 'Claims',
          headerShown: true,
          headerStyle: {
            backgroundColor: COLORS.darkBg,
          },
          headerTintColor: COLORS.vegasGold,
        }}
      />

      {/* Invoicing - TODO: Implement */}
      <Stack.Screen
        name="Invoicing"
        component={InvoicingComingSoonScreen}
        options={{
          title: 'Invoicing',
          headerShown: true,
          headerStyle: {
            backgroundColor: COLORS.darkBg,
          },
          headerTintColor: COLORS.vegasGold,
        }}
      />

      {/* Square POS - TODO: Implement */}
      <Stack.Screen
        name="SquarePOS"
        component={SquarePOSComingSoonScreen}
        options={{
          title: 'Square POS',
          headerShown: true,
          headerStyle: {
            backgroundColor: COLORS.darkBg,
          },
          headerTintColor: COLORS.vegasGold,
        }}
      />

      {/* Onboarding - TODO: Implement */}
      <Stack.Screen
        name="Onboarding"
        component={OnboardingComingSoonScreen}
        options={{
          title: 'Onboarding',
          headerShown: true,
          headerStyle: {
            backgroundColor: COLORS.darkBg,
          },
          headerTintColor: COLORS.vegasGold,
        }}
      />

      {/* Events - BricksOS Brick */}
      <Stack.Screen
        name="EventsScreen"
        component={EventsScreen}
        options={{
          title: 'Events',
          headerShown: false, // Screen has its own header
        }}
      />

      {/* Recruiting - BricksOS Brick */}
      <Stack.Screen
        name="RecruitingScreen"
        component={RecruitingScreen}
        options={{
          title: 'Recruiting',
          headerShown: false, // Screen has its own header
        }}
      />

      {/* Shuttle - BricksOS Brick */}
      <Stack.Screen
        name="ShuttleManagerScreen"
        component={ShuttleManagerScreen}
        options={{
          title: 'Shuttle',
          headerShown: false, // Screen has its own header
        }}
      />

      {/* Training - BricksOS Brick */}
      <Stack.Screen
        name="TrainingScreen"
        component={TrainingScreen}
        options={{
          title: 'Training',
          headerShown: false, // Screen has its own header
        }}
      />

      {/* Group Billing System */}
      <Stack.Screen
        name="GroupBilling"
        component={GroupBillingScreen}
        options={{
          title: 'Group Billing',
          headerShown: true,
          headerStyle: {
            backgroundColor: COLORS.darkBg,
          },
          headerTintColor: COLORS.vegasGold,
        }}
      />
      <Stack.Screen
        name="VehicleAssignment"
        component={VehicleAssignmentScreen}
        options={{
          title: 'Add Vehicle to Group',
          headerShown: false,
          presentation: 'card',
        }}
      />
      <Stack.Screen
        name="GroupInvoice"
        component={GroupInvoiceScreen}
        options={{
          title: 'Group Invoice',
          headerShown: false,
          presentation: 'card',
        }}
      />

      {/* Hotel In/Out System */}
      <Stack.Screen
        name="HotelGuestCheckIn"
        component={HotelGuestCheckInScreen}
        options={{
          title: 'Hotel Guest Check-In',
          headerShown: false,
          presentation: 'card',
        }}
      />
      <Stack.Screen
        name="HotelGuestReturn"
        component={HotelGuestReturnScreen}
        options={{
          title: 'Guest Return',
          headerShown: false,
          presentation: 'card',
        }}
      />
      <Stack.Screen
        name="HotelGuestCheckout"
        component={HotelGuestCheckoutScreen}
        options={{
          title: 'Guest Checkout',
          headerShown: false,
          presentation: 'card',
        }}
      />
      <Stack.Screen
        name="HotelInvoice"
        component={HotelInvoiceScreen}
        options={{
          title: 'Hotel Invoice',
          headerShown: false,
          presentation: 'card',
        }}
      />

      {/* Debug Screens */}
      <Stack.Screen
        name="SetupArchitect"
        component={SetupArchitectScreen}
        options={{
          title: 'Setup Architect Profile',
          headerShown: true,
          headerStyle: {
            backgroundColor: COLORS.darkBg,
          },
          headerTintColor: COLORS.vegasGold,
        }}
      />

      {/* Migration Screens */}
      <Stack.Screen
        name="ContractSigning"
        component={ContractSigningScreen}
        options={{
          title: 'Contract Update',
          headerShown: true,
          headerStyle: {
            backgroundColor: COLORS.darkBg,
          },
          headerTintColor: COLORS.vegasGold,
        }}
      />
      <Stack.Screen
        name="PaymentSetup"
        component={PaymentSetupScreen}
        options={{
          title: 'Payment Setup',
          headerShown: true,
          headerStyle: {
            backgroundColor: COLORS.darkBg,
          },
          headerTintColor: COLORS.vegasGold,
        }}
      />
    </Stack.Navigator>
  );
};

// Wrapper for authenticated screens with persistent VoiceFooterTray
const AuthenticatedScreenWrapper = ({children}) => (
  <AppLayout>{children}</AppLayout>
);

// Wrap components with the AppLayout to include the persistent VoiceFooterTray
const withAppLayout = (Component, currentUser) => props => {
  return (
    <AuthenticatedScreenWrapper>
      <Component {...props} currentUser={currentUser} />
    </AuthenticatedScreenWrapper>
  );
};

// Root navigator
const AppNavigator = ({
  isAuthenticated = false,
  currentUser,
  initializing = false,
}) => {
  // Show loading screen while initializing
  if (initializing) {
    return (
      <NavigationContainer ref={navigationRef}>
        <Stack.Navigator screenOptions={{headerShown: false}}>
          <Stack.Screen
            name="Loading"
            component={() => (
              <View
                style={{
                  flex: 1,
                  justifyContent: 'center',
                  alignItems: 'center',
                  backgroundColor: COLORS.darkBg,
                  padding: 20,
                }}>
                <Text
                  style={{
                    color: COLORS.vegasGold,
                    fontSize: 18,
                    marginBottom: 20,
                  }}>
                  🚀 Initializing GSeat-Pro...
                </Text>
                <Text
                  style={{
                    color: COLORS.textSecondary,
                    fontSize: 14,
                    textAlign: 'center',
                    marginBottom: 30,
                  }}>
                  Setting up authentication and services
                </Text>
                <TouchableOpacity
                  style={{
                    backgroundColor: 'rgba(174, 163, 109, 0.2)',
                    paddingHorizontal: 20,
                    paddingVertical: 12,
                    borderRadius: 8,
                    borderWidth: 1,
                    borderColor: COLORS.vegasGold,
                  }}
                  onPress={() => {
                    logger.debug(
                      '🔄 User manually skipped initialization from AppNavigator',
                    );
                    // This will force the app to show the login screen
                    window.location?.reload?.() ||
                      logger.debug('Manual reload not available');
                  }}>
                  <Text
                    style={{
                      color: COLORS.vegasGold,
                      fontSize: 16,
                      fontWeight: '600',
                    }}>
                    Skip & Reload
                  </Text>
                </TouchableOpacity>
              </View>
            )}
          />
        </Stack.Navigator>
      </NavigationContainer>
    );
  }

  // Handle navigation ready state
  const handleNavigationReady = React.useCallback(() => {
    logger.debug('📱 Navigation container ready');

    // Process any queued navigation from push notifications
    const NavigationService = require('../services/NavigationService').default;
    NavigationService.processQueuedNavigation();

    // Debug navigation setup in development (disabled - route detection is unreliable)
    if (__DEV__ && false) {
      const NavigationDebugger = require('../utils/NavigationDebugger').default;
      setTimeout(() => {
        NavigationDebugger.debugNavigationIssues();
      }, 1000); // Wait a bit for navigation to fully initialize
    }
  }, []);

  return (
    <NavigationContainer ref={navigationRef} onReady={handleNavigationReady}>
      <Stack.Navigator
        screenOptions={{
          headerShown: false,
          contentStyle: {
            backgroundColor: COLORS.darkBg,
          },
        }}>
        {!isAuthenticated ? (
          // Auth screens (no VoiceFooterTray)
          <Stack.Screen name="Login" component={LoginScreen} />
        ) : (
          // App screens (with persistent VoiceFooterTray)
          <>
            <Stack.Screen name="Main">
              {props => withAppLayout(MainNavigator, currentUser)({...props})}
            </Stack.Screen>

            {/* Phone screens - accessible from VoiceFooterTray */}
            <Stack.Screen
              name="GSeatLine"
              component={withAppLayout(PhoneScreen, currentUser)}
              options={{
                title: 'GSeat Line',
                presentation: 'modal',
                animation: 'slide_from_bottom',
                headerShown: true,
                headerStyle: {
                  backgroundColor: '#000',
                },
                headerTintColor: '#AEA36D',
              }}
            />
            <Stack.Screen
              name="PhoneHome"
              component={withAppLayout(EnhancedPhoneHomeScreen, currentUser)}
              options={{
                title: 'ODV Phone Lines',
                presentation: 'modal',
                headerShown: true,
                headerStyle: {
                  backgroundColor: COLORS.darkBg,
                },
                headerTintColor: COLORS.vegasGold,
              }}
            />

            {/* Guest screens */}
            <Stack.Screen
              name="TipScreen"
              component={withAppLayout(TipScreen, currentUser)}
              options={{
                headerShown: true,
                headerStyle: {
                  backgroundColor: COLORS.darkBg,
                },
                headerTintColor: COLORS.vegasGold,
                headerTitle: 'Leave a Tip',
                presentation: 'modal',
              }}
            />
            <Stack.Screen
              name="TipThankYou"
              component={withAppLayout(TipThankYouScreen, currentUser)}
              options={{
                headerShown: false,
                presentation: 'modal',
              }}
            />

            {/* RealRap Radio - Accessible from footer tray */}
            <Stack.Screen
              name="RealRapRadio"
              component={withAppLayout(RealRapRadioScreen, currentUser)}
              options={{
                title: 'RealRap Radio',
                presentation: 'modal',
                animation: 'slide_from_bottom',
                headerShown: false,
              }}
            />
          </>
        )}
      </Stack.Navigator>

      {/* Removed Floating PTT - using persistent footer VoiceFooterTray instead */}
      {/* Footer is always visible via AppLayout */}
    </NavigationContainer>
  );
};

export default AppNavigator;
