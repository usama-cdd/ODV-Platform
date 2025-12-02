import React from 'react';
import {View, Text, TouchableOpacity, StyleSheet} from 'react-native';
import LinearGradient from 'react-native-linear-gradient';
import {Ionicons} from '../../utils/VectorIcons';
import {COLORS} from '../../constants/colors';

const LessonCard = ({lesson, onPress, style}) => {
  if (!lesson) {
    return null;
  }

  return (
    <TouchableOpacity
      style={[styles.container, style]}
      onPress={onPress}
      activeOpacity={0.8}>
      <LinearGradient
        colors={['rgba(174, 163, 109, 0.1)', 'rgba(174, 163, 109, 0.05)']}
        style={styles.gradient}>
        <View style={styles.content}>
          <View style={styles.header}>
            <Text style={styles.title}>
              {lesson.title || 'Lesson Title'}
            </Text>
            {lesson.xpReward && (
              <View style={styles.xpBadge}>
                <Ionicons name="star" size={12} color={COLORS.vegasGold} />
                <Text style={styles.xpText}>{lesson.xpReward} XP</Text>
              </View>
            )}
          </View>
          <Text style={styles.description}>
            {lesson.description || 'Lesson description...'}
          </Text>
          {lesson.duration && (
            <View style={styles.footer}>
              <Ionicons name="time-outline" size={14} color={COLORS.textSecondary} />
              <Text style={styles.duration}>{lesson.duration}</Text>
            </View>
          )}
        </View>
      </LinearGradient>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  container: {
    borderRadius: 12,
    marginBottom: 12,
    elevation: 3,
    shadowColor: '#000',
    shadowOffset: {width: 0, height: 2},
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  gradient: {
    borderRadius: 12,
    padding: 16,
    backgroundColor: COLORS.cardBackground,
  },
  content: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 8,
  },
  title: {
    fontSize: 16,
    fontWeight: 'bold',
    color: COLORS.vegasGold,
    flex: 1,
    marginRight: 8,
  },
  xpBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(174, 163, 109, 0.2)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  xpText: {
    color: COLORS.vegasGold,
    fontSize: 10,
    fontWeight: '600',
    marginLeft: 2,
  },
  description: {
    fontSize: 14,
    color: COLORS.textSecondary,
    lineHeight: 20,
    marginBottom: 8,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  duration: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginLeft: 4,
  },
});

export default LessonCard;
