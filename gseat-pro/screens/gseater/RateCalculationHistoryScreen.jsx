// Rate Calculation History Screen - View all rate calculations for analytics
import React, {useState, useEffect} from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  Alert,
} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import Ionicons from 'react-native-vector-icons/Ionicons';
import {COLORS} from '../../constants/colors';
import EnhancedRatesService from '../../services/EnhancedRatesService';

const RateCalculationHistoryScreen = ({navigation, route}) => {
  const {locationId} = route.params || {};
  const [calculations, setCalculations] = useState([]);
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [filter, setFilter] = useState('all'); // all, actual, preview, test

  useEffect(() => {
    loadCalculationHistory();
  }, [locationId, filter]);

  const loadCalculationHistory = async () => {
    try {
      setLoading(true);
      
      const filterOptions = filter === 'all' ? {} : { filters: { calculation_type: filter } };
      
      const [calculationsData, analyticsData] = await Promise.all([
        EnhancedRatesService.getLocationCalculations(locationId, filterOptions),
        EnhancedRatesService.getCalculationAnalytics(locationId, filterOptions)
      ]);
      
      setCalculations(calculationsData);
      setAnalytics(analyticsData);
    } catch (error) {
      console.error('Error loading calculation history:', error);
      Alert.alert('Error', 'Failed to load calculation history');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const onRefresh = () => {
    setRefreshing(true);
    loadCalculationHistory();
  };

  const formatDate = (dateString) => {
    const date = new Date(dateString);
    return date.toLocaleDateString() + ' ' + date.toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'});
  };

  const getCalculationTypeColor = (type) => {
    switch (type) {
      case 'actual': return '#4CAF50';
      case 'preview': return '#FF9800';
      case 'test': return '#2196F3';
      default: return '#999';
    }
  };

  const renderAnalytics = () => {
    if (!analytics) return null;

    return (
      <View style={styles.analyticsContainer}>
        <Text style={styles.analyticsTitle}>Analytics Summary</Text>
        
        <View style={styles.analyticsGrid}>
          <View style={styles.analyticsCard}>
            <Text style={styles.analyticsValue}>{analytics.totalCalculations}</Text>
            <Text style={styles.analyticsLabel}>Total Calculations</Text>
          </View>
          
          <View style={styles.analyticsCard}>
            <Text style={styles.analyticsValue}>${analytics.totalAmount.toFixed(2)}</Text>
            <Text style={styles.analyticsLabel}>Total Amount</Text>
          </View>
          
          <View style={styles.analyticsCard}>
            <Text style={styles.analyticsValue}>${analytics.averageAmount.toFixed(2)}</Text>
            <Text style={styles.analyticsLabel}>Average Amount</Text>
          </View>
          
          <View style={styles.analyticsCard}>
            <Text style={styles.analyticsValue}>{Math.round(analytics.averageDuration)}m</Text>
            <Text style={styles.analyticsLabel}>Avg Duration</Text>
          </View>
        </View>

        {Object.keys(analytics.rateTypeBreakdown).length > 0 && (
          <View style={styles.breakdownSection}>
            <Text style={styles.breakdownTitle}>Rate Type Breakdown</Text>
            {Object.entries(analytics.rateTypeBreakdown).map(([type, count]) => (
              <View key={type} style={styles.breakdownItem}>
                <Text style={styles.breakdownType}>{type}</Text>
                <Text style={styles.breakdownCount}>{count} calculations</Text>
              </View>
            ))}
          </View>
        )}
      </View>
    );
  };

  const renderFilterButtons = () => (
    <View style={styles.filterContainer}>
      {['all', 'actual', 'preview', 'test'].map(filterType => (
        <TouchableOpacity
          key={filterType}
          style={[
            styles.filterButton,
            filter === filterType && styles.filterButtonActive
          ]}
          onPress={() => setFilter(filterType)}>
          <Text style={[
            styles.filterButtonText,
            filter === filterType && styles.filterButtonTextActive
          ]}>
            {filterType.charAt(0).toUpperCase() + filterType.slice(1)}
          </Text>
        </TouchableOpacity>
      ))}
    </View>
  );

  const renderCalculationItem = (calculation, index) => (
    <TouchableOpacity
      key={calculation.id}
      style={styles.calculationCard}
      onPress={() => {
        Alert.alert(
          'Calculation Details',
          `Rate: ${calculation.rate_config?.type || 'Unknown'}\n` +
          `Duration: ${calculation.duration_minutes} minutes\n` +
          `Amount: $${calculation.calculated_amount}\n` +
          `Type: ${calculation.calculation_type}\n` +
          `Date: ${formatDate(calculation.created_at)}\n\n` +
          `Breakdown:\n${calculation.breakdown?.map(item => 
            `• ${item.description}: $${item.amount}`
          ).join('\n') || 'No breakdown available'}`,
          [{text: 'OK'}]
        );
      }}>
      
      <View style={styles.calculationHeader}>
        <View style={styles.calculationInfo}>
          <Text style={styles.calculationAmount}>${calculation.calculated_amount}</Text>
          <Text style={styles.calculationDuration}>{calculation.duration_minutes} minutes</Text>
        </View>
        
        <View style={styles.calculationMeta}>
          <View style={[
            styles.calculationTypeBadge,
            {backgroundColor: getCalculationTypeColor(calculation.calculation_type)}
          ]}>
            <Text style={styles.calculationTypeText}>
              {calculation.calculation_type || 'unknown'}
            </Text>
          </View>
          <Text style={styles.calculationDate}>
            {formatDate(calculation.created_at)}
          </Text>
        </View>
      </View>

      <View style={styles.calculationDetails}>
        <Text style={styles.calculationRateType}>
          Rate Type: {calculation.rate_config?.type || 'Unknown'}
        </Text>
        
        {calculation.breakdown && calculation.breakdown.length > 0 && (
          <View style={styles.breakdownPreview}>
            <Text style={styles.breakdownPreviewText}>
              {calculation.breakdown[0]?.description || 'No description'}
            </Text>
            {calculation.breakdown.length > 1 && (
              <Text style={styles.breakdownMore}>
                +{calculation.breakdown.length - 1} more items
              </Text>
            )}
          </View>
        )}
      </View>
    </TouchableOpacity>
  );

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => navigation.goBack()}>
          <Ionicons name="arrow-back" size={24} color={COLORS.vegasGold} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Rate Calculation History</Text>
        <TouchableOpacity onPress={onRefresh}>
          <Ionicons name="refresh" size={24} color={COLORS.vegasGold} />
        </TouchableOpacity>
      </View>

      <ScrollView
        style={styles.content}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
        showsVerticalScrollIndicator={false}>
        
        {renderAnalytics()}
        {renderFilterButtons()}

        <View style={styles.calculationsSection}>
          <Text style={styles.sectionTitle}>
            Calculations ({calculations.length})
          </Text>
          
          {loading ? (
            <Text style={styles.loadingText}>Loading calculations...</Text>
          ) : calculations.length === 0 ? (
            <Text style={styles.emptyText}>
              No calculations found for this filter.
            </Text>
          ) : (
            calculations.map(renderCalculationItem)
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 15,
    backgroundColor: '#111',
    borderBottomWidth: 1,
    borderBottomColor: '#333',
  },
  backButton: {
    padding: 8,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#FFF',
  },
  content: {
    flex: 1,
    paddingHorizontal: 20,
  },
  analyticsContainer: {
    backgroundColor: '#111',
    borderRadius: 12,
    padding: 16,
    marginTop: 20,
  },
  analyticsTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: COLORS.vegasGold,
    marginBottom: 16,
  },
  analyticsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  analyticsCard: {
    width: '48%',
    backgroundColor: '#222',
    borderRadius: 8,
    padding: 12,
    marginBottom: 12,
    alignItems: 'center',
  },
  analyticsValue: {
    fontSize: 20,
    fontWeight: '700',
    color: COLORS.vegasGold,
  },
  analyticsLabel: {
    fontSize: 12,
    color: '#999',
    marginTop: 4,
  },
  breakdownSection: {
    marginTop: 16,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: '#333',
  },
  breakdownTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FFF',
    marginBottom: 12,
  },
  breakdownItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  breakdownType: {
    fontSize: 14,
    color: '#FFF',
    textTransform: 'capitalize',
  },
  breakdownCount: {
    fontSize: 14,
    color: '#999',
  },
  filterContainer: {
    flexDirection: 'row',
    marginTop: 20,
    marginBottom: 10,
  },
  filterButton: {
    backgroundColor: '#222',
    borderRadius: 8,
    paddingHorizontal: 16,
    paddingVertical: 8,
    marginRight: 12,
  },
  filterButtonActive: {
    backgroundColor: COLORS.vegasGold,
  },
  filterButtonText: {
    fontSize: 14,
    color: '#FFF',
  },
  filterButtonTextActive: {
    color: '#000',
  },
  calculationsSection: {
    marginTop: 20,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: COLORS.vegasGold,
    marginBottom: 16,
  },
  loadingText: {
    fontSize: 16,
    color: '#999',
    textAlign: 'center',
    padding: 20,
  },
  emptyText: {
    fontSize: 16,
    color: '#999',
    textAlign: 'center',
    padding: 20,
  },
  calculationCard: {
    backgroundColor: '#111',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#333',
  },
  calculationHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  calculationInfo: {
    flex: 1,
  },
  calculationAmount: {
    fontSize: 20,
    fontWeight: '700',
    color: COLORS.vegasGold,
  },
  calculationDuration: {
    fontSize: 14,
    color: '#999',
    marginTop: 2,
  },
  calculationMeta: {
    alignItems: 'flex-end',
  },
  calculationTypeBadge: {
    borderRadius: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    marginBottom: 4,
  },
  calculationTypeText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#FFF',
    textTransform: 'uppercase',
  },
  calculationDate: {
    fontSize: 12,
    color: '#999',
  },
  calculationDetails: {
    borderTopWidth: 1,
    borderTopColor: '#333',
    paddingTop: 12,
  },
  calculationRateType: {
    fontSize: 14,
    color: '#FFF',
    marginBottom: 8,
    textTransform: 'capitalize',
  },
  breakdownPreview: {
    backgroundColor: '#222',
    borderRadius: 6,
    padding: 8,
  },
  breakdownPreviewText: {
    fontSize: 13,
    color: '#999',
  },
  breakdownMore: {
    fontSize: 12,
    color: COLORS.vegasGold,
    marginTop: 4,
  },
});

export default RateCalculationHistoryScreen;
