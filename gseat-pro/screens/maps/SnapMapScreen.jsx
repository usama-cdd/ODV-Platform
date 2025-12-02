/**
 * Snap Map Screen - Real-time team location sharing
 * Wrapper screen for the SnapMapView component
 */

import React from 'react';
import { View, StyleSheet, StatusBar } from 'react-native';
import SnapMapView from '../../components/maps/SnapMapView';
import BrandedHeader from '../../components/common/BrandedHeader';

const SnapMapScreen = ({ navigation }) => {
  return (
    <View style={styles.container}>
      <StatusBar
        barStyle="light-content"
        backgroundColor="#000"
        translucent={false}
      />

      <BrandedHeader
        navigation={navigation}
        showBack={true}
      />

      <SnapMapView navigation={navigation} />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000',
  },
});

export default SnapMapScreen;