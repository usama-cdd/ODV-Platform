// Migrated from Firebase to pure Supabase
// components/ratings/RatingAnalyticsDashboard.jsx
// Analytics dashboard for rating system with PowerScore insights

import React, {useState, useEffect} from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  Dimensions,
} from 'react-native';
import {LineChart, BarChart, PieChart} from 'react-native-chart-kit';
import {Ionicons} from '../../utils/VectorIcons';
import {COLORS} from '../../constants/colors';
import {
  VALET_ATTRIBUTES,
  RATING_SOURCES,
  POWERSCORE_FACTORS,
  getRatingColor,
  getRatingLabel,
  convertScoreToStars,
} from '../../models/ratingSystem';
import RatingService from '../../services/RatingService';
import supabaseService from '../../services/supabase/SupabaseService';
import logger from '../../utils/logger/LoggerService.js';

const {width: screenWidth} = Dimensions.get('window');

const RatingAnalyticsDashboard = ({
  valetId,
  locationId = null,
  timeRange = '30d',
  showDetailedView = true,
}) => {
  const [loading, setLoading] = useState(true);
  const [selectedTab, setSelectedTab] = useState('overview');
  const [valetStats, setValetStats] = useState(null);
  const [locationStats, setLocationStats] = useState(null);
  const [topPerformers, setTopPerformers] = useState([]);
  const [ratingTrends, setRatingTrends] = useState([]);
  const [attributeBreakdown, setAttributeBreakdown] = useState({});
  const [powerScoreHistory, setPowerScoreHistory] = useState([]);

  useEffect(() => {
    if (valetId || locationId) {
      loadAnalytics();
    }
  }, [valetId, locationId, timeRange]);

  const loadAnalytics = async () => {
    try {
      setLoading(true);

      const promises = [];

      // Load valet-specific stats
      if (valetId) {
        promises.push(
          RatingService.getValetRatingStats(valetId),
          loadPowerScoreHistory(valetId),
          loadRatingTrends(valetId),
        );
      }

      // Load location stats
      if (locationId) {
        promises.push(
          RatingService.getLocationRatingAnalytics(locationId, timeRange),
        );
      }

      // Load top performers
      promises.push(RatingService.getTopRatedValets(10));

      const results = await Promise.all(promises);

      let resultIndex = 0;

      if (valetId) {
        setValetStats(results[resultIndex++]);
        setPowerScoreHistory(results[resultIndex++]);
        setRatingTrends(results[resultIndex++]);
      }

      if (locationId) {
        setLocationStats(results[resultIndex++]);
      }

      setTopPerformers(results[resultIndex++]);
    } catch (error) {
      logger.error('Error loading analytics:', error);
      Alert.alert('Error', 'Failed to load analytics data');
    } finally {
      setLoading(false);
    }
  };

  const loadPowerScoreHistory = async valetId => {
    try {
      // Get valet's PowerScore history from last 12 months
      const history = await supabaseService.getMany(
        `valets/${valetId}/powerScoreHistory`,
        {},
        {
          orderBy: {field: 'timestamp', direction: 'desc'},
          limit: 12
        }
      );

      return history
        .map(doc => ({
          ...doc,
          timestamp: doc.timestamp ? new Date(doc.timestamp) : null,
        }))
        .reverse();
    } catch (error) {
      logger.error('Error loading PowerScore history:', error);
      return [];
    }
  };

  const loadRatingTrends = async valetId => {
    try {
      // Get rating trends over time
      const ratings = await RatingService.getValetRatings(valetId, {
        limit: 50,
        includeComments: false,
      });

      // Group by month
      const trendData = {};
      ratings.forEach(rating => {
        const month = rating.timestamp.toISOString().slice(0, 7);
        if (!trendData[month]) {
          trendData[month] = {total: 0, count: 0, scores: []};
        }
        trendData[month].total += rating.overallScore;
        trendData[month].count += 1;
        trendData[month].scores.push(rating.overallScore);
      });

      return Object.entries(trendData)
        .map(([month, data]) => ({
          month,
          average: data.total / data.count,
          count: data.count,
          scores: data.scores,
        }))
        .sort((a, b) => a.month.localeCompare(b.month));
    } catch (error) {
      logger.error('Error loading rating trends:', error);
      return [];
    }
  };

  const renderOverviewTab = () => (
    <ScrollView style={styles.tabContent}>
      {/* PowerScore Overview */}
      {valetStats && (
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <Ionicons name="trophy" size={20} color={COLORS.vegasGold} />
            <Text style={styles.cardTitle}>PowerScore Analysis</Text>
          </View>

          <View style={styles.powerScoreContainer}>
            <View style={styles.powerScoreMain}>
              <Text style={styles.powerScoreValue}>
                {Math.round(valetStats.overallRating)}
              </Text>
              <Text style={styles.powerScoreLabel}>PowerScore</Text>
              <Text
                style={[
                  styles.powerScoreRating,
                  {color: getRatingColor(valetStats.overallRating)},
                ]}>
                {getRatingLabel(valetStats.overallRating)}
              </Text>
            </View>

            <View style={styles.powerScoreBreakdown}>
              {Object.entries(POWERSCORE_FACTORS).map(([factor, config]) => (
                <View key={factor} style={styles.factorRow}>
                  <Text style={styles.factorName}>{factor}</Text>
                  <Text style={styles.factorWeight}>
                    {(config.weight * 100).toFixed(0)}%
                  </Text>
                </View>
              ))}
            </View>
          </View>
        </View>
      )}

      {/* Rating Sources Breakdown */}
      {valetStats && (
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <Ionicons name="people" size={20} color={COLORS.vegasGold} />
            <Text style={styles.cardTitle}>Rating Sources</Text>
          </View>

          <View style={styles.sourceBreakdown}>
            {Object.entries(valetStats.statsByType).map(([type, stats]) => (
              <View key={type} style={styles.sourceRow}>
                <View style={styles.sourceInfo}>
                  <Text style={styles.sourceType}>{type.toUpperCase()}</Text>
                  <Text style={styles.sourceCount}>{stats.count} ratings</Text>
                </View>
                <View style={styles.sourceRating}>
                  <Text style={styles.sourceStars}>
                    {'★'.repeat(convertScoreToStars(stats.average))}
                    {'☆'.repeat(5 - convertScoreToStars(stats.average))}
                  </Text>
                  <Text style={styles.sourceAverage}>
                    {stats.average.toFixed(1)}
                  </Text>
                </View>
              </View>
            ))}
          </View>
        </View>
      )}

      {/* Top Performers */}
      {topPerformers.length > 0 && (
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <Ionicons name="podium" size={20} color={COLORS.vegasGold} />
            <Text style={styles.cardTitle}>Top Performers</Text>
          </View>

          <View style={styles.leaderboard}>
            {topPerformers.slice(0, 5).map((valet, index) => (
              <View key={valet.id} style={styles.leaderboardRow}>
                <View style={styles.rankContainer}>
                  <Text style={styles.rank}>#{index + 1}</Text>
                </View>
                <View style={styles.valetInfo}>
                  <Text style={styles.valetName}>
                    {valet.name || 'Unknown'}
                  </Text>
                  <Text style={styles.valetBadges}>
                    {valet.badges?.length || 0} badges
                  </Text>
                </View>
                <View style={styles.scoreContainer}>
                  <Text style={styles.powerScore}>{valet.powerScore || 0}</Text>
                </View>
              </View>
            ))}
          </View>
        </View>
      )}
    </ScrollView>
  );

  const renderTrendsTab = () => (
    <ScrollView style={styles.tabContent}>
      {/* PowerScore Trend Chart */}
      {powerScoreHistory.length > 0 && (
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <Ionicons name="trending-up" size={20} color={COLORS.vegasGold} />
            <Text style={styles.cardTitle}>PowerScore Trend</Text>
          </View>

          <LineChart
            data={{
              labels: powerScoreHistory.map(h =>
                new Date(h.timestamp).toLocaleDateString('en-US', {
                  month: 'short',
                }),
              ),
              datasets: [
                {
                  data: powerScoreHistory.map(h => h.powerScore || 0),
                  color: (opacity = 1) => COLORS.vegasGold,
                  strokeWidth: 2,
                },
              ],
            }}
            width={screenWidth - 60}
            height={200}
            chartConfig={{
              backgroundColor: COLORS.cardBackground,
              backgroundGradientFrom: COLORS.cardBackground,
              backgroundGradientTo: COLORS.cardBackground,
              decimalPlaces: 0,
              color: (opacity = 1) => COLORS.textPrimary,
              labelColor: (opacity = 1) => COLORS.textSecondary,
              style: {borderRadius: 16},
            }}
            bezier
            style={styles.chart}
          />
        </View>
      )}

      {/* Rating Trends */}
      {ratingTrends.length > 0 && (
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <Ionicons name="analytics" size={20} color={COLORS.vegasGold} />
            <Text style={styles.cardTitle}>Rating Trends</Text>
          </View>

          <LineChart
            data={{
              labels: ratingTrends.map(t => t.month.slice(-2)),
              datasets: [
                {
                  data: ratingTrends.map(t => t.average),
                  color: (opacity = 1) => COLORS.success,
                  strokeWidth: 2,
                },
              ],
            }}
            width={screenWidth - 60}
            height={200}
            chartConfig={{
              backgroundColor: COLORS.cardBackground,
              backgroundGradientFrom: COLORS.cardBackground,
              backgroundGradientTo: COLORS.cardBackground,
              decimalPlaces: 1,
              color: (opacity = 1) => COLORS.textPrimary,
              labelColor: (opacity = 1) => COLORS.textSecondary,
              style: {borderRadius: 16},
            }}
            bezier
            style={styles.chart}
          />

          <View style={styles.trendInsights}>
            <Text style={styles.insightTitle}>Monthly Insights</Text>
            {ratingTrends.map(trend => (
              <View key={trend.month} style={styles.trendRow}>
                <Text style={styles.trendMonth}>{trend.month}</Text>
                <Text style={styles.trendAverage}>
                  {trend.average.toFixed(1)} avg
                </Text>
                <Text style={styles.trendCount}>{trend.count} ratings</Text>
              </View>
            ))}
          </View>
        </View>
      )}
    </ScrollView>
  );

  const renderAttributesTab = () => (
    <ScrollView style={styles.tabContent}>
      {/* Attribute Breakdown */}
      {valetStats && (
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <Ionicons
              name="checkmark-circle"
              size={20}
              color={COLORS.vegasGold}
            />
            <Text style={styles.cardTitle}>Attribute Performance</Text>
          </View>

          <View style={styles.attributesList}>
            {Object.entries(valetStats.attributeStats).map(
              ([attribute, stats]) => {
                const attributeConfig = VALET_ATTRIBUTES[attribute];
                if (!attributeConfig) {
                  return null;
                }

                return (
                  <View key={attribute} style={styles.attributeCard}>
                    <View style={styles.attributeHeader}>
                      <Ionicons
                        name={attributeConfig.icon}
                        size={16}
                        color={COLORS.vegasGold}
                      />
                      <Text style={styles.attributeTitle}>
                        {attributeConfig.name}
                      </Text>
                      <Text style={styles.attributeWeight}>
                        {(attributeConfig.weight * 100).toFixed(0)}%
                      </Text>
                    </View>

                    <View style={styles.attributeStats}>
                      <View style={styles.attributeScore}>
                        <Text style={styles.attributeAverage}>
                          {stats.average.toFixed(1)}
                        </Text>
                        <Text style={styles.attributeStars}>
                          {'★'.repeat(convertScoreToStars(stats.average))}
                          {'☆'.repeat(5 - convertScoreToStars(stats.average))}
                        </Text>
                      </View>
                      <Text style={styles.attributeCount}>
                        {stats.count} ratings
                      </Text>
                    </View>

                    {/* Source breakdown */}
                    <View style={styles.attributeSources}>
                      {Object.entries(stats.byRaterType).map(
                        ([type, typeStats]) => (
                          <View key={type} style={styles.sourceChip}>
                            <Text style={styles.sourceChipText}>
                              {type}: {typeStats.average.toFixed(1)}
                            </Text>
                          </View>
                        ),
                      )}
                    </View>
                  </View>
                );
              },
            )}
          </View>
        </View>
      )}
    </ScrollView>
  );

  const renderLocationTab = () => (
    <ScrollView style={styles.tabContent}>
      {/* Location Performance */}
      {locationStats && (
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <Ionicons name="location" size={20} color={COLORS.vegasGold} />
            <Text style={styles.cardTitle}>Location Performance</Text>
          </View>

          <View style={styles.locationStats}>
            <View style={styles.statRow}>
              <Text style={styles.statLabel}>Total Ratings</Text>
              <Text style={styles.statValue}>{locationStats.totalRatings}</Text>
            </View>
            <View style={styles.statRow}>
              <Text style={styles.statLabel}>Average Rating</Text>
              <Text style={styles.statValue}>
                {locationStats.averageRating.toFixed(1)}
              </Text>
            </View>
            <View style={styles.statRow}>
              <Text style={styles.statLabel}>Average Stars</Text>
              <Text style={styles.statValue}>
                {'★'.repeat(locationStats.averageStars)}
                {'☆'.repeat(5 - locationStats.averageStars)}
              </Text>
            </View>
          </View>

          {/* Rating Distribution */}
          <View style={styles.distributionContainer}>
            <Text style={styles.distributionTitle}>Rating Distribution</Text>
            <View style={styles.distributionBars}>
              {Object.entries(locationStats.distribution).map(
                ([stars, count]) => (
                  <View key={stars} style={styles.distributionBar}>
                    <Text style={styles.distributionStars}>{stars}★</Text>
                    <View style={styles.barContainer}>
                      <View
                        style={[
                          styles.bar,
                          {
                            width: `${
                              (count / locationStats.totalRatings) * 100
                            }%`,
                            backgroundColor: getRatingColor(
                              parseInt(stars) * 20,
                            ),
                          },
                        ]}
                      />
                    </View>
                    <Text style={styles.distributionCount}>{count}</Text>
                  </View>
                ),
              )}
            </View>
          </View>
        </View>
      )}
    </ScrollView>
  );

  const renderTabButton = (tab, title, icon) => (
    <TouchableOpacity
      style={[styles.tabButton, selectedTab === tab && styles.activeTab]}
      onPress={() => setSelectedTab(tab)}>
      <Ionicons
        name={icon}
        size={16}
        color={selectedTab === tab ? COLORS.darkBg : COLORS.textSecondary}
      />
      <Text
        style={[
          styles.tabButtonText,
          selectedTab === tab && styles.activeTabText,
        ]}>
        {title}
      </Text>
    </TouchableOpacity>
  );

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={COLORS.vegasGold} />
        <Text style={styles.loadingText}>Loading Analytics...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Rating Analytics</Text>
        <Text style={styles.headerSubtitle}>
          {valetId ? 'Valet Performance' : 'Location Overview'}
        </Text>
      </View>

      {/* Tab Navigation */}
      <View style={styles.tabContainer}>
        {renderTabButton('overview', 'Overview', 'grid-outline')}
        {renderTabButton('trends', 'Trends', 'trending-up-outline')}
        {renderTabButton(
          'attributes',
          'Attributes',
          'checkmark-circle-outline',
        )}
        {locationId &&
          renderTabButton('location', 'Location', 'location-outline')}
      </View>

      {/* Tab Content */}
      <View style={styles.contentContainer}>
        {selectedTab === 'overview' && renderOverviewTab()}
        {selectedTab === 'trends' && renderTrendsTab()}
        {selectedTab === 'attributes' && renderAttributesTab()}
        {selectedTab === 'location' && renderLocationTab()}
      </View>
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
  header: {
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(174, 163, 109, 0.2)',
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: '600',
    color: COLORS.textPrimary,
    marginBottom: 4,
  },
  headerSubtitle: {
    fontSize: 14,
    color: COLORS.textSecondary,
  },
  tabContainer: {
    flexDirection: 'row',
    paddingHorizontal: 20,
    paddingVertical: 12,
    backgroundColor: COLORS.cardBackground,
  },
  tabButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    marginRight: 8,
    backgroundColor: 'rgba(174, 163, 109, 0.1)',
  },
  activeTab: {
    backgroundColor: COLORS.vegasGold,
  },
  tabButtonText: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginLeft: 6,
  },
  activeTabText: {
    color: COLORS.darkBg,
    fontWeight: '600',
  },
  contentContainer: {
    flex: 1,
  },
  tabContent: {
    flex: 1,
    padding: 20,
  },
  card: {
    backgroundColor: COLORS.cardBackground,
    borderRadius: 16,
    marginBottom: 16,
    overflow: 'hidden',
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(174, 163, 109, 0.2)',
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.textPrimary,
    marginLeft: 8,
  },
  powerScoreContainer: {
    padding: 20,
  },
  powerScoreMain: {
    alignItems: 'center',
    marginBottom: 24,
  },
  powerScoreValue: {
    fontSize: 48,
    fontWeight: '700',
    color: COLORS.vegasGold,
  },
  powerScoreLabel: {
    fontSize: 14,
    color: COLORS.textSecondary,
    marginTop: 4,
  },
  powerScoreRating: {
    fontSize: 16,
    fontWeight: '600',
    marginTop: 8,
  },
  powerScoreBreakdown: {
    gap: 8,
  },
  factorRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 8,
  },
  factorName: {
    fontSize: 14,
    color: COLORS.textPrimary,
    textTransform: 'capitalize',
  },
  factorWeight: {
    fontSize: 14,
    color: COLORS.textSecondary,
    fontWeight: '600',
  },
  sourceBreakdown: {
    padding: 16,
  },
  sourceRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(174, 163, 109, 0.1)',
  },
  sourceInfo: {
    flex: 1,
  },
  sourceType: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  sourceCount: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  sourceRating: {
    alignItems: 'flex-end',
  },
  sourceStars: {
    fontSize: 16,
    color: COLORS.vegasGold,
  },
  sourceAverage: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  leaderboard: {
    padding: 16,
  },
  leaderboardRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(174, 163, 109, 0.1)',
  },
  rankContainer: {
    width: 32,
    alignItems: 'center',
  },
  rank: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.vegasGold,
  },
  valetInfo: {
    flex: 1,
    marginLeft: 16,
  },
  valetName: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  valetBadges: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  scoreContainer: {
    alignItems: 'center',
  },
  powerScore: {
    fontSize: 18,
    fontWeight: '700',
    color: COLORS.vegasGold,
  },
  chart: {
    marginVertical: 8,
    borderRadius: 16,
  },
  trendInsights: {
    padding: 16,
  },
  insightTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.textPrimary,
    marginBottom: 12,
  },
  trendRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 4,
  },
  trendMonth: {
    fontSize: 12,
    color: COLORS.textSecondary,
  },
  trendAverage: {
    fontSize: 12,
    color: COLORS.textPrimary,
  },
  trendCount: {
    fontSize: 12,
    color: COLORS.textSecondary,
  },
  attributesList: {
    padding: 16,
  },
  attributeCard: {
    backgroundColor: 'rgba(174, 163, 109, 0.1)',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
  },
  attributeHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  attributeTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.textPrimary,
    marginLeft: 8,
    flex: 1,
  },
  attributeWeight: {
    fontSize: 12,
    color: COLORS.textSecondary,
    fontWeight: '600',
  },
  attributeStats: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  attributeScore: {
    alignItems: 'center',
  },
  attributeAverage: {
    fontSize: 18,
    fontWeight: '700',
    color: COLORS.vegasGold,
  },
  attributeStars: {
    fontSize: 12,
    color: COLORS.vegasGold,
    marginTop: 2,
  },
  attributeCount: {
    fontSize: 12,
    color: COLORS.textSecondary,
  },
  attributeSources: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  sourceChip: {
    backgroundColor: 'rgba(174, 163, 109, 0.2)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  sourceChipText: {
    fontSize: 10,
    color: COLORS.textSecondary,
  },
  locationStats: {
    padding: 16,
  },
  statRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(174, 163, 109, 0.1)',
  },
  statLabel: {
    fontSize: 14,
    color: COLORS.textSecondary,
  },
  statValue: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  distributionContainer: {
    padding: 16,
  },
  distributionTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.textPrimary,
    marginBottom: 12,
  },
  distributionBars: {
    gap: 8,
  },
  distributionBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  distributionStars: {
    fontSize: 12,
    color: COLORS.textSecondary,
    width: 24,
  },
  barContainer: {
    flex: 1,
    height: 12,
    backgroundColor: 'rgba(174, 163, 109, 0.2)',
    borderRadius: 6,
  },
  bar: {
    height: 12,
    borderRadius: 6,
  },
  distributionCount: {
    fontSize: 12,
    color: COLORS.textSecondary,
    width: 24,
    textAlign: 'right',
  },
});

export default RatingAnalyticsDashboard;
