import React, {useState, useEffect, useMemo} from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Dimensions,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import Svg, {Circle, Path, G, Text as SvgText, Line} from 'react-native-svg';
import logger from '../../utils/logger/LoggerService.js';

const {width: screenWidth} = Dimensions.get('window');

/**
 * DotsEarningsDashboard - Dots.dev inspired earnings visualization
 *
 * Features:
 * - Beautiful dot matrix earnings visualization
 * - Real-time tip tracking
 * - Weekly/monthly earnings charts
 * - Early cashout UI integration
 * - Gamified progress indicators
 * - Interactive earnings breakdown
 */
const DotsEarningsDashboard = ({valetId, onEarlyCashoutPress}) => {
  const [earningsData, setEarningsData] = useState(null);
  const [timeframe, setTimeframe] = useState('week'); // week, month, year
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedDot, setSelectedDot] = useState(null);

  // Chart dimensions
  const chartWidth = screenWidth - 40;
  const chartHeight = 200;
  const dotSize = 4;
  const dotSpacing = 8;

  useEffect(() => {
    loadEarningsData();
  }, [valetId, timeframe]);

  /**
   * Load earnings data from service
   */
  const loadEarningsData = async () => {
    try {
      setLoading(true);

      // Mock earnings data - would integrate with actual earnings service
      const mockData = generateMockEarningsData(timeframe);
      setEarningsData(mockData);

      logger.debug('Earnings data loaded:', mockData);
    } catch (error) {
      logger.error('Error loading earnings data:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  /**
   * Handle refresh gesture
   */
  const onRefresh = async () => {
    setRefreshing(true);
    await loadEarningsData();
  };

  /**
   * Generate dots visualization data
   */
  const dotsVisualizationData = useMemo(() => {
    if (!earningsData) {
      return [];
    }

    const dotsPerRow = Math.floor(chartWidth / dotSpacing);
    const maxDots = Math.floor((chartHeight - 40) / dotSpacing) * dotsPerRow;
    const totalEarnings = earningsData.totalEarnings;
    const maxValue = Math.max(totalEarnings, 1000); // Minimum scale

    const dots = [];
    const dotValue = maxValue / maxDots;
    const activeDots = Math.floor(totalEarnings / dotValue);

    earningsData.dailyBreakdown.forEach((day, dayIndex) => {
      const dayDots = Math.floor(day.total / dotValue);
      const dayStartIndex = dots.length;

      // Add dots for this day
      for (let i = 0; i < dayDots; i++) {
        const dotIndex = dayStartIndex + i;
        const row = Math.floor(dotIndex / dotsPerRow);
        const col = dotIndex % dotsPerRow;

        dots.push({
          id: `${dayIndex}-${i}`,
          x: col * dotSpacing + dotSpacing / 2,
          y: row * dotSpacing + dotSpacing / 2,
          value: dotValue,
          day: dayIndex,
          dayData: day,
          active: dotIndex < activeDots,
          type: getDotType(day, i, dayDots),
        });
      }
    });

    return dots;
  }, [earningsData, chartWidth, chartHeight]);

  /**
   * Get dot type for color coding
   */
  const getDotType = (dayData, dotIndex, totalDayDots) => {
    const tipRatio = dayData.tips / dayData.total;
    const bonusRatio = dayData.bonuses / dayData.total;

    if (bonusRatio > 0.3) {
      return 'bonus';
    }
    if (tipRatio > 0.4) {
      return 'tips';
    }
    return 'base';
  };

  /**
   * Get dot color based on type
   */
  const getDotColor = dot => {
    if (!dot.active) {
      return '#333';
    }

    switch (dot.type) {
      case 'bonus':
        return '#FFD700'; // Gold for bonuses
      case 'tips':
        return '#4CAF50'; // Green for tips
      case 'base':
        return '#AEA36D'; // Vegas gold for base pay
      default:
        return '#AEA36D';
    }
  };

  /**
   * Handle dot press for details
   */
  const handleDotPress = dot => {
    setSelectedDot(dot);
    logger.debug('Dot selected:', dot);
  };

  /**
   * Render dots visualization
   */
  const renderDotsVisualization = () => {
    return (
      <View style={styles.chartContainer}>
        <Text style={styles.chartTitle}>Earnings Visualization</Text>
        <View style={styles.chartLegend}>
          <View style={styles.legendItem}>
            <View style={[styles.legendDot, {backgroundColor: '#AEA36D'}]} />
            <Text style={styles.legendText}>Base Pay</Text>
          </View>
          <View style={styles.legendItem}>
            <View style={[styles.legendDot, {backgroundColor: '#4CAF50'}]} />
            <Text style={styles.legendText}>Tips</Text>
          </View>
          <View style={styles.legendItem}>
            <View style={[styles.legendDot, {backgroundColor: '#FFD700'}]} />
            <Text style={styles.legendText}>Bonuses</Text>
          </View>
        </View>

        <Svg width={chartWidth} height={chartHeight} style={styles.chart}>
          <G>
            {dotsVisualizationData.map(dot => (
              <Circle
                key={dot.id}
                cx={dot.x}
                cy={dot.y}
                r={dotSize}
                fill={getDotColor(dot)}
                opacity={dot.active ? 1 : 0.3}
                onPress={() => handleDotPress(dot)}
              />
            ))}
          </G>
        </Svg>

        {selectedDot && (
          <View style={styles.dotDetails}>
            <Text style={styles.dotDetailsText}>
              Day {selectedDot.day + 1}: ${selectedDot.dayData.total.toFixed(2)}
            </Text>
            <Text style={styles.dotDetailsSubtext}>
              Base: ${selectedDot.dayData.base.toFixed(2)} |
              {selectedDot.dayData.tips.toFixed(2)} | Bonuses: $
              {selectedDot.dayData.bonuses.toFixed(2)}
            </Text>
          </View>
        )}
      </View>
    );
  };

  /**
   * Render earnings summary cards
   */
  const renderEarningsSummary = () => {
    if (!earningsData) {
      return null;
    }

    return (
      <View style={styles.summaryContainer}>
        <View style={styles.summaryCard}>
          <Icon name="cash-multiple" size={24} color="#AEA36D" />
          <Text style={styles.summaryValue}>
            ${earningsData.totalEarnings.toFixed(2)}
          </Text>
          <Text style={styles.summaryLabel}>Total Earnings</Text>
        </View>

        <View style={styles.summaryCard}>
          <Icon name="trending-up" size={24} color="#4CAF50" />
          <Text style={styles.summaryValue}>
            ${earningsData.averageDaily.toFixed(2)}
          </Text>
          <Text style={styles.summaryLabel}>Daily Average</Text>
        </View>

        <View style={styles.summaryCard}>
          <Icon name="gift" size={24} color="#FFD700" />
          <Text style={styles.summaryValue}>
            ${earningsData.totalTips.toFixed(2)}
          </Text>
          <Text style={styles.summaryLabel}>Tips Earned</Text>
        </View>
      </View>
    );
  };

  /**
   * Render progress indicators
   */
  const renderProgressIndicators = () => {
    if (!earningsData) {
      return null;
    }

    const weeklyGoal = 1000; // Would come from user preferences
    const progress = Math.min(earningsData.totalEarnings / weeklyGoal, 1);
    const progressColor =
      progress >= 1 ? '#4CAF50' : progress >= 0.7 ? '#FFD700' : '#AEA36D';

    return (
      <View style={styles.progressContainer}>
        <View style={styles.progressHeader}>
          <Text style={styles.progressTitle}>Weekly Goal Progress</Text>
          <Text style={styles.progressPercentage}>
            {(progress * 100).toFixed(0)}%
          </Text>
        </View>

        <View style={styles.progressBar}>
          <View
            style={[
              styles.progressFill,
              {
                width: `${progress * 100}%`,
                backgroundColor: progressColor,
              },
            ]}
          />
        </View>

        <View style={styles.progressLabels}>
          <Text style={styles.progressLabelLeft}>
            ${earningsData.totalEarnings.toFixed(2)}
          </Text>
          <Text style={styles.progressLabelRight}>
            ${weeklyGoal.toFixed(2)}
          </Text>
        </View>
      </View>
    );
  };

  /**
   * Render timeframe selector
   */
  const renderTimeframeSelector = () => {
    const timeframes = [
      {key: 'week', label: 'This Week', icon: 'calendar-week'},
      {key: 'month', label: 'This Month', icon: 'calendar-month'},
      {key: 'year', label: 'This Year', icon: 'calendar-year'},
    ];

    return (
      <View style={styles.timeframeSelector}>
        {timeframes.map(tf => (
          <TouchableOpacity
            key={tf.key}
            style={[
              styles.timeframeButton,
              timeframe === tf.key && styles.timeframeButtonActive,
            ]}
            onPress={() => setTimeframe(tf.key)}>
            <Icon
              name={tf.icon}
              size={16}
              color={timeframe === tf.key ? '#000' : '#AEA36D'}
            />
            <Text
              style={[
                styles.timeframeButtonText,
                timeframe === tf.key && styles.timeframeButtonTextActive,
              ]}>
              {tf.label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>
    );
  };

  /**
   * Render early cashout section
   */
  const renderEarlyCashout = () => {
    if (!earningsData || earningsData.availableForCashout <= 0) {
      return null;
    }

    return (
      <View style={styles.cashoutContainer}>
        <View style={styles.cashoutHeader}>
          <Icon name="cash-fast" size={24} color="#4CAF50" />
          <View style={styles.cashoutHeaderText}>
            <Text style={styles.cashoutTitle}>Early Cashout Available</Text>
            <Text style={styles.cashoutSubtitle}>
              ${earningsData.availableForCashout.toFixed(2)} ready now
            </Text>
          </View>
        </View>

        <TouchableOpacity
          style={styles.cashoutButton}
          onPress={onEarlyCashoutPress}>
          <Icon name="bank-transfer" size={20} color="#FFF" />
          <Text style={styles.cashoutButtonText}>Get Paid Now</Text>
        </TouchableOpacity>
      </View>
    );
  };

  /**
   * Render real-time tips section
   */
  const renderRealtimeTips = () => {
    if (!earningsData || !earningsData.recentTips.length) {
      return null;
    }

    return (
      <View style={styles.tipsContainer}>
        <Text style={styles.tipsTitle}>Recent Tips</Text>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.tipsScrollView}>
          {earningsData.recentTips.map((tip, index) => (
            <View key={index} style={styles.tipItem}>
              <View style={styles.tipAmount}>
                <Text style={styles.tipValue}>+${tip.amount.toFixed(2)}</Text>
              </View>
              <Text style={styles.tipTime}>
                {new Date(tip.timestamp).toLocaleTimeString()}
              </Text>
              <Text style={styles.tipClient}>{tip.clientName}</Text>
            </View>
          ))}
        </ScrollView>
      </View>
    );
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#AEA36D" />
        <Text style={styles.loadingText}>Loading earnings data...</Text>
      </View>
    );
  }

  return (
    <ScrollView
      style={styles.container}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={onRefresh}
          tintColor="#AEA36D"
        />
      }>
      {/* Header */}
      <View style={styles.header}>
        <Icon name="chart-donut" size={28} color="#AEA36D" />
        <Text style={styles.headerTitle}>Earnings Dashboard</Text>
      </View>

      {/* Timeframe Selector */}
      {renderTimeframeSelector()}

      {/* Earnings Summary */}
      {renderEarningsSummary()}

      {/* Progress Indicators */}
      {renderProgressIndicators()}

      {/* Dots Visualization */}
      {renderDotsVisualization()}

      {/* Real-time Tips */}
      {renderRealtimeTips()}

      {/* Early Cashout */}
      {renderEarlyCashout()}
    </ScrollView>
  );
};

/**
 * Generate mock earnings data for demonstration
 */
const generateMockEarningsData = timeframe => {
  const days = timeframe === 'week' ? 7 : timeframe === 'month' ? 30 : 365;
  const dailyBreakdown = [];
  let totalEarnings = 0;
  let totalTips = 0;
  const recentTips = [];

  for (let i = 0; i < days; i++) {
    const base = Math.random() * 100 + 50;
    const tips = Math.random() * 80 + 20;
    const bonuses = Math.random() < 0.3 ? Math.random() * 50 : 0;
    const dayTotal = base + tips + bonuses;

    dailyBreakdown.push({
      date: new Date(Date.now() - (days - i) * 24 * 60 * 60 * 1000),
      base,
      tips,
      bonuses,
      total: dayTotal,
    });

    totalEarnings += dayTotal;
    totalTips += tips;

    // Add some recent tips
    if (i >= days - 3) {
      const tipCount = Math.floor(Math.random() * 4) + 1;
      for (let j = 0; j < tipCount; j++) {
        recentTips.push({
          amount: Math.random() * 20 + 5,
          timestamp: Date.now() - Math.random() * 24 * 60 * 60 * 1000,
          clientName: ['HDV', 'BCP', 'RCP', 'WGC'][
            Math.floor(Math.random() * 4)
          ],
        });
      }
    }
  }

  return {
    totalEarnings,
    totalTips,
    averageDaily: totalEarnings / days,
    dailyBreakdown,
    availableForCashout: totalEarnings * 0.8, // 80% available for early cashout
    recentTips: recentTips
      .slice(0, 10)
      .sort((a, b) => b.timestamp - a.timestamp),
  };
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#121212',
    padding: 20,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#121212',
  },
  loadingText: {
    color: '#FFF',
    marginTop: 10,
    fontSize: 16,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 20,
  },
  headerTitle: {
    color: '#AEA36D',
    fontSize: 24,
    fontWeight: 'bold',
    marginLeft: 10,
  },
  timeframeSelector: {
    flexDirection: 'row',
    backgroundColor: '#2A2A2A',
    borderRadius: 10,
    padding: 5,
    marginBottom: 20,
  },
  timeframeButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    borderRadius: 8,
  },
  timeframeButtonActive: {
    backgroundColor: '#AEA36D',
  },
  timeframeButtonText: {
    color: '#AEA36D',
    fontSize: 12,
    marginLeft: 5,
    fontWeight: '500',
  },
  timeframeButtonTextActive: {
    color: '#000',
  },
  summaryContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 20,
  },
  summaryCard: {
    flex: 1,
    backgroundColor: '#2A2A2A',
    borderRadius: 15,
    padding: 15,
    alignItems: 'center',
    marginHorizontal: 5,
  },
  summaryValue: {
    color: '#FFF',
    fontSize: 18,
    fontWeight: 'bold',
    marginTop: 5,
  },
  summaryLabel: {
    color: '#A0A0A0',
    fontSize: 12,
    marginTop: 3,
    textAlign: 'center',
  },
  progressContainer: {
    backgroundColor: '#2A2A2A',
    borderRadius: 15,
    padding: 15,
    marginBottom: 20,
  },
  progressHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  progressTitle: {
    color: '#FFF',
    fontSize: 16,
    fontWeight: 'bold',
  },
  progressPercentage: {
    color: '#AEA36D',
    fontSize: 16,
    fontWeight: 'bold',
  },
  progressBar: {
    height: 8,
    backgroundColor: '#444',
    borderRadius: 4,
    overflow: 'hidden',
    marginBottom: 8,
  },
  progressFill: {
    height: '100%',
    borderRadius: 4,
  },
  progressLabels: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  progressLabelLeft: {
    color: '#FFF',
    fontSize: 12,
  },
  progressLabelRight: {
    color: '#A0A0A0',
    fontSize: 12,
  },
  chartContainer: {
    backgroundColor: '#2A2A2A',
    borderRadius: 15,
    padding: 15,
    marginBottom: 20,
  },
  chartTitle: {
    color: '#FFF',
    fontSize: 16,
    fontWeight: 'bold',
    marginBottom: 10,
  },
  chartLegend: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginBottom: 15,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  legendDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginRight: 5,
  },
  legendText: {
    color: '#A0A0A0',
    fontSize: 10,
  },
  chart: {
    backgroundColor: '#333',
    borderRadius: 10,
    marginBottom: 10,
  },
  dotDetails: {
    backgroundColor: '#444',
    borderRadius: 8,
    padding: 10,
  },
  dotDetailsText: {
    color: '#FFF',
    fontSize: 14,
    fontWeight: 'bold',
  },
  dotDetailsSubtext: {
    color: '#A0A0A0',
    fontSize: 12,
    marginTop: 2,
  },
  tipsContainer: {
    backgroundColor: '#2A2A2A',
    borderRadius: 15,
    padding: 15,
    marginBottom: 20,
  },
  tipsTitle: {
    color: '#FFF',
    fontSize: 16,
    fontWeight: 'bold',
    marginBottom: 10,
  },
  tipsScrollView: {
    flexDirection: 'row',
  },
  tipItem: {
    backgroundColor: '#4CAF50',
    borderRadius: 10,
    padding: 10,
    marginRight: 10,
    alignItems: 'center',
    minWidth: 80,
  },
  tipAmount: {
    backgroundColor: 'rgba(255,255,255,0.2)',
    borderRadius: 15,
    paddingHorizontal: 8,
    paddingVertical: 2,
    marginBottom: 5,
  },
  tipValue: {
    color: '#FFF',
    fontSize: 12,
    fontWeight: 'bold',
  },
  tipTime: {
    color: '#FFF',
    fontSize: 10,
    opacity: 0.8,
  },
  tipClient: {
    color: '#FFF',
    fontSize: 9,
    opacity: 0.7,
    marginTop: 2,
  },
  cashoutContainer: {
    backgroundColor: '#1A4A3A',
    borderRadius: 15,
    padding: 15,
    marginBottom: 20,
    borderLeftWidth: 4,
    borderLeftColor: '#4CAF50',
  },
  cashoutHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 15,
  },
  cashoutHeaderText: {
    marginLeft: 10,
    flex: 1,
  },
  cashoutTitle: {
    color: '#FFF',
    fontSize: 16,
    fontWeight: 'bold',
  },
  cashoutSubtitle: {
    color: '#4CAF50',
    fontSize: 14,
    marginTop: 2,
  },
  cashoutButton: {
    backgroundColor: '#4CAF50',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    borderRadius: 10,
  },
  cashoutButtonText: {
    color: '#FFF',
    fontSize: 16,
    fontWeight: 'bold',
    marginLeft: 8,
  },
});

export default DotsEarningsDashboard;
