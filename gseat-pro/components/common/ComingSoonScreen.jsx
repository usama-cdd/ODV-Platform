// components/common/ComingSoonScreen.jsx
import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import MaterialCommunityIcons from 'react-native-vector-icons/MaterialCommunityIcons';

const VEGAS_GOLD = '#AEA36D';
const COLORS = {
  darkBg: '#000',
  cardBackground: '#1E2132',
  textPrimary: '#FFFFFF',
  textSecondary: '#888888',
  vegasGold: VEGAS_GOLD,
};

const ComingSoonScreen = ({ feature = 'This feature' }) => {
  const navigation = useNavigation();

  return (
    <View style={styles.container}>
      <MaterialCommunityIcons 
        name="rocket-launch" 
        size={80} 
        color={COLORS.vegasGold} 
      />
      
      <Text style={styles.title}>Coming Soon!</Text>
      
      <Text style={styles.description}>
        {feature} is currently under development and will be available soon.
      </Text>
      
      <Text style={styles.subtext}>
        We're working hard to bring you this feature. Check back later!
      </Text>
      
      <TouchableOpacity
        style={styles.backButton}
        onPress={() => navigation.goBack()}
      >
        <Text style={styles.backButtonText}>Go Back</Text>
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: COLORS.darkBg,
    padding: 20,
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    color: COLORS.vegasGold,
    marginTop: 24,
    marginBottom: 16,
  },
  description: {
    fontSize: 18,
    color: COLORS.textPrimary,
    textAlign: 'center',
    marginBottom: 12,
  },
  subtext: {
    fontSize: 14,
    color: COLORS.textSecondary,
    textAlign: 'center',
    marginBottom: 32,
  },
  backButton: {
    backgroundColor: COLORS.vegasGold,
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
  },
  backButtonText: {
    color: COLORS.darkBg,
    fontSize: 16,
    fontWeight: '600',
  },
});

export default ComingSoonScreen;