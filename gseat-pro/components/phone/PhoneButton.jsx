import React from 'react';
import { TouchableOpacity, View, Text, StyleSheet } from 'react-native';
import { Phone } from 'lucide-react-native';
import PhoneAccessService from '../../services/PhoneAccessService';
import { useNavigation } from '@react-navigation/native';

/**
 * PhoneButton - Floating phone icon for GSEAT Pro navigation
 * Shows when user has 'phone_badge', displays unread count
 */
const PhoneButton = ({ unreadCount = 0 }) => {
  const navigation = useNavigation();
  const [hasAccess, setHasAccess] = React.useState(false);

  React.useEffect(() => {
    checkPhoneAccess();
  }, []);

  const checkPhoneAccess = async () => {
    try {
      await PhoneAccessService.initialize();
      const hasMainLine = PhoneAccessService.hasCompanyMainLineAccess();
      const clientPhones = await PhoneAccessService.getClientPhoneAccess();
      setHasAccess(hasMainLine || clientPhones.length > 0);
    } catch (error) {
      console.error('Error checking phone access:', error);
      setHasAccess(false);
    }
  };

  const handlePress = () => {
    navigation.navigate('PhoneHome');
  };

  if (!hasAccess) return null;

  return (
    <TouchableOpacity
      style={styles.container}
      onPress={handlePress}
      activeOpacity={0.7}
    >
      <View style={styles.iconContainer}>
        <Phone size={24} color="#000000" />
        {unreadCount > 0 && (
          <View style={styles.badge}>
            <Text style={styles.badgeText}>
              {unreadCount > 99 ? '99+' : unreadCount}
            </Text>
          </View>
        )}
      </View>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    bottom: 80,
    right: 20,
    zIndex: 1000,
  },
  iconContainer: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#D4AF37', // Vegas Gold
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
  },
  badge: {
    position: 'absolute',
    top: -4,
    right: -4,
    backgroundColor: '#FF3B30',
    borderRadius: 12,
    minWidth: 24,
    height: 24,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 6,
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  badgeText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: 'bold',
  },
});

export default PhoneButton;
