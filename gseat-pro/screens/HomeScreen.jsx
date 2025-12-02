// screens/HomeScreen.jsx
import React, {useState, useEffect} from 'react';
import {
  View,
  Text,
  Pressable,
  StyleSheet,
  Platform,
  Image,
  ScrollView,
} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import Icon from 'react-native-vector-icons/MaterialIcons';
import MaterialCommunityIcons from 'react-native-vector-icons/MaterialCommunityIcons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import ProfileHeader from '../components/common/ProfileHeader';
import RandomWisdomTip from '../components/wisdom/RandomWisdomTip';
import ManagementTiles from '../components/home/ManagementTiles';
import logger from '../utils/logger/LoggerService.js';
import BrickDiscoveryService from '../services/BrickDiscoveryService';
import { useUser } from '../contexts/UserContext';

export default function HomeScreen({currentUser}) {
  const navigation = useNavigation();
  const VEGAS_GOLD = '#AEA36D';

  // Get badges from UserContext instead of currentUser prop
  const { badges: userBadges, permissions, valetData } = useUser();

  // Wisdom settings
  const [wisdomEnabled, setWisdomEnabled] = useState(false);
  const [wisdomInterval, setWisdomInterval] = useState(45000);

  // Dynamic brick discovery
  const [discoveredTiles, setDiscoveredTiles] = useState([]);

  // Tab state (only for KOTs)
  const [activeTab, setActiveTab] = useState('valet');

  useEffect(() => {
    loadWisdomSettings();
  }, []);

  // Discover brick tiles when badges change
  useEffect(() => {
    const loadBrickTiles = async () => {
      try {
        const tiles = await BrickDiscoveryService.discoverHomeTiles(badges);
        setDiscoveredTiles(tiles);
        logger.info(`[HomeScreen] Discovered ${tiles.length} brick tiles`);
      } catch (error) {
        logger.error('[HomeScreen] Error discovering brick tiles:', error);
      }
    };

    if (badges.length > 0) {
      loadBrickTiles();
    }
  }, [badges]);

  const loadWisdomSettings = async () => {
    try {
      const enabled = await AsyncStorage.getItem('wisdom_tips_enabled');
      const interval = await AsyncStorage.getItem('wisdom_tips_interval');

      setWisdomEnabled(enabled === 'true');
      setWisdomInterval(interval ? parseInt(interval) * 1000 : 45000); // Convert to ms
    } catch (error) {
      logger.error('Failed to load wisdom settings:', error);
    }
  };

  // Extract user info from currentUser and UserContext
  const userProfile = currentUser?.profile || valetData;
  const userRole = currentUser?.role || 'valet';
  const accessibleGarages = currentUser?.accessibleGarages || [];
  const badges = userBadges || []; // Use badges from UserContext

  logger.debug('🏠 HomeScreen loaded for user:', {
    name: userProfile?.name || valetData?.name,
    role: userRole,
    garages: accessibleGarages.length,
    badges: badges.length,
    badgeTypes: badges.map(b => b.badge_type || b.name).join(', '),
  });

  // Check various badge permissions - hierarchical badges grant full access
  const hasManagerAccess = badges.some(
    badge =>
      badge.badge_type === 'platform-owner' ||
      badge.badge_type === 'super-admin' ||
      badge.badge_type === 'architect' ||
      badge.badge_type === 'architect-supreme' ||
      badge.badge_type === 'admin-access' ||
      badge.badge_type === 'kot-manager' ||
      badge.badge_type === 'location-manager' ||
      badge.badge_type === 'manager' ||
      badge.badge_type === 'lead' ||
      badge.badge_type === 'admin',
  );

  const hasTrainerAccess = badges.some(
    badge =>
      badge.badge_type === 'trainer' ||
      badge.badge_type === 'kot' ||
      hasManagerAccess,
  );

  const hasFinanceAccess = badges.some(
    badge =>
      badge.badge_type === 'finance' ||
      badge.badge_type === 'billing' ||
      hasManagerAccess,
  );

  const hasPOSAccess = badges.some(
    badge =>
      badge.badge_type === 'pos' ||
      badge.badge_type === 'payments' ||
      hasManagerAccess,
  );

  const hasClaimsAccess = badges.some(
    badge =>
      badge.badge_type === 'certified' ||
      badge.position === 'captain' ||
      hasManagerAccess,
  );

  const hasEventAccess = badges.some(
    badge =>
      badge.badge_type === 'events' ||
      badge.badge_type === 'coordinator' ||
      hasManagerAccess,
  );

  // Check if user has KOT/Manager/Trainer access (shows tabs)
  const hasKOTAccess = hasManagerAccess || hasTrainerAccess || hasEventAccess;

  // Core tiles - Valet operations (always visible)
  const valetOperationsTiles = [
    {
      label: 'Assignments',
      icon: require('../public/icons/assignments.png'),
      route: 'Main',
      params: {screen: 'Assignments'},
      accessibilityHint: 'View and manage your assignments',
      priority: 1,
    },
    {
      label: 'Work History',
      iconType: 'material-community',
      iconName: 'history',
      route: 'AssignmentHistory',
      accessibilityHint: 'View your past assignments and work history',
      priority: 2,
    },
    {
      label: 'Wallet',
      icon: require('../public/icons/wallet.png'),
      route: 'Main',
      params: {screen: 'WalletHome'},
      accessibilityHint: 'View your wallet and earnings',
      priority: 3,
    },
    {
      label: 'Parkology',
      icon: require('../public/icons/school-of-parkology.png'),
      route: 'Main',
      params: {screen: 'ParkologyDashboard'},
      accessibilityHint: 'Access training and knowledge base',
      priority: 4,
    },
    {
      label: 'Equipment',
      iconType: 'material-community',
      iconName: 'tools',
      route: 'Equipment',
      accessibilityHint: 'Request and track equipment',
      priority: 5,
    },
    {
      label: 'Swag Shop',
      iconType: 'material-community',
      iconName: 'tshirt-crew',
      route: 'SwagShop',
      accessibilityHint: 'ODV apparel and merchandise',
      priority: 6,
    },
    {
      label: 'Settings',
      iconType: 'material-community',
      iconName: 'cog',
      route: 'Settings',
      accessibilityHint: 'Configure app settings and preferences',
      priority: 7,
    },
  ];

  // Additional valet tiles (based on access)
  const additionalValetTiles = [
    // Claims - for certified valets
    ...(hasClaimsAccess
      ? [
          {
            label: 'Claims',
            iconType: 'material-community',
            iconName: 'car-emergency',
            route: 'Claims',
            accessibilityHint: 'Report and track incidents',
            priority: 8,
          },
        ]
      : []),

    // AI Assistant - available to all
    {
      label: 'AI Assistant',
      iconType: 'material-community',
      iconName: 'robot',
      route: 'AIAssistant',
      accessibilityHint: 'Get help with app functions and processes',
      priority: 9,
    },
  ];

  // KOT/Leadership tiles - only for managers/trainers/coordinators
  const kotLeadershipTiles = [
    // Manager Tools - comprehensive management
    ...(hasManagerAccess
      ? [
          {
            label: 'Manager Tools',
            iconType: 'material-community',
            iconName: 'shield-account',
            route: 'ManagerTools',
            accessibilityHint:
              'Access manager tools: schedule, events, onboarding, team',
            highlight: true,
            priority: 1,
          },
        ]
      : []),

    // Onboarding - for trainers
    ...(hasTrainerAccess
      ? [
          {
            label: 'Onboarding',
            iconType: 'material-community',
            iconName: 'account-plus',
            route: 'Onboarding',
            accessibilityHint: 'Help new recruits get started',
            priority: 2,
          },
        ]
      : []),

    // Invoicing - for leads/managers
    ...(hasFinanceAccess
      ? [
          {
            label: 'Invoicing',
            iconType: 'material-community',
            iconName: 'file-document-outline',
            route: 'Invoicing',
            accessibilityHint: 'Send invoices and payment links',
            priority: 3,
          },
        ]
      : []),

    // Square POS - for authorized valets
    ...(hasPOSAccess
      ? [
          {
            label: 'Square POS',
            iconType: 'material-community',
            iconName: 'credit-card-scan',
            route: 'SquarePOS',
            accessibilityHint: 'Take payments on the spot',
            priority: 4,
          },
        ]
      : []),

    // Dynamic brick tiles go here (Events, Recruiting, Training)
    // These are discovered from BricksOS manifests
    ...discoveredTiles,
  ];

  // Combine tiles based on user access
  // Regular valets: see all tiles in one view
  // KOTs: see valetOperationsTiles in "Valet" tab, kotLeadershipTiles in "KOT" tab
  const valetTiles = [...valetOperationsTiles, ...additionalValetTiles].sort(
    (a, b) => a.priority - b.priority
  );

  const kotTiles = kotLeadershipTiles.sort((a, b) => a.priority - b.priority);

  // For regular valets without KOT access, show all tiles
  const allTiles = hasKOTAccess
    ? []
    : [...valetTiles, ...kotTiles].sort((a, b) => a.priority - b.priority);

  // Render tile grid helper function
  const renderTiles = (tiles) => (
    <View style={styles.tilesContainer}>
      {tiles.map(t => (
        <Pressable
          key={t.label}
          onPress={() => navigation.navigate(t.route, t.params)}
          style={({pressed}) => [
            styles.tile,
            {backgroundColor: t.highlight ? '#2A2D3E' : '#1F2937'},
            pressed && styles.tilePressed,
            t.highlight && styles.highlightTile,
          ]}
          android_ripple={{color: `${VEGAS_GOLD}33`}}
          accessibilityRole="button"
          accessibilityLabel={t.label}
          accessibilityHint={t.accessibilityHint}>
          <View style={styles.iconContainer}>
            {t.iconType === 'material-community' ? (
              <MaterialCommunityIcons
                name={t.iconName}
                size={40}
                color={t.highlight ? '#FFD700' : VEGAS_GOLD}
              />
            ) : (
              <Image source={t.icon} style={styles.tileIcon} />
            )}
            {t.messageCount && (
              <View
                style={[styles.messageBadge, {backgroundColor: VEGAS_GOLD}]}>
                <Text style={styles.messageCount}>{t.messageCount}</Text>
              </View>
            )}
          </View>
          <Text
            style={[
              styles.tileText,
              {color: t.highlight ? '#FFD700' : VEGAS_GOLD}
            ]}>
            {t.label}
          </Text>
        </Pressable>
      ))}
    </View>
  );

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.contentContainer}>
      {/* Profile Header with user data */}
      <ProfileHeader currentUser={currentUser} />

      {/* Random Wisdom Tip - Configurable in Settings */}
      {wisdomEnabled && (
        <RandomWisdomTip
          placement="inline"
          autoShow={true}
          showInterval={wisdomInterval}
        />
      )}

      {/* Tabs for KOT/Manager/Trainer users */}
      {hasKOTAccess && (
        <View style={styles.tabContainer}>
          <Pressable
            onPress={() => setActiveTab('valet')}
            style={[
              styles.tab,
              activeTab === 'valet' && styles.activeTab,
            ]}
            android_ripple={{color: `${VEGAS_GOLD}33`}}>
            <Text
              style={[
                styles.tabText,
                activeTab === 'valet' && styles.activeTabText,
              ]}>
              Valet
            </Text>
          </Pressable>
          <Pressable
            onPress={() => setActiveTab('kot')}
            style={[
              styles.tab,
              activeTab === 'kot' && styles.activeTab,
            ]}
            android_ripple={{color: `${VEGAS_GOLD}33`}}>
            <Text
              style={[
                styles.tabText,
                activeTab === 'kot' && styles.activeTabText,
              ]}>
              KOT
            </Text>
          </Pressable>
        </View>
      )}

      {/* Management Tiles - KOT tab only */}
      {hasKOTAccess && activeTab === 'kot' && <ManagementTiles />}

      {/* Tile grids based on user type and active tab */}
      {hasKOTAccess ? (
        <>
          {activeTab === 'valet' && renderTiles(valetTiles)}
          {activeTab === 'kot' && renderTiles(kotTiles)}
        </>
      ) : (
        renderTiles(allTiles)
      )}

      {/* Debug info for development */}
      {__DEV__ && (
        <View style={styles.debugContainer}>
          <Text style={styles.debugText}>
            Badges: {badges.map(b => b.badge_type || b.position).join(', ')}
          </Text>
          <Text style={styles.debugText}>
            KOT Access: {hasKOTAccess ? 'Yes' : 'No'}
          </Text>
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000',
  },
  contentContainer: {
    padding: 20,
  },
  quoteContainer: {
    marginBottom: 16,
    marginTop: 4,
    minHeight: 40,
    justifyContent: 'center',
    alignItems: 'center',
  },
  quoteText: {
    fontSize: 16,
    fontStyle: 'italic',
    textAlign: 'center',
  },
  tabContainer: {
    flexDirection: 'row',
    marginBottom: 20,
    backgroundColor: '#1F2937',
    borderRadius: 8,
    padding: 4,
  },
  tab: {
    flex: 1,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  activeTab: {
    backgroundColor: '#AEA36D',
  },
  tabText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#888',
  },
  activeTabText: {
    color: '#000',
  },
  tilesContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 10,
  },
  tile: {
    width: '48%',
    aspectRatio: 1,
    marginBottom: 10,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    elevation: 6,
    shadowColor: '#000',
    shadowOffset: {width: 0, height: 3},
    shadowOpacity: 0.3,
    shadowRadius: 4.5,
    padding: 10,
    ...Platform.select({
      ios: {
        shadowOffset: {width: 0, height: 2},
        shadowOpacity: 0.2,
      },
      android: {
        elevation: 3,
      },
    }),
  },
  highlightTile: {
    borderWidth: 2,
    borderColor: '#FFD700',
  },
  tilePressed: {
    transform: [{scale: 0.98}],
    elevation: 1,
    shadowOpacity: 0.1,
  },
  tileText: {
    marginTop: 10,
    fontSize: 16,
    fontWeight: '600',
    textAlign: 'center',
  },
  tileIcon: {
    width: 40,
    height: 40,
    resizeMode: 'contain',
  },
  iconContainer: {
    position: 'relative',
  },
  messageBadge: {
    position: 'absolute',
    top: -5,
    right: -5,
    width: 20,
    height: 20,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  messageCount: {
    color: '#1F2937',
    fontSize: 12,
    fontWeight: 'bold',
  },
  debugContainer: {
    marginTop: 20,
    padding: 10,
    backgroundColor: '#1F2937',
    borderRadius: 8,
  },
  debugText: {
    color: '#888',
    fontSize: 12,
    fontFamily: 'monospace',
  },
});