// screens/gseater/LocationConfigScreen.jsx
// Comprehensive location configuration for GSEATer with badge-based permissions

import React, {useState, useEffect} from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Image,
  Alert,
  Switch,
  Linking,
  TextInput,
  Modal,
} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import Ionicons from 'react-native-vector-icons/Ionicons';
import {COLORS} from '../../constants/colors';
import {useLocationContext} from '../../contexts/LocationContext';
import logger from '../../utils/logger/LoggerService.js';
import RateManagementModal from '../../components/location/RateManagementModal';
import RateCalculatorModal from '../../components/location/RateCalculatorModal';
import EnhancedRatesService from '../../services/EnhancedRatesService';
import UnifiedAuthService from '../../services/UnifiedAuthService';
import BadgeAuthService from '../../src/services/BadgeAuthService';

const LocationConfigScreen = ({navigation, route}) => {
  const {currentLocation} = useLocationContext();
  const {location} = route.params || {};
  const [userPermissions, setUserPermissions] = useState({});
  const [permissionsLoading, setPermissionsLoading] = useState(true);
  const [acceptCCTips, setAcceptCCTips] = useState(location?.acceptCCTips || false);
  const [showRateModal, setShowRateModal] = useState(false);
  const [showRateManagementModal, setShowRateManagementModal] = useState(false);
  const [showRateCalculatorModal, setShowRateCalculatorModal] = useState(false);
  const [newRate, setNewRate] = useState('');
  const [currentRates, setCurrentRates] = useState([]);
  const [activeRate, setActiveRate] = useState(null);
  const [todaysMessages, setTodaysMessages] = useState([
    'Welcome to today\'s shift! Weather is perfect for valet service.',
    'VIP event tonight - expect higher volume after 7 PM',
    'New safety protocol: Always check for pets in vehicles'
  ]);

  // Mock personal stats - in real app, fetch from API
  const personalStats = {
    carsParked: 1247,
    timesWorked: 89,
    rating: 4.8,
    totalTips: 2340,
    avgTipPerCar: 1.87,
    bestShiftDate: '2024-12-15',
    bestShiftCars: 47
  };

  // Mock OpenTable data
  const openTableData = {
    todaysReservations: 127,
    peakTime: '7:30 PM',
    largestParty: 12,
    vipReservations: 8
  };

  useEffect(() => {
    loadLocationData();
    loadUserPermissions();
  }, [currentLocation, location]);

  const loadLocationData = async () => {
    try {
      // Load user badges, stats, and settings
      logger.debug('Loading location configuration data');

      // Load current rates for this location
      if (location?.id) {
        const rates = await EnhancedRatesService.getLocationRates(location.id);
        setCurrentRates(rates);

        // Find active rate
        const active = rates.find(rate => rate.is_active);
        setActiveRate(active);
      }
    } catch (error) {
      logger.error('Error loading location data:', error);
    }
  };

  const loadUserPermissions = async () => {
    setPermissionsLoading(true);
    try {
      const currentUser = UnifiedAuthService.getCurrentUser();
      const valetId = currentUser?.firebaseUser?.uid;

      if (!valetId) {
        logger.warn('No current user found for permission check');
        setPermissionsLoading(false);
        return;
      }

      // Check all the permissions used in this screen
      const permissionChecks = [
        'sop_access',
        'rate_management',
        'group_billing',
        'reports_access',
        'manager'
      ];

      const permissions = {};
      for (const permission of permissionChecks) {
        try {
          permissions[permission] = await BadgeAuthService.hasPermission(valetId, permission);
        } catch (error) {
          logger.error(`Error checking permission ${permission}:`, error);
          permissions[permission] = false;
        }
      }

      setUserPermissions(permissions);
      logger.debug('User permissions loaded:', permissions);
    } catch (error) {
      logger.error('Error loading user permissions:', error);
    } finally {
      setPermissionsLoading(false);
    }
  };

  const hasPermission = (permission) => {
    // Return false if permissions are still loading
    if (permissionsLoading) {
      return false;
    }

    // Check if user has required badge permissions
    return userPermissions[permission] || false;
  };

  // Handler functions for all the features
  const handleSocialMediaConfig = () => {
    const socialLinks = location?.socialMedia || [
      {platform: 'Instagram', url: 'https://instagram.com/casino'},
      {platform: 'Facebook', url: 'https://facebook.com/casino'},
      {platform: 'Twitter', url: 'https://twitter.com/casino'}
    ];

    Alert.alert(
      'Social Media Links',
      socialLinks.map(link => `${link.platform}: ${link.url}`).join('\n'),
      [
        {text: 'Open Instagram', onPress: () => Linking.openURL(socialLinks[0].url)},
        {text: 'Close', style: 'cancel'}
      ]
    );
  };

  const handleOpenTableView = () => {
    Alert.alert(
      'OpenTable Integration',
      `Today's Reservations: ${openTableData.todaysReservations}\nPeak Time: ${openTableData.peakTime}\nLargest Party: ${openTableData.largestParty} people\nVIP Reservations: ${openTableData.vipReservations}`,
      [{text: 'OK'}]
    );
  };

  const handleGroupBilling = async () => {
    try {
      const currentUser = UnifiedAuthService.getCurrentUser();
      const valetId = currentUser?.firebaseUser?.uid;

      if (!valetId) {
        Alert.alert('Error', 'Unable to identify current user. Please try logging in again.');
        return;
      }

      // Check if user has permission for group billing
      const hasPermission = await BadgeAuthService.hasPermission(valetId, 'group_billing');

      if (!hasPermission) {
        Alert.alert(
          'Access Restricted',
          'Group billing configuration is only available to KOT, Captain, and Council badged personnel.',
          [{text: 'OK'}]
        );
        return;
      }

      // Navigate to GroupBillingScreen
      navigation.navigate('GroupBilling', {
        valetId: valetId,
        locationId: location?.id || currentLocation?.id
      });
    } catch (error) {
      console.error('Error accessing group billing:', error);
      Alert.alert('Error', 'Unable to access group billing. Please try again.');
    }
  };

  const handleEventRates = () => {
    Alert.alert(
      'Special Event Rates',
      'Configure pricing for special events and peak times.',
      [
        {text: 'Holiday Rates', onPress: () => console.log('Holiday rates')},
        {text: 'VIP Events', onPress: () => console.log('VIP events')},
        {text: 'Cancel', style: 'cancel'}
      ]
    );
  };

  const handleDailyReports = () => {
    navigation.navigate('DailyReports', {locationId: location?.id});
  };

  const handleWeeklyReports = () => {
    navigation.navigate('WeeklyReports', {locationId: location?.id});
  };

  const handleRatingsView = () => {
    navigation.navigate('RatingsView', {locationId: location?.id});
  };

  const handlePerformanceTrends = () => {
    navigation.navigate('PerformanceTrends', {locationId: location?.id});
  };

  const handleSOPs = () => {
    navigation.navigate('SOPs', {locationId: location?.id});
  };

  const handleRosterView = () => {
    navigation.navigate('RosterView', {locationId: location?.id});
  };

  const handleTodaysMessages = () => {
    Alert.alert(
      'Today\'s Messages',
      todaysMessages.join('\n\n'),
      [{text: 'Mark as Read'}, {text: 'Close', style: 'cancel'}]
    );
  };

  const handleAIAssessment = () => {
    Alert.alert(
      'AI Performance Assessment',
      `Based on your recent performance:\n\n✅ Excellent customer ratings (${personalStats.rating}/5.0)\n✅ Above average tips per car\n💡 Suggestion: Focus on peak hour efficiency\n🎯 Goal: Reach 50 cars in a single shift`,
      [{text: 'View Full Report'}, {text: 'Close', style: 'cancel'}]
    );
  };

  const handleLotLayout = () => {
    navigation.navigate('LotLayout', {locationId: location?.id});
  };

  const handleRateCalculator = () => {
    if (currentRates.length === 0) {
      Alert.alert('No Rates Available', 'Please create some rates first before using the calculator.');
      return;
    }

    setShowRateCalculatorModal(true);
  };

  const handleRateCalculationHistory = async () => {
    try {
      if (!location?.id) {
        Alert.alert('Error', 'No location selected');
        return;
      }

      const analytics = await EnhancedRatesService.getCalculationAnalytics(location.id);
      const calculations = await EnhancedRatesService.getLocationCalculations(location.id, {
        filters: { calculation_type: 'actual' }
      });

      Alert.alert(
        'Rate Calculation History',
        `Total Calculations: ${analytics.totalCalculations}\n` +
        `Total Amount: $${analytics.totalAmount.toFixed(2)}\n` +
        `Average Amount: $${analytics.averageAmount.toFixed(2)}\n` +
        `Average Duration: ${Math.round(analytics.averageDuration)} minutes\n\n` +
        `Recent calculations: ${calculations.slice(0, 3).map(calc =>
          `$${calc.calculated_amount} (${calc.duration_minutes}min)`
        ).join(', ')}`,
        [
          {text: 'View Details', onPress: () => navigation.navigate('RateCalculationHistory', {locationId: location.id})},
          {text: 'Close', style: 'cancel'}
        ]
      );
    } catch (error) {
      Alert.alert('Error', 'Failed to load calculation history');
    }
  };

  const onRateSaved = () => {
    // Reload rates when a new rate is saved
    loadLocationData();
  };

  // Configuration sections with all the features you requested
  const configSections = [
    {
      title: 'Location Settings',
      items: [
        {
          icon: 'card-outline',
          title: 'Accept Credit Card Tips',
          subtitle: 'Allow valets to receive tips via credit card',
          type: 'switch',
          value: acceptCCTips,
          onToggle: setAcceptCCTips,
        },
        {
          icon: 'share-social-outline',
          title: 'Social Media Links',
          subtitle: `${location?.socialMedia?.length || 3} platforms connected`,
          type: 'navigation',
          onPress: handleSocialMediaConfig,
        },
        {
          icon: 'restaurant-outline',
          title: 'OpenTable Integration',
          subtitle: `${openTableData.todaysReservations} reservations today`,
          type: 'navigation',
          onPress: handleOpenTableView,
          requiresPermission: 'sop_access',
        },
      ],
    },
    {
      title: 'Rate Management',
      items: [
        {
          icon: 'cash-outline',
          title: 'Manage Rates',
          subtitle: activeRate ? `Active: ${activeRate.name} (${activeRate.type})` : 'No active rate set',
          type: 'navigation',
          onPress: () => setShowRateManagementModal(true),
          requiresPermission: 'rate_management',
        },
        {
          icon: 'people-outline',
          title: 'Group Billing',
          subtitle: 'Set up pay-by-host scenarios',
          type: 'navigation',
          onPress: handleGroupBilling,
          requiresPermission: 'manager',
        },
        {
          icon: 'receipt-outline',
          title: 'Rate Calculator',
          subtitle: 'Test rate calculations with different durations',
          type: 'navigation',
          onPress: handleRateCalculator,
          requiresPermission: 'rate_management',
        },
      ],
    },
    {
      title: 'Reports & Analytics',
      items: [
        {
          icon: 'bar-chart-outline',
          title: 'Daily Reports',
          subtitle: 'View daily service statistics',
          type: 'navigation',
          onPress: handleDailyReports,
          requiresPermission: 'reports_access',
        },
        {
          icon: 'calendar-outline',
          title: 'Weekly Reports',
          subtitle: 'View weekly performance data',
          type: 'navigation',
          onPress: handleWeeklyReports,
          requiresPermission: 'reports_access',
        },
        {
          icon: 'star-outline',
          title: 'Ratings & Feedback',
          subtitle: `Avg: ${personalStats.rating}/5.0 stars`,
          type: 'navigation',
          onPress: handleRatingsView,
        },
        {
          icon: 'trending-up-outline',
          title: 'Performance Trends',
          subtitle: 'Track your improvement over time',
          type: 'navigation',
          onPress: handlePerformanceTrends,
        },
        {
          icon: 'calculator-outline',
          title: 'Rate Calculation History',
          subtitle: 'View all rate calculations for this location',
          type: 'navigation',
          onPress: handleRateCalculationHistory,
          requiresPermission: 'reports_access',
        },
      ],
    },
    {
      title: 'Personal Stats',
      items: [
        {
          icon: 'car-outline',
          title: 'Cars Parked',
          subtitle: 'Total vehicles you\'ve parked here',
          type: 'info',
          value: personalStats.carsParked.toLocaleString(),
        },
        {
          icon: 'time-outline',
          title: 'Times Worked',
          subtitle: 'Number of shifts at this location',
          type: 'info',
          value: personalStats.timesWorked.toString(),
        },
        {
          icon: 'star',
          title: 'Your Rating',
          subtitle: 'Average customer rating',
          type: 'info',
          value: personalStats.rating.toString(),
        },
        {
          icon: 'wallet-outline',
          title: 'Total Tips Earned',
          subtitle: `Avg $${personalStats.avgTipPerCar}/car`,
          type: 'info',
          value: `$${personalStats.totalTips.toLocaleString()}`,
        },
        {
          icon: 'trophy-outline',
          title: 'Best Shift',
          subtitle: personalStats.bestShiftDate,
          type: 'info',
          value: `${personalStats.bestShiftCars} cars`,
        },
      ],
    },
    {
      title: 'Operations',
      items: [
        {
          icon: 'document-text-outline',
          title: 'SOPs',
          subtitle: 'Standard Operating Procedures',
          type: 'navigation',
          onPress: handleSOPs,
          requiresPermission: 'sop_access',
        },
        {
          icon: 'people-outline',
          title: 'View Roster',
          subtitle: 'See who\'s working today',
          type: 'navigation',
          onPress: handleRosterView,
          requiresPermission: 'manager',
        },
        {
          icon: 'chatbubble-outline',
          title: 'Today\'s Messages',
          subtitle: `${todaysMessages.length} announcements`,
          type: 'navigation',
          onPress: handleTodaysMessages,
        },
        {
          icon: 'brain-outline',
          title: 'AI Assessment',
          subtitle: 'Get AI insights on your performance',
          type: 'navigation',
          onPress: handleAIAssessment,
        },
        {
          icon: 'map-outline',
          title: 'Edit Parking Map',
          subtitle: 'Define and edit parking zones',
          type: 'navigation',
          onPress: handleEditParkingMap,
          requiresPermission: 'manager',
        },
      ],
    },
  ];

  const handleEditParkingMap = () => {
    navigation.navigate('ParkingMapEditorScreen', {
      locationId: location?.id,
      locationCoordinates: {
        latitude: location?.latitude,
        longitude: location?.longitude,
      },
    });
  };

  const renderConfigItem = item => {
    // Check permissions
    if (item.requiresPermission && !hasPermission(item.requiresPermission)) {
      return null;
    }

    return (
      <TouchableOpacity
        key={item.title}
        style={styles.configItem}
        onPress={item.onPress}
        disabled={item.type === 'info'}>
        <View style={styles.configItemLeft}>
          <View style={styles.iconContainer}>
            <Ionicons name={item.icon} size={24} color={COLORS.vegasGold} />
          </View>
          <View style={styles.configItemText}>
            <Text style={styles.configItemTitle}>{item.title}</Text>
            <Text style={styles.configItemSubtitle}>{item.subtitle}</Text>
          </View>
        </View>
        <View style={styles.configItemRight}>
          {item.type === 'switch' && (
            <Switch
              value={item.value}
              onValueChange={item.onToggle}
              trackColor={{false: '#767577', true: COLORS.vegasGold}}
              thumbColor={item.value ? '#f4f3f4' : '#f4f3f4'}
            />
          )}
          {item.type === 'navigation' && (
            <Ionicons name="chevron-forward" size={20} color="#666" />
          )}
          {item.type === 'info' && (
            <Text style={styles.infoValue}>{item.value}</Text>
          )}
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => navigation.goBack()}>
          <Ionicons name="arrow-back" size={24} color={COLORS.vegasGold} />
        </TouchableOpacity>
        <View style={styles.headerContent}>
          {location?.logoUrl || location?.clientLogo ? (
            <Image
              source={{uri: location.logoUrl || location.clientLogo}}
              style={styles.headerLogo}
              resizeMode="contain"
            />
          ) : (
            <View style={styles.headerLogoPlaceholder}>
              <Text style={styles.headerLogoText}>
                {location?.clientName?.charAt(0) || 'C'}
              </Text>
            </View>
          )}
          <View style={styles.headerText}>
            <Text style={styles.headerTitle}>
              {location?.clientName || 'Location'}
            </Text>
            <Text style={styles.headerSubtitle}>
              {location?.name || 'Configuration'}
            </Text>
          </View>
        </View>
      </View>

      {/* Configuration Sections */}
      <ScrollView style={styles.scrollView} showsVerticalScrollIndicator={false}>
        {configSections.map(section => (
          <View key={section.title} style={styles.section}>
            <Text style={styles.sectionTitle}>{section.title}</Text>
            <View style={styles.sectionContent}>
              {section.items.map(renderConfigItem)}
            </View>
          </View>
        ))}
      </ScrollView>

      {/* Enhanced Rate Management Modal */}
      <RateManagementModal
        visible={showRateManagementModal}
        onClose={() => setShowRateManagementModal(false)}
        location={location}
        onRateSaved={onRateSaved}
      />

      {/* Rate Calculator Modal */}
      <RateCalculatorModal
        visible={showRateCalculatorModal}
        onClose={() => setShowRateCalculatorModal(false)}
        rates={currentRates}
        activeRate={activeRate}
      />

      {/* Legacy Rate Modal (kept for backward compatibility) */}
      <Modal
        visible={showRateModal}
        transparent={true}
        animationType="slide"
        onRequestClose={() => setShowRateModal(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Quick Rate Update</Text>
            <Text style={styles.modalSubtitle}>
              Current active rate: {activeRate?.name || 'None set'}
            </Text>
            <TextInput
              style={styles.modalInput}
              placeholder="Enter rate (e.g., $15.00)"
              value={newRate}
              onChangeText={setNewRate}
              keyboardType="numeric"
            />
            <View style={styles.modalButtons}>
              <TouchableOpacity
                style={[styles.modalButton, styles.cancelButton]}
                onPress={() => setShowRateModal(false)}>
                <Text style={styles.cancelButtonText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalButton, styles.saveButton]}
                onPress={() => {
                  Alert.alert('Success', `Rate updated to ${newRate}`);
                  setShowRateModal(false);
                  setNewRate('');
                }}>
                <Text style={styles.saveButtonText}>Save</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 15,
    backgroundColor: '#111',
    borderBottomWidth: 1,
    borderBottomColor: '#333',
  },
  backButton: {
    padding: 8,
  },
  headerContent: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    marginLeft: 15,
  },
  headerLogo: {
    width: 40,
    height: 40,
    borderRadius: 20,
    marginRight: 12,
  },
  headerLogoPlaceholder: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: COLORS.vegasGold,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  headerLogoText: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#FFF',
  },
  headerText: {
    flex: 1,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#FFF',
  },
  headerSubtitle: {
    fontSize: 14,
    color: '#999',
    marginTop: 2,
  },
  scrollView: {
    flex: 1,
    paddingHorizontal: 20,
  },
  section: {
    marginTop: 25,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: COLORS.vegasGold,
    marginBottom: 15,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  sectionContent: {
    backgroundColor: '#111',
    borderRadius: 12,
    overflow: 'hidden',
  },
  configItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#222',
  },
  configItemLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
  },
  iconContainer: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#222',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  configItemText: {
    flex: 1,
  },
  configItemTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FFF',
    marginBottom: 2,
  },
  configItemSubtitle: {
    fontSize: 13,
    color: '#999',
  },
  configItemRight: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  infoValue: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.vegasGold,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.8)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContent: {
    backgroundColor: '#111',
    borderRadius: 16,
    padding: 24,
    width: '85%',
    maxWidth: 400,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#FFF',
    textAlign: 'center',
    marginBottom: 8,
  },
  modalSubtitle: {
    fontSize: 14,
    color: '#999',
    textAlign: 'center',
    marginBottom: 20,
  },
  modalInput: {
    backgroundColor: '#222',
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
    color: '#FFF',
    marginBottom: 20,
    borderWidth: 1,
    borderColor: '#333',
  },
  modalButtons: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  modalButton: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  cancelButton: {
    backgroundColor: '#333',
    marginRight: 8,
  },
  saveButton: {
    backgroundColor: COLORS.vegasGold,
    marginLeft: 8,
  },
  cancelButtonText: {
    color: '#FFF',
    fontSize: 16,
    fontWeight: '600',
  },
  saveButtonText: {
    color: '#000',
    fontSize: 16,
    fontWeight: '600',
  },
});

export default LocationConfigScreen;
