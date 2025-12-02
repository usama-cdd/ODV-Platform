/**
 * Valet Wallet Screen - Professional Financial Dashboard
 * 
 * A comprehensive wallet interface for valets with:
 * - Real-time earnings tracking
 * - Professional payout history
 * - Performance analytics
 * - Smart cashout options
 * - XP and level progression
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
  Dimensions,
  StatusBar,
} from 'react-native';
import Ionicons from 'react-native-vector-icons/Ionicons';
// import { useAuth } from '../../contexts/AuthContext';
import { useAuth } from '../../contexts/AuthContext';
import supabase from '../../utils/supabase';
import { COLORS } from '../../constants/colors';
import logger from '../../utils/logger/LoggerService';
import ValetProfileService from '../../services/ValetProfileService';
import ProfileHeader from '../../components/common/ProfileHeader';
import DraftKingsAssignmentsList from '../../components/wallet/DraftKingsAssignmentsList';
import DraftKingsCashoutModal from '../../components/wallet/DraftKingsCashoutModal';
import PendingPayoutService from '../../services/PendingPayoutService';

const { width } = Dimensions.get('window');

const ValetWalletScreen = ({ navigation }) => {
  console.log('💰 ValetWalletScreen: Professional wallet component loaded');
  
  // const { user } = useContext(AuthContext);
  const { user, userProfile, loading: authLoading } = useAuth();
  const [walletData, setWalletData] = useState(null);
  const [payouts, setPayouts] = useState([]);
  const [pendingAssignments, setPendingAssignments] = useState([]);
  const [pendingAmount, setPendingAmount] = useState(0);
  const [showCashoutModal, setShowCashoutModal] = useState(false);
  const [selectedAssignments, setSelectedAssignments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);

  // Get the user ID - Firebase uses 'uid', but we may also have 'id' from profile
  const userId = user?.uid || user?.id || userProfile?.id;

  // Early return for auth errors (must be after all hooks)
  if (authLoading) {
    return (
      <View style={styles.loadingContainer}>
        <Text style={styles.loadingText}>Loading authentication...</Text>
      </View>
    );
  }

  if (!user) {
    return (
      <View style={styles.loadingContainer}>
        <Text style={styles.loadingText}>Please sign in to view your wallet</Text>
      </View>
    );
  }

  useEffect(() => {
    loadWalletData();
    loadPendingAssignments();
  }, [userId]);

  // Load pending assignments for cashout
  const loadPendingAssignments = async () => {
    if (!userId) return;

    try {
      // Get valet profile first
      const valetProfile = await ValetProfileService.getCurrentValetProfile();

      if (valetProfile?.id) {
        const pendingData = await PendingPayoutService.getTotalPendingAmount(valetProfile.id);
        setPendingAssignments(pendingData.assignments);
        setPendingAmount(pendingData.totalAmount);

        logger.debug(`🔥 Loaded ${pendingData.assignmentCount} pending assignments, total: $${pendingData.totalAmount.toFixed(2)}`);
      }
    } catch (error) {
      logger.error('Error loading pending assignments:', error);
    }
  };

  const loadWalletData = async () => {
    if (!userId) {
      setError('No user found. Please log in again.');
      setLoading(false);
      console.error('💰 No user ID found. User:', user, 'Profile:', userProfile);
      return;
    }

    try {
      setLoading(true);
      setError(null);

      console.log('💰 Loading wallet data for user:', userId);

      // Get the correct valet ID using ValetProfileService
      const valetProfile = await ValetProfileService.getCurrentValetProfile();

      if (!valetProfile) {
        logger.warn('No valet profile found for auth user:', user.id);
        setWalletData({
          id: null,
          name: user.email || 'Unknown User',
          first_name: 'Unknown',
          last_name: 'User',
          total_xp: 0,
          level: 1,
          total_earnings: 0,
          cash_tips: 0,
          card_tips: 0,
          status: 'inactive',
          created_at: new Date().toISOString()
        });
        setLoading(false);
        return;
      }

      // Use the valet profile data directly (it already has all the wallet fields)
      // Note: valetProfile already contains all the wallet fields we need

      // Load recent payouts using the correct valet ID
      const { data: payoutsData, error: payoutsError } = await supabase
        .from('payouts')
        .select('*')
        .eq('valet_id', valetProfile.id)
        .order('period_end', { ascending: false })
        .limit(10);

      if (payoutsError) {
        logger.warn('Error loading payouts:', payoutsError);
        // Don't throw - payouts are optional, continue with empty array
      }

      // Calculate additional stats (use empty array if payouts failed to load)
      const safePayoutsData = payoutsData || [];
      const totalPayouts = safePayoutsData.length;
      const totalPaid = safePayoutsData.reduce((sum, p) => sum + parseFloat(p.gross_amount || 0), 0);
      const avgPayout = totalPayouts > 0 ? totalPaid / totalPayouts : 0;
      
      // Calculate current level progress
      const currentXP = valetProfile?.total_xp || 0;
      const currentLevel = valetProfile?.level || 1;
      const xpForCurrentLevel = (currentLevel - 1) * 100;
      const xpForNextLevel = currentLevel * 100;
      const xpProgress = currentXP - xpForCurrentLevel;
      const xpNeeded = xpForNextLevel - currentXP;

      setWalletData({
        ...valetProfile,
        totalPayouts,
        totalPaid,
        avgPayout,
        xpProgress,
        xpNeeded,
        xpForNextLevel: 100, // Always 100 XP per level
        progressPercentage: Math.min((xpProgress / 100) * 100, 100)
      });

      setPayouts(safePayoutsData);

      logger.debug('💰 Wallet data loaded successfully:', {
        valetId: valetProfile.id,
        authUserId: user.id,
        totalXP: valetProfile.total_xp,
        level: valetProfile.level,
        payoutsCount: totalPayouts
      });

    } catch (error) {
      console.error('Error loading wallet data:', error);
      logger.error('ValetWalletScreen: Failed to load wallet data', { error, userId: user.id });
      Alert.alert('Error', 'Failed to load wallet data. Please try again.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await loadWalletData();
    await loadPendingAssignments();
    setRefreshing(false);
  };

  // Handle cashout selection - Show DraftKings-style modal
  const handleCashoutPress = (assignments) => {
    logger.info(`🎯 DraftKings-style cashout requested for ${assignments.length} assignments`);

    setSelectedAssignments(assignments);
    setShowCashoutModal(true);
  };

  // Handle specific cashout option selection
  const handleCashoutSelect = async (speed, details, assignments) => {
    try {
      logger.info(`🚀 Processing ${speed} cashout: $${details.netAmount.toFixed(2)}`);

      // Get current valet profile
      const valetProfile = await ValetProfileService.getCurrentValetProfile();

      if (!valetProfile?.id) {
        Alert.alert('Error', 'Unable to identify valet for payout');
        return;
      }

      // Process the cashout
      const result = await PendingPayoutService.processCashout(
        valetProfile.id,
        assignments,
        speed
      );

      if (result.success) {
        Alert.alert(
          'Cashout Successful! 🎉',
          `Your ${details.label} cashout of $${result.netAmount.toFixed(2)} is being processed.\n\nEstimated arrival: ${result.estimatedArrival.toLocaleDateString()}`,
          [
            {
              text: 'Awesome!',
              onPress: () => {
                // Refresh data
                loadWalletData();
                loadPendingAssignments();
              }
            }
          ]
        );
      }
    } catch (error) {
      logger.error('Error processing cashout:', error);
      Alert.alert('Cashout Failed', 'Unable to process your cashout request. Please try again.');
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

  const getStatusColor = (status) => {
    switch (status?.toLowerCase()) {
      case 'completed': return '#27AE60';
      case 'processing': return '#F39C12';
      case 'pending': return '#3498DB';
      case 'failed': return '#E74C3C';
      default: return '#95A5A6';
    }
  };

  const getLevelColor = (level) => {
    if (level >= 10) return ['#FFD700', '#FFA500']; // Gold
    if (level >= 5) return ['#C0C0C0', '#A0A0A0']; // Silver
    return ['#CD7F32', '#B8860B']; // Bronze
  };

  if (loading || !walletData) {
    return (
      <View style={styles.loadingContainer}>
        <StatusBar barStyle="light-content" backgroundColor="#1a1a1a" />
        <Ionicons name="wallet-outline" size={48} color="#3498DB" />
        <Text style={styles.loadingText}>Loading your wallet...</Text>
      </View>
    );
  }

  if (error && !walletData) {
    return (
      <View style={styles.errorContainer}>
        <StatusBar barStyle="light-content" backgroundColor="#1a1a1a" />
        <Ionicons name="alert-circle-outline" size={64} color="#E74C3C" />
        <Text style={styles.errorTitle}>Failed to Load Wallet</Text>
        <Text style={styles.errorText}>{error}</Text>
        <TouchableOpacity style={styles.retryButton} onPress={loadWalletData}>
          <Ionicons name="refresh-outline" size={20} color="#FFFFFF" />
          <Text style={styles.retryButtonText}>Try Again</Text>
        </TouchableOpacity>
        {!userId && (
          <TouchableOpacity
            style={styles.loginButton}
            onPress={() => navigation?.navigate('Profile')}
          >
            <Text style={styles.loginButtonText}>Go to Profile</Text>
          </TouchableOpacity>
        )}
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#1a1a1a" />
      
      <ScrollView
        style={styles.scrollView}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
        showsVerticalScrollIndicator={false}
      >
        {/* Profile Header - Same as Home Page for Consistency */}
        <ProfileHeader currentUser={{
          profile: {
            name: walletData?.name || `${walletData?.first_name} ${walletData?.last_name}` || 'Valet',
            email: walletData?.email,
            photoURL: walletData?.avatar_url
          },
          role: walletData?.position || 'valet',
          badges: walletData?.badges || [],
          accessibleGarages: []
        }} />

        {/* 🎯 DRAFTKINGS-STYLE ASSIGNMENTS LIST */}
        <DraftKingsAssignmentsList
          assignments={pendingAssignments}
          onCashoutPress={handleCashoutPress}
          loading={loading}
        />

        {/* XP Progress Card */}
        <View style={styles.progressCard}>
          <Text style={styles.progressTitle}>Progress to Level {(walletData?.level || 1) + 1}</Text>
          <View style={styles.progressBarContainer}>
            <View style={styles.progressBarBackground}>
              <View 
                style={[
                  styles.progressBarFill, 
                  { width: `${walletData?.progressPercentage || 0}%` }
                ]} 
              />
            </View>
            <Text style={styles.progressText}>
              {walletData?.xpProgress || 0} / {walletData?.xpForNextLevel || 100} XP
            </Text>
          </View>
          <Text style={styles.xpNeededText}>
            {walletData?.xpNeeded || 0} XP needed for next level
          </Text>
        </View>

        {/* Earnings Overview */}
        <View style={styles.earningsCard}>
          <Text style={styles.cardTitle}>💰 Earnings Overview</Text>
          
          <View style={styles.totalEarningsContainer}>
            <Text style={styles.totalAmount}>
              {formatCurrency(walletData?.totalPaid || 0)}
            </Text>
            <Text style={styles.totalLabel}>Total Earned</Text>
          </View>

          <View style={styles.statsGrid}>
            <View style={styles.statItem}>
              <Text style={styles.statValue}>{walletData?.totalPayouts || 0}</Text>
              <Text style={styles.statLabel}>Payouts</Text>
            </View>
            <View style={styles.statItem}>
              <Text style={styles.statValue}>
                {formatCurrency(walletData?.avgPayout || 0)}
              </Text>
              <Text style={styles.statLabel}>Avg Payout</Text>
            </View>
            <View style={styles.statItem}>
              <Text style={styles.statValue}>
                {formatCurrency((walletData?.cash_tips || 0) + (walletData?.card_tips || 0))}
              </Text>
              <Text style={styles.statLabel}>Tips</Text>
            </View>
          </View>
        </View>

        {/* Quick Actions */}
        <View style={styles.actionsCard}>
          <Text style={styles.cardTitle}>⚡ Quick Actions</Text>
          <View style={styles.actionsGrid}>
            <TouchableOpacity style={styles.actionButton}>
              <Ionicons name="card-outline" size={24} color="#3498DB" />
              <Text style={styles.actionText}>Request Payout</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.actionButton}>
              <Ionicons name="analytics-outline" size={24} color="#27AE60" />
              <Text style={styles.actionText}>View Analytics</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.actionButton}>
              <Ionicons name="receipt-outline" size={24} color="#F39C12" />
              <Text style={styles.actionText}>Tax Documents</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.actionButton}>
              <Ionicons name="help-circle-outline" size={24} color="#9B59B6" />
              <Text style={styles.actionText}>Support</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Recent Payouts */}
        <View style={styles.payoutsCard}>
          <View style={styles.cardHeader}>
            <Text style={styles.cardTitle}>📊 Recent Payouts</Text>
            <TouchableOpacity>
              <Text style={styles.viewAllText}>View All</Text>
            </TouchableOpacity>
          </View>
          
          {payouts.length > 0 ? (
            payouts.map((payout) => (
              <TouchableOpacity key={payout.id} style={styles.payoutItem}>
                <View style={styles.payoutLeft}>
                  <Text style={styles.payoutAmount}>
                    {formatCurrency(payout.gross_amount)}
                  </Text>
                  <Text style={styles.payoutDate}>
                    {formatDate(payout.period_end)}
                  </Text>
                  <Text style={styles.payoutPeriod}>
                    {payout.period_start ? 
                      `${formatDate(payout.period_start)} - ${formatDate(payout.period_end)}` :
                      'Single payout'
                    }
                  </Text>
                </View>
                <View style={styles.payoutRight}>
                  <View style={[styles.statusBadge, { backgroundColor: getStatusColor(payout.status) }]}>
                    <Text style={styles.statusText}>{payout.status}</Text>
                  </View>
                  <Ionicons name="chevron-forward" size={16} color="#95A5A6" />
                </View>
              </TouchableOpacity>
            ))
          ) : (
            <View style={styles.emptyState}>
              <Ionicons name="wallet-outline" size={48} color="#95A5A6" />
              <Text style={styles.emptyText}>No payouts yet</Text>
              <Text style={styles.emptySubtext}>
                Complete your first assignments to start earning!
              </Text>
            </View>
          )}
        </View>

        {/* Bottom Spacing */}
        <View style={styles.bottomSpacing} />
      </ScrollView>

      {/* DraftKings-Style Cashout Modal */}
      <DraftKingsCashoutModal
        visible={showCashoutModal}
        onClose={() => setShowCashoutModal(false)}
        assignments={selectedAssignments}
        onCashoutSelect={handleCashoutSelect}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#1A1A1A', // Dark background
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#1a1a1a',
  },
  loadingText: {
    fontSize: 16,
    color: '#FFFFFF',
    marginTop: 20,
  },
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#1a1a1a',
    padding: 20,
  },
  errorTitle: {
    fontSize: 22,
    fontWeight: 'bold',
    color: '#FFFFFF',
    marginTop: 20,
    marginBottom: 12,
  },
  errorText: {
    fontSize: 16,
    color: '#CCCCCC',
    textAlign: 'center',
    marginBottom: 30,
    paddingHorizontal: 20,
  },
  retryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#3498DB',
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
    marginBottom: 12,
  },
  retryButtonText: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#FFFFFF',
    marginLeft: 8,
  },
  loginButton: {
    backgroundColor: '#27AE60',
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
  },
  loginButtonText: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#FFFFFF',
  },
  scrollView: {
    flex: 1,
    backgroundColor: COLORS.darkBg,
  },
  headerCard: {
    paddingTop: 60,
    paddingBottom: 30,
    paddingHorizontal: 20,
    borderBottomLeftRadius: 30,
    borderBottomRightRadius: 30,
    backgroundColor: '#1a1a1a',
  },
  headerContent: {
    flex: 1,
  },
  headerTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 20,
  },
  welcomeText: {
    fontSize: 16,
    color: '#CCCCCC',
    marginBottom: 4,
  },
  valetName: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#FFFFFF',
  },
  settingsButton: {
    padding: 8,
  },
  levelBadge: {
    alignSelf: 'flex-start',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    flexDirection: 'row',
    alignItems: 'center',
  },
  levelText: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#FFFFFF',
    marginRight: 8,
  },
  xpText: {
    fontSize: 12,
    color: '#FFFFFF',
    opacity: 0.9,
  },
  progressCard: {
    backgroundColor: '#2A2A2A', // Dark gray card
    margin: 16,
    padding: 20,
    borderRadius: 16,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
  },
  progressTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FFFFFF', // White text for dark theme
    marginBottom: 12,
  },
  progressBarContainer: {
    marginBottom: 8,
  },
  progressBarBackground: {
    height: 8,
    backgroundColor: '#444444', // Dark gray background
    borderRadius: 4,
    overflow: 'hidden',
    marginBottom: 8,
  },
  progressBarFill: {
    height: '100%',
    backgroundColor: '#3498DB',
    borderRadius: 4,
  },
  progressText: {
    fontSize: 14,
    color: '#B0B0B0', // Light gray for dark theme
    textAlign: 'center',
  },
  xpNeededText: {
    fontSize: 12,
    color: '#888888', // Medium gray for dark theme
    textAlign: 'center',
  },
  earningsCard: {
    backgroundColor: '#2A2A2A', // Dark gray card
    marginHorizontal: 16,
    marginBottom: 16,
    padding: 20,
    borderRadius: 16,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
  },
  cardTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#FFFFFF', // White text for dark theme
    marginBottom: 16,
  },
  totalEarningsContainer: {
    alignItems: 'center',
    marginBottom: 20,
    paddingBottom: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#444444', // Dark gray border
  },
  totalAmount: {
    fontSize: 36,
    fontWeight: 'bold',
    color: '#27AE60',
    marginBottom: 4,
  },
  totalLabel: {
    fontSize: 14,
    color: '#B0B0B0', // Light gray for dark theme
  },
  statsGrid: {
    flexDirection: 'row',
    justifyContent: 'space-around',
  },
  statItem: {
    alignItems: 'center',
  },
  statValue: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#FFFFFF', // White text for dark theme
    marginBottom: 4,
  },
  statLabel: {
    fontSize: 12,
    color: '#B0B0B0', // Light gray for dark theme
  },
  actionsCard: {
    backgroundColor: '#2A2A2A', // Dark gray card
    marginHorizontal: 16,
    marginBottom: 16,
    padding: 20,
    borderRadius: 16,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
  },
  actionsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  actionButton: {
    width: '48%',
    alignItems: 'center',
    padding: 16,
    backgroundColor: '#3A3A3A', // Darker gray for buttons
    borderRadius: 12,
    marginBottom: 12,
  },
  actionText: {
    fontSize: 12,
    color: '#FFFFFF', // White text for dark theme
    marginTop: 8,
    textAlign: 'center',
  },
  payoutsCard: {
    backgroundColor: '#2A2A2A', // Dark gray card
    marginHorizontal: 16,
    marginBottom: 16,
    padding: 20,
    borderRadius: 16,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  viewAllText: {
    fontSize: 14,
    color: '#3498DB',
    fontWeight: '600',
  },
  payoutItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#444444', // Dark gray border
  },
  payoutLeft: {
    flex: 1,
  },
  payoutAmount: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#FFFFFF', // White text for dark theme
    marginBottom: 4,
  },
  payoutDate: {
    fontSize: 14,
    color: '#B0B0B0', // Light gray for dark theme
    marginBottom: 2,
  },
  payoutPeriod: {
    fontSize: 12,
    color: '#888888', // Medium gray for dark theme
  },
  payoutRight: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    marginRight: 8,
  },
  statusText: {
    fontSize: 10,
    color: '#FFFFFF',
    fontWeight: 'bold',
    textTransform: 'uppercase',
  },
  emptyState: {
    alignItems: 'center',
    paddingVertical: 40,
  },
  emptyText: {
    fontSize: 16,
    color: '#B0B0B0', // Light gray for dark theme
    marginTop: 16,
    marginBottom: 8,
  },
  emptySubtext: {
    fontSize: 14,
    color: '#888888', // Medium gray for dark theme
    textAlign: 'center',
  },
  bottomSpacing: {
    height: 20,
  },
});

export default ValetWalletScreen;
