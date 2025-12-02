/**
 * Player Wallet Screen - Gamified Design
 * Player card style with performance stats and payout history
 */

import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  RefreshControl,
  TouchableOpacity,
  Alert,
  FlatList,
  Modal,
} from 'react-native';
import { Ionicons } from '../../utils/VectorIcons';
import { useAuth } from '../../contexts/AuthContext';
import { supabase } from '../../utils/supabase';
import { COLORS } from '../../constants/colors';
import logger from '../../utils/logger/LoggerService';
import ValetProfileService from '../../services/ValetProfileService';
import EarlyCashoutModal from '../../components/modals/EarlyCashoutModal';

// Define constants
const FONTS = {
  h1: { fontSize: 32, fontWeight: 'bold' },
  h2: { fontSize: 24, fontWeight: 'bold' },
  h3: { fontSize: 18, fontWeight: 'bold' },
  h4: { fontSize: 16, fontWeight: 'bold' },
  body2: { fontSize: 16 },
  body3: { fontSize: 14 },
  body4: { fontSize: 12 },
};

const SIZES = {
  base: 8,
  padding: 16,
  radius: 12,
};

const WALLET_COLORS = {
  ...COLORS,
  background: '#F8F9FA',
  white: '#FFFFFF',
  black: '#000000',
  text: '#2C3E50',
  gray: '#7F8C8D',
  lightGray: '#ECF0F1',
  success: '#27AE60',
  error: '#E74C3C',
  warning: '#F39C12',
  vegasGold: '#D4AF37',
};

