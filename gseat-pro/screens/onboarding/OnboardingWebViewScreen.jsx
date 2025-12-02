/**
 * OnboardingWebViewScreen - WebView wrapper for re-onboarding flow
 *
 * Loads ODV-Miracles onboarding in WebView with native bridge
 * Used for:
 * - New valet onboarding
 * - Existing valet re-onboarding (sign new agreements)
 */

import React, { useRef, useState, useEffect } from 'react';
import {
  View,
  StyleSheet,
  ActivityIndicator,
  Alert,
  SafeAreaView,
  StatusBar
} from 'react-native';
import { WebView } from 'react-native-webview';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Keychain from 'react-native-keychain';
import Haptics from 'react-native-haptic-feedback';
import logger from '../../utils/logger/LoggerService';

const ONBOARDING_URL = __DEV__
  ? 'http://localhost:5176/onboarding'
  : 'https://app.odvplatform.com/onboarding';

const OnboardingWebViewScreen = ({ route, navigation }) => {
  const { valetEmail, mode = 're-onboarding' } = route.params || {};
  const webViewRef = useRef(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Build onboarding URL with params
  const onboardingUrl = `${ONBOARDING_URL}?mode=${mode}&email=${encodeURIComponent(valetEmail || '')}`;

  // Native bridge JavaScript - injected into WebView
  const injectedJavaScript = `
    (function() {
      // Create native bridge interface
      window.gseatPro = {
        // Storage methods
        storage: {
          getItem: async (key) => {
            return new Promise((resolve) => {
              window.ReactNativeWebView.postMessage(JSON.stringify({
                type: 'storage_get',
                key: key,
                requestId: Math.random().toString(36)
              }));
              // Response handled via window.gseatProResponse
              window.addEventListener('message', (event) => {
                const data = JSON.parse(event.data);
                if (data.type === 'storage_get_response' && data.key === key) {
                  resolve(data.value);
                }
              });
            });
          },
          setItem: async (key, value) => {
            window.ReactNativeWebView.postMessage(JSON.stringify({
              type: 'storage_set',
              key: key,
              value: value
            }));
          },
          removeItem: async (key) => {
            window.ReactNativeWebView.postMessage(JSON.stringify({
              type: 'storage_remove',
              key: key
            }));
          }
        },

        // Secure storage (keychain)
        secureStorage: {
          getItem: async (key) => {
            return new Promise((resolve) => {
              const requestId = Math.random().toString(36);
              window.ReactNativeWebView.postMessage(JSON.stringify({
                type: 'secure_storage_get',
                key: key,
                requestId: requestId
              }));
            });
          },
          setItem: async (key, value) => {
            window.ReactNativeWebView.postMessage(JSON.stringify({
              type: 'secure_storage_set',
              key: key,
              value: value
            }));
          }
        },

        // Haptic feedback
        haptics: {
          impact: (style = 'medium') => {
            window.ReactNativeWebView.postMessage(JSON.stringify({
              type: 'haptic_impact',
              style: style
            }));
          },
          notification: (type = 'success') => {
            window.ReactNativeWebView.postMessage(JSON.stringify({
              type: 'haptic_notification',
              notificationType: type
            }));
          },
          selection: () => {
            window.ReactNativeWebView.postMessage(JSON.stringify({
              type: 'haptic_selection'
            }));
          }
        },

        // Camera access
        camera: {
          capture: async (options = {}) => {
            return new Promise((resolve, reject) => {
              const requestId = Math.random().toString(36);
              window.ReactNativeWebView.postMessage(JSON.stringify({
                type: 'camera_capture',
                options: options,
                requestId: requestId
              }));
              // Response handled via message
            });
          }
        },

        // Native analytics
        analytics: {
          track: (event, properties = {}) => {
            window.ReactNativeWebView.postMessage(JSON.stringify({
              type: 'analytics_track',
              event: event,
              properties: properties
            }));
          }
        }
      };

      // Notify that bridge is ready
      window.ReactNativeWebView.postMessage(JSON.stringify({
        type: 'bridge_ready'
      }));
    })();
    true; // Required for iOS
  `;

  // Handle messages from WebView
  const handleMessage = async (event) => {
    try {
      const message = JSON.parse(event.nativeEvent.data);
      logger.debug('[OnboardingWebView] Received message:', message);

      switch (message.type) {
        case 'bridge_ready':
          logger.debug('[OnboardingWebView] Bridge initialized');
          break;

        case 'onboarding_complete':
          // Onboarding finished - navigate to main app
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
          logger.debug('[OnboardingWebView] Onboarding completed');

          // Store completion flag
          await AsyncStorage.setItem('onboarding_completed', 'true');

          // Navigate to main app
          navigation.replace('MainTabs');
          break;

        case 'onboarding_error':
          logger.error('[OnboardingWebView] Onboarding error:', message.error);
          Alert.alert(
            'Error',
            message.error || 'An error occurred during onboarding',
            [{ text: 'OK' }]
          );
          break;

        case 'storage_get':
          // Get from AsyncStorage
          const value = await AsyncStorage.getItem(message.key);
          webViewRef.current?.postMessage(JSON.stringify({
            type: 'storage_get_response',
            key: message.key,
            value: value
          }));
          break;

        case 'storage_set':
          // Store in AsyncStorage
          await AsyncStorage.setItem(message.key, message.value);
          break;

        case 'storage_remove':
          // Remove from AsyncStorage
          await AsyncStorage.removeItem(message.key);
          break;

        case 'secure_storage_get':
          // Get from secure keychain
          const credentials = await Keychain.getGenericPassword({ service: message.key });
          webViewRef.current?.postMessage(JSON.stringify({
            type: 'secure_storage_get_response',
            key: message.key,
            value: credentials ? credentials.password : null,
            requestId: message.requestId
          }));
          break;

        case 'secure_storage_set':
          // Store in secure keychain
          await Keychain.setGenericPassword(message.key, message.value, {
            service: message.key
          });
          break;

        case 'haptic_impact':
          Haptics.impactAsync(
            message.style === 'light' ? Haptics.ImpactFeedbackStyle.Light :
            message.style === 'heavy' ? Haptics.ImpactFeedbackStyle.Heavy :
            Haptics.ImpactFeedbackStyle.Medium
          );
          break;

        case 'haptic_notification':
          Haptics.notificationAsync(
            message.notificationType === 'success' ? Haptics.NotificationFeedbackType.Success :
            message.notificationType === 'error' ? Haptics.NotificationFeedbackType.Error :
            Haptics.NotificationFeedbackType.Warning
          );
          break;

        case 'haptic_selection':
          Haptics.selectionAsync();
          break;

        case 'analytics_track':
          // Forward to native analytics
          logger.track(message.event, message.properties);
          break;

        default:
          logger.warn('[OnboardingWebView] Unknown message type:', message.type);
      }
    } catch (error) {
      logger.error('[OnboardingWebView] Error handling message:', error);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" />

      {loading && (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#aea36d" />
        </View>
      )}

      <WebView
        ref={webViewRef}
        source={{ uri: onboardingUrl }}
        injectedJavaScript={injectedJavaScript}
        onMessage={handleMessage}
        onLoad={() => setLoading(false)}
        onError={(syntheticEvent) => {
          const { nativeEvent } = syntheticEvent;
          logger.error('[OnboardingWebView] WebView error:', nativeEvent);
          setError(nativeEvent.description);
        }}
        style={styles.webview}
        // Security settings
        allowsInlineMediaPlayback={true}
        mediaPlaybackRequiresUserAction={false}
        // Performance settings
        cacheEnabled={true}
        domStorageEnabled={true}
        javaScriptEnabled={true}
        // iOS specific
        bounces={false}
        scrollEnabled={true}
        // Android specific
        mixedContentMode="compatibility"
        thirdPartyCookiesEnabled={false}
      />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000000'
  },
  webview: {
    flex: 1,
    backgroundColor: '#000000'
  },
  loadingContainer: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#000000',
    zIndex: 1
  }
});

export default OnboardingWebViewScreen;
