// screens/assignments/AssignmentHistoryScreen.jsx
// Simplified single-list history with scroll hints

import React, {useState, useEffect, useMemo} from 'react';
import {
  View,
  Text,
  SectionList,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
  StyleSheet,
  Alert,
  Image,
} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import {Ionicons} from '../../utils/VectorIcons';
import {COLORS} from '../../constants/colors';
import {getUserAssignments} from '../../services/getUserAssignments';
import {useLocationContext} from '../../hooks/useLocationContext';
import logger from '../../utils/logger/LoggerService.js';
import {formatValetPay, calculateValetPay} from '../../utils/valetPayCalculations';
import {getISOWeek, format} from 'date-fns';
import BrandedHeader from '../../components/common/BrandedHeader';

/**
 * Sanitize assignment for navigation params
 * Converts Date objects to ISO strings to avoid React Navigation serialization warnings
 * Preserves important fields like logo and valet_rate
 */
const sanitizeAssignmentForNavigation = (assignment) => {
  if (!assignment) return null;

  const sanitized = {...assignment};

  // Preserve raw data if it exists
  if (assignment.raw) {
    sanitized.raw = {...assignment.raw};
  }

  // Convert any Date objects to ISO strings
  if (sanitized.displayDate instanceof Date) {
    sanitized.displayDate = sanitized.displayDate.toISOString();
  }
  if (sanitized.date instanceof Date) {
    sanitized.date = sanitized.date.toISOString();
  }
  if (sanitized.raw?.date instanceof Date) {
    sanitized.raw = {...sanitized.raw, date: sanitized.raw.date.toISOString()};
  }

  // Ensure logo and important fields are preserved
  if (!sanitized.client_logo && assignment.client_logo) {
    sanitized.client_logo = assignment.client_logo;
  }
  if (!sanitized.client_logo && assignment.raw?.client_logo) {
    sanitized.client_logo = assignment.raw.client_logo;
  }

  // Ensure rate fields are preserved
  if (!sanitized.valet_rate && assignment.valet_rate) {
    sanitized.valet_rate = assignment.valet_rate;
  }
  if (!sanitized.rate_type && assignment.rate_type) {
    sanitized.rate_type = assignment.rate_type;
  }

  // Preserve metadata (which contains logo and rate info for quick assignments)
  if (!sanitized.metadata && assignment.metadata) {
    sanitized.metadata = assignment.metadata;
  }

  return sanitized;
};

