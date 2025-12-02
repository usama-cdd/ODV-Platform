import React, {useState, useEffect} from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  FlatList,
  Dimensions,
  Image,
} from 'react-native';
import MaterialCommunityIcons from 'react-native-vector-icons/MaterialCommunityIcons';
import WorkHistoryService from '../../services/WorkHistoryService';
import {AuthService as UnifiedAuthService} from '../../services/UnifiedAuthService.js';
import BrandedHeader from '../../components/common/BrandedHeader';
import logger from '../../utils/logger/LoggerService.js';

const {width} = Dimensions.get('window');

export default function WorkHistoryScreen({navigation}) {
  const VEGAS_GOLD = '#AEA36D';

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [assignments, setAssignments] = useState([]);
  const [stats, setStats] = useState(null);
  const [selectedPeriod, setSelectedPeriod] = useState('all');
  const [error, setError] = useState(null);

  const periods = [
    {key: 'week', label: 'This Week'},
    {key: 'month', label: 'This Month'},
    {key: 'quarter', label: 'Last 3 Months'},
    {key: 'year', label: 'This Year'},
    {key: 'all', label: 'All Time'},
  ];

  useEffect(() => {
    loadWorkHistory();
  }, [selectedPeriod]);

  const loadWorkHistory = async () => {
    try {
      setLoading(true);
      setError(null);

      const currentUser = UnifiedAuthService.getCurrentUser();
      if (!currentUser?.firebaseUser?.uid) {
        setError('User not authenticated');
        return;
      }

      const [historyData, statsData] = await Promise.all([
        WorkHistoryService.getAssignmentHistory(
          currentUser.firebaseUser.uid,
          selectedPeriod,
        ),
        WorkHistoryService.getWorkStats(
          currentUser.firebaseUser.uid,
          selectedPeriod,
        ),
      ]);

      setAssignments(historyData);
      setStats(statsData);
    } catch (error) {
      logger.error('❌ Error loading work history:', error);
      setError('Failed to load work history');
    } finally {
      setLoading(false);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await loadWorkHistory();
    setRefreshing(false);
  };

  const formatEarnings = amount => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
    }).format(amount || 0);
  };

  const formatDate = dateString => {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  };

  const getStatusColor = status => {
    switch (status) {
      case 'completed':
        return '#4ADE80';
      case 'cancelled':
        return '#F87171';
      case 'no-show':
        return '#FBBF24';
      default:
        return '#9CA3AF';
    }
  };

  const renderStatsCard = () => {
    if (!stats) {
      return null;
    }

    return (
      <View style={styles.statsContainer}>
        <Text style={[styles.sectionTitle, {color: VEGAS_GOLD}]}>
          Performance Overview
        </Text>

        <View style={styles.statsGrid}>
          <View style={styles.statCard}>
            <MaterialCommunityIcons
              name="briefcase-outline"
              size={24}
              color={VEGAS_GOLD}
            />
            <Text style={styles.statValue}>{stats.totalAssignments}</Text>
            <Text style={styles.statLabel}>Assignments</Text>
          </View>

          <View style={styles.statCard}>
            <MaterialCommunityIcons name="cash" size={24} color={VEGAS_GOLD} />
            <Text style={styles.statValue}>
              {formatEarnings(stats.totalEarnings)}
            </Text>
            <Text style={styles.statLabel}>Total Earned</Text>
          </View>

          <View style={styles.statCard}>
            <MaterialCommunityIcons
              name="clock-outline"
              size={24}
              color={VEGAS_GOLD}
            />
            <Text style={styles.statValue}>{stats.totalHours}h</Text>
            <Text style={styles.statLabel}>Hours Worked</Text>
          </View>

          <View style={styles.statCard}>
            <MaterialCommunityIcons name="star" size={24} color={VEGAS_GOLD} />
            <Text style={styles.statValue}>
              {stats.averageRating?.toFixed(1) || 'N/A'}
            </Text>
            <Text style={styles.statLabel}>Avg Rating</Text>
          </View>
        </View>

        <View style={styles.performanceMetrics}>
          <View style={styles.metricRow}>
            <Text style={styles.metricLabel}>Completion Rate</Text>
            <View style={styles.progressBar}>
              <View
                style={[
                  styles.progressFill,
                  {
                    width: `${stats.completionRate}%`,
                    backgroundColor: VEGAS_GOLD,
                  },
                ]}
              />
            </View>
            <Text style={styles.metricValue}>{stats.completionRate}%</Text>
          </View>

          <View style={styles.metricRow}>
            <Text style={styles.metricLabel}>On-Time Rate</Text>
            <View style={styles.progressBar}>
              <View
                style={[
                  styles.progressFill,
                  {
                    width: `${stats.onTimeRate}%`,
                    backgroundColor: VEGAS_GOLD,
                  },
                ]}
              />
            </View>
            <Text style={styles.metricValue}>{stats.onTimeRate}%</Text>
          </View>
        </View>
      </View>
    );
  };

  const renderAssignmentItem = ({item}) => (
    <TouchableOpacity style={styles.assignmentCard}>
      <View style={styles.assignmentHeader}>
        {item.clientLogo && (
          <Image
            source={{uri: item.clientLogo}}
            style={styles.clientLogoLarge}
            resizeMode="contain"
          />
        )}
        <View style={styles.assignmentInfo}>
          <Text style={styles.assignmentTitle}>
            {item.location || item.clientName}
          </Text>
          <View style={styles.dateContainer}>
            <MaterialCommunityIcons
              name="calendar"
              size={14}
              color="#9CA3AF"
              style={styles.calendarIcon}
            />
            <Text style={styles.assignmentDate}>{formatDate(item.date)}</Text>
          </View>
        </View>
        <View style={styles.assignmentStatus}>
          <View
            style={[
              styles.statusBadge,
              {backgroundColor: getStatusColor(item.status)},
            ]}>
            <Text style={styles.statusText}>{item.status}</Text>
          </View>
        </View>
      </View>

      <View style={styles.assignmentDetails}>
        <View style={styles.detailRow}>
          <MaterialCommunityIcons name="clock" size={16} color="#9CA3AF" />
          <Text style={styles.detailText}>
            {item.startTime} - {item.endTime} ({item.duration} hours)
          </Text>
        </View>

        <View style={styles.detailRow}>
          <MaterialCommunityIcons
            name="cash-multiple"
            size={16}
            color={VEGAS_GOLD}
          />
          <Text style={[styles.detailText, styles.valetPayText]}>
            Valet Pay: {formatEarnings(item.basePay)}
            {item.tips > 0 && ` (+ ${formatEarnings(item.tips)} tips)`}
          </Text>
        </View>

        {item.rating && (
          <View style={styles.detailRow}>
            <MaterialCommunityIcons name="star" size={16} color={VEGAS_GOLD} />
            <Text style={styles.detailText}>
              {item.rating}/5 stars
              {item.feedback && ` • "${item.feedback}"`}
            </Text>
          </View>
        )}
      </View>
    </TouchableOpacity>
  );

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <MaterialCommunityIcons name="history" size={60} color={VEGAS_GOLD} />
        <Text style={[styles.loadingText, {color: VEGAS_GOLD}]}>
          Loading work history...
        </Text>
      </View>
    );
  }

  if (error) {
    return (
      <View style={styles.errorContainer}>
        <MaterialCommunityIcons name="alert-circle" size={60} color="#F87171" />
        <Text style={styles.errorText}>{error}</Text>
        <TouchableOpacity
          style={[styles.retryButton, {backgroundColor: VEGAS_GOLD}]}
          onPress={loadWorkHistory}>
          <Text style={styles.retryButtonText}>Retry</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Branded Header with ODV Logo - Analytics action in top right */}
      <BrandedHeader
        navigation={navigation}
        rightAction={true}
        rightIcon="chart-line"
        onRightPress={() => {
          // Could navigate to detailed analytics
          logger.debug('Analytics pressed');
        }}
      />

      {/* Period Selector */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.periodSelector}>
        {periods.map(period => (
          <TouchableOpacity
            key={period.key}
            style={[
              styles.periodButton,
              selectedPeriod === period.key && {backgroundColor: VEGAS_GOLD},
            ]}
            onPress={() => setSelectedPeriod(period.key)}>
            <Text
              style={[
                styles.periodButtonText,
                selectedPeriod === period.key && {color: '#000'},
              ]}>
              {period.label}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      <FlatList
        data={assignments}
        renderItem={renderAssignmentItem}
        keyExtractor={item => item.id}
        ListHeaderComponent={renderStatsCard}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={VEGAS_GOLD}
          />
        }
        ListEmptyComponent={() => (
          <View style={styles.emptyContainer}>
            <MaterialCommunityIcons
              name="briefcase-outline"
              size={60}
              color="#9CA3AF"
            />
            <Text style={styles.emptyText}>No assignments found</Text>
            <Text style={styles.emptySubtext}>
              Assignments will appear here once you start working
            </Text>
          </View>
        )}
        contentContainerStyle={styles.scrollContent}
        // Lazy loading optimizations for large lists
        initialNumToRender={15}
        maxToRenderPerBatch={10}
        windowSize={5}
        removeClippedSubviews={true}
        updateCellsBatchingPeriod={50}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000',
  },
  periodSelector: {
    paddingHorizontal: 20,
    marginBottom: 20,
  },
  periodButton: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    marginRight: 12,
    borderRadius: 20,
    backgroundColor: '#1F2937',
    borderWidth: 1,
    borderColor: '#374151',
  },
  periodButtonText: {
    color: '#D1D5DB',
    fontSize: 14,
    fontWeight: '500',
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingBottom: 100,
  },
  statsContainer: {
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    marginBottom: 16,
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    marginBottom: 20,
  },
  statCard: {
    width: (width - 60) / 2,
    backgroundColor: '#1F2937',
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
    marginBottom: 12,
  },
  statValue: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#F9FAFB',
    marginTop: 8,
  },
  statLabel: {
    fontSize: 12,
    color: '#9CA3AF',
    marginTop: 4,
  },
  performanceMetrics: {
    backgroundColor: '#1F2937',
    padding: 16,
    borderRadius: 12,
  },
  metricRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  metricLabel: {
    color: '#D1D5DB',
    fontSize: 14,
    width: 100,
  },
  progressBar: {
    flex: 1,
    height: 8,
    backgroundColor: '#374151',
    borderRadius: 4,
    marginHorizontal: 12,
  },
  progressFill: {
    height: '100%',
    borderRadius: 4,
  },
  metricValue: {
    color: '#F9FAFB',
    fontSize: 14,
    fontWeight: '600',
    width: 40,
    textAlign: 'right',
  },
  assignmentCard: {
    backgroundColor: '#1F2937',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
  },
  assignmentHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
    gap: 12,
  },
  clientLogoLarge: {
    width: 48,
    height: 48,
    borderRadius: 8,
    backgroundColor: '#374151',
  },
  assignmentInfo: {
    flex: 1,
  },
  assignmentTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#F9FAFB',
    marginBottom: 4,
  },
  dateContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4,
  },
  calendarIcon: {
    marginRight: 4,
  },
  assignmentDate: {
    fontSize: 14,
    color: '#9CA3AF',
  },
  assignmentStatus: {
    alignItems: 'flex-end',
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  statusText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#000',
    textTransform: 'capitalize',
  },
  assignmentDetails: {
    gap: 8,
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  detailText: {
    fontSize: 14,
    color: '#D1D5DB',
    flex: 1,
  },
  valetPayText: {
    fontWeight: '600',
    color: '#F9FAFB',
  },
  loadingContainer: {
    flex: 1,
    backgroundColor: '#000',
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    fontSize: 16,
    marginTop: 16,
  },
  errorContainer: {
    flex: 1,
    backgroundColor: '#000',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 40,
  },
  errorText: {
    fontSize: 16,
    color: '#F87171',
    textAlign: 'center',
    marginTop: 16,
    marginBottom: 24,
  },
  retryButton: {
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
  },
  retryButtonText: {
    color: '#000',
    fontSize: 16,
    fontWeight: '600',
  },
  emptyContainer: {
    alignItems: 'center',
    paddingVertical: 60,
  },
  emptyText: {
    fontSize: 18,
    color: '#9CA3AF',
    marginTop: 16,
    fontWeight: '500',
  },
  emptySubtext: {
    fontSize: 14,
    color: '#6B7280',
    marginTop: 8,
    textAlign: 'center',
  },
});
