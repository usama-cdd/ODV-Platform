import React from 'react';
import { View, Text, StyleSheet } from 'react-native';

/**
 * Placeholder Contract Signing Screen
 * TODO: Implement proper contract signing functionality in Lots structure
 */
const ContractSigningScreen = () => {
  return (
    <View style={styles.container}>
      <Text style={styles.title}>Contract Signing</Text>
      <Text style={styles.subtitle}>Feature coming soon</Text>
      <Text style={styles.description}>
        This screen will be replaced with proper Lots-based contract signing functionality.
      </Text>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
    backgroundColor: '#fff',
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    marginBottom: 10,
    color: '#333',
  },
  subtitle: {
    fontSize: 16,
    color: '#666',
    marginBottom: 20,
  },
  description: {
    fontSize: 14,
    color: '#888',
    textAlign: 'center',
    lineHeight: 20,
  },
});

export default ContractSigningScreen;