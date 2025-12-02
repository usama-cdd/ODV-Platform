import React, {useEffect, useRef} from 'react';
import {View, Text, StyleSheet, Animated, TouchableOpacity} from 'react-native';
import LinearGradient from 'react-native-linear-gradient';
import {Ionicons} from '../../utils/VectorIcons';
import {COLORS} from '../../constants/colors';

const CertificationBadge = ({badge, onPress, style, earned = false}) => {
  const scaleAnim = useRef(new Animated.Value(earned ? 1 : 0.8)).current;
  const glowAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (earned) {
      // Celebration animation for earned badges
      Animated.sequence([
        Animated.timing(scaleAnim, {
          toValue: 1.1,
          duration: 300,
          useNativeDriver: true,
        }),
        Animated.timing(scaleAnim, {
          toValue: 1,
          duration: 200,
          useNativeDriver: true,
        }),
      ]).start();

      // Glow effect
      Animated.loop(
        Animated.sequence([
          Animated.timing(glowAnim, {
            toValue: 1,
            duration: 1500,
            useNativeDriver: true,
          }),
          Animated.timing(glowAnim, {
            toValue: 0,
            duration: 1500,
            useNativeDriver: true,
          }),
        ])
      ).start();
    }
  }, [earned]);

  if (!badge) {
    return null;
  }

  return (
    <TouchableOpacity
      style={[styles.container, style]}
      onPress={onPress}
      activeOpacity={0.8}
      disabled={!earned}>
      <Animated.View style={[styles.badgeContainer, {transform: [{scale: scaleAnim}]}]}>
        <LinearGradient
          colors={earned
            ? ['rgba(174, 163, 109, 0.3)', 'rgba(174, 163, 109, 0.1)']
            : ['rgba(100, 100, 100, 0.2)', 'rgba(100, 100, 100, 0.1)']
          }
          style={styles.gradient}>

          {earned && (
            <Animated.View
              style={[
                styles.glowEffect,
                {
                  opacity: glowAnim,
                }
              ]}
            />
          )}

          <View style={styles.iconContainer}>
            <Ionicons
              name={earned ? "ribbon" : "ribbon-outline"}
              size={40}
              color={earned ? COLORS.vegasGold : COLORS.textSecondary}
            />
            {earned && (
              <View style={styles.checkmark}>
                <Ionicons name="checkmark-circle" size={16} color={COLORS.vegasGold} />
              </View>
            )}
          </View>

          <Text style={[styles.title, !earned && styles.lockedTitle]}>
            {badge.title || badge.name || 'Certification Title'}
          </Text>

          <Text style={[styles.description, !earned && styles.lockedDescription]}>
            {badge.description || 'Certification description...'}
          </Text>

          {!earned && (
            <View style={styles.lockOverlay}>
              <Ionicons name="lock-closed" size={20} color={COLORS.textSecondary} />
            </View>
          )}
        </LinearGradient>
      </Animated.View>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  container: {
    margin: 4,
  },
  badgeContainer: {
    borderRadius: 16,
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: {width: 0, height: 2},
    shadowOpacity: 0.2,
    shadowRadius: 6,
  },
  gradient: {
    borderRadius: 16,
    padding: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.cardBackground,
    minHeight: 120,
    position: 'relative',
  },
  glowEffect: {
    position: 'absolute',
    top: -2,
    left: -2,
    right: -2,
    bottom: -2,
    borderRadius: 18,
    borderWidth: 2,
    borderColor: COLORS.vegasGold,
  },
  iconContainer: {
    position: 'relative',
    marginBottom: 8,
  },
  checkmark: {
    position: 'absolute',
    top: -4,
    right: -4,
    backgroundColor: COLORS.darkBg,
    borderRadius: 8,
  },
  title: {
    fontSize: 14,
    fontWeight: 'bold',
    color: COLORS.vegasGold,
    textAlign: 'center',
    marginBottom: 4,
  },
  lockedTitle: {
    color: COLORS.textSecondary,
  },
  description: {
    fontSize: 12,
    color: COLORS.textSecondary,
    textAlign: 'center',
    lineHeight: 16,
  },
  lockedDescription: {
    color: 'rgba(255, 255, 255, 0.3)',
  },
  lockOverlay: {
    position: 'absolute',
    top: 8,
    right: 8,
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    borderRadius: 12,
    padding: 4,
  },
});

export default CertificationBadge;
