/**
 * @format;
 */

// Import URL polyfill for React Native (fixes Supabase URL.protocol error)
import 'react-native-url-polyfill/auto';

import {AppRegistry, LogBox} from 'react-native';
import {name as appName} from './app.json';

// Suppress common development warnings
LogBox.ignoreLogs([
  'Cannot connect to Metro',
  'Metro',
  'websocket',
  'Non-serializable values were found',
  'VirtualizedLists should never be nested',
  'Require cycle:',
]);

// Ignore all LogBox warnings in production
if (!__DEV__) {
  LogBox.ignoreAllLogs();
}

// Wrap App import in try-catch to ensure registration happens even if there are errors
let App;
let appLoadError = null;

try {
  App = require('./App').default;
} catch (error) {
  console.error('Error importing App:', error);
  appLoadError = error;

  // Fallback to a simple error screen
  const React = require('react');
  const {View, Text, StyleSheet} = require('react-native');

  App = () => (
    <View style={styles.errorContainer}>
      <Text style={styles.errorText}>App Load Error</Text>
      <Text style={styles.errorDetail}>
        {appLoadError ? appLoadError.message : 'Unknown error occurred'}
      </Text>
    </View>
  );

  const styles = StyleSheet.create({
    errorContainer: {
      flex: 1,
      justifyContent: 'center',
      alignItems: 'center',
      backgroundColor: '#000',
      padding: 20,
    },
    errorText: {
      color: '#ff0000',
      fontSize: 24,
      marginBottom: 20,
    },
    errorDetail: {
      color: '#fff',
      fontSize: 14,
    },
  });
}

AppRegistry.registerComponent(appName, () => App);
