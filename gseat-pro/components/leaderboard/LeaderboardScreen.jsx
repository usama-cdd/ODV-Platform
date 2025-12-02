// Migrated from Firebase to pure Supabase
// components/leaderboard/LeaderboardScreen.jsx
// Comprehensive leaderboard system with PowerScore rankings and gamification

import React, {useState, useEffect} from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  RefreshControl,
  Image,
  Dimensions,
} from 'react-native';
import {Ionicons} from '../../utils/VectorIcons';
import {COLORS} from '../../constants/colors';
import {
  getRatingColor,
  getRatingLabel,
  convertScoreToStars,
} from '../../models/ratingSystem';
import RatingService from '../../services/RatingService';
import ValetRatingProfile from '../ratings/ValetRatingProfile';
import supabaseService from '../../services/supabase/SupabaseService';
import { supabase } from '../../utils/supabase';
import logger from '../../utils/logger/LoggerService.js';

const {width: screenWidth} = Dimensions.get('window');

const LeaderboardScreen = ({navigation}) => {
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState('overall');
  const [timeRange, setTimeRange] = useState('all');
  const [leaderboardData, setLeaderboardData] = useState([]);
  const [currentUserRank, setCurrentUserRank] = useState(null);
  const [selectedValet, setSelectedValet] = useState(null);
  const [currentUser, setCurrentUser] = useState(null);
  const [stats, setStats] = useState({
    totalValets: 0,
    averagePowerScore: 0,
    topPerformer: null,
    risingStar: null,
  });

  const categories = [
    {id: 'overall', name: 'Overall', icon: 'trophy'},
    {id: 'ratings', name: 'Ratings', icon: 'star'},
    {id: 'badges', name: 'Badges', icon: 'medal'},
    {id: 'growth', name: 'Growth', icon: 'trending-up'},
    {id: 'consistency', name: 'Consistency', icon: 'checkmark-circle'},
  ];

  const timeRanges = [
    {id: 'all', name: 'All Time'},
    {id: '30d', name: '30 Days'},
    {id: '7d', name: '7 Days'},
    {id: 'today', name: 'Today'},
  ];

  useEffect(() => {
    const loadUser = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      setCurrentUser(user);
      loadLeaderboard();
    };
    loadUser();
  }, [selectedCategory, timeRange]);

  const loadLeaderboard = async () => {
    try {
      setLoading(true);

      // Get top performers based on selected category
      const topValets = await getTopPerformers();
      setLeaderboardData(topValets);

      // Get current user's rank
      if (currentUser) {
        const userRank = await getCurrentUserRank();
        setCurrentUserRank(userRank);
      }

      // Get overall stats
      const overallStats = await getOverallStats();
      setStats(overallStats);
    } catch (error) {
      logger.error('Error loading leaderboard:', error);
      Alert.alert('Error', 'Failed to load leaderboard data');
    } finally {
      setLoading(false);
    }
  };

  const getTopPerformers = async () => {
    try {
      let orderByField = 'powerScore';

      // Filter based on category
      switch (selectedCategory) {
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
        case 'consistency':
          orderByField = 'powerScoreComponents.consistency';
          break;
      }

      // Apply time range filter if needed
      const filters = {};
      if (timeRange !== 'all') {
        const now = new Date();
        let startDate = new Date();

        switch (timeRange) {
          case '7d':
            startDate.setDate(now.getDate() - 7);
            break;
          case '30d':
            startDate.setDate(now.getDate() - 30);
            break;
          case 'today':
            startDate.setHours(0, 0, 0, 0);
            break;
        }

        filters.powerScoreLastUpdated = {$gte: startDate.toISOString()};
      }

      const valets = await supabaseService.getMany(
        'valets',
        filters,
        {
          orderBy: {field: orderByField, direction: 'desc'},
          limit: 50
        }
      );

      return valets;
    } catch (error) {
      logger.error('Error getting top performers:', error);
      return [];
    }
  };

  const getCurrentUserRank = async () => {
    try {
      if (!currentUser) {
        return null;
      }

      // Get current user's valet data
      const userData = await supabaseService.getById('valets', currentUser.id);

      if (!userData) {
        return null;
      }

      // Count how many valets have higher PowerScore
      const higherScoreValets = await supabaseService.getMany('valets', {
        powerScore: {$gt: userData.powerScore || 0}
      });

      return {
        rank: higherScoreValets.length + 1,
        powerScore: userData.powerScore || 0,
        name: userData.name || 'You',
        ...userData,
      };
    } catch (error) {
      logger.error('Error getting user rank:', error);
      return null;
    }
  };

  const getOverallStats = async () => {
    try {
      const valets = await supabaseService.getMany('valets', {
        powerScore: {$gt: 0}
      });

      const totalValets = valets.length;
      const averagePowerScore =
        valets.reduce((sum, v) => sum + (v.powerScore || 0), 0) / totalValets;

      // Find top performer
      const topPerformer = valets.reduce((top, current) =>
        (current.powerScore || 0) > (top.powerScore || 0) ? current : top,
      );

      // Find rising star (highest growth)
      const risingStarData = valets.reduce((rising, current) => {
        const currentGrowth = current.powerScoreComponents?.growth || 0;
        const risingGrowth = rising.powerScoreComponents?.growth || 0;
        return currentGrowth > risingGrowth ? current : rising;
      });

      return {
        totalValets,
        averagePowerScore: Math.round(averagePowerScore),
        topPerformer,
        risingStar: risingStarData,
      };
    } catch (error) {
      logger.error('Error getting overall stats:', error);
      return {
        totalValets: 0,
        averagePowerScore: 0,
        topPerformer: null,
        risingStar: null,
      };
    }
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    await loadLeaderboard();
    setRefreshing(false);
  };

  const handleValetPress = valet => {
    setSelectedValet(valet);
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

  const renderHeader = () => (
    <View style={styles.header}>
      <View style={styles.headerTitle}>
        <Ionicons name="trophy" size={24} color={COLORS.vegasGold} />
        <Text style={styles.headerText}>Leaderboard</Text>
      </View>

      <View style={styles.statsContainer}>
        <View style={styles.statItem}>
          <Text style={styles.statValue}>{stats.totalValets}</Text>
          <Text style={styles.statLabel}>Total Valets</Text>
        </View>
        <View style={styles.statItem}>
          <Text style={styles.statValue}>{stats.averagePowerScore}</Text>
          <Text style={styles.statLabel}>Avg Score</Text>
        </View>
      </View>
    </View>
  );

  const renderFilters = () => (
    <View style={styles.filtersContainer}>
      {/* Category Filter */}
      <Text style={styles.filterTitle}>Category</Text>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.filterRow}>
        {categories.map(category => (
          <TouchableOpacity
            key={category.id}
            style={[
              styles.filterButton,
              selectedCategory === category.id && styles.activeFilterButton,
            ]}
            onPress={() => setSelectedCategory(category.id)}>
            <Ionicons
              name={category.icon}
              size={16}
              color={
                selectedCategory === category.id
                  ? COLORS.darkBg
                  : COLORS.textSecondary
              }
            />
            <Text
              style={[
                styles.filterButtonText,
                selectedCategory === category.id &&
                  styles.activeFilterButtonText,
              ]}>
              {category.name}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {/* Time Range Filter */}
      <Text style={styles.filterTitle}>Time Range</Text>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.filterRow}>
        {timeRanges.map(range => (
          <TouchableOpacity
            key={range.id}
            style={[
              styles.timeRangeButton,
              timeRange === range.id && styles.activeTimeRangeButton,
            ]}
            onPress={() => setTimeRange(range.id)}>
            <Text
              style={[
                styles.timeRangeButtonText,
                timeRange === range.id && styles.activeTimeRangeButtonText,
              ]}>
              {range.name}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>
    </View>
  );

  const renderTopPerformers = () => {
    if (leaderboardData.length === 0) {
      return null;
    }

    const topThree = leaderboardData.slice(0, 3);

    return (
      <View style={styles.topPerformersContainer}>
        <Text style={styles.sectionTitle}>Top Performers</Text>

        <View style={styles.podiumContainer}>
          {topThree.map((valet, index) => (
            <TouchableOpacity
              key={valet.id}
              style={[styles.podiumItem, {height: 120 - index * 20}]}
              onPress={() => handleValetPress(valet)}>
              <View style={styles.podiumRank}>
                <Text
                  style={[
                    styles.podiumRankText,
                    {color: getRankColor(index + 1)},
                  ]}>
                  {getRankIcon(index + 1)}
                </Text>
              </View>

              <View style={styles.podiumAvatar}>
                {valet.profileImage ? (
                  <Image
                    source={{uri: valet.profileImage}}
                    style={styles.avatarImage}
                  />
                ) : (
                  <View style={styles.avatarPlaceholder}>
                    <Ionicons
                      name="person"
                      size={20}
                      color={COLORS.vegasGold}
                    />
                  </View>
                )}
              </View>

              <Text style={styles.podiumName} numberOfLines={1}>
                {valet.name || 'Unknown'}
              </Text>
              <Text style={styles.podiumScore}>{valet.powerScore || 0}</Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>
    );
  };

  const renderCurrentUserRank = () => {
    if (!currentUserRank) {
      return null;
    }

    return (
      <View style={styles.currentUserContainer}>
        <Text style={styles.sectionTitle}>Your Rank</Text>

        <View style={styles.currentUserCard}>
          <View style={styles.currentUserRank}>
            <Text style={styles.currentUserRankText}>
              #{currentUserRank.rank}
            </Text>
          </View>

          <View style={styles.currentUserInfo}>
            <Text style={styles.currentUserName}>{currentUserRank.name}</Text>
            <Text style={styles.currentUserScore}>
              PowerScore: {currentUserRank.powerScore}
            </Text>
          </View>

          <TouchableOpacity
            style={styles.viewProfileButton}
            onPress={() => handleValetPress(currentUserRank)}>
            <Ionicons name="person" size={16} color={COLORS.darkBg} />
            <Text style={styles.viewProfileButtonText}>View</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  };

  const renderLeaderboardList = () => (
    <View style={styles.leaderboardContainer}>
      <Text style={styles.sectionTitle}>Full Rankings</Text>

      <View style={styles.leaderboardList}>
        {leaderboardData.map((valet, index) => (
          <TouchableOpacity
            key={valet.id}
            style={[
              styles.leaderboardItem,
              currentUser?.id === valet.id && styles.currentUserItem,
            ]}
            onPress={() => handleValetPress(valet)}>
            <View style={styles.rankContainer}>
              <Text style={[styles.rankText, {color: getRankColor(index + 1)}]}>
                {getRankIcon(index + 1)}
              </Text>
            </View>

            <View style={styles.valetAvatar}>
              {valet.profileImage ? (
                <Image
                  source={{uri: valet.profileImage}}
                  style={styles.listAvatarImage}
                />
              ) : (
                <View style={styles.listAvatarPlaceholder}>
                  <Ionicons name="person" size={16} color={COLORS.vegasGold} />
                </View>
              )}
            </View>

            <View style={styles.valetInfo}>
              <Text style={styles.valetName}>{valet.name || 'Unknown'}</Text>
              <Text style={styles.valetStats}>
                {valet.badges?.length || 0} badges •{' '}
                {valet.ratings?.overall?.toFixed(1) || 0} rating
              </Text>
            </View>

            <View style={styles.scoreContainer}>
              <Text style={styles.powerScoreValue}>
                {valet.powerScore || 0}
              </Text>
              <Text style={styles.powerScoreLabel}>PowerScore</Text>
            </View>

            <View style={styles.chevronContainer}>
              <Ionicons
                name="chevron-forward"
                size={16}
                color={COLORS.textSecondary}
              />
            </View>
          </TouchableOpacity>
        ))}
      </View>
    </View>
  );

  const renderInsights = () => (
    <View style={styles.insightsContainer}>
      <Text style={styles.sectionTitle}>Insights</Text>

      <View style={styles.insightsGrid}>
        {stats.topPerformer && (
          <View style={styles.insightCard}>
            <View style={styles.insightHeader}>
              <Ionicons name="trophy" size={16} color={COLORS.vegasGold} />
              <Text style={styles.insightTitle}>Top Performer</Text>
            </View>
            <Text style={styles.insightValue}>
              {stats.topPerformer.name || 'Unknown'}
            </Text>
            <Text style={styles.insightSubtitle}>
              {stats.topPerformer.powerScore} PowerScore
            </Text>
          </View>
        )}

        {stats.risingStar && (
          <View style={styles.insightCard}>
            <View style={styles.insightHeader}>
              <Ionicons name="trending-up" size={16} color={COLORS.success} />
              <Text style={styles.insightTitle}>Rising Star</Text>
            </View>
            <Text style={styles.insightValue}>
              {stats.risingStar.name || 'Unknown'}
            </Text>
            <Text style={styles.insightSubtitle}>
              {stats.risingStar.powerScoreComponents?.growth || 0}% growth
            </Text>
          </View>
        )}
      </View>
    </View>
  );

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={COLORS.vegasGold} />
        <Text style={styles.loadingText}>Loading Leaderboard...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <ScrollView
        style={styles.scrollView}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            colors={[COLORS.vegasGold]}
            tintColor={COLORS.vegasGold}
          />
        }>
        {renderHeader()}
        {renderFilters()}
        {renderTopPerformers()}
        {renderCurrentUserRank()}
        {renderLeaderboardList()}
        {renderInsights()}
      </ScrollView>

      {/* Valet Profile Modal */}
      {selectedValet && (
        <ValetRatingProfile
          valetId={selectedValet.id}
          onClose={() => setSelectedValet(null)}
        />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.darkBg,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: COLORS.darkBg,
  },
  loadingText: {
    marginTop: 16,
    fontSize: 16,
    color: COLORS.textSecondary,
  },
  scrollView: {
    flex: 1,
  },
  header: {
    padding: 20,
    backgroundColor: COLORS.cardBackground,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(174, 163, 109, 0.2)',
  },
  headerTitle: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  headerText: {
    fontSize: 24,
    fontWeight: '600',
    color: COLORS.textPrimary,
    marginLeft: 8,
  },
  statsContainer: {
    flexDirection: 'row',
    justifyContent: 'space-around',
  },
  statItem: {
    alignItems: 'center',
  },
  statValue: {
    fontSize: 20,
    fontWeight: '700',
    color: COLORS.vegasGold,
  },
  statLabel: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginTop: 4,
  },
  filtersContainer: {
    padding: 20,
    backgroundColor: COLORS.cardBackground,
  },
  filterTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.textPrimary,
    marginBottom: 12,
  },
  filterRow: {
    marginBottom: 16,
  },
  filterButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(174, 163, 109, 0.1)',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    marginRight: 8,
  },
  activeFilterButton: {
    backgroundColor: COLORS.vegasGold,
  },
  filterButtonText: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginLeft: 6,
  },
  activeFilterButtonText: {
    color: COLORS.darkBg,
    fontWeight: '600',
  },
  timeRangeButton: {
    backgroundColor: 'rgba(174, 163, 109, 0.1)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    marginRight: 8,
  },
  activeTimeRangeButton: {
    backgroundColor: COLORS.vegasGold,
  },
  timeRangeButtonText: {
    fontSize: 12,
    color: COLORS.textSecondary,
  },
  activeTimeRangeButtonText: {
    color: COLORS.darkBg,
    fontWeight: '600',
  },
  topPerformersContainer: {
    padding: 20,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: COLORS.textPrimary,
    marginBottom: 16,
  },
  podiumContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'flex-end',
    marginBottom: 20,
  },
  podiumItem: {
    alignItems: 'center',
    backgroundColor: COLORS.cardBackground,
    borderRadius: 12,
    padding: 16,
    marginHorizontal: 8,
    minWidth: 80,
  },
  podiumRank: {
    marginBottom: 8,
  },
  podiumRankText: {
    fontSize: 20,
    fontWeight: '700',
  },
  podiumAvatar: {
    marginBottom: 8,
  },
  avatarImage: {
    width: 40,
    height: 40,
    borderRadius: 20,
  },
  avatarPlaceholder: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(174, 163, 109, 0.2)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  podiumName: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textPrimary,
    marginBottom: 4,
    textAlign: 'center',
  },
  podiumScore: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.vegasGold,
  },
  currentUserContainer: {
    padding: 20,
  },
  currentUserCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.cardBackground,
    borderRadius: 12,
    padding: 16,
    borderWidth: 2,
    borderColor: COLORS.vegasGold,
  },
  currentUserRank: {
    marginRight: 16,
  },
  currentUserRankText: {
    fontSize: 18,
    fontWeight: '700',
    color: COLORS.vegasGold,
  },
  currentUserInfo: {
    flex: 1,
  },
  currentUserName: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  currentUserScore: {
    fontSize: 14,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  viewProfileButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.vegasGold,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
  },
  viewProfileButtonText: {
    fontSize: 12,
    color: COLORS.darkBg,
    fontWeight: '600',
    marginLeft: 4,
  },
  leaderboardContainer: {
    padding: 20,
  },
  leaderboardList: {
    gap: 12,
  },
  leaderboardItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.cardBackground,
    borderRadius: 12,
    padding: 16,
  },
  currentUserItem: {
    borderWidth: 1,
    borderColor: COLORS.vegasGold,
  },
  rankContainer: {
    width: 40,
    alignItems: 'center',
  },
  rankText: {
    fontSize: 16,
    fontWeight: '700',
  },
  valetAvatar: {
    marginLeft: 12,
  },
  listAvatarImage: {
    width: 32,
    height: 32,
    borderRadius: 16,
  },
  listAvatarPlaceholder: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(174, 163, 109, 0.2)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  valetInfo: {
    flex: 1,
    marginLeft: 12,
  },
  valetName: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  valetStats: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  scoreContainer: {
    alignItems: 'center',
  },
  powerScoreValue: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.vegasGold,
  },
  powerScoreLabel: {
    fontSize: 10,
    color: COLORS.textSecondary,
  },
  chevronContainer: {
    marginLeft: 8,
  },
  insightsContainer: {
    padding: 20,
  },
  insightsGrid: {
    flexDirection: 'row',
    gap: 12,
  },
  insightCard: {
    flex: 1,
    backgroundColor: COLORS.cardBackground,
    borderRadius: 12,
    padding: 16,
  },
  insightHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  insightTitle: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textSecondary,
    marginLeft: 6,
  },
  insightValue: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.textPrimary,
    marginBottom: 4,
  },
  insightSubtitle: {
    fontSize: 12,
    color: COLORS.textSecondary,
  },
});

export default LeaderboardScreen;
