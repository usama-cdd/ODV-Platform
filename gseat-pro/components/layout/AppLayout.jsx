// 📂 components/layout/AppLayout.jsx

import React from 'react';
import {View, StyleSheet, SafeAreaView, Dimensions} from 'react-native';
import {COLORS} from '../../constants/colors';
import VoiceFooterTrayScreen from '../../screens/voice/VoiceFooterTrayScreen';

// Get the tray height to properly adjust content padding
const TRAY_HEIGHT = 70;

/**
 * AppLayout - Wrapper component that includes the screen content and the persistent VoiceFooterTray
 * This ensures the Voice AI Assistant is always available across all screens
 */
const AppLayout = ({children}) => {
  return (
    <View style={styles.container}>
      {/* Main content area with bottom padding to avoid overlap with footer tray */}
      <View style={styles.contentContainer}>{children}</View>

      {/* Persistent Voice Footer Tray */}
      <View style={styles.footerContainer}>
        <VoiceFooterTrayScreen />
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.darkBg,
  },
  contentContainer: {
    flex: 1,
    paddingBottom: TRAY_HEIGHT, // Add padding to prevent content from being hidden behind the tray
  },
  footerContainer: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: TRAY_HEIGHT,
    backgroundColor: 'transparent', // Make transparent to let the VoiceFooterTrayScreen handle its own styling
    zIndex: 1000, // Ensure it stays on top of other content
  },
});

export default AppLayout;
