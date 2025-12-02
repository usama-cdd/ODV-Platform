/**
 * TICKET PERFORMANCE ANALYTICS DASHBOARD
 * Visualizes performance metrics, leaderboards, and valet statistics
 * Powered by ticket speed metrics (retrieval_speed, service_time, etc.)
 */

import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  Dimensions,
  RefreshControl,
} from 'react-native';
import { LineChart, BarChart, PieChart } from 'react-native-chart-kit';
import { Ionicons } from '../../utils/VectorIcons';
import { COLORS } from '../../constants/colors';
import { supabase } from '../../utils/supabase';
import logger from '../../utils/logger/LoggerService';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const CHART_WIDTH = SCREEN_WIDTH - 32;

const TicketPerformanceDashboard = ({ valetId, timeRange = 'week' }) => {
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedTab, setSelectedTab] = useState('personal'); // personal | team | location
  const [stats, setStats] = useState(null);
  const [leaderboard, setLeaderboard] = useState([]);
  const [chartData, setChartData] = useState(null);

  useEffect(() => {
    loadDashboardData();
  }, [valetId, timeRange, selectedTab]);

  const loadDashboardData = async () => {
    try {
      setLoading(true);

      // Calculate date range
      const { startDate, endDate } = getDateRange(timeRange);

      // Load data based on selected tab
      switch (selectedTab) {
        case 'personal':
          await loadPersonalStats(valetId, startDate, endDate);
          break;
        case 'team':
          await loadTeamLeaderboard(startDate, endDate);
          break;
        case 'location':
          await loadLocationAnalytics(startDate, endDate);
          break;
      }
    } catch (error) {
      logger.error('Error loading dashboard data:', error);
    } finally {
      setLoading(false);
    }
  };

  const loadPersonalStats = async (valetId, startDate, endDate) => {
    // Query personal performance metrics
    const { data: tickets, error } = await supabase
      .from('tickets')
      .select(`
        id,
        status,
        retrieval_speed_seconds,
        service_time_seconds,
        response_time_seconds,
        handoff_time_seconds,
        price_amount,
        tip_amount,
        created_at
      `)
      .eq('assignment.valet_id', valetId)
      .gte('created_at', startDate)
      .lte('created_at', endDate)
      .not('retrieval_speed_seconds', 'is', null);

    if (error) throw error;

    // Calculate aggregate stats
    const totalTickets = tickets.length;
    const completedTickets = tickets.filter(t => t.status === 'delivered').length;

    const avgRetrievalSpeed = calculateAverage(
      tickets.map(t => t.retrieval_speed_seconds).filter(Boolean)
    );

    const avgServiceTime = calculateAverage(
      tickets.map(t => t.service_time_seconds).filter(Boolean)
    );

    const avgHandoffTime = calculateAverage(
      tickets.map(t => t.handoff_time_seconds).filter(Boolean)
    );

    const totalRevenue = tickets.reduce((sum, t) => sum + (parseFloat(t.price_amount) || 0), 0);
    const totalTips = tickets.reduce((sum, t) => sum + (parseFloat(t.tip_amount) || 0), 0);

    // Find fastest retrieval
    const fastestRetrieval = Math.min(
      ...tickets.map(t => t.retrieval_speed_seconds).filter(Boolean)
    );

    // Calculate Speed Demon achievement (< 3 min average)
    const isSpeedDemon = avgRetrievalSpeed < 180;

    // Group by day for chart
    const dailyStats = groupTicketsByDay(tickets);

    setStats({
      totalTickets,
      completedTickets,
      avgRetrievalSpeed,
      avgServiceTime,
      avgHandoffTime,
      totalRevenue,
      totalTips,
      fastestRetrieval,
      isSpeedDemon,
      completionRate: (completedTickets / totalTickets) * 100,
    });

    setChartData({
      labels: dailyStats.labels,
      datasets: [
        {
          data: dailyStats.retrievalSpeeds,
          color: (opacity = 1) => `rgba(174, 163, 109, ${opacity})`, // Vegas Gold
          strokeWidth: 2,
        },
      ],
    });
  };

  const loadTeamLeaderboard = async (startDate, endDate) => {
    // Query all valets' performance
    const { data: tickets, error } = await supabase.rpc(
      'get_valet_leaderboard',
      {
        start_date: startDate,
        end_date: endDate,
        metric: 'retrieval_speed_seconds',
      }
    );

    if (error) throw error;

    // Format leaderboard data
    const leaderboardData = tickets
      .sort((a, b) => a.avg_retrieval_speed - b.avg_retrieval_speed)
      .slice(0, 10)
      .map((valet, index) => ({
        rank: index + 1,
        valetName: valet.valet_name,
        valetId: valet.valet_id,
        avgSpeed: valet.avg_retrieval_speed,
        ticketCount: valet.ticket_count,
        badge: getBadgeForSpeed(valet.avg_retrieval_speed),
        isCurrentUser: valet.valet_id === valetId,
      }));

    setLeaderboard(leaderboardData);
  };

  const loadLocationAnalytics = async (startDate, endDate) => {
    // Query location-wide metrics
    const { data: locationStats, error } = await supabase
      .from('tickets')
      .select(`
        location_id,
        locations(location_name),
        retrieval_speed_seconds,
        service_time_seconds,
        status
      `)
      .gte('created_at', startDate)
      .lte('created_at', endDate);

    if (error) throw error;

    // Group by location
    const locationMetrics = {};
    locationStats.forEach(ticket => {
      const locId = ticket.location_id;
      if (!locationMetrics[locId]) {
        locationMetrics[locId] = {
          name: ticket.locations?.location_name || 'Unknown',
          speeds: [],
          totalTickets: 0,
          completedTickets: 0,
        };
      }

      locationMetrics[locId].totalTickets++;
      if (ticket.status === 'delivered') {
        locationMetrics[locId].completedTickets++;
      }
      if (ticket.retrieval_speed_seconds) {
        locationMetrics[locId].speeds.push(ticket.retrieval_speed_seconds);
      }
    });

    // Calculate averages
    const locationData = Object.values(locationMetrics).map(loc => ({
      name: loc.name,
      avgSpeed: calculateAverage(loc.speeds),
      totalTickets: loc.totalTickets,
      completedTickets: loc.completedTickets,
      efficiency: (loc.completedTickets / loc.totalTickets) * 100,
    }));

    setChartData({
      labels: locationData.map(l => l.name.substring(0, 10)),
      datasets: [
        {
          data: locationData.map(l => l.avgSpeed / 60), // Convert to minutes
        },
      ],
    });

    setStats({ locationData });
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await loadDashboardData();
    setRefreshing(false);
  };

  // Helper functions
  const getDateRange = (range) => {
    const endDate = new Date();
    let startDate = new Date();

    switch (range) {
      case 'today':
        startDate.setHours(0, 0, 0, 0);
        break;
      case 'week':
        startDate.setDate(endDate.getDate() - 7);
        break;
      case 'month':
        startDate.setMonth(endDate.getMonth() - 1);
        break;
      case 'year':
        startDate.setFullYear(endDate.getFullYear() - 1);
        break;
    }

    return {
      startDate: startDate.toISOString(),
      endDate: endDate.toISOString(),
    };
  };

  const calculateAverage = (numbers) => {
    if (!numbers || numbers.length === 0) return 0;
    const sum = numbers.reduce((a, b) => a + b, 0);
    return Math.round(sum / numbers.length);
  };

  const groupTicketsByDay = (tickets) => {
    const dailyGroups = {};

    tickets.forEach(ticket => {
      const date = new Date(ticket.created_at).toLocaleDateString();
      if (!dailyGroups[date]) {
        dailyGroups[date] = [];
      }
      dailyGroups[date].push(ticket.retrieval_speed_seconds);
    });

    const labels = Object.keys(dailyGroups).slice(-7); // Last 7 days
    const retrievalSpeeds = labels.map(date =>
      calculateAverage(dailyGroups[date]) / 60 // Convert to minutes
    );

    return { labels, retrievalSpeeds };
  };

  const getBadgeForSpeed = (seconds) => {
    if (seconds < 120) return { emoji: '🚀', name: 'Lightning' };
    if (seconds < 180) return { emoji: '⚡', name: 'Speed Demon' };
    if (seconds < 240) return { emoji: '🏎️', name: 'Fast' };
    if (seconds < 300) return { emoji: '🚗', name: 'Steady' };
    return { emoji: '🐢', name: 'Turtle' };
  };

  const formatTime = (seconds) => {
    const minutes = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${minutes}m ${secs}s`;
  };

  const formatCurrency = (amount) => {
    return `$${parseFloat(amount).toFixed(2)}`;
  };

  if (loading && !stats) {
    return (
      <View style={styles.loadingContainer}>
        <Text style={styles.loadingText}>Loading analytics...</Text>
      </View>
    );
  }

  return (
    <ScrollView
      style={styles.container}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
      }
    >
      {/* Header with Tabs */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Performance Analytics</Text>
        <View style={styles.tabContainer}>
          <TouchableOpacity
            style={[styles.tab, selectedTab === 'personal' && styles.tabActive]}
            onPress={() => setSelectedTab('personal')}
          >
            <Ionicons
              name="person"
              size={20}
              color={selectedTab === 'personal' ? COLORS.vegasGold : COLORS.textSecondary}
            />
            <Text
              style={[
                styles.tabText,
                selectedTab === 'personal' && styles.tabTextActive,
              ]}
            >
              Personal
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.tab, selectedTab === 'team' && styles.tabActive]}
            onPress={() => setSelectedTab('team')}
          >
            <Ionicons
              name="people"
              size={20}
              color={selectedTab === 'team' ? COLORS.vegasGold : COLORS.textSecondary}
            />
            <Text
              style={[
                styles.tabText,
                selectedTab === 'team' && styles.tabTextActive,
              ]}
            >
              Leaderboard
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.tab, selectedTab === 'location' && styles.tabActive]}
            onPress={() => setSelectedTab('location')}
          >
            <Ionicons
              name="location"
              size={20}
              color={selectedTab === 'location' ? COLORS.vegasGold : COLORS.textSecondary}
            />
            <Text
              style={[
                styles.tabText,
                selectedTab === 'location' && styles.tabTextActive,
              ]}
            >
              Location
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Personal Stats Tab */}
      {selectedTab === 'personal' && stats && (
        <>
          {/* Key Metrics */}
          <View style={styles.metricsContainer}>
            {/* Speed Demon Badge */}
            {stats.isSpeedDemon && (
              <View style={styles.badgeContainer}>
                <Text style={styles.badgeEmoji}>⚡</Text>
                <Text style={styles.badgeText}>Speed Demon</Text>
                <Text style={styles.badgeSubtext}>
                  Avg retrieval under 3 minutes!
                </Text>
              </View>
            )}

            {/* Stat Cards */}
            <View style={styles.statsRow}>
              <View style={[styles.statCard, styles.statCardGold]}>
                <Ionicons name="flash" size={32} color={COLORS.vegasGold} />
                <Text style={styles.statValue}>
                  {formatTime(stats.avgRetrievalSpeed)}
                </Text>
                <Text style={styles.statLabel}>Avg Retrieval</Text>
                <Text style={styles.statSubtext}>Request → Ready</Text>
              </View>

              <View style={[styles.statCard, styles.statCardBlue]}>
                <Ionicons name="time" size={32} color="#4A90E2" />
                <Text style={styles.statValue}>
                  {formatTime(stats.avgServiceTime)}
                </Text>
                <Text style={styles.statLabel}>Avg Service Time</Text>
                <Text style={styles.statSubtext}>Park → Deliver</Text>
              </View>
            </View>

            <View style={styles.statsRow}>
              <View style={[styles.statCard, styles.statCardGreen]}>
                <Ionicons name="checkmark-circle" size={32} color="#4CAF50" />
                <Text style={styles.statValue}>{stats.completedTickets}</Text>
                <Text style={styles.statLabel}>Completed</Text>
                <Text style={styles.statSubtext}>
                  {stats.completionRate.toFixed(0)}% completion rate
                </Text>
              </View>

              <View style={[styles.statCard, styles.statCardPurple]}>
                <Ionicons name="rocket" size={32} color="#9C27B0" />
                <Text style={styles.statValue}>
                  {formatTime(stats.fastestRetrieval)}
                </Text>
                <Text style={styles.statLabel}>Fastest</Text>
                <Text style={styles.statSubtext}>Personal best</Text>
              </View>
            </View>

            {/* Revenue Stats */}
            <View style={styles.revenueCard}>
              <View style={styles.revenueRow}>
                <Ionicons name="cash" size={24} color={COLORS.vegasGold} />
                <Text style={styles.revenueLabel}>Total Revenue</Text>
              </View>
              <Text style={styles.revenueValue}>
                {formatCurrency(stats.totalRevenue)}
              </Text>
              <View style={styles.revenueBreakdown}>
                <Text style={styles.revenueBreakdownText}>
                  Parking: {formatCurrency(stats.totalRevenue - stats.totalTips)}
                </Text>
                <Text style={styles.revenueBreakdownText}>
                  Tips: {formatCurrency(stats.totalTips)}
                </Text>
              </View>
            </View>
          </View>

          {/* Performance Trend Chart */}
          {chartData && (
            <View style={styles.chartContainer}>
              <Text style={styles.chartTitle}>Retrieval Speed Trend</Text>
              <Text style={styles.chartSubtitle}>Average time (minutes)</Text>
              <LineChart
                data={chartData}
                width={CHART_WIDTH}
                height={220}
                chartConfig={{
                  backgroundColor: COLORS.cardBg,
                  backgroundGradientFrom: COLORS.darkBg,
                  backgroundGradientTo: COLORS.cardBg,
                  decimalPlaces: 1,
                  color: (opacity = 1) => `rgba(174, 163, 109, ${opacity})`,
                  labelColor: (opacity = 1) => `rgba(255, 255, 255, ${opacity})`,
                  style: {
                    borderRadius: 16,
                  },
                  propsForDots: {
                    r: '6',
                    strokeWidth: '2',
                    stroke: COLORS.vegasGold,
                  },
                }}
                bezier
                style={styles.chart}
              />
            </View>
          )}

          {/* Performance Breakdown */}
          <View style={styles.breakdownContainer}>
            <Text style={styles.sectionTitle}>Time Breakdown</Text>
            <View style={styles.breakdownItem}>
              <Text style={styles.breakdownLabel}>
                Average Response Time (Park → Request)
              </Text>
              <Text style={styles.breakdownValue}>
                {formatTime(stats.avgServiceTime - stats.avgRetrievalSpeed)}
              </Text>
            </View>
            <View style={styles.breakdownItem}>
              <Text style={styles.breakdownLabel}>
                Average Handoff Time (Ready → Deliver)
              </Text>
              <Text style={styles.breakdownValue}>
                {formatTime(stats.avgHandoffTime)}
              </Text>
            </View>
          </View>
        </>
      )}

      {/* Team Leaderboard Tab */}
      {selectedTab === 'team' && (
        <View style={styles.leaderboardContainer}>
          <Text style={styles.sectionTitle}>🏆 Speed Leaderboard</Text>
          <Text style={styles.sectionSubtitle}>
            Top 10 fastest retrievals this {timeRange}
          </Text>

          {leaderboard.map((valet, index) => (
            <View
              key={valet.valetId}
              style={[
                styles.leaderboardItem,
                valet.isCurrentUser && styles.leaderboardItemHighlight,
              ]}
            >
              <View style={styles.leaderboardRank}>
                {valet.rank <= 3 ? (
                  <Text style={styles.leaderboardMedal}>
                    {valet.rank === 1 ? '🥇' : valet.rank === 2 ? '🥈' : '🥉'}
                  </Text>
                ) : (
                  <Text style={styles.leaderboardRankText}>{valet.rank}</Text>
                )}
              </View>

              <View style={styles.leaderboardInfo}>
                <Text style={styles.leaderboardName}>
                  {valet.valetName}
                  {valet.isCurrentUser && (
                    <Text style={styles.leaderboardYou}> (You)</Text>
                  )}
                </Text>
                <Text style={styles.leaderboardStats}>
                  {valet.ticketCount} tickets • {valet.badge.emoji}{' '}
                  {valet.badge.name}
                </Text>
              </View>

              <View style={styles.leaderboardSpeed}>
                <Text style={styles.leaderboardSpeedValue}>
                  {formatTime(valet.avgSpeed)}
                </Text>
                <Text style={styles.leaderboardSpeedLabel}>avg</Text>
              </View>
            </View>
          ))}
        </View>
      )}

      {/* Location Analytics Tab */}
      {selectedTab === 'location' && stats?.locationData && (
        <View style={styles.locationContainer}>
          <Text style={styles.sectionTitle}>📍 Location Performance</Text>

          {stats.locationData.map((location, index) => (
            <View key={index} style={styles.locationCard}>
              <Text style={styles.locationName}>{location.name}</Text>
              <View style={styles.locationStatsRow}>
                <View style={styles.locationStat}>
                  <Text style={styles.locationStatValue}>
                    {formatTime(location.avgSpeed)}
                  </Text>
                  <Text style={styles.locationStatLabel}>Avg Speed</Text>
                </View>
                <View style={styles.locationStat}>
                  <Text style={styles.locationStatValue}>
                    {location.totalTickets}
                  </Text>
                  <Text style={styles.locationStatLabel}>Tickets</Text>
                </View>
                <View style={styles.locationStat}>
                  <Text style={styles.locationStatValue}>
                    {location.efficiency.toFixed(0)}%
                  </Text>
                  <Text style={styles.locationStatLabel}>Efficiency</Text>
                </View>
              </View>
            </View>
          ))}

          {/* Location Comparison Chart */}
          {chartData && (
            <View style={styles.chartContainer}>
              <Text style={styles.chartTitle}>Location Speed Comparison</Text>
              <BarChart
                data={chartData}
                width={CHART_WIDTH}
                height={220}
                chartConfig={{
                  backgroundColor: COLORS.cardBg,
                  backgroundGradientFrom: COLORS.darkBg,
                  backgroundGradientTo: COLORS.cardBg,
                  decimalPlaces: 1,
                  color: (opacity = 1) => `rgba(174, 163, 109, ${opacity})`,
                  labelColor: (opacity = 1) => `rgba(255, 255, 255, ${opacity})`,
                }}
                style={styles.chart}
                yAxisLabel=""
                yAxisSuffix="m"
              />
            </View>
          )}
        </View>
      )}

      {/* Bottom Padding */}
      <View style={{ height: 40 }} />
    </ScrollView>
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
    color: COLORS.textSecondary,
    fontSize: 16,
  },
  header: {
    padding: 16,
    backgroundColor: COLORS.cardBg,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: COLORS.vegasGold,
    marginBottom: 16,
  },
  tabContainer: {
    flexDirection: 'row',
    justifyContent: 'space-around',
  },
  tab: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 8,
    gap: 6,
  },
  tabActive: {
    backgroundColor: 'rgba(174, 163, 109, 0.1)',
  },
  tabText: {
    color: COLORS.textSecondary,
    fontSize: 14,
    fontWeight: '500',
  },
  tabTextActive: {
    color: COLORS.vegasGold,
    fontWeight: 'bold',
  },
  metricsContainer: {
    padding: 16,
  },
  badgeContainer: {
    backgroundColor: 'rgba(174, 163, 109, 0.2)',
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
    marginBottom: 16,
    borderWidth: 2,
    borderColor: COLORS.vegasGold,
  },
  badgeEmoji: {
    fontSize: 48,
    marginBottom: 8,
  },
  badgeText: {
    fontSize: 20,
    fontWeight: 'bold',
    color: COLORS.vegasGold,
    marginBottom: 4,
  },
  badgeSubtext: {
    fontSize: 14,
    color: COLORS.textSecondary,
  },
  statsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 16,
    gap: 12,
  },
  statCard: {
    flex: 1,
    backgroundColor: COLORS.cardBg,
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
    borderWidth: 2,
  },
  statCardGold: {
    borderColor: COLORS.vegasGold,
  },
  statCardBlue: {
    borderColor: '#4A90E2',
  },
  statCardGreen: {
    borderColor: '#4CAF50',
  },
  statCardPurple: {
    borderColor: '#9C27B0',
  },
  statValue: {
    fontSize: 20,
    fontWeight: 'bold',
    color: COLORS.text,
    marginTop: 8,
  },
  statLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.textSecondary,
    marginTop: 4,
    textAlign: 'center',
  },
  statSubtext: {
    fontSize: 11,
    color: COLORS.textSecondary,
    marginTop: 2,
    textAlign: 'center',
  },
  revenueCard: {
    backgroundColor: COLORS.cardBg,
    borderRadius: 12,
    padding: 20,
    marginTop: 8,
    borderWidth: 2,
    borderColor: COLORS.vegasGold,
  },
  revenueRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
  },
  revenueLabel: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  revenueValue: {
    fontSize: 32,
    fontWeight: 'bold',
    color: COLORS.vegasGold,
    marginBottom: 12,
  },
  revenueBreakdown: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  revenueBreakdownText: {
    fontSize: 14,
    color: COLORS.textSecondary,
  },
  chartContainer: {
    padding: 16,
    marginTop: 8,
  },
  chartTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: COLORS.text,
    marginBottom: 4,
  },
  chartSubtitle: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginBottom: 12,
  },
  chart: {
    marginVertical: 8,
    borderRadius: 16,
  },
  breakdownContainer: {
    padding: 16,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: COLORS.text,
    marginBottom: 8,
  },
  sectionSubtitle: {
    fontSize: 14,
    color: COLORS.textSecondary,
    marginBottom: 16,
  },
  breakdownItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  breakdownLabel: {
    fontSize: 14,
    color: COLORS.textSecondary,
    flex: 1,
  },
  breakdownValue: {
    fontSize: 16,
    fontWeight: 'bold',
    color: COLORS.vegasGold,
  },
  leaderboardContainer: {
    padding: 16,
  },
  leaderboardItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.cardBg,
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
  },
  leaderboardItemHighlight: {
    backgroundColor: 'rgba(174, 163, 109, 0.2)',
    borderWidth: 2,
    borderColor: COLORS.vegasGold,
  },
  leaderboardRank: {
    width: 50,
    alignItems: 'center',
  },
  leaderboardMedal: {
    fontSize: 32,
  },
  leaderboardRankText: {
    fontSize: 24,
    fontWeight: 'bold',
    color: COLORS.textSecondary,
  },
  leaderboardInfo: {
    flex: 1,
    marginLeft: 12,
  },
  leaderboardName: {
    fontSize: 16,
    fontWeight: 'bold',
    color: COLORS.text,
  },
  leaderboardYou: {
    color: COLORS.vegasGold,
    fontWeight: 'bold',
  },
  leaderboardStats: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  leaderboardSpeed: {
    alignItems: 'flex-end',
  },
  leaderboardSpeedValue: {
    fontSize: 18,
    fontWeight: 'bold',
    color: COLORS.vegasGold,
  },
  leaderboardSpeedLabel: {
    fontSize: 11,
    color: COLORS.textSecondary,
  },
  locationContainer: {
    padding: 16,
  },
  locationCard: {
    backgroundColor: COLORS.cardBg,
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
  },
  locationName: {
    fontSize: 16,
    fontWeight: 'bold',
    color: COLORS.text,
    marginBottom: 12,
  },
  locationStatsRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
  },
  locationStat: {
    alignItems: 'center',
  },
  locationStatValue: {
    fontSize: 18,
    fontWeight: 'bold',
    color: COLORS.vegasGold,
  },
  locationStatLabel: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginTop: 4,
  },
});

export default TicketPerformanceDashboard;
