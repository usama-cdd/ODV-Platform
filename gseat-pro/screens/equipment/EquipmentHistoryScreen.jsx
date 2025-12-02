import React, {useState, useEffect} from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  ActivityIndicator,
  RefreshControl,
  TouchableOpacity,
} from 'react-native';
import {COLORS} from '../../constants/colors';
import logger from '../../utils/logger/LoggerService.js';
import {supabase} from '../../utils/supabase';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';

// Helper functions
const getEquipmentIcon = (type) => {
  const iconMap = {
    cones: 'traffic-cone',
    podiums: 'desk',
    umbrellas: 'umbrella',
    stanchions: 'barrier',
    signs: 'sign-text',
    fob_holders: 'key-variant',
    other: 'package-variant',
  };
  return iconMap[type] || 'package-variant';
};

const getStatusColor = (status) => {
  const colorMap = {
    pending: '#F59E0B',
    approved: '#10B981',
    rejected: '#EF4444',
    ordered: '#3B82F6',
    delivered: '#6366F1',
  };
  return colorMap[status] || '#6B7280';
};

const formatDate = (dateString) => {
  if (!dateString) return 'Unknown date';
  const date = new Date(dateString);
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
};

const EquipmentHistoryScreen = () => {
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [history, setHistory] = useState([]);

  useEffect(() => {
    loadEquipmentHistory();
  }, []);

  const loadEquipmentHistory = async () => {
    try {
      setLoading(true);

      // Get current user
      const {data: {user}} = await supabase.auth.getUser();
      if (!user) {
        setHistory([]);
        return;
      }

      // Load equipment requests submitted by this user
      const {data, error} = await supabase
        .from('equipment_purchase_requests')
        .select('*')
        .eq('requester_id', user.id)
        .order('submitted_at', {ascending: false})
        .limit(50);

      if (error) throw error;

      setHistory(data || []);
    } catch (error) {
      logger.error('Error loading equipment history:', error);
      setHistory([]);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const handleRefresh = () => {
    setRefreshing(true);
    loadEquipmentHistory();
  };

  if (loading) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color={COLORS.vegasGold} />
        <Text style={styles.loadingText}>Loading equipment history...</Text>
      </View>
    );
  }

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.contentContainer}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={handleRefresh}
          colors={[COLORS.vegasGold]}
          tintColor={COLORS.vegasGold}
        />
      }>
      <View style={styles.section}>
        <Text style={styles.title}>Equipment History</Text>
        <Text style={styles.description}>
          Your equipment request and usage history will appear here.
        </Text>

        {history.length === 0 ? (
          <View style={styles.emptyContainer}>
            <Text style={styles.emptyText}>No equipment history yet</Text>
            <Text style={styles.emptySubtext}>
              Your requested equipment and assignments will be tracked here
            </Text>
          </View>
        ) : (
          <View style={styles.historyList}>
            {history.map((item) => (
              <View key={item.id} style={styles.historyItem}>
                <View style={styles.historyHeader}>
                  <View style={styles.historyTitleRow}>
                    <Icon
                      name={getEquipmentIcon(item.equipment_type)}
                      size={24}
                      color={COLORS.vegasGold}
                    />
                    <Text style={styles.historyTitle}>
                      {item.equipment_type || 'Equipment Request'}
                    </Text>
                  </View>
                  <View
                    style={[
                      styles.statusBadge,
                      {backgroundColor: getStatusColor(item.status)},
                    ]}>
                    <Text style={styles.statusText}>
                      {item.status?.toUpperCase()}
                    </Text>
                  </View>
                </View>

                {item.subtype && (
                  <Text style={styles.historySubtype}>Type: {item.subtype}</Text>
                )}

                <View style={styles.historyDetails}>
                  <Text style={styles.historyDetailText}>
                    Quantity: {item.quantity || 1}
                  </Text>
                  {item.estimated_cost && (
                    <Text style={styles.historyDetailText}>
                      Cost: ${item.estimated_cost}
                    </Text>
                  )}
                  {item.priority && (
                    <Text style={styles.historyDetailText}>
                      Priority: {item.priority}
                    </Text>
                  )}
                </View>

                {item.justification && (
                  <Text style={styles.historyJustification}>
                    {item.justification}
                  </Text>
                )}

                <Text style={styles.historyDate}>
                  {formatDate(item.submitted_at || item.created_at)}
                </Text>
              </View>
            ))}
          </View>
        )}
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.darkBg,
  },
  contentContainer: {
    padding: 16,
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: COLORS.darkBg,
  },
  loadingText: {
    marginTop: 12,
    fontSize: 14,
    color: COLORS.textSecondary,
  },
  section: {
    marginBottom: 24,
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    color: COLORS.vegasGold,
    marginBottom: 8,
  },
  description: {
    fontSize: 16,
    color: COLORS.textSecondary,
    lineHeight: 22,
    marginBottom: 24,
  },
  emptyContainer: {
    backgroundColor: COLORS.cardBackground,
    borderRadius: 12,
    padding: 32,
    alignItems: 'center',
    marginTop: 16,
  },
  emptyText: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.textPrimary,
    marginBottom: 8,
  },
  emptySubtext: {
    fontSize: 14,
    color: COLORS.textSecondary,
    textAlign: 'center',
  },
  historyList: {
    marginTop: 16,
  },
  historyItem: {
    backgroundColor: COLORS.cardBackground,
    borderRadius: 8,
    padding: 16,
    marginBottom: 12,
  },
  historyHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  historyTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  historyTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.textPrimary,
    marginLeft: 8,
    textTransform: 'capitalize',
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 4,
  },
  statusText: {
    fontSize: 10,
    fontWeight: 'bold',
    color: '#FFFFFF',
  },
  historySubtype: {
    fontSize: 14,
    color: COLORS.textSecondary,
    marginBottom: 8,
  },
  historyDetails: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginBottom: 8,
  },
  historyDetailText: {
    fontSize: 14,
    color: COLORS.textSecondary,
    marginRight: 16,
    marginBottom: 4,
  },
  historyJustification: {
    fontSize: 14,
    color: COLORS.textPrimary,
    fontStyle: 'italic',
    marginBottom: 8,
    lineHeight: 20,
  },
  historyDate: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginTop: 4,
  },
});

export default EquipmentHistoryScreen;
