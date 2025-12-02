import React, {useState, useEffect} from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {Ionicons} from '../../utils/VectorIcons';
import {LineChart, BarChart} from 'react-native-chart-kit';
import {db} from '../../services/firebase';
import {
  supabase,
  collection,
  doc,
  getDoc,
  getDocs,
  addDoc,
  updateDoc,
  deleteDoc,
  onSnapshot,
} from '../../utils/supabase';
import {useAuth} from '../../contexts/AuthContext';
import {colors} from '../../theme/colors';
import {format, subDays, startOfWeek, endOfWeek} from 'date-fns';
import logger from '../../utils/logger/LoggerService.js';

const PerformanceDashboard = ({navigation}) => {
  const {user} = useAuth();
  const [loading, setLoading] = useState(true);
  const [metrics, setMetrics] = useState({
    weeklyEarnings: 0,
    monthlyEarnings: 0,
    averageRating: 0,
    totalTickets: 0,
    powerScore: 0,
    streakDays: 0,
    sopCompletionRate: 100,
    onTimeRate: 100,
  });
  const [earningsData, setEarningsData] = useState([]);
  const [ticketsByDay, setTicketsByDay] = useState([]);
  const [selectedPeriod, setSelectedPeriod] = useState('week'); // week, month, all

  useEffect(() => {
    loadPerformanceData();
  }, [user, selectedPeriod]);

  const loadPerformanceData = async () => {
    if (!user) {
      return;
    }

    setLoading(true);
    try {
      const now = new Date();
      const startDate =
        selectedPeriod === 'week'
          ? startOfWeek(now)
          : selectedPeriod === 'month'
          ? new Date(now.getFullYear(), now.getMonth(), 1)
          : subDays(now, 365);

      // Load earnings from assignments
      const assignmentsQuery = query(
        supabase.from('assignments'),
        where('valetId', '==', user.uid),
        where('date', '>=', startDate.toISOString().split('T')[0]),
        where('status', 'in', ['completed', 'approved', 'paid']),
      );

      const assignmentsSnap = await await assignmentsQuery.select('*');
      let totalEarnings = 0;
      let completedAssignments = 0;
      let onTimeAssignments = 0;
      let totalSOPRate = 0;

      assignmentsSnap.forEach(doc => {
        const data = doc.data;
        totalEarnings += data.valetPay || 0;
        completedAssignments++;

        if (data.checkedIn && data.checkInTime) {
          const checkInTime = new Date(data.checkInTime.toDate());
          const [hours, minutes] = data.startTime.split(':');
          const scheduledTime = new Date(data.date);
          scheduledTime.setHours(parseInt(hours), parseInt(minutes));

          if (checkInTime <= scheduledTime) {
            onTimeAssignments++;
          }
        }

        if (data.sopCompletionRate) {
          totalSOPRate += data.sopCompletionRate;
        }
      });

      // Load tickets and tips
      const ticketsQuery = query(
        supabase.from('tickets'),
        where('parkedBy', '==', user.uid),
        where('createdAt', '>=', startDate),
        orderBy('createdAt', 'desc'),
      );

      const ticketsSnap = await await ticketsQuery.select('*');
      let totalTips = 0;
      let ticketCount = 0;
      let totalRating = 0;
      let ratedTickets = 0;
      const dailyTickets = {};

      ticketsSnap.forEach(doc => {
        const data = doc.data;
        ticketCount++;
        totalTips += data.tipAmount || 0;

        if (data.rating) {
          totalRating += data.rating;
          ratedTickets++;
        }

        // Group by day for chart
        const day = format(data.createdAt.toDate(), 'yyyy-MM-dd');
        dailyTickets[day] = (dailyTickets[day] || 0) + 1;
      });

      // Load valet profile for power score and streaks
      const valetDoc = await await query(
        supabase.from(
          'valets'.select('*'),
          where('userId', '==', user.uid),
          limit(1),
        ),
      );

      let powerScore = 0;
      let streakDays = 0;

      if (!valetDoc.empty) {
        const valetData = valetDoc.docs[0].data;
        powerScore = valetData.powerScore || 0;
        streakDays = valetData.currentStreak || 0;
      }

      // Calculate metrics
      const avgRating =
        ratedTickets > 0 ? (totalRating / ratedTickets).toFixed(1) : 0;
      const avgSOPRate =
        completedAssignments > 0
          ? Math.round(totalSOPRate / completedAssignments)
          : 100;
      const onTimePercentage =
        completedAssignments > 0
          ? Math.round((onTimeAssignments / completedAssignments) * 100)
          : 100;

      setMetrics({
        weeklyEarnings:
          selectedPeriod === 'week' ? totalEarnings + totalTips : 0,
        monthlyEarnings:
          selectedPeriod === 'month' ? totalEarnings + totalTips : 0,
        totalEarnings: totalEarnings + totalTips,
        averageRating: avgRating,
        totalTickets: ticketCount,
        powerScore,
        streakDays,
        sopCompletionRate: avgSOPRate,
        onTimeRate: onTimePercentage,
      });

      // Prepare chart data
      const last7Days = Array.from({length: 7}, (_, i) => {
        const date = subDays(now, 6 - i);
        const key = format(date, 'yyyy-MM-dd');
        return {
          date: format(date, 'MMM d'),
          tickets: dailyTickets[key] || 0,
        };
      });

      setTicketsByDay(last7Days);
    } catch (error) {
      logger.error('Error loading performance data:', error);
    } finally {
      setLoading(false);
    }
  };

  const renderMetricCard = (
    title,
    value,
    subtitle,
    icon,
    color = colors.primary,
  ) => (
    <View style={styles.metricCard}>
      <View style={styles.metricHeader}>
        <Ionicons name={icon} size={24} color={color} />
        <Text style={styles.metricTitle}>{title}</Text>
      </View>
      <Text style={[styles.metricValue, {color}]}>{value}</Text>
      {subtitle && <Text style={styles.metricSubtitle}>{subtitle}</Text>}
    </View>
  );

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      </SafeAreaView>
    );
  }

  const chartConfig = {
    backgroundColor: colors.surface,
    backgroundGradientFrom: colors.surface,
    backgroundGradientTo: colors.surface,
    decimalPlaces: 0,
    color: (opacity = 1) => `rgba(174, 163, 109, ${opacity})`, // Vegas gold
    labelColor: (opacity = 1) => `rgba(255, 255, 255, ${opacity})`,
    style: {
      borderRadius: 16,
    },
    propsForDots: {
      r: '6',
      strokeWidth: '2',
      stroke: colors.primary,
    },
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <Ionicons name="arrow-back" size={24} color="white" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Performance Dashboard</Text>
        <TouchableOpacity>
          <Ionicons name="share-outline" size={24} color="white" />
        </TouchableOpacity>
      </View>

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {/* Period Selector */}
        <View style={styles.periodSelector}>
          {['week', 'month', 'all'].map(period => (
            <TouchableOpacity
              key={period}
              style={[
                styles.periodButton,
                selectedPeriod === period && styles.periodButtonActive,
              ]}
              onPress={() => setSelectedPeriod(period)}>
              <Text
                style={[
                  styles.periodButtonText,
                  selectedPeriod === period && styles.periodButtonTextActive,
                ]}>
                {period === 'week'
                  ? 'This Week'
                  : period === 'month'
                  ? 'This Month'
                  : 'All Time'}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Earnings Overview */}
        <View style={styles.earningsSection}>
          <Text style={styles.sectionTitle}>Earnings</Text>
          <View style={styles.earningsCard}>
            <Text style={styles.earningsAmount}>
              ${metrics.totalEarnings.toFixed(2)}
            </Text>
            <Text style={styles.earningsLabel}>
              {selectedPeriod === 'week'
                ? 'This Week'
                : selectedPeriod === 'month'
                ? 'This Month'
                : 'Total'}
            </Text>
          </View>
        </View>

        {/* Key Metrics Grid */}
        <View style={styles.metricsGrid}>
          {renderMetricCard(
            'Avg Rating',
            metrics.averageRating,
            'out of 5.0',
            'star',
            metrics.averageRating >= 4.5 ? colors.success : colors.warning,
          )}
          {renderMetricCard(
            'Total Tickets',
            metrics.totalTickets,
            `${selectedPeriod}`,
            'car',
            colors.primary,
          )}
          {renderMetricCard(
            'Power Score',
            metrics.powerScore,
            'points',
            'flash',
            colors.warning,
          )}
          {renderMetricCard(
            'Streak',
            `${metrics.streakDays}`,
            'days',
            'flame',
            colors.error,
          )}
        </View>

        {/* Performance Indicators */}
        <View style={styles.performanceSection}>
          <Text style={styles.sectionTitle}>Performance Indicators</Text>

          <View style={styles.indicatorRow}>
            <Text style={styles.indicatorLabel}>On-Time Check-ins</Text>
            <View style={styles.indicatorValue}>
              <Text
                style={[
                  styles.indicatorPercent,
                  {
                    color:
                      metrics.onTimeRate >= 90
                        ? colors.success
                        : colors.warning,
                  },
                ]}>
                {metrics.onTimeRate}%
              </Text>
            </View>
          </View>

          <View style={styles.indicatorRow}>
            <Text style={styles.indicatorLabel}>SOP Completion</Text>
            <View style={styles.indicatorValue}>
              <Text
                style={[
                  styles.indicatorPercent,
                  {
                    color:
                      metrics.sopCompletionRate >= 95
                        ? colors.success
                        : colors.warning,
                  },
                ]}>
                {metrics.sopCompletionRate}%
              </Text>
            </View>
          </View>
        </View>

        {/* Activity Chart */}
        <View style={styles.chartSection}>
          <Text style={styles.sectionTitle}>7-Day Activity</Text>
          {ticketsByDay.length > 0 && (
            <BarChart
              data={{
                labels: ticketsByDay.map(d => d.date),
                datasets: [
                  {
                    data: ticketsByDay.map(d => d.tickets),
                  },
                ],
              }}
              width={350}
              height={200}
              chartConfig={chartConfig}
              style={styles.chart}
              showBarTops={false}
              fromZero
            />
          )}
        </View>

        {/* Quick Actions */}
        <View style={styles.actionsSection}>
          <TouchableOpacity style={styles.actionButton}>
            <Ionicons name="document-text" size={20} color={colors.primary} />
            <Text style={styles.actionButtonText}>View Pay Stubs</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.actionButton}
            onPress={() => navigation.navigate('BadgeExplorer')}>
            <Ionicons name="trophy" size={20} color={colors.primary} />
            <Text style={styles.actionButtonText}>Achievements</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 16,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: colors.text,
  },
  content: {
    flex: 1,
  },
  periodSelector: {
    flexDirection: 'row',
    padding: 16,
    gap: 8,
  },
  periodButton: {
    flex: 1,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 8,
    backgroundColor: colors.surface,
    alignItems: 'center',
  },
  periodButtonActive: {
    backgroundColor: colors.primary,
  },
  periodButtonText: {
    fontSize: 14,
    color: colors.textSecondary,
  },
  periodButtonTextActive: {
    color: 'black',
    fontWeight: '600',
  },
  earningsSection: {
    paddingHorizontal: 16,
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.text,
    marginBottom: 12,
  },
  earningsCard: {
    backgroundColor: colors.primary,
    borderRadius: 12,
    padding: 24,
    alignItems: 'center',
  },
  earningsAmount: {
    fontSize: 36,
    fontWeight: 'bold',
    color: 'black',
  },
  earningsLabel: {
    fontSize: 14,
    color: 'black',
    opacity: 0.8,
    marginTop: 4,
  },
  metricsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: 16,
    gap: 12,
    marginBottom: 24,
  },
  metricCard: {
    flex: 1,
    minWidth: '45%',
    backgroundColor: colors.surface,
    borderRadius: 12,
    padding: 16,
  },
  metricHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  metricTitle: {
    fontSize: 14,
    color: colors.textSecondary,
    marginLeft: 8,
  },
  metricValue: {
    fontSize: 24,
    fontWeight: 'bold',
    color: colors.text,
  },
  metricSubtitle: {
    fontSize: 12,
    color: colors.textSecondary,
    marginTop: 2,
  },
  performanceSection: {
    paddingHorizontal: 16,
    marginBottom: 24,
  },
  indicatorRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: 8,
    padding: 16,
    marginBottom: 8,
  },
  indicatorLabel: {
    fontSize: 14,
    color: colors.text,
  },
  indicatorValue: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  indicatorPercent: {
    fontSize: 18,
    fontWeight: 'bold',
  },
  chartSection: {
    paddingHorizontal: 16,
    marginBottom: 24,
  },
  chart: {
    marginVertical: 8,
    borderRadius: 16,
  },
  actionsSection: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    gap: 12,
    marginBottom: 32,
  },
  actionButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
    borderRadius: 8,
    padding: 16,
    gap: 8,
  },
  actionButtonText: {
    fontSize: 14,
    color: colors.text,
    fontWeight: '500',
  },
});

export default PerformanceDashboard;
