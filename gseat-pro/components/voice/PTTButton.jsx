/**
 * STARK PTT BUTTON - Enhanced Logic/Voice/Opal Integration
 * Push-to-talk button with role-based AI assistant access
 *
 * @author Stark (GSeat Pro Field Operations Expert)
 */

import React, {useRef, useState, useEffect} from 'react';
import {
  TouchableWithoutFeedback,
  StyleSheet,
  View,
  Animated,
  Easing,
  Text,
  Vibration,
} from 'react-native';
import LinearGradient from 'react-native-linear-gradient';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import RoleBasedAccessService from '../../services/auth/RoleBasedAccessService';
import OpalVoiceService from '../../services/voice/OpalVoiceService';
import AudioService from '../../services/voice/AudioService';
import logger from '../../utils/logger/LoggerService.js';

const PTTButton = ({
  onPressIn,
  onPressOut,
  onLongPress,
  onTap,
  aiMode = 'logic', // 'logic', 'voice', or 'opal'
  listening = false,
  processing = false,
  userRole = 'valet',
  style = {},
}) => {
  const [pressed, setPressed] = useState(false);
  const pulseAnim = useRef(new Animated.Value(0)).current;
  const pressScale = useRef(new Animated.Value(1)).current;
  const pressStartTime = useRef(null);

  // Create multiple ripple animations
  const ripple1 = useRef(new Animated.Value(0)).current;
  const ripple2 = useRef(new Animated.Value(0)).current;
  const ripple3 = useRef(new Animated.Value(0)).current;

  // Opal shimmer animation
  const shimmerRotation = useRef(new Animated.Value(0)).current;
  const shimmerOpacity = useRef(new Animated.Value(1)).current;

  // Determine if in opal mode
  const opalMode = aiMode === 'opal';

  // Set up animations based on state and mode
  useEffect(() => {
    // For opal mode, add press animation AND shimmer
    if (opalMode) {
      if (pressed || listening) {
        // Scale down slightly when pressed
        Animated.spring(pressScale, {
          toValue: 0.9,
          friction: 5,
          tension: 40,
          useNativeDriver: true,
        }).start();

        // Start continuous shimmer rotation
        shimmerRotation.setValue(0);
        Animated.loop(
          Animated.timing(shimmerRotation, {
            toValue: 1,
            duration: listening ? 2000 : 3000, // Faster when actively listening
            easing: Easing.linear,
            useNativeDriver: true,
          })
        ).start();

        // Pulse the opacity for "breathing" effect
        Animated.loop(
          Animated.sequence([
            Animated.timing(shimmerOpacity, {
              toValue: 0.7,
              duration: 800,
              easing: Easing.inOut(Easing.ease),
              useNativeDriver: true,
            }),
            Animated.timing(shimmerOpacity, {
              toValue: 1,
              duration: 800,
              easing: Easing.inOut(Easing.ease),
              useNativeDriver: true,
            }),
          ])
        ).start();

      } else {
        // Scale back to normal when released
        Animated.spring(pressScale, {
          toValue: 1,
          friction: 5,
          tension: 40,
          useNativeDriver: true,
        }).start();

        // Stop shimmer animations
        shimmerRotation.stopAnimation();
        shimmerRotation.setValue(0);
        shimmerOpacity.stopAnimation();
        shimmerOpacity.setValue(1);
      }
      return;
    }

    // Standard PTT animations
    if (pressed) {
      // Main button pulse
      Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, {
            toValue: 1,
            duration: 800,
            easing: Easing.inOut(Easing.ease),
            useNativeDriver: false,
          }),
          Animated.timing(pulseAnim, {
            toValue: 0.5,
            duration: 800,
            easing: Easing.inOut(Easing.ease),
            useNativeDriver: false,
          }),
        ]),
      ).start();

      // Ripple animations with staggered starts
      const startRipples = () => {
        // Reset values
        ripple1.setValue(0);
        ripple2.setValue(0);
        ripple3.setValue(0);

        // First ripple
        Animated.timing(ripple1, {
          toValue: 1,
          duration: 1500,
          easing: Easing.out(Easing.ease),
          useNativeDriver: false,
        }).start();

        // Second ripple with delay
        setTimeout(() => {
          Animated.timing(ripple2, {
            toValue: 1,
            duration: 1500,
            easing: Easing.out(Easing.ease),
            useNativeDriver: false,
          }).start();
        }, 400);

        // Third ripple with longer delay
        setTimeout(() => {
          Animated.timing(ripple3, {
            toValue: 1,
            duration: 1500,
            easing: Easing.out(Easing.ease),
            useNativeDriver: false,
          }).start(() => {
            // Restart the ripples when complete
            if (pressed) {
              startRipples();
            }
          });
        }, 800);
      };

      startRipples();
    } else {
      // Stop all animations when released
      pulseAnim.stopAnimation();
      pulseAnim.setValue(0);
      ripple1.stopAnimation();
      ripple1.setValue(0);
      ripple2.stopAnimation();
      ripple2.setValue(0);
      ripple3.stopAnimation();
      ripple3.setValue(0);
    }
  }, [pressed, listening, opalMode, pulseAnim, pressScale, ripple1, ripple2, ripple3, shimmerRotation, shimmerOpacity]);

  const handlePressIn = async () => {
    console.log('handlePressIn: ');
    pressStartTime.current = Date.now();
    setPressed(true);

    // Audio + Haptic feedback on PRESS (single distinctive pattern)
    // Vibration.vibrate(50); // Quick sharp buzz for press

    try {
      if (opalMode) {
        // Opal mode - AI voice assistance
        await AudioService.startRecording('voice-ai', true);
        onPressIn && onPressIn('opal');
      } else if (aiMode === 'voice') {
        // Voice mode - channel radio transmission
        const channelId = userRole === 'supervisor' ? 'supervisor-channel' : 'general-channel';
        console.log('channelId: ', channelId);
        await AudioService.startRecording(channelId, false);
        onPressIn && onPressIn('voice');
      } else {
        // Logic mode - text-based AI
        onPressIn && onPressIn('logic');
      }
    } catch (error) {
      logger.error('PTT Press In Error:', error);
      setPressed(false);
    }
  };

  const handlePressOut = async () => {
    console.log('handlePressOut: ');
    setPressed(false);

    // Audio + Haptic feedback on RELEASE (distinctive pattern)
    Vibration.vibrate([40, 20, 40]); // Double buzz for release

    try {
      const duration = Date.now() - (pressStartTime.current || Date.now());

      // Check if this was a quick tap (< 300ms) vs press-and-hold
      // Increased from 200ms to 300ms to align with AudioService minimum duration
      if (duration < 300 && !AudioService.getIsRecording()) {
        // Quick tap - trigger onTap if defined
        onTap && onTap();
        return;
      }

      // Press-and-hold - stop recording
      if (AudioService.getIsRecording()) {
        const transmission = await AudioService.stopRecording();
        onPressOut && onPressOut(transmission);
      } else {
        onPressOut && onPressOut();
      }
    } catch (error) {
      logger.error('PTT Press Out Error:', error);
      onPressOut && onPressOut();
    }
  };

  // Interpolate the pulse animation values
  const glowOpacity = pulseAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0.5, 0.9],
  });

  const glowSize = pulseAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0, 15],
  });

  // Remove the scale animation to keep the button stationary

  // Interpolate ripple animations - BIGGER & MORE ELECTRIFYING
  const rippleScale1 = ripple1.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 3.5], // Larger expansion
  });

  const rippleOpacity1 = ripple1.interpolate({
    inputRange: [0, 0.5, 1],
    outputRange: [0.9, 0.4, 0], // Brighter start
  });

  const rippleScale2 = ripple2.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 3.2],
  });

  const rippleOpacity2 = ripple2.interpolate({
    inputRange: [0, 0.5, 1],
    outputRange: [0.85, 0.35, 0],
  });

  const rippleScale3 = ripple3.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 3.0],
  });

  const rippleOpacity3 = ripple3.interpolate({
    inputRange: [0, 0.5, 1],
    outputRange: [0.8, 0.3, 0],
  });

  // Render different button based on mode
  const renderButton = () => {
    if (opalMode) {
      return renderOpalButton();
    } else {
      return renderStandardButton();
    }
  };

  // Render the standard PTT button
  const renderStandardButton = () => {
    // Calculate button size based on container style
    const containerWidth = style.width || 80;
    const containerHeight = style.height || 80;
    const buttonSize = Math.min(containerWidth, containerHeight) - 10; // Leave some padding
    const buttonRadius = buttonSize / 2;

    return (
      <View style={[styles.buttonContainer, style]}>
        {/* Ripple effects */}
        {pressed && (
          <>
            <Animated.View
              style={[
                styles.ripple,
                {
                  width: buttonSize,
                  height: buttonSize,
                  borderRadius: buttonRadius,
                  top: (containerHeight - buttonSize) / 2,
                  left: (containerWidth - buttonSize) / 2,
                  opacity: rippleOpacity1,
                  transform: [{scale: rippleScale1}],
                },
              ]}
            />
            <Animated.View
              style={[
                styles.ripple,
                {
                  width: buttonSize,
                  height: buttonSize,
                  borderRadius: buttonRadius,
                  top: (containerHeight - buttonSize) / 2,
                  left: (containerWidth - buttonSize) / 2,
                  opacity: rippleOpacity2,
                  transform: [{scale: rippleScale2}],
                },
              ]}
            />
            <Animated.View
              style={[
                styles.ripple,
                {
                  width: buttonSize,
                  height: buttonSize,
                  borderRadius: buttonRadius,
                  top: (containerHeight - buttonSize) / 2,
                  left: (containerWidth - buttonSize) / 2,
                  opacity: rippleOpacity3,
                  transform: [{scale: rippleScale3}],
                },
              ]}
            />
          </>
        )}

        {/* Main button glow */}
        {pressed && (
          <Animated.View
            style={[
              styles.glowEffect,
              {
                width: buttonSize,
                height: buttonSize,
                borderRadius: buttonRadius,
                top: (containerHeight - buttonSize) / 2,
                left: (containerWidth - buttonSize) / 2,
                opacity: glowOpacity,
                shadowRadius: glowSize,
              },
            ]}
          />
        )}

        {/* Main button */}
        <Animated.View
          style={[
            styles.button,
            {
              width: buttonSize,
              height: buttonSize,
              borderRadius: buttonRadius,
              top: (containerHeight - buttonSize) / 2,
              left: (containerWidth - buttonSize) / 2,
            },
            pressed && {backgroundColor: '#AEA36D'},
          ]}>
          <Icon
            name="microphone"
            size={buttonSize * 0.4}
            color={pressed ? '#000' : '#AEA36D'}
          />
        </Animated.View>
      </View>
    );
  };

  // Render the opal mode button for Voice AI
  const renderOpalButton = () => {
    // Define colors for the opal shimmer effect
    const VEGAS_GOLD = '#AEA36D';
    const PALE_BLUE = '#89CFF0';
    const PALE_PINK = '#FFB6C1';

    // Colors for the opal shimmer gradient
    const shimmerColors = [
      'rgba(174, 163, 109, 0.85)', // Vegas Gold base
      'rgba(137, 207, 240, 0.3)', // Pale Blue overlay
      'rgba(255, 182, 193, 0.25)', // Pale Pink overlay
      'rgba(255, 255, 255, 0.2)', // Soft White flashes
      'rgba(174, 163, 109, 0.9)', // Vegas Gold base
    ];

    // Interpolate rotation for shimmer (0deg to 360deg)
    const rotateInterpolate = shimmerRotation.interpolate({
      inputRange: [0, 1],
      outputRange: ['0deg', '360deg'],
    });

    return (
      <View style={styles.opalButtonContainer}>
        {/* Opal shimmer effect */}
        <Animated.View
          style={[
            styles.opalButton,
            {
              transform: [{scale: pressScale}],
              opacity: shimmerOpacity,
            }
          ]}>
          <Animated.View
            style={[
              styles.opalGradient,
              {
                transform: [{rotate: rotateInterpolate}],
              }
            ]}>
            <LinearGradient
              colors={shimmerColors}
              start={{x: 0, y: 0}}
              end={{x: 1, y: 1}}
              style={styles.opalGradient}
              locations={[0, 0.25, 0.5, 0.75, 1]}
            />
          </Animated.View>
          <View style={styles.opalIconContainer}>
            <Icon name="microphone-outline" size={28} color="#111" />
          </View>
        </Animated.View>
      </View>
    );
  };

  return (
    <TouchableWithoutFeedback
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}>
      {renderButton()}
    </TouchableWithoutFeedback>
  );
};

