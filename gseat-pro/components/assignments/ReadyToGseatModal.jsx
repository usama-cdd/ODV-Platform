// 📂 components/assignments/ReadyToGseatModal.jsx
// Branded confirmation modal for starting GSeat mode after field assignment creation

import React, { useEffect, useRef } from 'react';
import {
  View,
  Text,
  Modal,
  TouchableOpacity,
  StyleSheet,
  Animated,
  Dimensions,
} from 'react-native';
import { Ionicons } from '../../utils/VectorIcons';
import { COLORS } from '../../constants/colors';

const { width } = Dimensions.get('window');

const ReadyToGseatModal = ({ visible, onStartGseat, onViewDashboard, locationName }) => {
  const scaleAnim = useRef(new Animated.Value(0)).current;
  const pulseAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (visible) {
      // Scale in animation
      Animated.spring(scaleAnim, {
        toValue: 1,
        tension: 50,
        friction: 7,
        useNativeDriver: true,
      }).start();

      // Pulse animation for the icon
      Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, {
            toValue: 1.2,
            duration: 1000,
            useNativeDriver: true,
          }),
          Animated.timing(pulseAnim, {
            toValue: 1,
            duration: 1000,
            useNativeDriver: true,
          }),
        ])
      ).start();
    } else {
      scaleAnim.setValue(0);
      pulseAnim.setValue(1);
    }
  }, [visible]);

  return (
    <Modal
      transparent
      visible={visible}
      animationType="fade"
      statusBarTranslucent
    >
      <View style={styles.overlay}>
        <Animated.View
          style={[
            styles.modalContainer,
            {
              transform: [{ scale: scaleAnim }],
            },
          ]}
        >
          {/* Header with animated icon */}
          <View style={styles.header}>
            <Animated.View
              style={[
                styles.iconCircle,
                {
                  transform: [{ scale: pulseAnim }],
                },
              ]}
            >
              <Ionicons name="car-sport" size={48} color="#1a1a1a" />
            </Animated.View>

            <Text style={styles.title}>Ready to GSEAT?</Text>
            <Text style={styles.subtitle}>
              You're checked in at
            </Text>
            <Text style={styles.locationName}>{locationName}</Text>
          </View>

          {/* Badge strip */}
          <View style={styles.badgeStrip}>
            <View style={styles.badge}>
              <Ionicons name="checkmark-circle" size={16} color="#10b981" />
              <Text style={styles.badgeText}>Checked In</Text>
            </View>
            <View style={styles.badge}>
              <Ionicons name="flash" size={16} color={COLORS.vegasGold} />
              <Text style={styles.badgeText}>Ready to Roll</Text>
            </View>
          </View>

          {/* Action buttons */}
          <View style={styles.buttonsContainer}>
            {/* Primary action - Start GSeat Mode */}
            <TouchableOpacity
              style={styles.primaryButton}
              onPress={onStartGseat}
              activeOpacity={0.8}
            >
              <View style={styles.buttonContent}>
                <Ionicons name="rocket" size={24} color="#1a1a1a" />
                <Text style={styles.primaryButtonText}>Start GSeat Mode</Text>
                <Ionicons name="arrow-forward" size={20} color="#1a1a1a" />
              </View>
            </TouchableOpacity>

            {/* Secondary action - View Dashboard */}
            <TouchableOpacity
              style={styles.secondaryButton}
              onPress={onViewDashboard}
              activeOpacity={0.7}
            >
              <Ionicons name="grid" size={18} color="#9ca3af" />
              <Text style={styles.secondaryButtonText}>View Dashboard</Text>
            </TouchableOpacity>
          </View>

          {/* Bottom accent bar */}
          <View style={styles.accentBar} />
        </Animated.View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.75)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalContainer: {
    backgroundColor: '#1a1a1a',
    borderRadius: 24,
    width: Math.min(width - 40, 400),
    overflow: 'hidden',
    borderWidth: 2,
    borderColor: COLORS.vegasGold,
  },
  header: {
    alignItems: 'center',
    paddingTop: 32,
    paddingBottom: 24,
    paddingHorizontal: 24,
    backgroundColor: '#1a1a1a',
  },
  iconCircle: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: COLORS.vegasGold,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 20,
    shadowColor: COLORS.vegasGold,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.5,
    shadowRadius: 12,
    elevation: 8,
  },
  title: {
    fontSize: 32,
    fontWeight: 'bold',
    color: COLORS.vegasGold,
    marginBottom: 8,
    letterSpacing: 1,
    textTransform: 'uppercase',
  },
  subtitle: {
    fontSize: 16,
    color: '#9ca3af',
    marginBottom: 4,
  },
  locationName: {
    fontSize: 20,
    fontWeight: '600',
    color: '#ffffff',
    textAlign: 'center',
    marginTop: 4,
  },
  badgeStrip: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 12,
    paddingHorizontal: 24,
    paddingVertical: 16,
    backgroundColor: '#0f0f0f',
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: '#2a2a2a',
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#1a1a1a',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#2a2a2a',
  },
  badgeText: {
    fontSize: 13,
    color: '#d1d5db',
    fontWeight: '600',
  },
  buttonsContainer: {
    padding: 24,
    gap: 12,
  },
  primaryButton: {
    backgroundColor: COLORS.vegasGold,
    borderRadius: 16,
    paddingVertical: 18,
    paddingHorizontal: 24,
    shadowColor: COLORS.vegasGold,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4,
    shadowRadius: 8,
    elevation: 6,
  },
  buttonContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  primaryButtonText: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#1a1a1a',
    letterSpacing: 0.5,
  },
  secondaryButton: {
    backgroundColor: 'transparent',
    borderRadius: 16,
    paddingVertical: 16,
    paddingHorizontal: 24,
    borderWidth: 1.5,
    borderColor: '#2a2a2a',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  secondaryButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#9ca3af',
  },
  accentBar: {
    height: 4,
    backgroundColor: COLORS.vegasGold,
  },
});

export default ReadyToGseatModal;
