import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  Vibration,
  TouchableOpacity,
  ScrollView,
} from 'react-native';
import { COLORS } from '../../constants/colors';
import useGameSounds from '../../hooks/useGameSounds';
import logger from '../../utils/logger/LoggerService';

// Basic colors (most common - 2025 BASF data) - shown first, no scrolling needed
const BASIC_COLORS = [
  { name: 'White', hex: '#F3F4F6' },    // 34% market share
  { name: 'Black', hex: '#1F2937' },    // 22%
  { name: 'Silver', hex: '#9CA3AF' },   // 14%
  { name: 'Gray', hex: '#6B7280' },     // 10%
  { name: 'Blue', hex: '#3B82F6' },     // 9%
  { name: 'Red', hex: '#EF4444' },      // 8%
];

// Secondary colors (less common) - swipe right to see
const SECONDARY_COLORS = [
  { name: 'Green', hex: '#10B981' },    // 1%
  { name: 'Purple', hex: '#9333EA' },   // 1% (Violet)
  { name: 'Beige', hex: '#D4B896' },    // 1%
  { name: 'Yellow', hex: '#F59E0B' },   // <1%
  { name: 'Orange', hex: '#F97316' },   // <1%
  { name: 'Brown', hex: '#92400E' },    // <1%
];

const ALL_COLORS = [...BASIC_COLORS, ...SECONDARY_COLORS];

const ColorWheel = ({ selectedColor, onColorSelect, style }) => {
  // Game sounds hook
  const { playSuccessSound } = useGameSounds();

  return (
    <View style={[styles.container, style]}>
      {/* Horizontal scrollable row - swipe for more colors */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.colorRow}>
        {ALL_COLORS.map((color) => {
          const isSelected = selectedColor === color.name;
          const hasSelection = selectedColor !== null && selectedColor !== undefined;

          return (
            <TouchableOpacity
              key={color.name}
              style={[
                styles.colorChip,
                { backgroundColor: color.hex },
                isSelected && styles.colorChipSelected,
                !isSelected && hasSelection && styles.colorChipUnselected,
                color.name === 'White' && !isSelected && styles.whiteColorBorder,
              ]}
              onPress={() => {
                if (onColorSelect) {
                  onColorSelect(color.name);
                  playSuccessSound();
                  Vibration.vibrate(30);
                  logger.info('[ColorWheel] Color selected:', color.name);
                }
              }}
            />
          );
        })}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    paddingVertical: 8, // Reduced padding for compact layout
    overflow: 'visible', // Allow chips to expand beyond container
  },
  colorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 4, // Minimal vertical padding
  },
  colorChip: {
    width: 50,
    height: 50,
    borderRadius: 8, // Squares instead of circles
    margin: 6,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: 'transparent',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
    elevation: 5,
  },
  colorChipSelected: {
    borderColor: COLORS.vegasGold,
    borderWidth: 4,
    transform: [{ scale: 1.35 }], // Much larger - 35% bigger
    shadowColor: COLORS.vegasGold,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.8,
    shadowRadius: 8,
    elevation: 10, // Higher elevation for Android
    opacity: 1, // Full brightness
    zIndex: 100, // Ensure selected chip appears above others
  },
  colorChipUnselected: {
    opacity: 0.35, // Dull/faded appearance when not selected
    shadowOpacity: 0.1,
    elevation: 2,
    zIndex: 1, // Below selected chip
  },
  whiteColorBorder: {
    borderColor: '#333',
    borderWidth: 1,
  },
});

export default ColorWheel;
