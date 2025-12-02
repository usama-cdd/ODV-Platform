import React, {useRef, useState, useEffect} from 'react';
import {
  TouchableWithoutFeedback,
  StyleSheet,
  View,
  Animated,
  Easing,
} from 'react-native';
import LinearGradient from 'react-native-linear-gradient';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';

const VEGAS_GOLD = '#AEA36D';
const PALE_BLUE = '#89CFF0';
const PALE_PINK = '#FFB6C1';
const SOFT_WHITE = '#FFFFFF';

// Base colors for the opal shimmer effect
const SHIMMER_COLORS = [
  'rgba(174, 163, 109, 0.85)', // Vegas Gold base
  'rgba(137, 207, 240, 0.3)', // Pale Blue overlay
  'rgba(255, 182, 193, 0.25)', // Pale Pink overlay
  'rgba(255, 255, 255, 0.2)', // Soft White flashes
  'rgba(174, 163, 109, 0.9)', // Vegas Gold base
];

const VoiceAIMicButton = ({onPressIn, onPressOut}) => {
  const [pressed, setPressed] = useState(false);
  const shimmerAnim = useRef(new Animated.Value(0)).current;
  const pulseAnim = useRef(new Animated.Value(0)).current;

  // Shimmer animation - subtle opal-like effect with precise timing
  useEffect(() => {
    // Create a looping animation with different timing based on pressed state
    const createShimmerAnimation = () => {
      return Animated.timing(shimmerAnim, {
        toValue: 1,
        duration: pressed ? 2500 : 5000, // 2-3 second cycle when pressed, 4-6 second cycle when idle
        easing: Easing.inOut(Easing.cubic), // More natural, smooth easing
        useNativeDriver: false,
      });
    };

    // Reset and start animation
    shimmerAnim.setValue(0);

    // Create looping animation
    Animated.loop(createShimmerAnimation()).start();

    // Smooth breathing pulse animation
    if (pressed) {
      // Slightly faster, more active pulse when listening
      Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, {
            toValue: 0.9,
            duration: 1300, // Part of 2-3 second cycle
            easing: Easing.inOut(Easing.cubic), // Smooth, never harsh
            useNativeDriver: false,
          }),
          Animated.timing(pulseAnim, {
            toValue: 0.6,
            duration: 1200, // Complete 2.5 second cycle
            easing: Easing.inOut(Easing.cubic),
            useNativeDriver: false,
          }),
        ]),
      ).start();
    } else {
      // Slow, calm breathing pulse when idle (4-6 second cycle)
      Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, {
            toValue: 0.8,
            duration: 2500, // First half of 5 second cycle
            easing: Easing.inOut(Easing.cubic),
            useNativeDriver: false,
          }),
          Animated.timing(pulseAnim, {
            toValue: 0.4,
            duration: 2500, // Second half of 5 second cycle
            easing: Easing.inOut(Easing.cubic),
            useNativeDriver: false,
          }),
        ]),
      ).start();
    }

    return () => {
      // Cleanup animations
      shimmerAnim.stopAnimation();
      pulseAnim.stopAnimation();
    };
  }, [pressed, shimmerAnim, pulseAnim]);

  const handlePressIn = () => {
    setPressed(true);
    onPressIn && onPressIn();
  };

  const handlePressOut = () => {
    setPressed(false);
    onPressOut && onPressOut();
  };

  // Interpolate shimmer animation for gradient position and colors
  const shimmerPosition = shimmerAnim.interpolate({
    inputRange: [0, 0.25, 0.5, 0.75, 1],
    outputRange: ['0%', '50%', '100%', '150%', '200%'],
  });

  // Interpolate pulse animation for subtle glow - never too bright or harsh
  const glowOpacity = pulseAnim.interpolate({
    inputRange: [0, 0.5, 1],
    outputRange: [0.4, 0.6, 0.8], // Subtle range, never fully transparent or opaque
  });

  const glowSize = pulseAnim.interpolate({
    inputRange: [0, 0.5, 1],
    outputRange: [3, 5, 7], // Gentle size changes, never too dramatic
  });

  // Color interpolation for the center glow
  const glowColor = shimmerAnim.interpolate({
    inputRange: [0, 0.33, 0.66, 1],
    outputRange: [VEGAS_GOLD, PALE_BLUE, PALE_PINK, VEGAS_GOLD],
  });

  return (
    <TouchableWithoutFeedback
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}>
      <View style={styles.buttonContainer}>
        {/* Subtle glow effect with animated color */}
        <Animated.View
          style={[
            styles.glowEffect,
            {
              opacity: glowOpacity,
              shadowRadius: glowSize,
              shadowColor: glowColor,
              backgroundColor: glowColor,
            },
          ]}
        />

        {/* Main button with opal shimmer effect */}
        <Animated.View style={styles.buttonWrapper}>
          <LinearGradient
            colors={SHIMMER_COLORS}
            start={{x: 0, y: 0}}
            end={{x: 1, y: 1}}
            style={styles.shimmerGradient}
            locations={[0, 0.25, 0.5, 0.75, 1]}
            useAngle={true}
            angle={45}
            angleCenter={{x: 0.5, y: 0.5}}
          />
          {/* Subtle overlay gradients for iridescent effect */}
          <Animated.View
            style={[styles.overlayGradient, {opacity: shimmerAnim}]}>
            <LinearGradient
              colors={[
                'rgba(137, 207, 240, 0)',
                'rgba(137, 207, 240, 0.3)',
                'rgba(137, 207, 240, 0)',
              ]}
              start={{x: 0, y: 0}}
              end={{x: 1, y: 1}}
              style={styles.fullSize}
            />
          </Animated.View>
          <Animated.View style={[styles.overlayGradient, {opacity: pulseAnim}]}>
            <LinearGradient
              colors={[
                'rgba(255, 182, 193, 0)',
                'rgba(255, 182, 193, 0.25)',
                'rgba(255, 182, 193, 0)',
              ]}
              start={{x: 1, y: 0}}
              end={{x: 0, y: 1}}
              style={styles.fullSize}
            />
          </Animated.View>
          <View style={styles.iconContainer}>
            <Icon name="microphone-outline" size={28} color="#111" />
          </View>
        </Animated.View>
      </View>
    </TouchableWithoutFeedback>
  );
};

const styles = StyleSheet.create({
  buttonContainer: {
    width: 70,
    height: 70,
    justifyContent: 'center',
    alignItems: 'center',
  },
  buttonWrapper: {
    width: 60,
    height: 60,
    borderRadius: 30,
    overflow: 'hidden',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.15)',
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: {width: 0, height: 2},
    shadowOpacity: 0.2,
    shadowRadius: 3,
  },
  shimmerGradient: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    borderRadius: 30,
  },
  overlayGradient: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    borderRadius: 30,
  },
  fullSize: {
    width: '100%',
    height: '100%',
    borderRadius: 30,
  },
  iconContainer: {
    width: '100%',
    height: '100%',
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(174, 163, 109, 0.25)', // Semi-transparent Vegas Gold
  },
  glowEffect: {
    position: 'absolute',
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: VEGAS_GOLD,
    shadowColor: VEGAS_GOLD,
    shadowOffset: {width: 0, height: 0},
    shadowOpacity: 0.5,
    shadowRadius: 5,
    opacity: 0.5,
  },
});

export default VoiceAIMicButton;
