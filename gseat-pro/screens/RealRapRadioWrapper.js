/**
 * RealRap Radio Wrapper - Safe wrapper to handle import issues
 * 
 * This wrapper component safely loads the RealRap Radio screen
 * and handles any import or initialization errors gracefully.
 */

import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
} from 'react-native';

const RealRapRadioWrapper = ({ navigation, route }) => {
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [RadioComponent, setRadioComponent] = useState(null);

  useEffect(() => {
    loadRadioComponent();
  }, []);

  const loadRadioComponent = async () => {
    try {
      setIsLoading(true);
      setError(null);

      // Dynamically import the radio component to catch any import errors
      const { default: RealRapRadioScreen } = await import('./RealRapRadioScreen');
      
      if (!RealRapRadioScreen) {
        throw new Error('RealRapRadioScreen component is undefined');
      }

      setRadioComponent(() => RealRapRadioScreen);
      
    } catch (importError) {
      console.error('Failed to load RealRap Radio component:', importError);
      setError(importError.message);
    } finally {
      setIsLoading(false);
    }
  };

  const handleRetry = () => {
    loadRadioComponent();
  };

  const handleGoBack = () => {
    if (navigation.canGoBack()) {
      navigation.goBack();
    } else {
      navigation.navigate('Main');
    }
  };

  // Loading state
  if (isLoading) {
    return (
      <View style={styles.container}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#AEA36D" />
          <Text style={styles.loadingText}>Loading RealRap Radio...</Text>
        </View>
      </View>
    );
  }

  // Error state
  if (error) {
    return (
      <View style={styles.container}>
        <View style={styles.errorContainer}>
          <Text style={styles.errorTitle}>🎙️ Radio Unavailable</Text>
          <Text style={styles.errorMessage}>
            Unable to load RealRap Radio: {error}
          </Text>
          
          <View style={styles.buttonContainer}>
            <TouchableOpacity style={styles.retryButton} onPress={handleRetry}>
              <Text style={styles.buttonText}>Try Again</Text>
            </TouchableOpacity>
            
            <TouchableOpacity style={styles.backButton} onPress={handleGoBack}>
              <Text style={styles.buttonText}>Go Back</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    );
  }

  // Render the actual radio component
  if (RadioComponent) {
    return <RadioComponent navigation={navigation} route={route} />;
  }

  // Fallback error state
  return (
    <View style={styles.container}>
      <View style={styles.errorContainer}>
        <Text style={styles.errorTitle}>🎙️ Radio Error</Text>
        <Text style={styles.errorMessage}>
          Radio component failed to load properly.
        </Text>
        
        <TouchableOpacity style={styles.backButton} onPress={handleGoBack}>
          <Text style={styles.buttonText}>Go Back</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#1A1A1A',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  loadingText: {
    fontSize: 16,
    color: '#AEA36D',
    marginTop: 20,
    textAlign: 'center',
  },
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 40,
  },
  errorTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#AEA36D',
    marginBottom: 20,
    textAlign: 'center',
  },
  errorMessage: {
    fontSize: 16,
    color: '#CCCCCC',
    textAlign: 'center',
    marginBottom: 40,
    lineHeight: 24,
  },
  buttonContainer: {
    flexDirection: 'row',
    gap: 20,
  },
  retryButton: {
    backgroundColor: '#AEA36D',
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
  },
  backButton: {
    backgroundColor: '#666666',
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
  },
  buttonText: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#000000',
    textAlign: 'center',
  },
});

export default RealRapRadioWrapper;
