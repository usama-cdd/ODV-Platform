// 📂 Save this file into: /valet-pro/components/common/BadgeItem.jsx

import React from 'react';
import {View, Text, StyleSheet, TouchableOpacity} from 'react-native';
import {FontAwesome5} from '../../utils/VectorIcons';
import {COLORS} from '../../constants/colors';

/**
 * BadgeItem
 * Displays a badge with icon, name, and count
 * @param {Object} props
 * @param {Object} props.badge - Badge object with name, icon, and count
 * @param {Function} props.onPress - Optional callback when badge is pressed
 */
const BadgeItem = ({badge, onPress}) => {
  const handlePress = () => {
    if (onPress) {
      onPress(badge);
    }
  };

  return (
    <TouchableOpacity
      style={styles.container}
      onPress={handlePress}
      disabled={!onPress}>
      <View style={styles.iconContainer}>
        <FontAwesome5
          name={badge.icon || 'medal'}
          size={32}
          color={COLORS.vegasGold}
        />
      </View>
      <Text style={styles.name}>{badge.name}</Text>
      {badge.count > 1 && (
        <View style={styles.countBadge}>
          <Text style={styles.countText}>x{badge.count}</Text>
        </View>
      )}
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: COLORS.cardBackground,
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
    width: '48%',
    shadowColor: '#000',
    shadowOffset: {width: 0, height: 2},
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },
  iconContainer: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: 'rgba(174, 163, 109, 0.15)',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
  },
  name: {
    fontSize: 14,
    fontWeight: 'bold',
    color: COLORS.textPrimary,
    textAlign: 'center',
  },
  countBadge: {
    position: 'absolute',
    top: 8,
    right: 8,
    backgroundColor: COLORS.vegasGold,
    borderRadius: 10,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  countText: {
    color: COLORS.darkBg,
    fontSize: 10,
    fontWeight: 'bold',
  },
});

export default BadgeItem;
