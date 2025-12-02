import React from 'react';
import {View, Text, StyleSheet} from 'react-native';

const LevelProgressBar = ({progress, level, currentXp, nextLevelXp}) => {
  const displayProgress = level >= 100 ? 100 : progress;
  const formatXp = xp => xp.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');

  return (
    <View style={styles.container}>
      <Text style={styles.levelText}>Level {level}</Text>
      <View style={styles.progressBarContainer}>
        <View style={[styles.progressBar, {width: `${displayProgress}%`}]} />
      </View>
      <Text style={styles.xpText}>
        {formatXp(currentXp)} / {formatXp(nextLevelXp)} XP
      </Text>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    marginVertical: 10,
  },
  levelText: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#DAA520', // Vegas Gold
  },
  progressBarContainer: {
    width: '100%',
    height: 10,
    backgroundColor: '#ccc',
    borderRadius: 5,
    overflow: 'hidden',
    marginVertical: 5,
  },
  progressBar: {
    height: '100%',
    backgroundColor: '#DAA520', // Vegas Gold
  },
  xpText: {
    fontSize: 14,
    color: '#FFFFFF',
  },
});

export default LevelProgressBar;
