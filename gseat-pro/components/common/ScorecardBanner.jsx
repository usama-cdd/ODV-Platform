// 📂 Save this file into: /valet-pro/components/common/ScorecardBanner.jsx

import React from 'react';
import {View, Text, StyleSheet} from 'react-native';
import {COLORS} from '../../constants/colors';
import LevelProgressBar from './LevelProgressBar';

/**
 * ScorecardBanner
 * Shows valet level, XP progress, and badge preview
 * @param {Object} props
 * @param {Object} props.valetProfile - Valet profile object with xp, level, badges
 */
const ScorecardBanner = ({valetProfile}) => {
  const {experience = 0, level = 1, badges = []} = valetProfile || {};

  // Example progress calculation (replace with real formula later)
  const currentXp = experience;
  const nextLevelXp = (level + 1) * 1000;
  const progress = Math.min((currentXp / nextLevelXp) * 100, 100);

  return (
    <View style={styles.container}>
      <View style={styles.topRow}>
        <Text style={styles.levelText}>LVL {level}</Text>
        <LevelProgressBar
          progress={progress}
          level={level}
          currentXp={currentXp}
          nextLevelXp={nextLevelXp}
          compact={true}
        />
        <Text style={styles.xpText}>{currentXp} XP</Text>
      </View>
      <View style={styles.badgesRow}>
        {badges.slice(0, 4).map((badge, index) => (
          <View key={index} style={styles.badgeDot} />
        ))}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: COLORS.cardBackground,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.1)',
    paddingVertical: 10,
    paddingHorizontal: 16,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  levelText: {
    color: COLORS.vegasGold,
    fontWeight: 'bold',
    fontSize: 14,
  },
  xpText: {
    color: COLORS.textSecondary,
    fontSize: 12,
  },
  badgesRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    marginTop: 8,
  },
  badgeDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: COLORS.vegasGold,
    marginLeft: 6,
  },
});

export default ScorecardBanner;