const styles = StyleSheet.create({
  buttonContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    width: 80,
    height: 80,
  },
  button: {
    position: 'absolute',
    backgroundColor: '#333', // Dark gray background
    borderColor: '#AEA36D', // Vegas Gold border
    borderWidth: 2,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: {width: 0, height: 2},
    shadowOpacity: 0.3,
    shadowRadius: 3,
    elevation: 5,
    zIndex: 10,
  },
  glowEffect: {
    position: 'absolute',
    backgroundColor: '#AEA36D', // Vegas Gold
    shadowColor: '#AEA36D',
    shadowOffset: {width: 0, height: 0},
    shadowOpacity: 1,
    shadowRadius: 10,
    elevation: 10,
    zIndex: 5,
  },
  ripple: {
    position: 'absolute',
    borderWidth: 3,
    borderColor: '#AEA36D', // Vegas Gold
    backgroundColor: 'rgba(174, 163, 109, 0.1)', // Subtle fill
    shadowColor: '#AEA36D',
    shadowOffset: {width: 0, height: 0},
    shadowOpacity: 0.8,
    shadowRadius: 15,
    elevation: 8,
    zIndex: 1,
  },
  // Opal mode styles
  opalButtonContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    width: 70,
    height: 70,
  },
  opalButton: {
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
  opalGradient: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    borderRadius: 30,
  },
  opalIconContainer: {
    width: '100%',
    height: '100%',
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(174, 163, 109, 0.25)', // Semi-transparent Vegas Gold
  },
});

export default PTTButton;
