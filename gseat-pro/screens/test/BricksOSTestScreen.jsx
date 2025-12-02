import React, {useState, useEffect} from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
} from 'react-native';
import logger from '../../utils/logger/LoggerService.js';

// Static imports from available services
import ODVIntelligenceService from '../../services/ODVIntelligenceService';
import UnifiedAuthService from '../../services/UnifiedAuthService';

const BricksOSTestScreen = ({navigation}) => {
  const [testResults, setTestResults] = useState({});

  const runServiceTest = (serviceName, serviceInstance) => {
    try {
      logger.debug(`Testing service: ${serviceName}`);

      // Check if service is properly instantiated
      const isValid = serviceInstance && typeof serviceInstance === 'object';
      const methods = isValid
        ? Object.getOwnPropertyNames(Object.getPrototypeOf(serviceInstance))
        : [];

      setTestResults(prev => ({
        ...prev,
        [serviceName]: {
          success: isValid,
          message: isValid
            ? 'Service loaded successfully'
            : 'Service not found or invalid',
          methods: methods.filter(method => method !== 'constructor'),
        },
      }));

      return isValid;
    } catch (error) {
      logger.error(`Service test failed for ${serviceName}:`, error);

      setTestResults(prev => ({
        ...prev,
        [serviceName]: {
          success: false,
          message: error.message,
          methods: [],
        },
      }));

      return false;
    }
  };

  const runAllTests = () => {
    logger.debug('🧪 Running BricksOS integration tests...');

    // Test available services
    runServiceTest('UnifiedAuthService', UnifiedAuthService);
    runServiceTest('ODVIntelligenceService', ODVIntelligenceService);

    Alert.alert('Tests Complete', 'Check the results below and console logs');
  };

  const testAuthFlow = async () => {
    try {
      logger.debug('🔐 Testing auth flow...');

      // Test getting current user
      const currentUser = UnifiedAuthService.getCurrentUser();
      logger.debug('Current user:', currentUser);

      // Test getting user profile
      const userProfile = UnifiedAuthService.getUserProfile();
      logger.debug('User profile:', userProfile);

      // Test getting badges
      const badges = UnifiedAuthService.getUserBadges();
      logger.debug('User badges:', badges);

      Alert.alert('Auth Test Complete', 'Check console for auth flow results');
    } catch (error) {
      logger.error('Auth test failed:', error);
      Alert.alert('Auth Test Failed', error.message);
    }
  };

  const testAIFlow = async () => {
    try {
      logger.debug('🧠 Testing AI flow...');

      // Test AI initialization
      // ODVIntelligenceService initializes automatically

      // Test simple AI request
      const response = await ODVIntelligenceService.processNaturalLanguage(
        'Hello, how are you?',
        {interface: 'test', platform: 'mobile'},
      );

      logger.debug('AI Response:', response);
      Alert.alert(
        'AI Test Complete',
        `AI responded: ${response.response || 'No response'}`,
      );
    } catch (error) {
      logger.error('AI test failed:', error);
      Alert.alert('AI Test Failed', error.message);
    }
  };

  const TestResult = ({name, result}) => (
    <View
      style={[
        styles.testCard,
        result?.success ? styles.success : styles.error,
      ]}>
      <Text style={styles.testName}>{name}</Text>
      <Text style={styles.testStatus}>
        {result?.success ? '✅ SUCCESS' : '❌ FAILED'}
      </Text>
      <Text style={styles.testMessage}>{result?.message || 'Not tested'}</Text>
      {result?.methods && result.methods.length > 0 && (
        <Text style={styles.methods}>
          Methods: {result.methods.slice(0, 5).join(', ')}
          {result.methods.length > 5 ? '...' : ''}
        </Text>
      )}
    </View>
  );

  return (
    <View style={styles.container}>
      <Text style={styles.title}>BricksOS Integration Tests</Text>
      <Text style={styles.subtitle}>
        Testing mobile component imports and functionality
      </Text>

      <View style={styles.buttonContainer}>
        <TouchableOpacity style={styles.button} onPress={runAllTests}>
          <Text style={styles.buttonText}>Run Import Tests</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.button} onPress={testAuthFlow}>
          <Text style={styles.buttonText}>Test Auth Flow</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.button} onPress={testAIFlow}>
          <Text style={styles.buttonText}>Test AI Flow</Text>
        </TouchableOpacity>
      </View>

      <ScrollView style={styles.resultsContainer}>
        {Object.entries(testResults).map(([name, result]) => (
          <TestResult key={name} name={name} result={result} />
        ))}

        {Object.keys(testResults).length === 0 && (
          <View style={styles.noResults}>
            <Text style={styles.noResultsText}>No tests run yet</Text>
            <Text style={styles.noResultsSubtext}>
              Tap "Run Import Tests" to begin
            </Text>
          </View>
        )}
      </ScrollView>

      <TouchableOpacity
        style={styles.backButton}
        onPress={() => navigation.goBack()}>
        <Text style={styles.backButtonText}>← Back</Text>
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000',
    padding: 20,
    paddingTop: 60,
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#AEA36D',
    marginBottom: 8,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 14,
    color: '#888',
    marginBottom: 20,
    textAlign: 'center',
  },
  buttonContainer: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginBottom: 20,
    flexWrap: 'wrap',
  },
  button: {
    backgroundColor: '#AEA36D',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 8,
    marginBottom: 10,
  },
  buttonText: {
    color: '#000',
    fontWeight: 'bold',
    fontSize: 12,
  },
  resultsContainer: {
    flex: 1,
  },
  testCard: {
    padding: 15,
    borderRadius: 8,
    marginBottom: 10,
    borderWidth: 1,
  },
  success: {
    backgroundColor: '#1a4a1a',
    borderColor: '#4CAF50',
  },
  error: {
    backgroundColor: '#4a1a1a',
    borderColor: '#f44336',
  },
  testName: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#fff',
    marginBottom: 5,
  },
  testStatus: {
    fontSize: 14,
    fontWeight: 'bold',
    marginBottom: 5,
  },
  testMessage: {
    fontSize: 12,
    color: '#ccc',
    marginBottom: 5,
  },
  methods: {
    fontSize: 10,
    color: '#888',
    fontStyle: 'italic',
  },
  noResults: {
    alignItems: 'center',
    paddingVertical: 40,
  },
  noResultsText: {
    fontSize: 18,
    color: '#666',
    marginBottom: 5,
  },
  noResultsSubtext: {
    fontSize: 14,
    color: '#444',
  },
  backButton: {
    backgroundColor: '#333',
    padding: 15,
    borderRadius: 8,
    alignItems: 'center',
    marginTop: 20,
  },
  backButtonText: {
    color: '#AEA36D',
    fontSize: 16,
    fontWeight: 'bold',
  },
});

export default BricksOSTestScreen;
