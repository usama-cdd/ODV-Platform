import React, {useState, useEffect} from 'react';
import {View, StyleSheet, ActivityIndicator, Image, Text} from 'react-native';
import {COLORS} from '../../constants/colors';
import VehicleLogoService from '../../services/VehicleLogoService';

/**
 * Known dark logos that need light background for visibility on dark theme
 * These brands have predominantly black/dark logos
 */
const DARK_LOGOS = [
  'mercedes',
  'mercedes-benz',
  'lexus',
  'acura',
  'infiniti',
  'porsche',
  'jaguar',
  'land rover',
  'range rover',
  'aston martin',
  'maserati',
  'alfa romeo',
  'polestar',
  'genesis',
  'bentley',
  'rolls-royce',
];

/**
 * Check if a vehicle make has a dark logo that needs background
 */
const hasDarkLogo = (makeName) => {
  if (!makeName) return false;
  const normalized = makeName.toLowerCase().trim();
  return DARK_LOGOS.some(brand => normalized.includes(brand) || brand.includes(normalized));
};

/**
 * VehicleLogo - Displays vehicle make logo from Clearbit API
 *
 * Features:
 * - Loads high-quality PNG logos from Clearbit
 * - Cached for performance
 * - Automatic fallback for unknown makes
 * - Supports custom sizing
 * - Smart dark logo detection with conditional light background
 *
 * @param {string} makeName - Vehicle make (e.g., "Toyota", "Honda")
 * @param {number} size - Logo size in pixels (default: 48)
 * @param {object} style - Additional styles
 */
const VehicleLogo = ({makeName, size = 48, style}) => {
  const [logoUrl, setLogoUrl] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const needsBackground = hasDarkLogo(makeName);

  useEffect(() => {
    loadLogo();
  }, [makeName]);

  const loadLogo = async () => {
    if (!makeName) {
      setLoading(false);
      return;
    }

    try {
      const logo = await VehicleLogoService.getLogo(makeName);
      setLogoUrl(logo.url);
      setError(false);
    } catch (err) {
      console.error('Error loading vehicle logo for', makeName, ':', err);
      // Use Clearbit fallback
      setLogoUrl(VehicleLogoService.getClearbitLogoUrl(makeName));
      setError(false);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <View style={[styles.container, {width: size, height: size}, style]}>
        <ActivityIndicator size="small" color={COLORS.vegasGold} />
      </View>
    );
  }

  if (!logoUrl || error) {
    // Fallback: show first letter in a circle
    const initial = (makeName || 'V').charAt(0).toUpperCase();
    return (
      <View style={[styles.container, styles.fallback, {width: size, height: size}, style]}>
        <Text style={[styles.fallbackText, {fontSize: size * 0.5}]}>{initial}</Text>
      </View>
    );
  }

  return (
    <View style={[
      styles.container,
      {width: size, height: size},
      needsBackground && styles.lightBackground,
      style
    ]}>
      <Image
        source={{uri: logoUrl}}
        style={{
          width: size * 0.85,  // Slightly smaller to fit within background padding
          height: size * 0.85,
        }}
        resizeMode="contain"
        onError={() => setError(true)}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  lightBackground: {
    backgroundColor: 'rgba(255, 255, 255, 0.9)',  // Semi-transparent white background
    borderRadius: 8,
    padding: 4,
  },
  fallback: {
    backgroundColor: 'rgba(174, 163, 109, 0.15)',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: COLORS.vegasGold,
  },
  fallbackText: {
    color: COLORS.vegasGold,
    fontWeight: 'bold',
  },
});

export default VehicleLogo;
