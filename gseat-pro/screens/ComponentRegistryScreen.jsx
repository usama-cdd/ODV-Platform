// 📂 /valet-pro/screens/ComponentRegistryScreen.jsx
// Component Registry Demo Screen - Shows BricksOS component access

import React, {useState, useEffect} from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
  Alert,
} from 'react-native';
import {COLORS} from '../constants/colors';
import ComponentRegistryService from '../services/componentRegistryService';
import logger from '../utils/logger/LoggerService.js';

const ComponentRegistryScreen = () => {
  const [components, setComponents] = useState([]);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedDomain, setSelectedDomain] = useState('all');

  useEffect(() => {
    loadComponentRegistry();
  }, []);

  const loadComponentRegistry = async () => {
    try {
      setLoading(true);
      logger.debug('🎯 Loading BricksOS component registry...');

      // Load registry and stats
      const [registryData, statsData] = await Promise.all([
        ComponentRegistryService.getComponentRegistry(),
        ComponentRegistryService.getRegistryStats(),
      ]);

      setComponents(registryData);
      setStats(statsData);

      logger.debug(`✅ Loaded ${registryData.length} components from registry`);
    } catch (error) {
      logger.error('❌ Error loading component registry:', error);
      Alert.alert('Error', 'Failed to load component registry');
    } finally {
      setLoading(false);
    }
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    await ComponentRegistryService.getComponentRegistry(true); // Force refresh
    await loadComponentRegistry();
    setRefreshing(false);
  };

  const handleClearCache = async () => {
    Alert.alert(
      'Clear Cache',
);
'This will clear the component registry cache and fetch fresh data.',
      [
        {text: 'Cancel', style: 'cancel'},
        {
          text: 'Clear',
          style: 'destructive',
          onPress: async () => {
            await ComponentRegistryService.clearCache();
            await loadComponentRegistry();
          },
        },
      ],
    );
  };

  const filterComponentsByDomain = domain => {
    if (domain === 'all') {
      return components;
    }
    return components.filter(component => component.domain === domain);
  };

  const renderComponent = ({item}) => (
    <View style={styles.componentCard}>
      <View style={styles.componentHeader}>
        <Text style={styles.componentName}>{item.name}</Text>
        <View
          style={[
            styles.domainBadge,
            {backgroundColor: getDomainColor(item.domain)},
          ]}>
          <Text style={styles.domainText}>{item.domain}</Text>
        </View>
      </View>

      <Text style={styles.componentType}>{item.componentType}</Text>

      {item.metadata?.description && (
        <Text style={styles.componentDescription}>
          {item.metadata.description}
        </Text>
      )}

      <View style={styles.componentFooter}>
        <Text style={styles.componentId}>ID: {item.id}</Text>
        <Text style={styles.lastUpdated}>
          {item.metadata?.lastUpdated
            ? new Date(item.metadata.lastUpdated).toLocaleDateString()
            : 'Unknown'}
        </Text>
      </View>
    </View>
  );

  const renderDomainFilter = () => {
    if (!stats) {
      return null;
    }

    const domains = ['all', ...Object.keys(stats.domainBreakdown)];

    return (
      <View style={styles.filterContainer}>
        <FlatList
          horizontal
          data={domains}
          showsHorizontalScrollIndicator={false}
          keyExtractor={item => item}
          renderItem={({item}) => (
            <TouchableOpacity
              style={[
                styles.filterButton,
                selectedDomain === item && styles.filterButtonActive,
              ]}
              onPress={() => setSelectedDomain(item)}>
              <Text
                style={[
                  styles.filterText,
                  selectedDomain === item && styles.filterTextActive,
                ]}>
                {item === 'all' ? 'All' : item}
                {item !== 'all' && ` (${stats.domainBreakdown[item]})`}
              </Text>
            </TouchableOpacity>
          )}
        />
      </View>
    );
  };

  const renderStats = () => {
    if (!stats) {
      return null;
    }

    return (
      <View style={styles.statsContainer}>
        <Text style={styles.statsTitle}>Registry Statistics</Text>
        <View style={styles.statsRow}>
          <View style={styles.statItem}>
            <Text style={styles.statValue}>{stats.totalComponents}</Text>
            <Text style={styles.statLabel}>Components</Text>
          </View>
          <View style={styles.statItem}>
            <Text style={styles.statValue}>{stats.totalDomains}</Text>
            <Text style={styles.statLabel}>Domains</Text>
          </View>
          <View style={styles.statItem}>
            <Text style={styles.statValue}>
              {stats.lastUpdated !== 'Never'
                ? new Date(stats.lastUpdated).toLocaleDateString()
                : 'Never'}
            </Text>
            <Text style={styles.statLabel}>Last Updated</Text>
          </View>
        </View>
      </View>
    );
  };

  const getDomainColor = domain => {
    const colors = {
      badges: '#9B59B6',
      assignments: '#3498DB',
      calm: '#27AE60',
      clients: '#E74C3C',
      contracts: '#F39C12',
      default: '#95A5A6',
    };
    return colors[domain] || colors.default;
  };

  const filteredComponents = filterComponentsByDomain(selectedDomain);

  if (loading) {
    return (
      <View style={[styles.container, styles.centered]}>
        <ActivityIndicator size="large" color={COLORS.vegasGold} />
        <Text style={styles.loadingText}>Loading BricksOS Registry...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>BricksOS Component Registry</Text>
        <TouchableOpacity style={styles.clearButton} onPress={handleClearCache}>
          <Text style={styles.clearButtonText}>Clear Cache</Text>
        </TouchableOpacity>
      </View>

      {renderStats()}
      {renderDomainFilter()}

      <FlatList
        data={filteredComponents}
        keyExtractor={item => item.id}
        renderItem={renderComponent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            tintColor={COLORS.vegasGold}
          />
        }
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <Text style={styles.emptyText}>No components found</Text>
          </View>
        }
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.darkBg,
  },
  centered: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.cardBackground,
  },
  title: {
    fontSize: 22,
    color: COLORS.vegasGold,
    fontWeight: 'bold',
  },
  clearButton: {
    backgroundColor: COLORS.error,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
  },
  clearButtonText: {
    color: COLORS.textPrimary,
    fontSize: 12,
    fontWeight: 'bold',
  },
  loadingText: {
    color: COLORS.vegasGold,
    marginTop: 12,
    fontSize: 16,
  },
  statsContainer: {
    backgroundColor: COLORS.cardBackground,
    margin: 16,
    padding: 16,
    borderRadius: 8,
  },
  statsTitle: {
    fontSize: 18,
    color: COLORS.textPrimary,
    fontWeight: 'bold',
    marginBottom: 12,
  },
  statsRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
  },
  statItem: {
    alignItems: 'center',
  },
  statValue: {
    fontSize: 20,
    color: COLORS.vegasGold,
    fontWeight: 'bold',
  },
  statLabel: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginTop: 4,
  },
  filterContainer: {
    paddingHorizontal: 16,
    marginBottom: 16,
  },
  filterButton: {
    backgroundColor: COLORS.cardBackground,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    marginRight: 8,
  },
  filterButtonActive: {
    backgroundColor: COLORS.vegasGold,
  },
  filterText: {
    color: COLORS.textSecondary,
    fontSize: 14,
  },
  filterTextActive: {
    color: COLORS.darkBg,
    fontWeight: 'bold',
  },
  componentCard: {
    backgroundColor: COLORS.cardBackground,
    marginHorizontal: 16,
    marginBottom: 12,
    padding: 16,
    borderRadius: 8,
    borderLeftWidth: 4,
    borderLeftColor: COLORS.vegasGold,
  },
  componentHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  componentName: {
    fontSize: 16,
    color: COLORS.textPrimary,
    fontWeight: 'bold',
    flex: 1,
  },
  domainBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  domainText: {
    color: COLORS.textPrimary,
    fontSize: 10,
    fontWeight: 'bold',
  },
  componentType: {
    fontSize: 14,
    color: COLORS.vegasGold,
    marginBottom: 4,
  },
  componentDescription: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginBottom: 8,
    lineHeight: 16,
  },
  componentFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  componentId: {
    fontSize: 10,
    color: COLORS.textSecondary,
    flex: 1,
  },
  lastUpdated: {
    fontSize: 10,
    color: COLORS.textSecondary,
  },
  emptyContainer: {
    padding: 40,
    alignItems: 'center',
  },
  emptyText: {
    color: COLORS.textSecondary,
    fontSize: 16,
  },
});

export default ComponentRegistryScreen;
