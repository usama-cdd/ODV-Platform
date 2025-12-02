// 📂 Save this file into: /valet-pro/screens/wallet/WalletScreen.jsx

import React, {useState, useEffect} from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  ActivityIndicator,
  TouchableOpacity,
  Alert,
  RefreshControl,
  ScrollView,
} from 'react-native';
import {COLORS} from '../../constants/colors';
import {Ionicons} from '../../utils/VectorIcons';
import BricksOSService from '../../services/bricksOSService';
import WalletSummary from '../../components/wallet/WalletSummary';
import PayoutItem from '../../components/wallet/PayoutItem';
import TipRecordItem from '../../components/wallet/TipRecordItem';
import PendingAssignmentsSection from '../../components/wallet/PendingAssignmentsSection';
import SexyCashoutButtons from '../../components/wallet/SexyCashoutButtons';
import DeductionsTab from './DeductionsTab';
import PendingPayoutService from '../../services/PendingPayoutService';
import logger from '../../utils/logger/LoggerService.js';

const WalletScreen = () => {
  const [activeTab, setActiveTab] = useState('payouts');
  const [wallet, setWallet] = useState(null);
  const [payouts, setPayouts] = useState([]);
  const [tipRecords, setTipRecords] = useState([]);
  const [pendingAssignments, setPendingAssignments] = useState([]);
  const [pendingAmount, setPendingAmount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);

  // Load wallet data on mount
  useEffect(() => {
    loadWalletData();
    loadPendingAssignments();
  }, []);

  // Load pending assignments
  const loadPendingAssignments = async () => {
    try {
      // Get current valet ID from wallet data or auth
      const currentValet = await BricksOSService.getCurrentValet?.() || { id: 'current-valet-id' };

      if (currentValet?.id) {
        const pendingData = await PendingPayoutService.getTotalPendingAmount(currentValet.id);
        setPendingAssignments(pendingData.assignments);
        setPendingAmount(pendingData.totalAmount);

        logger.debug(`Loaded ${pendingData.assignmentCount} pending assignments, total: $${pendingData.totalAmount.toFixed(2)}`);
      }
    } catch (error) {
      logger.error('Error loading pending assignments:', error);
    }
  };

  // Load wallet data from BricksOS
  const loadWalletData = async () => {
    try {
      setLoading(true);
      setError(null);
      logger.debug('🎯 Loading BricksOS wallet data...');

      // Get wallet summary from BricksOS
      logger.debug('📊 Calling BricksOSService.getWalletData()...');
      const walletData = await BricksOSService.getWalletData();
      logger.debug('📊 Wallet data received:', walletData);
      setWallet(walletData);
      logger.debug(
        `✅ Loaded wallet summary: $${
          walletData.netEarnings?.toFixed(2) || '0.00'
        } net earnings`,
      );

      // Get weekly payouts from BricksOS
      logger.debug('📊 Calling BricksOSService.getWeeklyPayouts()...');
      const payoutsData = await BricksOSService.getWeeklyPayouts(null, 20);
      logger.debug('📊 Payouts data received:', payoutsData);
      setPayouts(payoutsData);
      logger.debug(`✅ Loaded ${payoutsData.length} weekly payouts`);

      // Get tip records from BricksOS
      logger.debug('📊 Calling BricksOSService.getTipRecords()...');
      const tipsData = await BricksOSService.getTipRecords(null, 50);
      logger.debug('📊 Tips data received:', tipsData);
      setTipRecords(tipsData);
      logger.debug(`✅ Loaded ${tipsData.length} tip records`);
    } catch (err) {
      logger.error('❌ Error loading BricksOS wallet data:', err);
      logger.error('❌ Error details:', {
        message: err.message,
        stack: err.stack,
        name: err.name,
      });

      setError(`Failed to load wallet data: ${err.message || 'Unknown error'}`);

      // Load fallback data on error
      try {
        logger.debug('🔄 Attempting to load fallback data...');
        const fallbackWallet = await BricksOSService.getWalletData();
        const fallbackPayouts = await BricksOSService.getWeeklyPayouts();
        const fallbackTips = await BricksOSService.getTipRecords();

        setWallet(fallbackWallet);
        setPayouts(fallbackPayouts);
        setTipRecords(fallbackTips);
        logger.debug('✅ Fallback data loaded successfully');
      } catch (fallbackError) {
        logger.error('❌ Error loading fallback wallet data:', fallbackError);
        logger.error('❌ Fallback error details:', {
          message: fallbackError.message,
          stack: fallbackError.stack,
          name: fallbackError.name,
        });
        setError(
          `Unable to load wallet data: ${
            fallbackError.message || 'Unknown error'
          }. Please check your connection and try again.`,
        );
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  // Handle refresh
  const handleRefresh = async () => {
    setRefreshing(true);
    await loadWalletData();
    await loadPendingAssignments();
    setRefreshing(false);
  };

  // Handle cashout selection
  const handleCashoutPress = (assignments) => {
    logger.info(`Cashout requested for ${assignments.length} assignments`);

    // Calculate total amount
    const totalAmount = assignments.reduce((sum, assignment) => sum + assignment.total_payout, 0);

    Alert.alert(
      'Select Cashout Speed',
      `Ready to cash out $${totalAmount.toFixed(2)} from ${assignments.length} assignment(s)`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Continue',
          onPress: () => {
            // Navigate to cashout options or show modal
            // For now, just show the sexy cashout buttons
            setActiveTab('cashout');
          }
        }
      ]
    );
  };

  // Handle specific cashout option selection
  const handleCashoutSelect = async (speed, details, assignments) => {
    try {
      logger.info(`Processing ${speed} cashout: $${details.netAmount.toFixed(2)}`);

      // Get current valet ID
      const currentValet = await BricksOSService.getCurrentValet?.() || { id: 'current-valet-id' };

      if (!currentValet?.id) {
        Alert.alert('Error', 'Unable to identify valet for payout');
        return;
      }

      // Process the cashout
      const result = await PendingPayoutService.processCashout(
        currentValet.id,
        assignments,
        speed
      );

      if (result.success) {
        Alert.alert(
          'Cashout Successful!',
          `Your ${details.label} cashout of $${result.netAmount.toFixed(2)} is being processed.\n\nEstimated arrival: ${result.estimatedArrival.toLocaleDateString()}`,
          [
            {
              text: 'OK',
              onPress: () => {
                // Refresh data
                loadWalletData();
                loadPendingAssignments();
                setActiveTab('payouts');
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

  // Handle payout item press (enhanced for BricksOS data)
  const handlePayoutPress = payout => {
    const details = [
      `Period: ${payout.displayWeek || 'Unknown'}`,
      `Gross Amount: ${BricksOSService.formatCurrency(
        payout.grossAmount || 0,
      )}`,
      `Net Amount: ${
        payout.displayAmount ||
        BricksOSService.formatCurrency(payout.netAmount || 0)
      }`,
      `Cash Tips: ${BricksOSService.formatCurrency(payout.cashTips || 0)}`,
      `Card Tips: ${BricksOSService.formatCurrency(payout.cardTips || 0)}`,
      `Total Tips: ${BricksOSService.formatCurrency(payout.totalTips || 0)}`,
      `Deductions: ${BricksOSService.formatCurrency(payout.deductions || 0)}`,
      `Status: ${(payout.status || 'unknown').toUpperCase()}`,
    ];

    Alert.alert('Payout Details', details.join('\n'), [
      {text: 'OK'},
      ...(payout.bricksOSData?.source === 'bricksOS'
        ? [
            {
              text: 'View in BricksOS',
              onPress: () =>
                Alert.alert(
                  'BricksOS Integration',
                  'This payout is synced with the BricksOS platform.',
                ),
            },
          ]
        : []),
    ]);
  };

  // Render tab content
  const renderTabContent = () => {
    if (loading) {
      return (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={COLORS.vegasGold} />
          <Text style={styles.loadingText}>
            Loading BricksOS wallet data...
          </Text>
        </View>
      );
    }

    if (error) {
      return (
        <View style={styles.errorContainer}>
          <Ionicons
            name="alert-circle-outline"
            size={48}
            color={COLORS.vegasGold}
          />
          <Text style={styles.errorText}>{error}</Text>
          <TouchableOpacity style={styles.retryButton} onPress={loadWalletData}>
            <Text style={styles.retryButtonText}>Retry</Text>
          </TouchableOpacity>
        </View>
      );
    }

    if (activeTab === 'payouts') {
      return (
        <FlatList
          data={payouts}
          keyExtractor={item => item.id}
          renderItem={({item}) => (
            <PayoutItem payout={item} onPress={handlePayoutPress} />
          )}
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <Ionicons
                name="wallet-outline"
                size={48}
                color={COLORS.vegasGold}
              />
              <Text style={styles.emptyText}>No payouts found</Text>
              <Text style={styles.emptySubtext}>
                Your weekly disbursements will appear here once processed
                through BricksOS
              </Text>
            </View>
          }
          contentContainerStyle={{paddingBottom: 20}}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={handleRefresh}
              colors={[COLORS.vegasGold]}
              tintColor={COLORS.vegasGold}
            />
          }
        />
      );
    } else if (activeTab === 'tips') {
      return (
        <FlatList
          data={tipRecords}
          keyExtractor={item => item.id}
          renderItem={({item}) => <TipRecordItem tip={item} />}
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <Ionicons
                name="gift-outline"
                size={48}
                color={COLORS.vegasGold}
              />
              <Text style={styles.emptyText}>No tip records found</Text>
              <Text style={styles.emptySubtext}>
                Tips from your valet services will be tracked here via BricksOS
                integration
              </Text>
            </View>
          }
          contentContainerStyle={{paddingBottom: 20}}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={handleRefresh}
              colors={[COLORS.vegasGold]}
              tintColor={COLORS.vegasGold}
            />
          }
        />
      );
    } else if (activeTab === 'deductions') {
      // Deductions will fetch current user internally
      return <DeductionsTab valetId={null} onRefresh={handleRefresh} />;
    } else if (activeTab === 'cashout') {
      return (
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{paddingBottom: 20}}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={handleRefresh}
              colors={[COLORS.vegasGold]}
              tintColor={COLORS.vegasGold}
            />
          }
        >
          <SexyCashoutButtons
            availableAmount={pendingAmount}
            assignments={pendingAssignments}
            onCashoutSelect={handleCashoutSelect}
          />
        </ScrollView>
      );
    }

    return null;
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>My Wallet</Text>
      {wallet?.bricksOSData?.source === 'bricksOS' && (
        <View style={styles.bricksOSBadge}>
          <Text style={styles.bricksOSBadgeText}>🧱 BricksOS Connected</Text>
        </View>
      )}

      {/* 🔥 PENDING ASSIGNMENTS - RIGHT IN YOUR FACE! */}
      {!loading && !error && (
        <PendingAssignmentsSection
          valetId={wallet?.bricksOSData?.valetId}
          onCashoutPress={handleCashoutPress}
        />
      )}

      {/* 💸 SEXY CASHOUT BUTTONS - LUXURY GOLD & GREEN */}
      {!loading && !error && pendingAmount > 0 && (
        <SexyCashoutButtons
          availableAmount={pendingAmount}
          assignments={pendingAssignments}
          onCashoutSelect={handleCashoutSelect}
        />
      )}

      {/* Wallet Summary - Moved below the money action */}
      {!loading && !error && wallet && <WalletSummary wallet={wallet} />}

      {/* Tab Selector */}
      <View style={styles.tabBar}>
        <TouchableOpacity
          style={[styles.tab, activeTab === 'payouts' && styles.activeTab]}
          onPress={() => setActiveTab('payouts')}>
          <Text
            style={[
              styles.tabText,
              activeTab === 'payouts' && styles.activeTabText,
            ]}>
            Payouts
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.tab, activeTab === 'tips' && styles.activeTab]}
          onPress={() => setActiveTab('tips')}>
          <Text
            style={[
              styles.tabText,
              activeTab === 'tips' && styles.activeTabText,
            ]}>
            Tips
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.tab, activeTab === 'deductions' && styles.activeTab]}
          onPress={() => setActiveTab('deductions')}>
          <Text
            style={[
              styles.tabText,
              activeTab === 'deductions' && styles.activeTabText,
            ]}>
            Deductions
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.tab, activeTab === 'cashout' && styles.activeTab]}
          onPress={() => setActiveTab('cashout')}>
          <Text
            style={[
              styles.tabText,
              activeTab === 'cashout' && styles.activeTabText,
            ]}>
            Cash Out
          </Text>
        </TouchableOpacity>
      </View>

      {/* Tab Content */}
      {renderTabContent()}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.darkBg,
    padding: 20,
  },
  title: {
    fontSize: 24,
    color: COLORS.vegasGold,
    fontWeight: 'bold',
    marginBottom: 20,
    textAlign: 'center',
  },
  tabBar: {
    flexDirection: 'row',
    backgroundColor: COLORS.cardBackground,
    borderRadius: 8,
    marginBottom: 16,
    overflow: 'hidden',
  },
  tab: {
    flex: 1,
    paddingVertical: 12,
    alignItems: 'center',
  },
  activeTab: {
    backgroundColor: COLORS.vegasGold,
  },
  tabText: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  activeTabText: {
    color: COLORS.darkBg,
    fontWeight: 'bold',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 40,
  },
  loadingText: {
    marginTop: 12,
    fontSize: 14,
    color: COLORS.textSecondary,
  },
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 40,
  },
  errorText: {
    marginTop: 12,
    fontSize: 14,
    color: COLORS.textSecondary,
    textAlign: 'center',
    marginBottom: 20,
  },
  retryButton: {
    backgroundColor: COLORS.vegasGold,
    paddingVertical: 10,
    paddingHorizontal: 20,
    borderRadius: 8,
  },
  retryButtonText: {
    color: COLORS.darkBg,
    fontWeight: 'bold',
  },
  emptyContainer: {
    paddingVertical: 40,
    alignItems: 'center',
  },
  emptyText: {
    fontSize: 16,
    color: COLORS.textSecondary,
    marginTop: 12,
    fontWeight: '600',
  },
  emptySubtext: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginTop: 8,
    textAlign: 'center',
    opacity: 0.7,
    paddingHorizontal: 20,
  },
  bricksOSBadge: {
    backgroundColor: 'rgba(174, 163, 109, 0.2)',
    borderRadius: 16,
    paddingVertical: 4,
    paddingHorizontal: 12,
    alignSelf: 'center',
    marginBottom: 12,
  },
  bricksOSBadgeText: {
    color: COLORS.vegasGold,
    fontSize: 12,
    fontWeight: '600',
  },
});

export default WalletScreen;
