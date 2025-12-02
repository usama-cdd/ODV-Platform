/**
 * Valet Management Screen - Native wrapper for GSEAT Pro
 * Admin panel to manage all valets: activate, onboard, badges, contracts
 */

import React, { useRef, useState } from 'react';
import {
  View,
  StyleSheet,
  Alert,
  ToastAndroid,
  Platform,
  SafeAreaView,
  StatusBar
} from 'react-native';
import { WebView } from 'react-native-webview';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Haptics from 'expo-haptics';

const ValetManagementScreen = ({ navigation }) => {
  const webViewRef = useRef(null);
  const [webViewKey, setWebViewKey] = useState(0);

  const APP_URL = process.env.EXPO_PUBLIC_APP_URL || 'http://localhost:5176';
  const webViewUrl = `${APP_URL}/valet-management`;

  // Handle messages from WebView
  const handleMessage = async (event) => {
    try {
      const message = JSON.parse(event.nativeEvent.data);

      switch (message.type) {
        case 'success':
          await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
          showToast(message.message);
          break;

        case 'error':
          await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
          showAlert('Error', message.message);
          break;

        case 'open_valet_detail':
          // Navigate to valet detail screen
          navigation.navigate('ValetDetail', { valetId: message.valetId });
          break;

        case 'storage_set':
          await AsyncStorage.setItem(message.key, message.value);
          break;

        case 'storage_get':
          const value = await AsyncStorage.getItem(message.key);
          webViewRef.current?.postMessage(JSON.stringify({
            type: 'storage_response',
            requestId: message.requestId,
            value
          }));
          break;

        case 'haptic':
          if (message.style === 'light') {
            await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
          } else if (message.style === 'medium') {
            await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
          } else if (message.style === 'heavy') {
            await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
          }
          break;

        case 'reload':
          setWebViewKey(prev => prev + 1);
          break;

        default:
          console.log('Unknown message type:', message.type);
      }
    } catch (error) {
      console.error('Error handling WebView message:', error);
    }
  };

  const showToast = (message) => {
    if (Platform.OS === 'android') {
      ToastAndroid.show(message, ToastAndroid.SHORT);
    } else {
      Alert.alert('Success', message);
    }
  };

  const showAlert = (title, message) => {
    Alert.alert(title, message);
  };

  // Inject native bridge
  const injectedJavaScript = `
    window.gseatPro = {
      storage: {
        getItem: async (key) => {
          return new Promise((resolve) => {
            const requestId = Date.now() + Math.random();
            window.addEventListener('message', function handler(e) {
              const data = JSON.parse(e.data);
              if (data.type === 'storage_response' && data.requestId === requestId) {
                window.removeEventListener('message', handler);
                resolve(data.value);
              }
            });
            window.ReactNativeWebView.postMessage(JSON.stringify({
              type: 'storage_get',
              key,
              requestId
            }));
          });
        },
        setItem: async (key, value) => {
          window.ReactNativeWebView.postMessage(JSON.stringify({
            type: 'storage_set',
            key,
            value
          }));
        }
      },
      haptics: {
        impact: (style = 'medium') => {
          window.ReactNativeWebView.postMessage(JSON.stringify({
            type: 'haptic',
            style
          }));
        }
      },
      toast: (message) => {
        window.ReactNativeWebView.postMessage(JSON.stringify({
          type: 'success',
          message
        }));
      },
      alert: (message) => {
        window.ReactNativeWebView.postMessage(JSON.stringify({
          type: 'error',
          message
        }));
      }
    };

    window.ReactNativeWebView.postMessage(JSON.stringify({
      type: 'bridge_ready'
    }));

    true;
  `;

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#000000" />
      <WebView
        key={webViewKey}
        ref={webViewRef}
        source={{ uri: webViewUrl }}
        style={styles.webview}
        onMessage={handleMessage}
        injectedJavaScript={injectedJavaScript}
        javaScriptEnabled={true}
        domStorageEnabled={true}
        startInLoadingState={true}
        scalesPageToFit={true}
        bounces={false}
        onError={(syntheticEvent) => {
          const { nativeEvent } = syntheticEvent;
          console.error('WebView error:', nativeEvent);
          Alert.alert(
            'Connection Error',
            'Could not load valet management. Check your connection.',
            [
              { text: 'Retry', onPress: () => setWebViewKey(prev => prev + 1) },
              { text: 'Cancel', style: 'cancel' }
            ]
          );
        }}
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
  }
});

export default ValetManagementScreen;
