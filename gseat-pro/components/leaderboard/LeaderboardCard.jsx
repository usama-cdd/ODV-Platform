// Migrated from Firebase to pure Supabase
// components/leaderboard/LeaderboardCard.jsx
// Compact leaderboard card component for dashboard integration

import React, {useState, useEffect} from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  ScrollView,
  Image,
} from 'react-native';
import {Ionicons} from '../../utils/VectorIcons';
import {COLORS} from '../../constants/colors';
import RatingService from '../../services/RatingService';
import supabaseService from '../../services/supabase/SupabaseService';
import logger from '../../utils/logger/LoggerService.js';

const LeaderboardCard = ({
  onPress,
  limit = 5,
  category = 'overall',
  showHeader = true,
  showViewAll = true,
}) => {
  const [loading, setLoading] = useState(true);
  const [topPerformers, setTopPerformers] = useState([]);

  useEffect(() => {
    loadTopPerformers();
  }, [category, limit]);

  const loadTopPerformers = async () => {
    try {
      setLoading(true);

      let orderByField = 'powerScore';

      // Sort based on category
      switch (category) {
        case 'overall':
          orderByField = 'powerScore';
          break;
        case 'ratings':
          orderByField = 'ratings.overall';
          break;
        case 'badges':
          orderByField = 'badges';
          break;
        case 'growth':
          orderByField = 'powerScoreComponents.growth';
          break;
        default:
          orderByField = 'powerScore';
      }

      const performers = await supabaseService.getMany(
        'valets',
        {},
        {
          orderBy: {field: orderByField, direction: 'desc'},
          limit: limit
        }
      );

      setTopPerformers(performers);
    } catch (error) {
      logger.error('Error loading top performers:', error);
    } finally {
      setLoading(false);
    }
  };

  const getRankIcon = rank => {
    switch (rank) {
      case 1:
        return '🥇';
      case 2:
        return '🥈';
      case 3:
        return '🥉';
      default:
        return `#${rank}`;
    }
  };

  const getRankColor = rank => {
    switch (rank) {
      case 1:
        return '#FFD700';
      case 2:
        return '#C0C0C0';
      case 3:
        return '#CD7F32';
      default:
        return COLORS.textSecondary;
    }
  };

  const getCategoryValue = valet => {
    switch (category) {
      case 'overall':
        return valet.powerScore || 0;
      case 'ratings':
        return valet.ratings?.overall?.toFixed(1) || '0.0';
      case 'badges':
        return valet.badges?.length || 0;
      case 'growth':
        return `${valet.powerScoreComponents?.growth || 0}%`;
      default:
        return valet.powerScore || 0;
    }
  };

  const getCategoryLabel = () => {
    switch (category) {
      case 'overall':
        return 'PowerScore';
      case 'ratings':
        return 'Rating';
      case 'badges':
        return 'Badges';
      case 'growth':
        return 'Growth';
      default:
        return 'Score';
    }
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="small" color={COLORS.vegasGold} />
        <Text style={styles.loadingText}>Loading...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {showHeader && (
        <View style={styles.header}>
          <View style={styles.headerLeft}>
            <Ionicons name="trophy" size={18} color={COLORS.vegasGold} />
            <Text style={styles.headerTitle}>Leaderboard</Text>
          </View>
          {showViewAll && (
            <TouchableOpacity onPress={onPress} style={styles.viewAllButton}>
              <Text style={styles.viewAllText}>View All</Text>
              <Ionicons
                name="chevron-forward"
                size={14}
                color={COLORS.textSecondary}
              />
            </TouchableOpacity>
          )}
        </View>
      )}

      <View style={styles.leaderboardList}>
        {topPerformers.map((valet, index) => (
          <TouchableOpacity
            key={valet.id}
            style={styles.leaderboardItem}
            onPress={() => onPress?.(valet)}>
            <View style={styles.rankContainer}>
              <Text style={[styles.rankText, {color: getRankColor(index + 1)}]}>
                {getRankIcon(index + 1)}
              </Text>
            </View>

            <View style={styles.valetAvatar}>
              {valet.profileImage ? (
                <Image
                  source={{uri: valet.profileImage}}
                  style={styles.avatarImage}
                />
              ) : (
                <View style={styles.avatarPlaceholder}>
                  <Ionicons name="person" size={12} color={COLORS.vegasGold} />
                </View>
              )}
            </View>

            <View style={styles.valetInfo}>
              <Text style={styles.valetName} numberOfLines={1}>
                {valet.name || 'Unknown'}
              </Text>
              <Text style={styles.valetStats}>
                {valet.badges?.length || 0} badges
              </Text>
            </View>

            <View style={styles.scoreContainer}>
              <Text style={styles.scoreValue}>{getCategoryValue(valet)}</Text>
              <Text style={styles.scoreLabel}>{getCategoryLabel()}</Text>
            </View>
          </TouchableOpacity>
        ))}
      </View>

      {topPerformers.length === 0 && (
        <View style={styles.emptyContainer}>
          <Ionicons
            name="trophy-outline"
            size={32}
            color={COLORS.textSecondary}
          />
          <Text style={styles.emptyText}>No rankings available</Text>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: COLORS.cardBackground,
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
  },
  loadingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 20,
  },
  loadingText: {
    fontSize: 14,
    color: COLORS.textSecondary,
    marginLeft: 8,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.textPrimary,
    marginLeft: 8,
  },
  viewAllButton: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  viewAllText: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginRight: 4,
  },
  leaderboardList: {
    gap: 12,
  },
  leaderboardItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(174, 163, 109, 0.1)',
    borderRadius: 8,
    padding: 12,
  },
  rankContainer: {
    width: 24,
    alignItems: 'center',
  },
  rankText: {
    fontSize: 12,
    fontWeight: '700',
  },
  valetAvatar: {
    marginLeft: 8,
  },
  avatarImage: {
    width: 24,
    height: 24,
    borderRadius: 12,
  },
  avatarPlaceholder: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: 'rgba(174, 163, 109, 0.2)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  valetInfo: {
    flex: 1,
    marginLeft: 8,
  },
  valetName: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  valetStats: {
    fontSize: 10,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  scoreContainer: {
    alignItems: 'center',
  },
  scoreValue: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.vegasGold,
  },
  scoreLabel: {
    fontSize: 8,
    color: COLORS.textSecondary,
  },
  emptyContainer: {
    alignItems: 'center',
    paddingVertical: 20,
  },
  emptyText: {
    fontSize: 14,
    color: COLORS.textSecondary,
    marginTop: 8,
  },
});

export default LeaderboardCard;
