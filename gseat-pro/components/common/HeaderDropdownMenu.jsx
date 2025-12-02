import React, {useState} from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Modal,
  Alert,
} from 'react-native';
import {
  Menu,
  MoreHorizontal,
  Shield,
  Settings,
  LogOut,
  Wrench,
  Users,
  Calendar,
  Clock,
  User,
  Eye,
} from 'lucide-react-native';
import {useAuth} from '../../contexts/AuthContext';
import logger from '../../utils/logger/LoggerService.js';

const VEGAS_GOLD = '#AEA36D';

const HeaderDropdownMenu = ({navigation}) => {
  const [showMenu, setShowMenu] = useState(false);
  const {signOut} = useAuth();

  const handleLogout = async () => {
    setShowMenu(false);
    try {
      logger.debug('Signing out user...');
      const result = await signOut();
      if (result?.success !== false) {
        logger.debug('✅ User signed out successfully');
        // Auth state change will automatically navigate to Login
      } else {
        logger.error('❌ Logout failed:', result?.error);
      }
    } catch (error) {
      logger.error('❌ Error during logout:', error);
    }
  };

  const handleReportIncident = () => {
    setShowMenu(false);
    // Navigate directly to Claims screen with new claim form
    navigation.navigate('Claims', {openNewClaim: true});
  };

  const handleSetupArchitect = () => {
    setShowMenu(false);
    // Navigate to Setup Architect screen
    navigation.navigate('SetupArchitect');
  };

  const handleCoValets = () => {
    setShowMenu(false);
    navigation.navigate('CoValetsManagement');
  };

  const handleAvailability = () => {
    setShowMenu(false);
    navigation.navigate('AvailabilitySettings');
  };

  const handleRoster = () => {
    setShowMenu(false);
    navigation.navigate('RosterView');
  };

  const handleProfile = () => {
    setShowMenu(false);
    navigation.navigate('Profile');
  };

  const menuItems = [
    {
      label: 'My Profile',
      icon: User,
      onPress: handleProfile,
      description: 'View and edit your profile',
    },
    {
      label: 'Preferred Co-Valets',
      icon: Users,
      onPress: handleCoValets,
      description: 'Manage your preferred working partners',
    },
    {
      label: 'My Availability',
      icon: Clock,
      onPress: handleAvailability,
      description: 'Set your shift preferences and availability',
    },
    {
      label: 'View Roster',
      icon: Eye,
      onPress: handleRoster,
      description: 'See who\'s working today and upcoming shifts',
    },
    {
      label: 'Report Incident',
      icon: Shield,
      onPress: handleReportIncident,
      description: 'Document any incidents if needed',
    },
    {
      label: 'Setup Architect Profile',
      icon: Wrench,
      onPress: handleSetupArchitect,
      description: 'Configure Doug as architect with maxed stats',
      isDebug: true,
    },
    {
      label: 'Settings',
      icon: Settings,
      onPress: () => {
        setShowMenu(false);
        navigation.navigate('Settings');
      },
      description: 'App preferences and settings',
    },
    {
      label: 'Sign Out',
      icon: LogOut,
      onPress: () => {
        Alert.alert('Sign Out', 'Are you sure you want to sign out?', [
          {text: 'Cancel', style: 'cancel'},
          {text: 'Sign Out', onPress: handleLogout, style: 'destructive'},
        ]);
      },
      description: 'Sign out of your account',
      isDangerous: true,
    },
  ];

  return (
    <>
      {/* Menu Trigger Button */}
      <TouchableOpacity
        onPress={() => setShowMenu(true)}
        style={styles.triggerButton}
        accessibilityLabel="Open menu"
        accessibilityHint="Access additional options and settings">
        <MoreHorizontal size={24} color={VEGAS_GOLD} />
      </TouchableOpacity>

      {/* Dropdown Menu Modal */}
      <Modal
        visible={showMenu}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setShowMenu(false)}>
        <TouchableOpacity
          style={styles.overlay}
          activeOpacity={1}
          onPress={() => setShowMenu(false)}>
          <View style={styles.menuContainer}>
            <View style={styles.menuHeader}>
              <Text style={styles.menuTitle}>Options</Text>
            </View>

            {menuItems.map((item, index) => (
              <TouchableOpacity
                key={index}
                style={[
                  styles.menuItem,
                  item.isDangerous && styles.dangerousItem,
                  index === menuItems.length - 1 && styles.lastMenuItem,
                ]}
                onPress={item.onPress}>
                <item.icon
                  size={20}
                  color={
                    item.isDangerous
                      ? '#F44336'
                      : item.isDebug
                      ? '#AEA36D'
                      : '#FFFFFF'
                  }
                />
                <View style={styles.menuItemText}>
                  <Text
                    style={[
                      styles.menuItemTitle,
                      item.isDangerous && styles.dangerousText,
                      item.isDebug && styles.debugText,
                    ]}>
                    {item.label}
                  </Text>
                  <Text style={styles.menuItemDescription}>
                    {item.description}
                  </Text>
                </View>
              </TouchableOpacity>
            ))}
          </View>
        </TouchableOpacity>
      </Modal>
    </>
  );
};

const styles = StyleSheet.create({
  triggerButton: {
    padding: 8,
    marginRight: 10,
  },
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-start',
    alignItems: 'flex-end',
    paddingTop: 60, // Account for status bar and header
    paddingRight: 15,
  },
  menuContainer: {
    backgroundColor: '#1A1A1A',
    borderRadius: 12,
    minWidth: 220,
    borderWidth: 1,
    borderColor: '#333333',
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 4,
    },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
  },
  menuHeader: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#333333',
  },
  menuTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: VEGAS_GOLD,
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#333333',
  },
  lastMenuItem: {
    borderBottomWidth: 0,
  },
  menuItemText: {
    flex: 1,
    marginLeft: 12,
  },
  menuItemTitle: {
    fontSize: 16,
    fontWeight: '500',
    color: '#FFFFFF',
  },
  menuItemDescription: {
    fontSize: 12,
    color: '#8C8C8C',
    marginTop: 2,
  },
  dangerousItem: {
    // No special styling needed, just text color change
  },
  dangerousText: {
    color: '#F44336',
  },
  debugText: {
    color: '#AEA36D',
  },
});

export default HeaderDropdownMenu;
