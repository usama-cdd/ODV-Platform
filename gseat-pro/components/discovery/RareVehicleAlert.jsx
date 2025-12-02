import React, {useEffect, useRef} from 'react';
import {
  Modal,
  View,
  Text,
  StyleSheet,
  Animated,
  Dimensions,
  TouchableOpacity,
} from 'react-native';
import {COLORS} from '../../constants/colors';
import {Ionicons} from '../../utils/VectorIcons';
import VehicleLogo from '../common/VehicleLogo';
import SoundService from '../../services/SoundService';

const {width, height} = Dimensions.get('window');

/**
 * RareVehicleAlert - Pokémon-style celebration for rare vehicle discoveries!
 *
 * Shows epic animations and XP rewards when discovering rare vehicles
 */
const RareVehicleAlert = ({visible, discovery, onClose}) => {
  const scaleAnim = useRef(new Animated.Value(0)).current;
  const glowAnim = useRef(new Animated.Value(0)).current;
  const confettiAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (visible && discovery) {
      // Play celebration sound
      if (discovery.model?.rarity_tier === 'legendary') {
        SoundService.playLegendaryDiscovery?.();
      } else if (discovery.model?.rarity_tier === 'epic') {
        SoundService.playEpicDiscovery?.();
      } else {
        SoundService.playRareDiscovery?.();
      }

      // Animate entrance
      Animated.sequence([
        Animated.parallel([
          Animated.spring(scaleAnim, {
            toValue: 1,
            tension: 50,
            friction: 7,
            useNativeDriver: true,
          }),
          Animated.timing(confettiAnim, {
            toValue: 1,
            duration: 1000,
            useNativeDriver: true,
          }),
        ]),
        // Pulsing glow effect
        Animated.loop(
          Animated.sequence([
            Animated.timing(glowAnim, {
              toValue: 1,
              duration: 800,
              useNativeDriver: true,
            }),
            Animated.timing(glowAnim, {
              toValue: 0,
              duration: 800,
              useNativeDriver: true,
            }),
          ])
        ),
      ]).start();
    } else {
      // Reset animations
      scaleAnim.setValue(0);
      glowAnim.setValue(0);
      confettiAnim.setValue(0);
    }
  }, [visible, discovery]);

  if (!discovery || !discovery.model) return null;

  const {model, xp_awarded, is_first_ever, is_first_at_location, achievement_unlocked} = discovery;

  // Get rarity colors
  const getRarityColor = () => {
    const colors = {
      common: '#9CA3AF',
      uncommon: '#10B981',
      rare: '#3B82F6',
      epic: '#A855F7',
      legendary: '#F59E0B',
    };
    return colors[model.rarity_tier] || '#9CA3AF';
  };

  const rarityColor = getRarityColor();

  // Get celebration message
  const getMessage = () => {
    if (is_first_ever && model.rarity_tier === 'legendary') {
      return `🦄 LEGENDARY DISCOVERY! 🦄`;
    } else if (is_first_ever && model.rarity_tier === 'epic') {
      return `💎 EPIC DISCOVERY! 💎`;
    } else if (is_first_ever) {
      return `🎉 FIRST EVER DISCOVERY! 🎉`;
    } else if (is_first_at_location) {
      return `🏆 FIRST AT THIS LOCATION! 🏆`;
    } else if (model.rarity_tier === 'legendary') {
      return `🦄 LEGENDARY FIND! 🦄`;
    } else if (model.rarity_tier === 'epic') {
      return `💎 EPIC FIND! 💎`;
    } else {
      return `✨ RARE DISCOVERY! ✨`;
    }
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.overlay}>
        {/* Confetti effect */}
        <Animated.View
          style={[
            styles.confettiContainer,
            {
              opacity: confettiAnim,
            },
          ]}>
          {[...Array(20)].map((_, i) => (
            <View
              key={i}
              style={[
                styles.confetti,
                {
                  left: `${Math.random() * 100}%`,
                  top: `${Math.random() * 100}%`,
                  backgroundColor: i % 2 === 0 ? COLORS.vegasGold : rarityColor,
                },
              ]}
            />
          ))}
        </Animated.View>

        {/* Main card */}
        <Animated.View
          style={[
            styles.card,
            {
              transform: [{scale: scaleAnim}],
              borderColor: rarityColor,
            },
          ]}>
          {/* Glow effect */}
          <Animated.View
            style={[
              styles.glowEffect,
              {
                opacity: glowAnim,
                backgroundColor: rarityColor,
              },
            ]}
          />

          {/* Header */}
          <View style={styles.header}>
            <Text style={[styles.rarityTier, {color: rarityColor}]}>
              {model.rarity_tier.toUpperCase()}
            </Text>
            <Text style={styles.message}>{getMessage()}</Text>
          </View>

          {/* Vehicle Logo */}
          <View style={styles.logoContainer}>
            <VehicleLogo makeName={model.make_name} size={120} />
          </View>

          {/* Vehicle Info */}
          <View style={styles.vehicleInfo}>
            <Text style={styles.vehicleName}>
              {model.make_name} {model.model_name}
            </Text>
            {model.generation && (
              <Text style={styles.generation}>{model.generation}</Text>
            )}
            {model.fun_fact && (
              <Text style={styles.funFact}>{model.emoji} {model.fun_fact}</Text>
            )}
          </View>

          {/* XP Reward */}
          <View style={[styles.xpContainer, {backgroundColor: `${rarityColor}20`}]}>
            <Ionicons name="star" size={24} color={rarityColor} />
            <Text style={[styles.xpText, {color: rarityColor}]}>
              +{xp_awarded} XP
            </Text>
          </View>

          {/* Achievement */}
          {achievement_unlocked && (
            <View style={styles.achievementContainer}>
              <Ionicons name="trophy" size={20} color={COLORS.vegasGold} />
              <Text style={styles.achievementText}>{achievement_unlocked}</Text>
            </View>
          )}

          {/* Discovery Badges */}
          <View style={styles.badgesContainer}>
            {is_first_ever && (
              <View style={[styles.badge, {borderColor: rarityColor}]}>
                <Text style={styles.badgeText}>🚀 FIRST EVER</Text>
              </View>
            )}
            {is_first_at_location && (
              <View style={[styles.badge, {borderColor: COLORS.vegasGold}]}>
                <Text style={styles.badgeText}>📍 FIRST HERE</Text>
              </View>
            )}
          </View>

          {/* Rarity Score */}
          <View style={styles.scoreContainer}>
            <Text style={styles.scoreLabel}>Rarity Score</Text>
            <Text style={[styles.scoreValue, {color: rarityColor}]}>
              {model.rarity_score}/100
            </Text>
          </View>

          {/* Close Button */}
          <TouchableOpacity style={styles.closeButton} onPress={onClose}>
            <Text style={styles.closeButtonText}>Continue</Text>
          </TouchableOpacity>
        </Animated.View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.9)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  confettiContainer: {
    position: 'absolute',
    width: width,
    height: height,
  },
  confetti: {
    position: 'absolute',
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  card: {
    width: width * 0.9,
    maxWidth: 400,
    backgroundColor: '#1A1A1A',
    borderRadius: 20,
    borderWidth: 3,
    padding: 24,
    alignItems: 'center',
    position: 'relative',
    overflow: 'hidden',
  },
  glowEffect: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    borderRadius: 20,
    opacity: 0.1,
  },
  header: {
    alignItems: 'center',
    marginBottom: 20,
  },
  rarityTier: {
    fontSize: 16,
    fontWeight: 'bold',
    letterSpacing: 2,
    marginBottom: 8,
  },
  message: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#fff',
    textAlign: 'center',
  },
  logoContainer: {
    marginVertical: 20,
    padding: 20,
    backgroundColor: 'rgba(174, 163, 109, 0.1)',
    borderRadius: 100,
  },
  vehicleInfo: {
    alignItems: 'center',
    marginBottom: 20,
  },
  vehicleName: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#fff',
    textAlign: 'center',
    marginBottom: 4,
  },
  generation: {
    fontSize: 16,
    color: '#9CA3AF',
    marginBottom: 8,
  },
  funFact: {
    fontSize: 14,
    color: COLORS.textSecondary,
    textAlign: 'center',
    fontStyle: 'italic',
    marginTop: 8,
  },
  xpContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 12,
    marginBottom: 16,
  },
  xpText: {
    fontSize: 28,
    fontWeight: 'bold',
  },
  achievementContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 8,
    backgroundColor: 'rgba(174, 163, 109, 0.2)',
    borderRadius: 8,
    marginBottom: 16,
  },
  achievementText: {
    fontSize: 14,
    color: COLORS.vegasGold,
    fontWeight: '600',
  },
  badgesContainer: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 16,
  },
  badge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderWidth: 2,
    borderRadius: 8,
  },
  badgeText: {
    fontSize: 12,
    fontWeight: 'bold',
    color: '#fff',
  },
  scoreContainer: {
    alignItems: 'center',
    marginBottom: 20,
  },
  scoreLabel: {
    fontSize: 12,
    color: '#9CA3AF',
    marginBottom: 4,
  },
  scoreValue: {
    fontSize: 32,
    fontWeight: 'bold',
  },
  closeButton: {
    backgroundColor: COLORS.vegasGold,
    paddingHorizontal: 40,
    paddingVertical: 14,
    borderRadius: 12,
    width: '100%',
  },
  closeButtonText: {
    color: '#000',
    fontSize: 16,
    fontWeight: 'bold',
    textAlign: 'center',
  },
});

export default RareVehicleAlert;
