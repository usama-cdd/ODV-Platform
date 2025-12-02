import React from 'react';
import {View, StyleSheet} from 'react-native';
import {COLORS} from '../../constants/colors';

/**
 * VehicleColorStrip - Visual color indicator for vehicle colors
 * Replaces text-based color display with actual color strips
 */
const VehicleColorStrip = ({color, size = 'medium', style}) => {
  // Map color names to actual hex colors
  const getVehicleColor = (colorName) => {
    if (!colorName) return COLORS.vegasGold;

    const colorMap = {
      // Basic colors
      'red': '#DC2626',
      'blue': '#2563EB', 
      'black': '#000000',
      'white': '#FFFFFF',
      'silver': '#C0C0C0',
      'gray': '#9CA3AF',
      'grey': '#9CA3AF',
      'green': '#16A34A',
      'yellow': '#EAB308',
      'orange': '#EA580C',
      'brown': '#92400E',
      'gold': '#D97706',
      'beige': '#D4A373',
      
      // Metallic/Premium colors
      'pearl white': '#F8F8FF',
      'jet black': '#0A0A0A',
      'silver metallic': '#BDC3C7',
      'glacier white': '#F0F8FF',
      'guards red': '#E31E24',
      'atomic silver': '#AFB1B3',
      'santorini black': '#1C1C1C',
      'crystal white': '#FAFAFA',
      'blu emozione': '#1E3A8A',
      'british racing green': '#004225',
      
      // Additional premium colors
      'midnight black': '#191970',
      'champagne': '#F7E7CE',
      'burgundy': '#800020',
      'navy blue': '#000080',
      'forest green': '#228B22',
      'charcoal': '#36454F',
      'platinum': '#E5E4E2',
      'copper': '#B87333',

      // Exotic/Supercar colors
      'rosso corsa': '#D40000',           // Ferrari Red
      'arancio borealis': '#FF8C00',      // Lamborghini Orange
      'midnight emerald': '#004225',       // Bentley Green
      'papaya spark': '#FF6600',          // McLaren Orange
      'arctic white': '#F0F8FF',          // Rolls-Royce White
    };

    const normalizedColor = colorName.toLowerCase().trim();
    return colorMap[normalizedColor] || COLORS.vegasGold;
  };

  // Size configurations
  const sizeConfig = {
    small: { width: 16, height: 16, borderRadius: 2 },
    medium: { width: 24, height: 24, borderRadius: 3 },
    large: { width: 32, height: 32, borderRadius: 4 },
    strip: { width: 4, height: 40, borderRadius: 2 }, // Vertical strip
    wide: { width: 40, height: 8, borderRadius: 2 },  // Horizontal strip
  };

  const dimensions = sizeConfig[size] || sizeConfig.medium;
  const vehicleColor = getVehicleColor(color);

  // Special handling for white color (add border)
  const isWhiteColor = vehicleColor === '#FFFFFF' || vehicleColor === '#F8F8FF' || vehicleColor === '#F0F8FF' || vehicleColor === '#FAFAFA';

  return (
    <View
      style={[
        styles.colorStrip,
        dimensions,
        {
          backgroundColor: vehicleColor,
          borderWidth: isWhiteColor ? 1 : 0,
          borderColor: isWhiteColor ? '#E5E7EB' : 'transparent',
        },
        style,
      ]}
    />
  );
};

const styles = StyleSheet.create({
  colorStrip: {
    justifyContent: 'center',
    alignItems: 'center',
    // Add subtle shadow for depth
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 1,
    },
    shadowOpacity: 0.2,
    shadowRadius: 1.41,
    elevation: 2,
  },
});

export default VehicleColorStrip;
