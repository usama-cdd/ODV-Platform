// /components/navigation/BottomNavBar.jsx

import React from 'react';
import {View, TouchableOpacity, Text, StyleSheet, Platform} from 'react-native';
import {useNavigation, useRoute} from '@react-navigation/native';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';

const VEGAS_GOLD = '#AEA36D';

const BottomNavBar = () => {
  const navigation = useNavigation();
  const route = useRoute();

  const isActive = routeName => {
    return route.name === routeName;
  };

  const navigateTo = screen => {
    navigation.navigate(screen);
  };

  return (
    <View style={styles.container}>
      {/* Home Button */}
      <TouchableOpacity
        style={styles.navItem}
        onPress={() => navigateTo('Main', { screen: 'HomeScreen' })}
        accessibilityLabel="Home"
        accessibilityHint="Navigate to home screen">
        <Icon
          name="home"
          size={24}
          color={isActive('Home') ? VEGAS_GOLD : '#888'}
        />
        <Text
          style={[
            styles.navText,
            {color: isActive('Home') ? VEGAS_GOLD : '#888'},
          ]}>
          Home
        </Text>
      </TouchableOpacity>

      {/* Assignments Button */}
      <TouchableOpacity
        style={styles.navItem}
        onPress={() => navigateTo('Assignments')}
        accessibilityLabel="Assignments"
        accessibilityHint="View your assignments">
        <Icon
          name="calendar-check"
          size={24}
          color={isActive('Assignments') ? VEGAS_GOLD : '#888'}
        />
        <Text
          style={[
            styles.navText,
            {color: isActive('Assignments') ? VEGAS_GOLD : '#888'},
          ]}>
          Assignments
        </Text>
      </TouchableOpacity>

      {/* GSEATer Button with Custom Logo */}
      <TouchableOpacity
        style={styles.navItem}
        onPress={() => navigateTo('Gseater')}
        accessibilityLabel="GSEATer"
        accessibilityHint="Open GSEATer ticketing system">
        <View style={styles.gseaterLogoContainer}>
          <Icon
            name="ticket"
            size={20}
            color={isActive('Gseater') ? '#FFF' : '#DDD'}
          />
          <Icon
            name="seat"
            size={18}
            color={isActive('Gseater') ? '#FFF' : '#DDD'}
            style={styles.seatIcon}
          />
        </View>
        <Text
          style={[
            styles.navText,
            {color: isActive('Gseater') ? VEGAS_GOLD : '#888'},
          ]}>
          GSEATer
        </Text>
      </TouchableOpacity>

      {/* Recents Button */}
      <TouchableOpacity
        style={styles.navItem}
        onPress={() => navigateTo('Recents')}
        accessibilityLabel="Recents"
        accessibilityHint="View recent conversations">
        <Icon
          name="message-text"
          size={24}
          color={isActive('Recents') ? VEGAS_GOLD : '#888'}
        />
        <Text
          style={[
            styles.navText,
            {color: isActive('Recents') ? VEGAS_GOLD : '#888'},
          ]}>
          Recents
        </Text>
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    height: 60,
    backgroundColor: '#1A1A1A',
    borderTopWidth: 1,
    borderTopColor: '#333',
    justifyContent: 'space-around',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingBottom: Platform.OS === 'ios' ? 20 : 0, // Account for iOS home indicator
  },
  navItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 5,
  },
  navText: {
    fontSize: 10,
    marginTop: 2,
    fontWeight: '500',
  },
  gseaterLogoContainer: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: VEGAS_GOLD,
    justifyContent: 'center',
    alignItems: 'center',
    flexDirection: 'row',
    padding: 2,
  },
  seatIcon: {
    marginLeft: -5,
    marginTop: 2,
  },
});

export default BottomNavBar;
