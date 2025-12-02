import React from 'react';
import {View, Text, StyleSheet, Animated} from 'react-native';
import {COLORS} from '../../constants/colors';
import {Ionicons} from '../../utils/VectorIcons';
import ValetColorService from '../../services/ValetColorService';

/**
 * RetrievingIndicator - Bottom tab showing who's retrieving what
 *
 * Shows a thin bar at the bottom with:
 * - Valet name
 * - Running emoji 🏃
 * - Valet's assigned color
 * - Vehicle being retrieved
 *
 * Example: "Doug retrieving 🏃 • Tesla Model S ABC123"
 */
const RetrievingIndicator = ({valetName, valetId, vehicle, licensePlate}) => {
  const valetColor = ValetColorService.getValetColor(valetId || valetName);

  // Animate the running indicator
  const [pulseAnim] = React.useState(new Animated.Value(1));

  React.useEffect(() => {
    // Pulse animation
    Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 1.2,
          duration: 600,
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnim, {
          toValue: 1,
          duration: 600,
          useNativeDriver: true,
        }),
      ])
    ).start();
  }, []);

  return (
    <View style={[styles.container, {borderTopColor: valetColor}]}>
      <View style={styles.content}>
        {/* Valet Color Dot */}
        <View style={[styles.colorDot, {backgroundColor: valetColor}]} />

        {/* Valet Name */}
        <Text style={[styles.valetName, {color: valetColor}]}>
          {valetName}
        </Text>

        <Text style={styles.retrievingText}>retrieving</Text>

        {/* Running Emoji with Pulse Animation */}
        <Animated.Text
          style={[
            styles.runningEmoji,
            {transform: [{scale: pulseAnim}]},
          ]}
        >
          🏃
        </Animated.Text>

        {/* Vehicle Info */}
        <View style={styles.vehicleInfo}>
          <Text style={styles.vehicleText} numberOfLines={1}>
            {vehicle}
          </Text>
          <Text style={styles.plateText}>{licensePlate}</Text>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: 'rgba(26, 26, 26, 0.95)', // Glassmorphism background
    borderTopWidth: 3,
    paddingHorizontal: 15,
    paddingVertical: 10,
    // Multi-layer elevated shadow with glow
    shadowColor: '#000',
    shadowOffset: {width: 0, height: -4},
    shadowOpacity: 0.4,
    shadowRadius: 8,
    elevation: 12,
    // Subtle backdrop blur effect (simulated)
    borderTopColor: 'rgba(174, 163, 109, 0.6)',
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  colorDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    // Glowing dot with multi-layer shadow
    shadowColor: '#000',
    shadowOffset: {width: 0, height: 0},
    shadowOpacity: 0.6,
    shadowRadius: 4,
    elevation: 6,
    borderWidth: 2,
    borderColor: 'rgba(255, 255, 255, 0.3)',
  },
  valetName: {
    fontSize: 14,
    fontWeight: 'bold',
    textTransform: 'capitalize',
    // Text glow effect
    textShadowColor: 'rgba(174, 163, 109, 0.5)',
    textShadowOffset: {width: 0, height: 0},
    textShadowRadius: 6,
  },
  retrievingText: {
    color: COLORS.textSecondary,
    fontSize: 13,
    fontStyle: 'italic',
  },
  runningEmoji: {
    fontSize: 18,
  },
  vehicleInfo: {
    flex: 1,
    marginLeft: 4,
  },
  vehicleText: {
    color: COLORS.textPrimary,
    fontSize: 13,
    fontWeight: '500',
  },
  plateText: {
    color: COLORS.vegasGold,
    fontSize: 11,
    fontWeight: '600',
    letterSpacing: 0.5,
    // Gold text glow
    textShadowColor: COLORS.vegasGold,
    textShadowOffset: {width: 0, height: 0},
    textShadowRadius: 4,
  },
});

export default RetrievingIndicator;
