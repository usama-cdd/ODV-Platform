// 📂 Save this file into: /valet-pro/screens/guest/TipThankYouScreen.jsx

import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Image,
  SafeAreaView,
} from 'react-native';
import {COLORS} from '../../constants/colors';
import {Ionicons} from '../../utils/VectorIcons';

/**
 * TipThankYouScreen
 * Screen shown after a tip is processed or skipped
 * @param {Object} props
 * @param {Object} props.route - Route object with tipAmount or skipped parameter
 * @param {Object} props.navigation - Navigation object
 */
const TipThankYouScreen = ({route, navigation}) => {
  const {tipAmount, skipped} = route.params || {};

  // Handle close button press
  const handleClose = () => {
    // Navigate back to the main screen or go back to previous screen
    if (navigation.canGoBack()) {
      navigation.goBack();
    } else {
      // Navigate to main home screen if no back navigation available
      navigation.navigate('Main', { screen: 'HomeScreen' });
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.content}>
        <Ionicons
          name={skipped ? 'checkmark-circle-outline' : 'heart-circle-outline'}
          size={80}
          color={COLORS.vegasGold}
        />

        <Text style={styles.title}>
          {skipped ? 'Thank You!' : 'Thank You For Your Tip!'}
        </Text>

        {!skipped && tipAmount && (
          <Text style={styles.subtitleAmount}>${tipAmount.toFixed(2)}</Text>
        )}

        <Text style={styles.message}>
          {skipped
            ? 'We hope you enjoyed your valet experience.'
            : 'Your generosity is greatly appreciated by our valet team.'}
        </Text>

        <TouchableOpacity style={styles.closeButton} onPress={handleClose}>
          <Text style={styles.closeButtonText}>Close</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.footer}>
        <Image
          source={require('../../assets/images/odv-logo.png')}
          style={styles.logo}
          resizeMode="contain"
        />
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.darkBg,
  },
  content: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    color: COLORS.vegasGold,
    marginTop: 20,
    textAlign: 'center',
  },
  subtitleAmount: {
    fontSize: 36,
    fontWeight: 'bold',
    color: COLORS.vegasGold,
    marginTop: 10,
    marginBottom: 20,
  },
  message: {
    fontSize: 18,
    color: COLORS.textSecondary,
    textAlign: 'center',
    marginBottom: 40,
    lineHeight: 24,
  },
  closeButton: {
    backgroundColor: COLORS.vegasGold,
    paddingVertical: 12,
    paddingHorizontal: 40,
    borderRadius: 8,
  },
  closeButtonText: {
    color: COLORS.darkBg,
    fontWeight: 'bold',
    fontSize: 16,
  },
  footer: {
    padding: 20,
    alignItems: 'center',
  },
  logo: {
    height: 40,
    width: 120,
    opacity: 0.8,
  },
});

export default TipThankYouScreen;