const AssignmentHistoryScreen = () => {
  const navigation = useNavigation();
  const {assignmentId: currentAssignmentId} = useLocationContext();

  const [historyAssignments, setHistoryAssignments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [showFilters, setShowFilters] = useState(false);
  const [selectedYear, setSelectedYear] = useState(null);
  const [stats, setStats] = useState({
    totalAssignments: 0,
    totalEarnings: 0,
    totalTips: 0,
    avgRating: 0,
  });

  useEffect(() => {
    loadHistory();
  }, []);

  const loadHistory = async () => {
    try {
      setLoading(true);
      logger.debug('Fetching history assignments...');
      const pastAssignments = await getUserAssignments('past');
      logger.debug(`Got ${pastAssignments.length} history assignments`);
      setHistoryAssignments(pastAssignments);

      // Calculate aggregate stats using the same logic as the UI
      const totalEarnings = pastAssignments.reduce((sum, a) => {
        const payCalc = calculateValetPay(a, null);
        return sum + (payCalc.amount || 0);
      }, 0);

      const totalTips = pastAssignments.reduce((sum, a) => {
        const tips = parseFloat(a.tips || a.tip || 0);
        return sum + tips;
      }, 0);

      const ratingsCount = pastAssignments.filter(a => a.rating).length;
      const avgRating = ratingsCount > 0
        ? pastAssignments.reduce((sum, a) => sum + (parseFloat(a.rating) || 0), 0) / ratingsCount
        : 0;

      setStats({
        totalAssignments: pastAssignments.length,
        totalEarnings,
        totalTips,
        avgRating,
      });

      logger.debug('Stats calculated:', {
        totalAssignments: pastAssignments.length,
        totalEarnings,
        totalTips,
        avgRating,
      });
    } catch (error) {
      logger.error('Error loading history:', error);
      Alert.alert('Error', `Failed to load history: ${error.message || 'Unknown error'}`);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const handleRefresh = () => {
    setRefreshing(true);
    loadHistory();
  };

  // Group assignments by week/month
  const groupedAssignments = useMemo(() => {
    let assignments = historyAssignments;

    // Filter by year if selected
    if (selectedYear) {
      assignments = assignments.filter(a => {
        const date = new Date(a.displayDate || a.raw?.date || a.date);
        return date.getFullYear() === selectedYear;
      });
    }

    // Sort by date descending (most recent first)
    assignments.sort((a, b) => {
      const dateA = new Date(a.displayDate || a.raw?.date || a.date);
      const dateB = new Date(b.displayDate || b.raw?.date || b.date);
      return dateB - dateA;
    });

    // Group by week
    const grouped = new Map();

    assignments.forEach(assignment => {
      const date = new Date(assignment.displayDate || assignment.raw?.date || assignment.date);
      const year = date.getFullYear();
      const weekNumber = getISOWeek(date);
      const monthLabel = format(date, 'MMM yyyy');
      const key = `${year}-W${weekNumber}`;

      if (!grouped.has(key)) {
        grouped.set(key, {
          title: `Week ${weekNumber} • ${monthLabel}`,
          year,
          weekNumber,
          data: [],
        });
      }

      grouped.get(key).data.push(assignment);
    });

    return Array.from(grouped.values());
  }, [historyAssignments, selectedYear]);

  // Get available years
  const availableYears = useMemo(() => {
    const years = new Set();
    historyAssignments.forEach(a => {
      const date = new Date(a.displayDate || a.raw?.date || a.date);
      years.add(date.getFullYear());
    });
    return Array.from(years).sort((a, b) => b - a);
  }, [historyAssignments]);

  const renderSectionHeader = ({section}) => (
    <View style={styles.sectionHeader}>
      <Ionicons name="calendar-outline" size={16} color={COLORS.vegasGold} />
      <Text style={styles.sectionHeaderText}>{section.title}</Text>
      <View style={styles.sectionHeaderLine} />
    </View>
  );

  const renderAssignment = ({item}) => {
    const assignmentDate = new Date(item.displayDate || item.raw?.date || item.date);

    const product = {
      valet_rate: item.valet_rate || item.raw?.valet_rate,
      valetPayout: item.valetPayout || item.raw?.valetPayout,
    };

    const estimatedPay = formatValetPay(item, product, {
      showHourly: false,
      showTips: false, // Don't include tips in main pay display
    });

    // Extract tips data - now properly separated!
    const cashTips = parseFloat(item.tips || item.raw?.tips || 0);
    const cardTips = parseFloat(item.cc_tips || item.raw?.cc_tips || 0);

    const handlePress = () => {
      // Navigate to assignment detail screen with sanitized assignment
      navigation.navigate('AssignmentDetail', {
        assignmentId: item.id,
        assignment: sanitizeAssignmentForNavigation(item),
      });
    };

    return (
      <TouchableOpacity
        style={styles.assignmentCard}
        onPress={handlePress}
        activeOpacity={0.7}>
        <View style={styles.cardHeader}>
          {/* Left: Date badge */}
          <View style={styles.dateBadge}>
            <Text style={styles.dateDay}>
              {assignmentDate.toLocaleDateString('en-US', {day: 'numeric'})}
            </Text>
            <Text style={styles.dateMonth}>
              {assignmentDate.toLocaleDateString('en-US', {month: 'short'})}
            </Text>
          </View>

          {/* Client Logo */}
          {item.client_logo && (
            <Image
              source={{uri: item.client_logo}}
              style={styles.clientLogo}
              resizeMode="contain"
            />
          )}

          {/* Middle: Client info */}
          <View style={styles.clientInfo}>
            <Text style={styles.clientName} numberOfLines={1}>
              {item.location || item.client_name || 'Unknown Client'}
            </Text>
            <View style={styles.timeRow}>
              <Ionicons name="time-outline" size={14} color={COLORS.textSecondary} />
              <Text style={styles.time}>
                {item.start_time || 'TBD'} - {item.end_time || 'TBD'}
              </Text>
            </View>
          </View>

          {/* Right: Pay & Tips */}
          <View style={styles.rewardInfo}>
            <Text style={styles.payAmount}>{estimatedPay}</Text>
            {cashTips > 0 && (
              <Text style={styles.cashTips}>Tips: ${cashTips.toFixed(2)}</Text>
            )}
            {cardTips > 0 && (
              <Text style={styles.cardTips}>Card: ${cardTips.toFixed(2)}</Text>
            )}
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <View style={styles.container}>
      {/* Branded Header with ODV Logo - Filter toggle in top right */}
      <BrandedHeader
        navigation={navigation}
        rightAction={true}
        rightIcon={showFilters ? 'close' : 'options-outline'}
        onRightPress={() => setShowFilters(!showFilters)}
      />

      {/* Stats Summary Card */}
      {!loading && historyAssignments.length > 0 && (
        <View style={styles.statsCard}>
          <View style={styles.statItem}>
            <Ionicons name="briefcase" size={20} color={COLORS.vegasGold} />
            <Text style={styles.statValue}>{stats.totalAssignments}</Text>
            <Text style={styles.statLabel}>Completed</Text>
          </View>
          <View style={styles.statDivider} />
          <View style={styles.statItem}>
            <Ionicons name="cash" size={20} color={COLORS.vegasGold} />
            <Text style={styles.statValue}>
              ${stats.totalEarnings.toLocaleString('en-US', {minimumFractionDigits: 0, maximumFractionDigits: 0})}
            </Text>
            <Text style={styles.statLabel}>Earnings</Text>
          </View>
          <View style={styles.statDivider} />
          <View style={styles.statItem}>
            <Ionicons name="gift" size={20} color={COLORS.vegasGold} />
            <Text style={styles.statValue}>
              ${stats.totalTips.toLocaleString('en-US', {minimumFractionDigits: 0, maximumFractionDigits: 0})}
            </Text>
            <Text style={styles.statLabel}>Tips</Text>
          </View>
          {stats.avgRating > 0 && (
            <>
              <View style={styles.statDivider} />
              <View style={styles.statItem}>
                <Ionicons name="star" size={20} color={COLORS.vegasGold} />
                <Text style={styles.statValue}>{stats.avgRating.toFixed(1)}</Text>
                <Text style={styles.statLabel}>Avg Rating</Text>
              </View>
            </>
          )}
        </View>
      )}

      {/* Collapsible Filters */}
      {showFilters && (
        <View style={styles.filtersContainer}>
          <Text style={styles.filterLabel}>Filter by Year</Text>
          <View style={styles.yearFilters}>
            <TouchableOpacity
              style={[styles.yearChip, !selectedYear && styles.yearChipActive]}
              onPress={() => setSelectedYear(null)}>
              <Text style={[styles.yearChipText, !selectedYear && styles.yearChipTextActive]}>
                All Years
              </Text>
            </TouchableOpacity>
            {availableYears.map(year => (
              <TouchableOpacity
                key={year}
                style={[styles.yearChip, selectedYear === year && styles.yearChipActive]}
                onPress={() => setSelectedYear(year)}>
                <Text
                  style={[styles.yearChipText, selectedYear === year && styles.yearChipTextActive]}>
                  {year}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
          <Text style={styles.filterHint}>
            Showing {historyAssignments.length} total assignments
            {selectedYear && ` from ${selectedYear}`}
          </Text>
        </View>
      )}

      {loading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={COLORS.vegasGold} />
          <Text style={styles.loadingText}>Loading history...</Text>
        </View>
      ) : (
        <SectionList
          sections={groupedAssignments}
          renderItem={renderAssignment}
          renderSectionHeader={renderSectionHeader}
          keyExtractor={item => item.id}
          contentContainerStyle={styles.listContent}
          stickySectionHeadersEnabled={true}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={handleRefresh}
              tintColor={COLORS.vegasGold}
            />
          }
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <Ionicons name="calendar-outline" size={64} color={COLORS.textSecondary} />
              <Text style={styles.emptyText}>No assignment history found</Text>
              {selectedYear && (
                <TouchableOpacity
                  style={styles.clearFilterButton}
                  onPress={() => setSelectedYear(null)}>
                  <Text style={styles.clearFilterText}>View All Years</Text>
                </TouchableOpacity>
              )}
            </View>
          }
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
  statsCard: {
    flexDirection: 'row',
    backgroundColor: '#1F2937',
    marginHorizontal: 16,
    marginTop: 12,
    marginBottom: 8,
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#374151',
  },
  statItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  statValue: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#F9FAFB',
    marginTop: 4,
  },
  statLabel: {
    fontSize: 11,
    color: '#9CA3AF',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  statDivider: {
    width: 1,
    backgroundColor: '#374151',
    marginHorizontal: 8,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(174, 163, 109, 0.2)',
  },
  backButton: {
    padding: 8,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: COLORS.textPrimary,
    flex: 1,
    textAlign: 'center',
  },
  filterToggle: {
    padding: 8,
  },
  filtersContainer: {
    padding: 16,
    backgroundColor: 'rgba(174, 163, 109, 0.05)',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(174, 163, 109, 0.2)',
  },
  filterLabel: {
    color: COLORS.textSecondary,
    fontSize: 12,
    fontWeight: '600',
    textTransform: 'uppercase',
    marginBottom: 12,
  },
  yearFilters: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  yearChip: {
    backgroundColor: 'rgba(174, 163, 109, 0.1)',
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: 'rgba(174, 163, 109, 0.3)',
  },
  yearChipActive: {
    backgroundColor: COLORS.vegasGold,
    borderColor: COLORS.vegasGold,
  },
  yearChipText: {
    color: COLORS.textSecondary,
    fontSize: 14,
    fontWeight: '600',
  },
  yearChipTextActive: {
    color: COLORS.darkBg,
    fontWeight: '700',
  },
  filterHint: {
    color: COLORS.textSecondary,
    fontSize: 12,
    marginTop: 12,
    fontStyle: 'italic',
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: COLORS.darkBg,
    borderBottomWidth: 2,
    borderBottomColor: COLORS.vegasGold,
    gap: 8,
  },
  sectionHeaderText: {
    color: COLORS.vegasGold,
    fontSize: 14,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  sectionHeaderLine: {
    flex: 1,
    height: 1,
    backgroundColor: 'rgba(174, 163, 109, 0.3)',
    marginLeft: 8,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    color: COLORS.textSecondary,
    fontSize: 14,
    marginTop: 12,
  },
  listContent: {
    paddingBottom: 16,
  },
  assignmentCard: {
    backgroundColor: COLORS.cardBackground,
    marginHorizontal: 16,
    marginTop: 12,
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: 'rgba(174, 163, 109, 0.2)',
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  dateBadge: {
    backgroundColor: 'rgba(174, 163, 109, 0.1)',
    borderRadius: 8,
    paddingVertical: 8,
    paddingHorizontal: 12,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(174, 163, 109, 0.3)',
    minWidth: 50,
  },
  dateDay: {
    color: COLORS.vegasGold,
    fontSize: 20,
    fontWeight: '900',
    lineHeight: 22,
  },
  dateMonth: {
    color: COLORS.textSecondary,
    fontSize: 10,
    fontWeight: '600',
    textTransform: 'uppercase',
  },
  clientLogo: {
    width: 48,
    height: 48,
    borderRadius: 8,
    backgroundColor: 'rgba(174, 163, 109, 0.1)',
  },
  clientInfo: {
    flex: 1,
    gap: 4,
  },
  clientName: {
    color: COLORS.textPrimary,
    fontSize: 15,
    fontWeight: '700',
  },
  location: {
    color: COLORS.textSecondary,
    fontSize: 13,
  },
  timeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  time: {
    color: COLORS.textSecondary,
    fontSize: 12,
  },
  rewardInfo: {
    alignItems: 'flex-end',
    gap: 4,
  },
  payAmount: {
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.vegasGold,
  },
  cashTips: {
    fontSize: 13,
    fontWeight: '600',
    color: '#4ADE80', // Green for cash tips
  },
  cardTips: {
    fontSize: 13,
    fontWeight: '600',
    color: '#FB923C', // Orange for card tips
  },
  xpAmount: {
    color: COLORS.vegasGold,
    fontSize: 11,
    fontWeight: '600',
  },
  expandedDetails: {
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: 'rgba(174, 163, 109, 0.2)',
  },
  notesSection: {
    marginBottom: 12,
  },
  noteLabel: {
    color: COLORS.textSecondary,
    fontSize: 11,
    fontWeight: '600',
    marginBottom: 4,
    textTransform: 'uppercase',
  },
  notes: {
    color: COLORS.textPrimary,
    fontSize: 13,
    lineHeight: 18,
  },
  detailsGrid: {
    flexDirection: 'row',
    gap: 16,
  },
  detailItem: {
    flex: 1,
  },
  detailLabel: {
    color: COLORS.textSecondary,
    fontSize: 11,
    marginBottom: 4,
    textTransform: 'uppercase',
    fontWeight: '600',
  },
  detailValue: {
    color: COLORS.textPrimary,
    fontSize: 13,
    fontWeight: '600',
  },
  statusCompleted: {
    color: '#2ecc71',
  },
  expandIndicator: {
    alignItems: 'center',
    marginTop: 8,
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 64,
    paddingHorizontal: 32,
  },
  emptyText: {
    color: COLORS.textSecondary,
    fontSize: 16,
    marginTop: 16,
    textAlign: 'center',
  },
  clearFilterButton: {
    marginTop: 16,
    backgroundColor: COLORS.vegasGold,
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 8,
  },
  clearFilterText: {
    color: COLORS.darkBg,
    fontSize: 14,
    fontWeight: '700',
  },
});

export default AssignmentHistoryScreen;
