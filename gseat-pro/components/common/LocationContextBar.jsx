// components/common/LocationContextBar.jsx
// Shows current location context at top of GSEATer screens

import React from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
} from 'react-native';
import {Ionicons} from '../../utils/VectorIcons';
import {COLORS} from '../../constants/colors';
import {useLocationContext} from '../../hooks/useLocationContext';

const LocationContextBar = ({onPress}) => {
  const {clientName, locationName, isLoading, error, hasContext} =
    useLocationContext();

  if (isLoading) {
    return (
      <View style={styles.container}>
        <ActivityIndicator size="small" color={COLORS.vegasGold} />
        <Text style={styles.loadingText}>Loading location...</Text>
      </View>
    );
  }

  if (error || !hasContext) {
    return (
      <TouchableOpacity
        style={[styles.container, styles.errorContainer]}
        onPress={onPress}>
        <Ionicons name="warning-outline" size={20} color={COLORS.warning} />
        <Text style={styles.errorText}>No location selected</Text>
        <Text style={styles.selectText}>Tap to select</Text>
        <Ionicons name="chevron-down" size={16} color={COLORS.vegasGold} />
      </TouchableOpacity>
    );
  }

  return (
    <TouchableOpacity style={styles.container} onPress={onPress}>
      <View style={styles.locationInfo}>
        <Ionicons name="location" size={20} color={COLORS.vegasGold} />
        <View style={styles.textContainer}>
          <Text style={styles.clientName}>{clientName}</Text>
          <Text style={styles.locationName}>{locationName}</Text>
        </View>
      </View>
      <Ionicons name="chevron-down" size={16} color={COLORS.vegasGold} />
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: COLORS.cardBackground,
    paddingHorizontal: 16,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(174, 163, 109, 0.2)',
  },
  errorContainer: {
    backgroundColor: 'rgba(255, 87, 87, 0.1)',
  },
  locationInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  textContainer: {
    marginLeft: 12,
    flex: 1,
  },
  clientName: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  locationName: {
    fontSize: 14,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  loadingText: {
    marginLeft: 8,
    color: COLORS.textSecondary,
    fontSize: 14,
  },
  errorText: {
    marginLeft: 8,
    color: COLORS.warning,
    fontSize: 14,
    flex: 1,
  },
  selectText: {
    color: COLORS.vegasGold,
    fontSize: 12,
    marginRight: 4,
  },
});

export default LocationContextBar;
