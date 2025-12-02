import React from 'react';
import {
  View,
  Text,
  Image,
  StyleSheet,
  TouchableOpacity,
  Dimensions,
} from 'react-native';
import MaterialCommunityIcons from 'react-native-vector-icons/MaterialCommunityIcons';

const {width} = Dimensions.get('window');

export default function BrandedHeader({
  navigation,
  showBack = true,
  rightAction,
  rightIcon,
  onRightPress,
}) {
  const VEGAS_GOLD = '#AEA36D';

  return (
    <View style={styles.container}>
      {/* Top Row: Logo + Back/Right Actions */}
      <View style={styles.topRow}>
        {showBack ? (
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => navigation?.goBack()}>
            <MaterialCommunityIcons
              name="arrow-left"
              size={24}
              color={VEGAS_GOLD}
            />
          </TouchableOpacity>
        ) : (
          <View style={styles.spacer} />
        )}

        {/* ODV Logo */}
        <View style={styles.logoContainer}>
          <Image
            source={require('../../assets/images/odv-logo.png')}
            style={styles.logo}
            resizeMode="contain"
          />
        </View>

        {rightAction ? (
          <TouchableOpacity style={styles.rightButton} onPress={onRightPress}>
            <MaterialCommunityIcons
              name={rightIcon || 'dots-vertical'}
              size={24}
              color={VEGAS_GOLD}
            />
          </TouchableOpacity>
        ) : (
          <View style={styles.spacer} />
        )}
      </View>

      {/* Title Section - Removed to eliminate redundancy with nav headers */}
      {/* Keep top bar for logo + contextual actions only */}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#000',
    paddingTop: 60, // Account for status bar
    paddingBottom: 15, // Reduced from 20 (no title section)
    borderBottomWidth: 1,
    borderBottomColor: '#1F2937',
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
  },
  backButton: {
    padding: 8,
    width: 40,
  },
  rightButton: {
    padding: 8,
    width: 40,
    alignItems: 'flex-end',
  },
  spacer: {
    width: 40,
  },
  logoContainer: {
    flex: 1,
    alignItems: 'center',
  },
  logo: {
    height: 40,
    width: 120,
  },
  titleSection: {
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  title: {
    fontSize: 22,
    fontWeight: 'bold',
    letterSpacing: 0.3,
    textAlign: 'center',
    marginBottom: 4,
  },
  subtitle: {
    fontSize: 14,
    color: '#9CA3AF',
    textAlign: 'center',
  },
});
