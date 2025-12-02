/**
 * OpenAI Test Component
 * Example component demonstrating OpenAI integration
 * Use this to test and validate OpenAI setup
 */

import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  Alert,
  StyleSheet,
  ActivityIndicator,
} from 'react-native';
import { useOpenAI } from '../../hooks/useOpenAI';
import logger from '../../utils/logger/LoggerService.js';

const OpenAITestComponent = () => {
  const {
    isLoading,
    error,
    status,
    isReady,
    hasApiKey,
    generateChatCompletion,
    generateSecureChatCompletion,
    processVoiceCommand,
    analyzeAssignmentData,
    generateSmartSuggestions,
    testConnection,
  } = useOpenAI();

  const [inputText, setInputText] = useState('');
  const [response, setResponse] = useState('');
  const [testResults, setTestResults] = useState({});

  useEffect(() => {
    // Log initial status
    logger.info('OpenAI Test Component mounted', { status, isReady, hasApiKey });
  }, [status, isReady, hasApiKey]);

  const handleTestConnection = async () => {
    try {
      const result = await testConnection();
      setTestResults(prev => ({
        ...prev,
        connection: result ? 'Success' : 'Failed',
      }));
      
      if (result) {
        Alert.alert('Success', 'OpenAI connection test passed!');
      } else {
        Alert.alert('Error', 'OpenAI connection test failed');
      }
    } catch (err) {
      Alert.alert('Error', `Connection test failed: ${err.message}`);
    }
  };

  const handleChatCompletion = async () => {
    if (!inputText.trim()) {
      Alert.alert('Error', 'Please enter some text');
      return;
    }

    try {
      const messages = [
        { role: 'user', content: inputText }
      ];

      const result = await generateChatCompletion(messages, {
        maxTokens: 150,
        temperature: 0.7,
      });

      if (result.success) {
        setResponse(result.content);
        setTestResults(prev => ({
          ...prev,
          chatCompletion: 'Success',
        }));
      } else {
        setResponse(`Error: ${result.error}`);
        setTestResults(prev => ({
          ...prev,
          chatCompletion: 'Failed',
        }));
      }
    } catch (err) {
      setResponse(`Error: ${err.message}`);
    }
  };

  const handleSecureChatCompletion = async () => {
    if (!inputText.trim()) {
      Alert.alert('Error', 'Please enter some text');
      return;
    }

    try {
      const messages = [
        { role: 'user', content: inputText }
      ];

      const result = await generateSecureChatCompletion(messages, {
        maxTokens: 150,
        temperature: 0.7,
      });

      if (result.success) {
        setResponse(result.content);
        setTestResults(prev => ({
          ...prev,
          secureChatCompletion: 'Success',
        }));
      } else {
        setResponse(`Error: ${result.error}`);
        setTestResults(prev => ({
          ...prev,
          secureChatCompletion: 'Failed',
        }));
      }
    } catch (err) {
      setResponse(`Error: ${err.message}`);
    }
  };

  const handleVoiceCommand = async () => {
    try {
      const command = inputText || 'Show me my assignments';
      const context = {
        userId: 'test-user',
        location: 'Downtown',
        currentTime: new Date().toISOString(),
      };

      const result = await processVoiceCommand(command, context);

      if (result.success) {
        setResponse(result.response);
        setTestResults(prev => ({
          ...prev,
          voiceCommand: 'Success',
        }));
      } else {
        setResponse(`Error: ${result.error}`);
        setTestResults(prev => ({
          ...prev,
          voiceCommand: 'Failed',
        }));
      }
    } catch (err) {
      setResponse(`Error: ${err.message}`);
    }
  };

  const handleAssignmentAnalysis = async () => {
    try {
      const sampleAssignmentData = {
        id: 'test-assignment-123',
        duration: 120, // minutes
        earnings: 25.50,
        location: 'Downtown Mall',
        vehicleType: 'sedan',
        completionTime: new Date().toISOString(),
        rating: 4.8,
      };

      const result = await analyzeAssignmentData(sampleAssignmentData);

      if (result.success) {
        setResponse(result.analysis);
        setTestResults(prev => ({
          ...prev,
          assignmentAnalysis: 'Success',
        }));
      } else {
        setResponse(`Error: ${result.error}`);
        setTestResults(prev => ({
          ...prev,
          assignmentAnalysis: 'Failed',
        }));
      }
    } catch (err) {
      setResponse(`Error: ${err.message}`);
    }
  };

  const handleSmartSuggestions = async () => {
    try {
      const userContext = {
        currentLocation: 'Downtown',
        activeAssignments: 2,
        completedToday: 5,
        earnings: 125.50,
        rating: 4.7,
      };

      const result = await generateSmartSuggestions(userContext, 'performance');

      if (result.success) {
        setResponse(result.suggestions);
        setTestResults(prev => ({
          ...prev,
          smartSuggestions: 'Success',
        }));
      } else {
        setResponse(`Error: ${result.error}`);
        setTestResults(prev => ({
          ...prev,
          smartSuggestions: 'Failed',
        }));
      }
    } catch (err) {
      setResponse(`Error: ${err.message}`);
    }
  };

  const renderStatusIndicator = (status) => {
    const color = status === 'Success' ? '#4CAF50' : status === 'Failed' ? '#F44336' : '#9E9E9E';
    return (
      <View style={[styles.statusIndicator, { backgroundColor: color }]} />
    );
  };

  return (
    <ScrollView style={styles.container}>
      <Text style={styles.title}>OpenAI Integration Test</Text>
      
      {/* Status Section */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Status</Text>
        <Text>API Key: {hasApiKey ? '✅ Configured' : '❌ Missing'}</Text>
        <Text>Service Ready: {isReady ? '✅ Ready' : '❌ Not Ready'}</Text>
        <Text>Model: {status?.model || 'Unknown'}</Text>
        {error && <Text style={styles.error}>Error: {error}</Text>}
      </View>

      {/* Input Section */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Test Input</Text>
        <TextInput
          style={styles.input}
          value={inputText}
          onChangeText={setInputText}
          placeholder="Enter test message..."
          multiline
        />
      </View>

      {/* Test Buttons */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Tests</Text>
        
        <View style={styles.testRow}>
          <TouchableOpacity
            style={[styles.button, !isReady && styles.buttonDisabled]}
            onPress={handleTestConnection}
            disabled={isLoading || !hasApiKey}
          >
            <Text style={styles.buttonText}>Test Connection</Text>
          </TouchableOpacity>
          {renderStatusIndicator(testResults.connection)}
        </View>

        <View style={styles.testRow}>
          <TouchableOpacity
            style={[styles.button, !isReady && styles.buttonDisabled]}
            onPress={handleChatCompletion}
            disabled={isLoading || !isReady}
          >
            <Text style={styles.buttonText}>Chat Completion</Text>
          </TouchableOpacity>
          {renderStatusIndicator(testResults.chatCompletion)}
        </View>

        <View style={styles.testRow}>
          <TouchableOpacity
            style={[styles.button, !isReady && styles.buttonDisabled]}
            onPress={handleSecureChatCompletion}
            disabled={isLoading || !isReady}
          >
            <Text style={styles.buttonText}>Secure Chat (Functions)</Text>
          </TouchableOpacity>
          {renderStatusIndicator(testResults.secureChatCompletion)}
        </View>

        <View style={styles.testRow}>
          <TouchableOpacity
            style={[styles.button, !isReady && styles.buttonDisabled]}
            onPress={handleVoiceCommand}
            disabled={isLoading || !isReady}
          >
            <Text style={styles.buttonText}>Voice Command</Text>
          </TouchableOpacity>
          {renderStatusIndicator(testResults.voiceCommand)}
        </View>

        <View style={styles.testRow}>
          <TouchableOpacity
            style={[styles.button, !isReady && styles.buttonDisabled]}
            onPress={handleAssignmentAnalysis}
            disabled={isLoading || !isReady}
          >
            <Text style={styles.buttonText}>Assignment Analysis</Text>
          </TouchableOpacity>
          {renderStatusIndicator(testResults.assignmentAnalysis)}
        </View>

        <View style={styles.testRow}>
          <TouchableOpacity
            style={[styles.button, !isReady && styles.buttonDisabled]}
            onPress={handleSmartSuggestions}
            disabled={isLoading || !isReady}
          >
            <Text style={styles.buttonText}>Smart Suggestions</Text>
          </TouchableOpacity>
          {renderStatusIndicator(testResults.smartSuggestions)}
        </View>
      </View>

      {/* Loading Indicator */}
      {isLoading && (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#2196F3" />
          <Text style={styles.loadingText}>Processing...</Text>
        </View>
      )}

      {/* Response Section */}
      {response && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Response</Text>
          <Text style={styles.response}>{response}</Text>
        </View>
      )}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 16,
    backgroundColor: '#f5f5f5',
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    marginBottom: 20,
    textAlign: 'center',
  },
  section: {
    backgroundColor: 'white',
    padding: 16,
    marginBottom: 16,
    borderRadius: 8,
    elevation: 2,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 12,
  },
  input: {
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 4,
    padding: 12,
    minHeight: 80,
    textAlignVertical: 'top',
  },
  testRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  button: {
    backgroundColor: '#2196F3',
    padding: 12,
    borderRadius: 4,
    flex: 1,
    marginRight: 12,
  },
  buttonDisabled: {
    backgroundColor: '#ccc',
  },
  buttonText: {
    color: 'white',
    textAlign: 'center',
    fontWeight: 'bold',
  },
  statusIndicator: {
    width: 20,
    height: 20,
    borderRadius: 10,
  },
  loadingContainer: {
    alignItems: 'center',
    padding: 20,
  },
  loadingText: {
    marginTop: 8,
    color: '#666',
  },
  response: {
    fontSize: 14,
    lineHeight: 20,
    color: '#333',
  },
  error: {
    color: '#F44336',
    fontWeight: 'bold',
  },
});

export default OpenAITestComponent;