const PlayerWalletScreen = () => {
  const { user } = useAuth();
  const [valetId, setValetId] = useState(null);
  const [payouts, setPayouts] = useState([]);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [timeframe, setTimeframe] = useState('ytd'); // 'ytd' or 'alltime'
  const [selectedPayout, setSelectedPayout] = useState(null);
  const [showPayoutDetails, setShowPayoutDetails] = useState(false);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const [showEarlyCashout, setShowEarlyCashout] = useState(false);
  const [pendingEarnings, setPendingEarnings] = useState(0);

  // Get the correct valet ID on component mount
  useEffect(() => {
    const getValetId = async () => {
      if (user) {
        try {
          const currentValetId = await ValetProfileService.getCurrentValetId();
          setValetId(currentValetId);
          logger.debug('PlayerWalletScreen: Mapped auth user to valet ID:', currentValetId);
        } catch (error) {
          logger.error('PlayerWalletScreen: Error getting valet ID:', error);
        }
      }
    };
    getValetId();
  }, [user]);

  useEffect(() => {
    if (valetId) {
      loadWalletData();
    }
  }, [valetId, timeframe]);

  const loadWalletData = async (forceRefresh = false) => {
    if (!valetId) return;

    try {
      setLoading(!forceRefresh);
      
      const [payoutData, statsData, pendingData] = await Promise.all([
        loadPayouts(1),
        loadStats(),
        loadPendingEarnings()
      ]);

      setPayouts(payoutData.payouts || []);
      setHasMore(payoutData.hasMore || false);
      setStats(statsData);
      setPendingEarnings(pendingData);
      setPage(1);
    } catch (error) {
      logger.error('Error loading wallet data:', error);
      Alert.alert('Error', 'Failed to load wallet data. Please try again.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const loadPayouts = async (pageNum = 1) => {
    const { data: payouts, error } = await supabase
      .from('payouts')
      .select('*')
      .eq('valet_id', valetId)
      .order('period_end', { ascending: false })
      .range((pageNum - 1) * 10, pageNum * 10 - 1);

    if (error) throw error;

    return {
      payouts: payouts || [],
      hasMore: payouts && payouts.length === 10
    };
  };

  const loadPendingEarnings = async () => {
    // Get approved assignments without payouts
    const { data: assignments } = await supabase
      .from('assignments')
      .select('valet_earnings')
      .eq('valet_id', valetId)
      .eq('status', 'approved')
      .is('payout_id', null);

    const total = assignments?.reduce((sum, a) => sum + (parseFloat(a.valet_earnings) || 0), 0) || 0;
    return total;
  };

  const loadStats = async () => {
    // Get all payouts for calculations
    const { data: allPayouts } = await supabase
      .from('payouts')
      .select('gross_amount, assignments_count, period_start, period_end, status')
      .eq('valet_id', valetId)
      .eq('status', 'completed');

    if (!allPayouts || allPayouts.length === 0) {
      return {
        ytd: { total: 0, avgWeek: 0, avgHour: 0, assignments: 0 },
        allTime: { total: 0, avgWeek: 0, avgHour: 0, assignments: 0 }
      };
    }

    // Calculate YTD stats
    const currentYear = new Date().getFullYear();
    const ytdStart = new Date(currentYear, 0, 1);
    
    const ytdPayouts = allPayouts.filter(p => new Date(p.period_end) >= ytdStart);
    const ytdTotal = ytdPayouts.reduce((sum, p) => sum + parseFloat(p.gross_amount || 0), 0);
    const ytdAssignments = ytdPayouts.reduce((sum, p) => sum + (p.assignments_count || 0), 0);
    
    // Calculate all-time stats
    const allTimeTotal = allPayouts.reduce((sum, p) => sum + parseFloat(p.gross_amount || 0), 0);
    const allTimeAssignments = allPayouts.reduce((sum, p) => sum + (p.assignments_count || 0), 0);
    
    // Calculate weeks
    const weeksYTD = Math.max(1, Math.ceil((Date.now() - ytdStart.getTime()) / (7 * 24 * 60 * 60 * 1000)));
    const firstPayout = allPayouts[allPayouts.length - 1];
    const weeksAllTime = firstPayout ? 
      Math.max(1, Math.ceil((Date.now() - new Date(firstPayout.period_start).getTime()) / (7 * 24 * 60 * 60 * 1000))) : 1;
    
    return {
      ytd: {
        total: ytdTotal,
        avgWeek: ytdTotal / weeksYTD,
        avgHour: ytdAssignments > 0 ? ytdTotal / ytdAssignments : 0,
        assignments: ytdAssignments
      },
      allTime: {
        total: allTimeTotal,
        avgWeek: allTimeTotal / weeksAllTime,
        avgHour: allTimeAssignments > 0 ? allTimeTotal / allTimeAssignments : 0,
        assignments: allTimeAssignments
      }
    };
  };

  const onRefresh = () => {
    setRefreshing(true);
    loadWalletData(true);
  };

  const loadMorePayouts = async () => {
    if (!hasMore || loading) return;

    try {
      const nextPage = page + 1;
      const result = await loadPayouts(nextPage);
      setPayouts(prev => [...prev, ...result.payouts]);
      setHasMore(result.hasMore);
      setPage(nextPage);
    } catch (error) {
      logger.error('Error loading more payouts:', error);
    }
  };

  const formatCurrency = (amount) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
    }).format(amount || 0);
  };

  const formatDate = (dateString) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric'
    });
  };

  const openPayoutDetails = (payout) => {
    setSelectedPayout(payout);
    setShowPayoutDetails(true);
  };

  const challengePayout = (payout) => {
    Alert.alert(
      'Challenge Payout',
      `Challenge payout of ${formatCurrency(payout.gross_amount)} from ${formatDate(payout.period_end)}?`,
      [
        { text: 'Cancel', style: 'cancel' },
        { 
          text: 'Challenge', 
          style: 'destructive',
          onPress: () => submitPayoutChallenge(payout)
        }
      ]
    );
  };

  const submitPayoutChallenge = async (payout) => {
    try {
      const { error } = await supabase
        .from('payout_challenges')
        .insert({
          payout_id: payout.id,
          valet_id: user.id,
          reason: 'Amount discrepancy',
          status: 'pending',
          created_at: new Date().toISOString()
        });

      if (error) throw error;

      Alert.alert(
        'Challenge Submitted',
        'Your payout challenge has been submitted for review. You will be notified of the outcome.',
        [{ text: 'OK' }]
      );
    } catch (error) {
      logger.error('Error submitting challenge:', error);
      Alert.alert('Error', 'Failed to submit challenge. Please try again.');
    }
  };

  // Player Card - Gamified wallet tile
  const renderPlayerCard = () => (
    <View style={styles.playerCard}>
      <View style={styles.cardHeader}>
        <View style={styles.playerInfo}>
          <Ionicons name="wallet" size={24} color={WALLET_COLORS.vegasGold} />
          <Text style={styles.playerTitle}>Player Wallet</Text>
        </View>
        <TouchableOpacity 
          style={styles.timeframeToggle}
          onPress={() => setTimeframe(timeframe === 'ytd' ? 'alltime' : 'ytd')}
        >
          <Text style={styles.toggleText}>{timeframe === 'ytd' ? 'YTD' : 'All Time'}</Text>
          <Ionicons name="swap-horizontal" size={16} color={WALLET_COLORS.vegasGold} />
        </TouchableOpacity>
      </View>

      {/* Total Earned - Bold, Centered */}
      <View style={styles.totalEarnedSection}>
        <Text style={styles.totalEarnedAmount}>
          {formatCurrency(timeframe === 'ytd' ? stats?.ytd?.total : stats?.allTime?.total)}
        </Text>
        <Text style={styles.totalEarnedLabel}>
          Total Earned {timeframe === 'ytd' ? 'This Year' : 'All Time'}
        </Text>
      </View>

      {/* Performance Stats */}
      <View style={styles.performanceStats}>
        <View style={styles.statItem}>
          <Text style={styles.statValue}>
            {formatCurrency(timeframe === 'ytd' ? stats?.ytd?.avgWeek : stats?.allTime?.avgWeek)}
          </Text>
          <Text style={styles.statLabel}>Avg/Week</Text>
        </View>
        <View style={styles.statDivider} />
        <View style={styles.statItem}>
          <Text style={styles.statValue}>
            {formatCurrency(timeframe === 'ytd' ? stats?.ytd?.avgHour : stats?.allTime?.avgHour)}
          </Text>
          <Text style={styles.statLabel}>Avg/Hour</Text>
        </View>
        <View style={styles.statDivider} />
        <View style={styles.statItem}>
          <Text style={styles.statValue}>
            {timeframe === 'ytd' ? stats?.ytd?.assignments : stats?.allTime?.assignments}
          </Text>
          <Text style={styles.statLabel}>Assignments</Text>
        </View>
      </View>

      {/* Early Cashout Button */}
      {pendingEarnings > 0 && (
        <TouchableOpacity
          style={styles.cashOutButton}
          onPress={() => setShowEarlyCashout(true)}
        >
          <View style={styles.cashOutButtonContent}>
            <View>
              <Text style={styles.cashOutButtonLabel}>Available to Cash Out</Text>
              <Text style={styles.cashOutButtonAmount}>{formatCurrency(pendingEarnings)}</Text>
            </View>
            <View style={styles.cashOutButtonIcon}>
              <Ionicons name="flash" size={24} color={WALLET_COLORS.white} />
            </View>
          </View>
        </TouchableOpacity>
      )}
    </View>
  );

  // Recent Payouts List
  const renderPayoutItem = ({ item }) => (
    <TouchableOpacity 
      style={styles.payoutItem}
      onPress={() => openPayoutDetails(item)}
    >
      <View style={styles.payoutHeader}>
        <View style={styles.payoutInfo}>
          <Text style={styles.payoutAmount}>{formatCurrency(item.gross_amount)}</Text>
          <Text style={styles.payoutDate}>{formatDate(item.period_end)}</Text>
        </View>
        <View style={styles.payoutActions}>
          <TouchableOpacity 
            style={styles.challengeButton}
            onPress={() => challengePayout(item)}
          >
            <Ionicons name="flag" size={16} color={WALLET_COLORS.warning} />
          </TouchableOpacity>
          <Ionicons name="chevron-forward" size={16} color={WALLET_COLORS.gray} />
        </View>
      </View>
      
      <View style={styles.payoutDetails}>
        <Text style={styles.payoutAssignments}>
          {item.assignments_count || 0} assignments
        </Text>
        <View style={[styles.statusBadge, { 
          backgroundColor: item.status === 'completed' ? WALLET_COLORS.success : WALLET_COLORS.warning 
        }]}>
          <Text style={styles.statusText}>{item.status}</Text>
        </View>
      </View>
    </TouchableOpacity>
  );

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <Text style={styles.loadingText}>Loading your wallet...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <ScrollView
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        showsVerticalScrollIndicator={false}
      >
        {renderPlayerCard()}

        {/* Recent Payouts Section */}
        <View style={styles.payoutsSection}>
          <Text style={styles.sectionTitle}>Recent Payouts</Text>

          {payouts.length > 0 ? (
            payouts.map((payout) => renderPayoutItem({ item: payout }))
          ) : (
            <Text style={styles.emptyText}>No payouts found</Text>
          )}

          {hasMore && (
            <TouchableOpacity style={styles.loadMoreButton} onPress={loadMorePayouts}>
              <Text style={styles.loadMoreText}>Load More</Text>
            </TouchableOpacity>
          )}
        </View>
      </ScrollView>

      {/* Early Cashout Modal */}
      <EarlyCashoutModal
        visible={showEarlyCashout}
        onClose={() => {
          setShowEarlyCashout(false);
          loadWalletData(true); // Refresh data after cashout
        }}
        valetId={user?.id}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: WALLET_COLORS.background,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: WALLET_COLORS.background,
  },
  loadingText: {
    ...FONTS.body2,
    color: WALLET_COLORS.text,
  },

  // Player Card Styles
  playerCard: {
    backgroundColor: WALLET_COLORS.white,
    margin: SIZES.padding,
    borderRadius: SIZES.radius,
    padding: SIZES.padding,
    elevation: 4,
    shadowColor: WALLET_COLORS.black,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: SIZES.padding,
  },
  playerInfo: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  playerTitle: {
    ...FONTS.h3,
    color: WALLET_COLORS.text,
    marginLeft: SIZES.base,
  },
  timeframeToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: WALLET_COLORS.lightGray,
    paddingHorizontal: SIZES.base,
    paddingVertical: SIZES.base / 2,
    borderRadius: SIZES.radius / 2,
  },
  toggleText: {
    ...FONTS.body3,
    color: WALLET_COLORS.text,
    marginRight: SIZES.base / 2,
  },

  // Total Earned Section
  totalEarnedSection: {
    alignItems: 'center',
    marginBottom: SIZES.padding,
    paddingVertical: SIZES.padding,
    borderBottomWidth: 1,
    borderBottomColor: WALLET_COLORS.lightGray,
  },
  totalEarnedAmount: {
    ...FONTS.h1,
    color: WALLET_COLORS.vegasGold,
    fontWeight: 'bold',
    textAlign: 'center',
  },
  totalEarnedLabel: {
    ...FONTS.body3,
    color: WALLET_COLORS.gray,
    marginTop: SIZES.base / 2,
  },

  // Performance Stats
  performanceStats: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
  },
  statItem: {
    alignItems: 'center',
    flex: 1,
  },
  statValue: {
    ...FONTS.h4,
    color: WALLET_COLORS.text,
    fontWeight: 'bold',
  },
  statLabel: {
    ...FONTS.body4,
    color: WALLET_COLORS.gray,
    marginTop: SIZES.base / 4,
  },
  statDivider: {
    width: 1,
    height: 30,
    backgroundColor: WALLET_COLORS.lightGray,
  },

  // Payouts Section
  payoutsSection: {
    margin: SIZES.padding,
    marginTop: 0,
  },
  sectionTitle: {
    ...FONTS.h3,
    color: WALLET_COLORS.text,
    marginBottom: SIZES.padding,
  },

  // Payout Item
  payoutItem: {
    backgroundColor: WALLET_COLORS.white,
    borderRadius: SIZES.radius,
    padding: SIZES.padding,
    marginBottom: SIZES.base,
    elevation: 2,
    shadowColor: WALLET_COLORS.black,
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
  },
  payoutHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: SIZES.base,
  },
  payoutInfo: {
    flex: 1,
  },
  payoutAmount: {
    ...FONTS.h4,
    color: WALLET_COLORS.text,
    fontWeight: 'bold',
  },
  payoutDate: {
    ...FONTS.body4,
    color: WALLET_COLORS.gray,
    marginTop: SIZES.base / 4,
  },
  payoutActions: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  challengeButton: {
    padding: SIZES.base / 2,
    marginRight: SIZES.base,
  },
  payoutDetails: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  payoutAssignments: {
    ...FONTS.body4,
    color: WALLET_COLORS.gray,
  },
  statusBadge: {
    paddingHorizontal: SIZES.base,
    paddingVertical: SIZES.base / 4,
    borderRadius: SIZES.radius / 2,
  },
  statusText: {
    ...FONTS.body4,
    color: WALLET_COLORS.white,
    fontWeight: 'bold',
    textTransform: 'capitalize',
  },

  // Load More
  loadMoreButton: {
    backgroundColor: WALLET_COLORS.lightGray,
    borderRadius: SIZES.radius,
    padding: SIZES.padding,
    alignItems: 'center',
    marginTop: SIZES.base,
  },
  loadMoreText: {
    ...FONTS.body3,
    color: WALLET_COLORS.text,
  },
  emptyText: {
    ...FONTS.body2,
    color: WALLET_COLORS.gray,
    textAlign: 'center',
    padding: SIZES.padding,
  },

  // Cash Out Button
  cashOutButton: {
    backgroundColor: WALLET_COLORS.vegasGold,
    borderRadius: SIZES.radius,
    padding: SIZES.padding,
    marginTop: SIZES.padding,
    elevation: 3,
    shadowColor: WALLET_COLORS.black,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 3,
  },
  cashOutButtonContent: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  cashOutButtonLabel: {
    ...FONTS.body3,
    color: WALLET_COLORS.white,
    marginBottom: SIZES.base / 2,
  },
  cashOutButtonAmount: {
    ...FONTS.h3,
    color: WALLET_COLORS.white,
    fontWeight: 'bold',
  },
  cashOutButtonIcon: {
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    borderRadius: SIZES.radius,
    width: 48,
    height: 48,
    justifyContent: 'center',
    alignItems: 'center',
  },
});

export default PlayerWalletScreen;
