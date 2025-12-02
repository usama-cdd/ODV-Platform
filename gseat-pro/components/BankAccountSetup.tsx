import React from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ViewStyle,
  TextStyle,
} from 'react-native';
import { vegasGold, darkBackground, darkSurface, lightText } from '../constants/theme';

interface BankAccountSetupProps {
  onComplete: () => void;
}

const BankAccountSetup: React.FC<BankAccountSetupProps> = ({ onComplete }) => {
  return (
    <View style={styles.container}>
      <Text style={styles.title}>Bank Account Setup</Text>
      <Text style={styles.text}>
        Connect your bank account to receive instant payouts and manage your earnings.
      </Text>
      <Text style={styles.subtitle}>
        Secure bank connection powered by Plaid
      </Text>
      <TouchableOpacity
        style={[styles.button, styles.confirmButton]}
        onPress={onComplete}>
        <Text style={styles.buttonText}>Connect Bank Account</Text>
      </TouchableOpacity>
      <TouchableOpacity
        style={[styles.button, styles.skipButton]}
        onPress={onComplete}>
        <Text style={styles.skipButtonText}>Skip for Now</Text>
      </TouchableOpacity>
    </View>
  );
};

interface Styles {
  container: ViewStyle;
  title: TextStyle;
  text: TextStyle;
  subtitle: TextStyle;
  button: ViewStyle;
  confirmButton: ViewStyle;
  skipButton: ViewStyle;
  buttonText: TextStyle;
  skipButtonText: TextStyle;
}

const styles = StyleSheet.create<Styles>({
  container: {
    flex: 1,
    padding: 20,
    justifyContent: 'center',
    backgroundColor: darkBackground,
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    color: vegasGold,
    marginBottom: 20,
    textAlign: 'center',
  },
  text: {
    fontSize: 16,
    color: lightText,
    marginBottom: 10,
    textAlign: 'center',
    lineHeight: 24,
  },
  subtitle: {
    fontSize: 14,
    color: lightText,
    marginBottom: 30,
    textAlign: 'center',
    opacity: 0.7,
  },
  button: {
    padding: 16,
    borderRadius: 8,
    alignItems: 'center',
    marginVertical: 8,
  },
  confirmButton: {
    backgroundColor: vegasGold,
  },
  skipButton: {
    backgroundColor: darkSurface,
    borderWidth: 1,
    borderColor: vegasGold,
  },
  buttonText: {
    color: darkBackground,
    fontWeight: 'bold',
    fontSize: 16,
  },
  skipButtonText: {
    color: vegasGold,
    fontWeight: '600',
    fontSize: 16,
  },
});

export default BankAccountSetup;