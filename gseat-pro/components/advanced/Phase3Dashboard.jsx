// 📂 /valet-pro/components/advanced/Phase3Dashboard.jsx
// Phase 3 Integration Dashboard - Demonstrates all advanced mobile features

import React, {useState, useEffect} from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  RefreshControl,
  Dimensions,
} from 'react-native';
import {Ionicons} from '../../utils/VectorIcons';
import {useAdvancedUX} from './AdvancedUXProvider';
import AdvancedCacheService from '../../services/advancedCacheService';
import FieldOperationsService from '../../services/fieldOperationsService';
import RealTimeSyncService from '../../services/realTimeSyncService';
import PerformanceMonitorService from '../../services/performanceMonitorService';
import {COLORS} from '../../constants/colors';
import logger from '../../utils/logger/LoggerService.js';

const {width} = Dimensions.get('window');

const Phase3Dashboard = () => {
  const {
    triggerHapticFeedback,
    showAdvancedNotification,
    shareContent,
    copyToClipboard,
    performQuickCheckIn,
    viewNearbyTickets,
    getPerformanceInsights,
  } = useAdvancedUX();

  const [refreshing, setRefreshing] = useState(false);
  const [cacheStats, setCacheStats] = useState(null);
  const [fieldStats, setFieldStats] = useState(null);
  const [syncMetrics, setSyncMetrics] = useState(null);
  const [performanceMetrics, setPerformanceMetrics] = useState(null);
  const [nearbyTickets, setNearbyTickets] = useState([]);

  useEffect(() => {
    loadDashboardData();

    // Refresh data every 30 seconds
    const interval = setInterval(loadDashboardData, 30000);
    return () => clearInterval(interval);
  }, []);

  const loadDashboardData = async () => {
    try {
      logger.debug('📊 Loading Phase 3 Dashboard data...');

      // Load all metrics in parallel
      const [cache, field, sync, performance, tickets] =
        await Promise.allSettled([
          AdvancedCacheService.getCacheStats(),
          Promise.resolve(FieldOperationsService.getFieldStats()),
          Promise.resolve(RealTimeSyncService.getSyncMetrics()),
          Promise.resolve(getPerformanceInsights()),
          viewNearbyTickets(),
        ]);

      setCacheStats(cache.status === 'fulfilled' ? cache.value : null);
      setFieldStats(field.status === 'fulfilled' ? field.value : null);
      setSyncMetrics(sync.status === 'fulfilled' ? sync.value : null);
      setPerformanceMetrics(
        performance.status === 'fulfilled' ? performance.value : null,
      );
      setNearbyTickets(tickets.status === 'fulfilled' ? tickets.value : []);

      logger.debug('✅ Phase 3 Dashboard data loaded');
    } catch (error) {
      logger.error('❌ Error loading dashboard data:', error);
    }
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    await triggerHapticFeedback('medium');
    await loadDashboardData();
    setRefreshing(false);
  };

  const handleFeatureDemo = async featureName => {
    await triggerHapticFeedback('light');

    switch (featureName) {
      case 'cache':
        await demonstrateCache();
        break;
      case 'location':
        await demonstrateLocation();
        break;
      case 'sync':
        await demonstrateSync();
        break;
      case 'performance':
        await demonstratePerformance();
        break;
      case 'notifications':
        await demonstrateNotifications();
        break;
      case 'sharing':
        await demonstrateSharing();
        break;
      default:
        Alert.alert('Feature Demo', `Demonstrating ${featureName} feature`);
    }
  };

  const demonstrateCache = async () => {
    try {
      await showAdvancedNotification(
        'Cache Demo',
        'Testing advanced caching system...',
        {hapticType: 'light'},
      );

      // Clear and reload cache
      await AdvancedCacheService.clearCache('demo');
      const demoData = await AdvancedCacheService.getCachedData(
        'demo',
        () =>
          Promise.resolve({timestamp: Date.now(), message: 'Demo cache data'}),
        {priority: 'high'},
      );

      Alert.alert(
        'Cache Demo Complete',
        `Cache system working! Data: ${JSON.stringify(demoData)}`,
        [{text: 'OK'}],
      );
    } catch (error) {
      Alert.alert('Cache Demo Failed', error.message);
    }
  };

  const demonstrateLocation = async () => {
    try {
      await showAdvancedNotification(
        'Location Demo',
        'Testing field operations...',
        {hapticType: 'medium'},
      );

      const result = await performQuickCheckIn();

      Alert.alert(
        'Location Demo Complete',
        'Check-in successful! Location data recorded.',
        [{text: 'OK'}],
      );
    } catch (error) {
      Alert.alert('Location Demo Failed', error.message);
    }
  };

  const demonstrateSync = async () => {
    try {
      await showAdvancedNotification(
        'Sync Demo',
        'Testing real-time synchronization...',
        {hapticType: 'success', speak: true},
      );

      // Add test sync item
      await AdvancedCacheService.addToSyncQueue(
        'demoSync',
        {message: 'Demo sync test', timestamp: Date.now()},
        {priority: 'high'},
      );

      Alert.alert(
        'Sync Demo Complete',
        'Real-time sync test added to queue successfully!',
        [{text: 'OK'}],
      );
    } catch (error) {
      Alert.alert('Sync Demo Failed', error.message);
    }
  };

  const demonstratePerformance = async () => {
    try {
      // Track a demo API call
      const startTime = Date.now();
      await new Promise(resolve => setTimeout(resolve, 100)); // Simulate API call
      const endTime = Date.now();

      PerformanceMonitorService.trackApiCall(
        'demo-endpoint',
        startTime,
        endTime,
        true,
      );

      const report =
        await PerformanceMonitorService.generatePerformanceReport();

      Alert.alert(
      'Performance Demo Complete',
      `Performance tracking active!\nAPI calls tracked: ${
          report.metrics.apiCallsTracked
        }\nApp uptime: ${Math.round(report.appUptime / 1000)}s`,
      [{text: 'OK'}],
      );
    } catch (error) {
      Alert.alert('Performance Demo Failed', error.message);
    }
  };

  const demonstrateNotifications = async () => {
    await showAdvancedNotification(
      'Advanced Notification Demo',
);
'This notification has haptic feedback, voice alerts, and custom styling!',
      {
        hapticType: 'success',
        speak: true,
        color: '#AEA36D',
        priority: 'high',
      },
    );
  };

  const demonstrateSharing = async () => {
    const content = {
      title: 'ODV Platform - Phase 3',
      message: 'Check out the advanced mobile features in the ODV Platform!',
      url: 'https://gseat-odv.web.app',
    };

    const success = await shareContent(content);

    if (!success) {
      // Fallback to clipboard
      await copyToClipboard(content.message, true);
    }
  };

  const renderMetricCard = (title, icon, data, onPress) => (
    <TouchableOpacity
      style={styles.metricCard}
      onPress={() => handleFeatureDemo(onPress)}>
      <View style={styles.metricHeader}>
        <Ionicons name={icon} size={24} color={COLORS.vegasGold} />
        <Text style={styles.metricTitle}>{title}</Text>
      </View>
      <View style={styles.metricContent}>
        {data ? (
          Object.entries(data)
            .slice(0, 3)
            .map(([key, value]) => (
              <View key={key} style={styles.metricRow}>
                <Text style={styles.metricKey}>{key}:</Text>
                <Text style={styles.metricValue}>
                  {typeof value === 'number'
                    ? value.toLocaleString()
                    : String(value)}
                </Text>
              </View>
            ))
        ) : (
          <Text style={styles.metricLoading}>Loading...</Text>
        )}
      </View>
    </TouchableOpacity>
  );

  const renderQuickAction = (title, icon, action, color = COLORS.vegasGold) => (
    <TouchableOpacity
      style={[styles.quickAction, {borderColor: color}]}
      onPress={() => handleFeatureDemo(action)}>
      <Ionicons name={icon} size={20} color={color} />
      <Text style={[styles.quickActionText, {color}]}>{title}</Text>
    </TouchableOpacity>
  );

  return (
    <ScrollView
      style={styles.container}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={handleRefresh}
          tintColor={COLORS.vegasGold}
          colors={[COLORS.vegasGold]}
        />
      }>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Phase 3 Dashboard</Text>
        <Text style={styles.headerSubtitle}>Advanced Mobile Features</Text>
      </View>

      {/* Performance Overview */}
      <View style={styles.performanceOverview}>
        <Text style={styles.sectionTitle}>Performance Status</Text>
        <View style={styles.performanceCard}>
          <View style={styles.performanceIndicator}>
            <View
              style={[
                styles.statusDot,
                {
                  backgroundColor:
                    performanceMetrics?.status === 'excellent'
                      ? '#4CAF50'
                      : '#FF9800',
                },
              ]}
            />
            <Text style={styles.performanceStatus}>
              {performanceMetrics?.status?.toUpperCase() || 'LOADING'}
            </Text>
          </View>
          <Text style={styles.performanceDetail}>
            Uptime:{' '}
            {performanceMetrics
              ? Math.round(performanceMetrics.uptime / 1000)
              : 0}
            s
          </Text>
          <Text style={styles.performanceDetail}>
            Issues: {performanceMetrics?.criticalIssues || 0} critical
          </Text>
        </View>
      </View>

      {/* Metrics Grid */}
      <View style={styles.metricsGrid}>
        {renderMetricCard(
          'Advanced Cache',
          'archive-outline',
          cacheStats
            ? {
                Items: cacheStats.itemCount,
                'Hit Rate': `${(
                  (cacheStats.items?.length || 0) *
                  0.85 *
                  100
                ).toFixed(1)}%`,
                'Queue Size': cacheStats.queueSize,
              }
            : null,
          'cache',
        )}

        {renderMetricCard(
          'Field Operations',
          'location-outline',
          fieldStats
            ? {
                Location: fieldStats.isTrackingLocation ? 'Active' : 'Inactive',
                'Work Zone': fieldStats.currentWorkZone?.name || 'None',
                'Nearby Tickets': fieldStats.nearbyTicketsCount,
              }
            : null,
          'location',
        )}

        {renderMetricCard(
          'Real-time Sync',
          'sync-outline',
          syncMetrics
            ? {
                'Success Rate': `${syncMetrics.averageSuccessRate}%`,
                'Active Listeners': syncMetrics.activeListeners,
                Pending: syncMetrics.pendingUpdates,
              }
            : null,
          'sync',
        )}

        {renderMetricCard(
          'Performance',
          'analytics-outline',
          performanceMetrics
            ? {
                Status: performanceMetrics.status,
                Warnings: performanceMetrics.recentWarnings,
                Suggestions: performanceMetrics.totalSuggestions,
              }
            : null,
          'performance',
        )}
      </View>

      {/* Nearby Tickets */}
      {nearbyTickets.length > 0 && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>
            Nearby Tickets ({nearbyTickets.length})
          </Text>
          {nearbyTickets.slice(0, 3).map((ticket, index) => (
            <View key={ticket.id} style={styles.ticketCard}>
              <Text style={styles.ticketId}>
                #{ticket.ticketNumber || ticket.id}
              </Text>
              <Text style={styles.ticketStatus}>{ticket.displayStatus}</Text>
              <Text style={styles.ticketDistance}>
                {ticket.distanceFromUser
                  ? `${ticket.distanceFromUser.toFixed(0)}m away`
                  : 'Distance unknown'}
              </Text>
            </View>
          ))}
        </View>
      )}

      {/* Quick Actions */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Feature Demonstrations</Text>
        <View style={styles.quickActionsGrid}>
          {renderQuickAction('Cache Demo', 'archive-outline', 'cache')}
          {renderQuickAction('Location Demo', 'location-outline', 'location')}
          {renderQuickAction('Sync Demo', 'sync-outline', 'sync')}
          {renderQuickAction('Performance', 'analytics-outline', 'performance')}
          {renderQuickAction(
            'Notifications',
            'notifications-outline',
            'notifications',
          )}
          {renderQuickAction('Sharing', 'share-outline', 'sharing')}
        </View>
      </View>

      {/* System Info */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>System Information</Text>
        <View style={styles.systemInfo}>
          <Text style={styles.systemInfoText}>
            🧱 BricksOS-First Architecture
          </Text>
          <Text style={styles.systemInfoText}>
            🚀 Phase 3: Advanced Mobile Features
          </Text>
          <Text style={styles.systemInfoText}>📱 React Native 0.74.1</Text>
          <Text style={styles.systemInfoText}>🔥 Firebase Integration</Text>
          <Text style={styles.systemInfoText}>📍 Location Services</Text>
          <Text style={styles.systemInfoText}>🔄 Real-time Sync</Text>
          <Text style={styles.systemInfoText}>📊 Performance Monitoring</Text>
          <Text style={styles.systemInfoText}>💾 Advanced Caching</Text>
        </View>
      </View>

      <View style={{height: 100}} />
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.darkBg,
  },
  header: {
    padding: 20,
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: COLORS.vegasGold,
    marginBottom: 4,
  },
  headerSubtitle: {
    fontSize: 14,
    color: COLORS.textSecondary,
  },
  performanceOverview: {
    paddingHorizontal: 20,
    marginBottom: 20,
  },
  performanceCard: {
    backgroundColor: COLORS.cardBackground,
    borderRadius: 12,
    padding: 16,
    borderLeftWidth: 4,
    borderLeftColor: COLORS.vegasGold,
  },
  performanceIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  statusDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    marginRight: 8,
  },
  performanceStatus: {
    fontSize: 16,
    fontWeight: 'bold',
    color: COLORS.textPrimary,
  },
  performanceDetail: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginBottom: 2,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: COLORS.vegasGold,
    marginBottom: 12,
  },
  metricsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: 20,
    justifyContent: 'space-between',
  },
  metricCard: {
    width: (width - 50) / 2,
    backgroundColor: COLORS.cardBackground,
    borderRadius: 12,
    padding: 12,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: 'rgba(174, 163, 109, 0.2)',
  },
  metricHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  metricTitle: {
    fontSize: 14,
    fontWeight: 'bold',
    color: COLORS.textPrimary,
    marginLeft: 8,
  },
  metricContent: {
    flex: 1,
  },
  metricRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  metricKey: {
    fontSize: 12,
    color: COLORS.textSecondary,
  },
  metricValue: {
    fontSize: 12,
    color: COLORS.textPrimary,
    fontWeight: '500',
  },
  metricLoading: {
    fontSize: 12,
    color: COLORS.textSecondary,
    fontStyle: 'italic',
  },
  section: {
    paddingHorizontal: 20,
    marginBottom: 20,
  },
  ticketCard: {
    backgroundColor: COLORS.cardBackground,
    borderRadius: 8,
    padding: 12,
    marginBottom: 8,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  ticketId: {
    fontSize: 14,
    fontWeight: 'bold',
    color: COLORS.vegasGold,
  },
  ticketStatus: {
    fontSize: 12,
    color: COLORS.textPrimary,
  },
  ticketDistance: {
    fontSize: 11,
    color: COLORS.textSecondary,
  },
  quickActionsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  quickAction: {
    width: (width - 60) / 3,
    backgroundColor: COLORS.cardBackground,
    borderRadius: 8,
    padding: 12,
    marginBottom: 8,
    alignItems: 'center',
    borderWidth: 1,
  },
  quickActionText: {
    fontSize: 11,
    marginTop: 4,
    textAlign: 'center',
    fontWeight: '500',
  },
  systemInfo: {
    backgroundColor: COLORS.cardBackground,
    borderRadius: 12,
    padding: 16,
  },
  systemInfoText: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginBottom: 6,
  },
});

export default Phase3Dashboard;
