// 📂 Save this file into: /valet-pro/components/common/LevelProgressBar.jsx

import React from 'react';
import {View, Text, StyleSheet} from 'react-native';
import {COLORS} from '../../constants/colors';
import {Ionicons} from '../../utils/VectorIcons';

/**
 * LevelProgressBar
 * Displays a progress bar for XP level progression
 * @param {Object} props
 * @param {number} props.currentXp - Current XP amount
 * @param {number} props.currentLevel - Current level
 * @param {boolean} props.showDetails - Whether to show detailed XP information
 * @param {string} props.style - Additional styles for the container
 */
const LevelProgressBar = ({
  currentXp = 0,
  currentLevel = 1,
  showDetails = true,
  style,
}) => {
  // Calculate progress to next level
  const xpForNextLevel = currentLevel * 100;
  const xpInCurrentLevel = currentXp - (currentLevel - 1) * 100;
  const progressPercentage = Math.min((xpInCurrentLevel / 100) * 100, 100);

  return (
    <View style={[styles.container, style]}>
      {showDetails && (
        <View style={styles.levelHeader}>
          <View style={styles.levelBadge}>
            <Ionicons name="star" size={16} color={COLORS.darkBg} />
            <Text style={styles.levelText}>Level {currentLevel}</Text>
          </View>
          <Text style={styles.xpText}>{currentXp} XP</Text>
        </View>
      )}

      <View style={styles.progressBarContainer}>
        <View style={[styles.progressBar, {width: `${progressPercentage}%`}]} />
      </View>

      {showDetails && (
        <View style={styles.progressDetails}>
          <Text style={styles.progressText}>
            {xpInCurrentLevel} / 100 XP to Level {currentLevel + 1}
          </Text>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginVertical: 8,
  },
  levelHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  levelBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.vegasGold,
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderRadius: 12,
  },
  levelText: {
    color: COLORS.darkBg,
    fontWeight: 'bold',
    marginLeft: 4,
    fontSize: 12,
  },
  xpText: {
    color: COLORS.textPrimary,
    fontSize: 14,
  },
  progressBarContainer: {
    height: 8,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    borderRadius: 4,
    overflow: 'hidden',
  },
  progressBar: {
    height: '100%',
    backgroundColor: COLORS.vegasGold,
    borderRadius: 4,
  },
  progressDetails: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    marginTop: 4,
  },
  progressText: {
    color: COLORS.textSecondary,
    fontSize: 12,
  },
});

export default LevelProgressBar;
