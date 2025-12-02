/**
 * EARNINGS SCREEN - GSeat Pro Native
 * DraftKings-style earnings tracking and early cashout
 * Shows real-time earnings, tips, and payout options
 */

import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  Alert,
  Modal,
  TextInput,
  StyleSheet,
  Dimensions,
  Platform,
  ActivityIndicator
} from 'react-native';
import {
  DollarSign,
  TrendingUp,
  Calendar,
  Clock,
  CreditCard,
  Banknote,
  ChevronRight,
  Info,
  Award,
  Target,
  Zap,
  AlertCircle,
  Check
} from 'lucide-react-native';
import { format, startOfWeek, endOfWeek, subDays } from 'date-fns';
import { LineChart, BarChart } from 'react-native-chart-kit';

import { supabase } from '../utils/supabase';
import logger from '../utils/logger/LoggerService';

const { width } = Dimensions.get('window');

const CASHOUT_FEE_TIERS = {
  instant: { fee: 0.22, time: '2 minutes', minAmount: 10 },
  express: { fee: 0.15, time: '2 hours', minAmount: 25 },
  standard: { fee: 0.08, time: '24 hours', minAmount: 50 },
  weekly: { fee: 0, time: 'Next Friday', minAmount: 0 }
};

const EarningsScreen = ({ navigation, route }) => {
  const { user } = route.params || {};
  
  // State
  const [earnings, setEarnings] = useState({
    available: 0,
    pending: 0,
    processing: 0,
    lifetime: 0,
    todayTotal: 0,
    weekTotal: 0,
    monthTotal: 0
  });
  const [recentTransactions, setRecentTransactions] = useState([]);
  const [weeklyChart, setWeeklyChart] = useState(null);
  const [powerScore, setPowerScore] = useState(0);
  const [achievements, setAchievements] = useState([]);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [showCashoutModal, setShowCashoutModal] = useState(false);
  const [cashoutAmount, setCashoutAmount] = useState('');
  const [selectedCashoutTier, setSelectedCashoutTier] = useState('standard');
  const [paymentMethods, setPaymentMethods] = useState([]);
  const [selectedPaymentMethod, setSelectedPaymentMethod] = useState(null);

  // Load data on mount
  useEffect(() => {
    loadEarningsData();
    loadPaymentMethods();
    subscribeToEarnings();
  }, [user?.id]);

  // Load earnings data
  const loadEarningsData = async () => {
    try {
      setLoading(true);
      
      // Get earnings summary
      const { data: earningsData, error: earningsError } = await supabase
        .from('valet_earnings')
        .select('*')
        .eq('valet_id', user.id)
        .single();

      if (earningsError && earningsError.code !== 'PGRST116') throw earningsError;

      // Get recent transactions
      const { data: transactions, error: transError } = await supabase
        .from('earnings_transactions')
        .select('*')
        .eq('valet_id', user.id)
        .order('created_at', { ascending: false })
        .limit(20);

      if (transError) throw transError;

      // Get weekly earnings for chart
      const weekStart = startOfWeek(new Date());
      const { data: weekData, error: weekError } = await supabase
        .from('daily_earnings')
        .select('*')
        .eq('valet_id', user.id)
        .gte('date', weekStart.toISOString())
        .order('date', { ascending: true });

      if (weekError) throw weekError;

      // Get power score and achievements
      const { data: valetData, error: valetError } = await supabase
        .from('valets')
        .select('power_score, achievements')
        .eq('id', user.id)
        .single();

      if (valetError) throw valetError;

      // Process earnings data
      const processedEarnings = processEarningsData(earningsData, transactions);
      setEarnings(processedEarnings);
      setRecentTransactions(transactions || []);
      
      // Process chart data
      if (weekData && weekData.length > 0) {
        setWeeklyChart(processChartData(weekData));
      }
      
      // Set valet data
      setPowerScore(valetData?.power_score || 0);
      setAchievements(valetData?.achievements || []);

    } catch (error) {
      logger.error('Failed to load earnings:', error);
      Alert.alert('Error', 'Failed to load earnings data');
    } finally {
      setLoading(false);
    }
  };

  // Process earnings data
  const processEarningsData = (earningsData, transactions) => {
    if (!earningsData) {
      return {
        available: 0,
        pending: 0,
        processing: 0,
        lifetime: 0,
        todayTotal: 0,
        weekTotal: 0,
        monthTotal: 0
      };
    }

    // Calculate from transactions
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    
    const weekStart = startOfWeek(today);
    const monthStart = new Date(today.getFullYear(), today.getMonth(), 1);

    const todayTotal = transactions
      ?.filter(t => new Date(t.created_at) >= today && t.type === 'earning')
      ?.reduce((sum, t) => sum + t.amount, 0) || 0;

    const weekTotal = transactions
      ?.filter(t => new Date(t.created_at) >= weekStart && t.type === 'earning')
      ?.reduce((sum, t) => sum + t.amount, 0) || 0;

    const monthTotal = transactions
      ?.filter(t => new Date(t.created_at) >= monthStart && t.type === 'earning')
      ?.reduce((sum, t) => sum + t.amount, 0) || 0;

    return {
      available: earningsData.available_balance || 0,
      pending: earningsData.pending_balance || 0,
      processing: earningsData.processing_balance || 0,
      lifetime: earningsData.lifetime_earnings || 0,
      todayTotal,
      weekTotal,
      monthTotal
    };
  };

  // Process chart data
  const processChartData = (weekData) => {
    const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const data = new Array(7).fill(0);
    
    weekData.forEach(day => {
      const dayIndex = new Date(day.date).getDay();
      data[dayIndex] = day.total_earnings || 0;
    });

    return {
      labels: days,
      datasets: [{
        data,
        color: (opacity = 1) => `rgba(174, 163, 109, ${opacity})`,
        strokeWidth: 2
      }]
    };
  };

  // Load payment methods
  const loadPaymentMethods = async () => {
    try {
      const { data, error } = await supabase
        .from('payment_methods')
        .select('*')
        .eq('valet_id', user.id)
        .eq('is_active', true)
        .order('is_default', { ascending: false });

      if (error) throw error;

      setPaymentMethods(data || []);
      
      // Set default payment method
      const defaultMethod = data?.find(m => m.is_default) || data?.[0];
      setSelectedPaymentMethod(defaultMethod);
    } catch (error) {
      logger.error('Failed to load payment methods:', error);
    }
  };

  // Subscribe to real-time earnings updates
  const subscribeToEarnings = () => {
    const subscription = supabase
      .channel('earnings')
      .on('postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'earnings_transactions',
          filter: `valet_id=eq.${user.id}`
        },
        payload => {
          logger.info('Earnings update:', payload);
          loadEarningsData();
        }
      )
      .subscribe();

    return () => {
      subscription.unsubscribe();
    };
  };

  // Handle refresh
  const handleRefresh = async () => {
    setRefreshing(true);
    await loadEarningsData();
    setRefreshing(false);
  };

  // Calculate cashout fee
  const calculateCashoutFee = (amount, tier) => {
    const tierConfig = CASHOUT_FEE_TIERS[tier];
    const fee = amount * tierConfig.fee;
    const netAmount = amount - fee;
    
    return {
      grossAmount: amount,
      fee: fee.toFixed(2),
      netAmount: netAmount.toFixed(2),
      feePercentage: (tierConfig.fee * 100).toFixed(0),
      deliveryTime: tierConfig.time
    };
  };

  // Process cashout
  const processCashout = async () => {
    try {
      const amount = parseFloat(cashoutAmount);
      
      if (isNaN(amount) || amount <= 0) {
        Alert.alert('Invalid Amount', 'Please enter a valid amount');
        return;
      }

      const tierConfig = CASHOUT_FEE_TIERS[selectedCashoutTier];
      
      if (amount < tierConfig.minAmount) {
        Alert.alert('Minimum Not Met', `Minimum cashout for ${selectedCashoutTier} is $${tierConfig.minAmount}`);
        return;
      }

      if (amount > earnings.available) {
        Alert.alert('Insufficient Funds', 'Amount exceeds available balance');
        return;
      }

      if (!selectedPaymentMethod) {
        Alert.alert('No Payment Method', 'Please add a payment method first');
        return;
      }

      setLoading(true);
      
      const feeInfo = calculateCashoutFee(amount, selectedCashoutTier);
      
      // Create cashout request
      const { data, error} = await supabase
        .from('cashout_requests')
        .insert({
          valet_id: user.id,
          amount: amount,
          fee: parseFloat(feeInfo.fee),
          fee_percentage: tierConfig.fee / 100,
          net_amount: parseFloat(feeInfo.netAmount),
          cashout_tier: selectedCashoutTier,
          payment_method_id: selectedPaymentMethod?.id || null,
          status: 'pending',
          requested_at: new Date().toISOString(),
          estimated_arrival: calculateEstimatedArrival(selectedCashoutTier),
          expected_pay_date: getNextPayDate()
        })
        .select()
        .single();

      if (error) throw error;

      // Update available balance
      await supabase
        .from('valet_earnings')
        .update({
          available_balance: earnings.available - amount,
          processing_balance: earnings.processing + amount
        })
        .eq('valet_id', user.id);

      Alert.alert(
        'Cashout Requested',
        `You'll receive $${feeInfo.netAmount} in ${tierConfig.time}`,
        [
          { text: 'OK', onPress: () => {
            setShowCashoutModal(false);
            setCashoutAmount('');
            loadEarningsData();
          }}
        ]
      );
    } catch (error) {
      logger.error('Failed to process cashout:', error);
      Alert.alert('Error', 'Failed to process cashout request');
    } finally {
      setLoading(false);
    }
  };

  // Calculate estimated arrival time
  const calculateEstimatedArrival = (tier) => {
    const now = new Date();

    switch (tier) {
      case 'instant':
        return new Date(now.getTime() + 2 * 60 * 1000).toISOString(); // 2 minutes
      case 'express':
        return new Date(now.getTime() + 2 * 60 * 60 * 1000).toISOString(); // 2 hours
      case 'standard':
        return new Date(now.getTime() + 24 * 60 * 60 * 1000).toISOString(); // 24 hours
      case 'weekly':
        // Next Friday
        const daysUntilFriday = (5 - now.getDay() + 7) % 7 || 7;
        return new Date(now.getTime() + daysUntilFriday * 24 * 60 * 60 * 1000).toISOString();
      default:
        return new Date(now.getTime() + 24 * 60 * 60 * 1000).toISOString();
    }
  };

  // Calculate next pay date (next Friday)
  const getNextPayDate = () => {
    const now = new Date();
    const daysUntilFriday = (5 - now.getDay() + 7) % 7 || 7;
    const nextFriday = new Date(now.getTime() + daysUntilFriday * 24 * 60 * 60 * 1000);
    return nextFriday.toISOString().split('T')[0]; // Return YYYY-MM-DD format
  };

  // Render earnings card
  const renderEarningsCard = () => (
    <View style={styles.earningsCard}>
      <View style={styles.availableBalance}>
        <Text style={styles.balanceLabel}>Available Balance</Text>
        <Text style={styles.balanceAmount}>${earnings.available.toFixed(2)}</Text>
        <TouchableOpacity
          style={styles.cashoutButton}
          onPress={() => setShowCashoutModal(true)}
          disabled={earnings.available < 10}
        >
          <Zap size={20} color="#000" />
          <Text style={styles.cashoutButtonText}>Cash Out</Text>
        </TouchableOpacity>
      </View>
      
      <View style={styles.balanceGrid}>
        <View style={styles.balanceItem}>
          <Text style={styles.balanceItemLabel}>Pending</Text>
          <Text style={styles.balanceItemValue}>${earnings.pending.toFixed(2)}</Text>
        </View>
        <View style={styles.balanceItem}>
          <Text style={styles.balanceItemLabel}>Processing</Text>
          <Text style={styles.balanceItemValue}>${earnings.processing.toFixed(2)}</Text>
        </View>
        <View style={styles.balanceItem}>
          <Text style={styles.balanceItemLabel}>Lifetime</Text>
          <Text style={styles.balanceItemValue}>${earnings.lifetime.toFixed(2)}</Text>
        </View>
      </View>
    </View>
  );

  // Render stats cards
  const renderStatsCards = () => (
    <View style={styles.statsGrid}>
      <View style={styles.statCard}>
        <View style={styles.statHeader}>
          <Clock size={20} color="#4CAF50" />
          <Text style={styles.statLabel}>Today</Text>
        </View>
        <Text style={styles.statValue}>${earnings.todayTotal.toFixed(2)}</Text>
      </View>
      
      <View style={styles.statCard}>
        <View style={styles.statHeader}>
          <Calendar size={20} color="#007AFF" />
          <Text style={styles.statLabel}>This Week</Text>
        </View>
        <Text style={styles.statValue}>${earnings.weekTotal.toFixed(2)}</Text>
      </View>
      
      <View style={styles.statCard}>
        <View style={styles.statHeader}>
          <TrendingUp size={20} color="#FF9500" />
          <Text style={styles.statLabel}>This Month</Text>
        </View>
        <Text style={styles.statValue}>${earnings.monthTotal.toFixed(2)}</Text>
      </View>
    </View>
  );

  // Render power score
  const renderPowerScore = () => (
    <View style={styles.powerScoreCard}>
      <View style={styles.powerScoreHeader}>
        <Target size={24} color="#AEA36D" />
        <Text style={styles.powerScoreTitle}>Power Score</Text>
      </View>
      <View style={styles.powerScoreContent}>
        <View style={styles.powerScoreCircle}>
          <Text style={styles.powerScoreValue}>{powerScore}</Text>
          <Text style={styles.powerScoreMax}>/100</Text>
        </View>
        <View style={styles.powerScoreInfo}>
          <Text style={styles.powerScoreLabel}>Your Performance Rating</Text>
          <Text style={styles.powerScoreDescription}>
            Higher scores unlock better assignments and bonuses
          </Text>
        </View>
      </View>
      <View style={styles.powerScoreBar}>
        <View style={[styles.powerScoreProgress, { width: `${powerScore}%` }]} />
      </View>
    </View>
  );

  // Render weekly chart
  const renderWeeklyChart = () => {
    if (!weeklyChart) return null;
    
    return (
      <View style={styles.chartCard}>
        <Text style={styles.chartTitle}>Weekly Earnings</Text>
        <LineChart
          data={weeklyChart}
          width={width - 40}
          height={200}
          chartConfig={{
            backgroundColor: '#1a1a1a',
            backgroundGradientFrom: '#1a1a1a',
            backgroundGradientTo: '#1a1a1a',
            decimalPlaces: 0,
            color: (opacity = 1) => `rgba(174, 163, 109, ${opacity})`,
            labelColor: (opacity = 1) => `rgba(255, 255, 255, ${opacity})`,
            style: {
              borderRadius: 10
            },
            propsForDots: {
              r: '6',
              strokeWidth: '2',
              stroke: '#AEA36D'
            }
          }}
          bezier
          style={styles.chart}
        />
      </View>
    );
  };

  // Render recent transactions
  const renderRecentTransactions = () => (
    <View style={styles.transactionsCard}>
      <View style={styles.transactionsHeader}>
        <Text style={styles.transactionsTitle}>Recent Activity</Text>
        <TouchableOpacity onPress={() => navigation.navigate('TransactionHistory')}>
          <Text style={styles.viewAllText}>View All</Text>
        </TouchableOpacity>
      </View>
      
      {recentTransactions.map((transaction, index) => (
        <TouchableOpacity
          key={transaction.id}
          style={styles.transactionItem}
          onPress={() => navigation.navigate('TransactionDetail', { transaction })}
        >
          <View style={styles.transactionLeft}>
            <View style={[styles.transactionIcon, 
              transaction.type === 'earning' ? styles.earningIcon : 
              transaction.type === 'tip' ? styles.tipIcon : 
              styles.cashoutIcon
            ]}>
              {transaction.type === 'earning' ? <DollarSign size={20} color="#4CAF50" /> :
               transaction.type === 'tip' ? <Award size={20} color="#FFD700" /> :
               <Banknote size={20} color="#007AFF" />}
            </View>
            <View>
              <Text style={styles.transactionDescription}>{transaction.description}</Text>
              <Text style={styles.transactionDate}>
                {format(new Date(transaction.created_at), 'MMM d, h:mm a')}
              </Text>
            </View>
          </View>
          <Text style={[styles.transactionAmount,
            transaction.type === 'cashout' && styles.negativeAmount
          ]}>
            {transaction.type === 'cashout' ? '-' : '+'}${transaction.amount.toFixed(2)}
          </Text>
        </TouchableOpacity>
      ))}
      
      {recentTransactions.length === 0 && (
        <Text style={styles.noTransactions}>No recent transactions</Text>
      )}
    </View>
  );

  // Render cashout modal
  const renderCashoutModal = () => {
    const amount = parseFloat(cashoutAmount) || 0;
    const feeInfo = amount > 0 ? calculateCashoutFee(amount, selectedCashoutTier) : null;
    
    return (
      <Modal
        visible={showCashoutModal}
        animationType="slide"
        transparent={true}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Request Cash Out</Text>
              <TouchableOpacity onPress={() => setShowCashoutModal(false)}>
                <Text style={styles.closeButton}>✕</Text>
              </TouchableOpacity>
            </View>
            
            <ScrollView style={styles.modalBody}>
              <View style={styles.amountSection}>
                <Text style={styles.inputLabel}>Amount</Text>
                <View style={styles.amountInput}>
                  <Text style={styles.currencySymbol}>$</Text>
                  <TextInput
                    style={styles.amountField}
                    placeholder="0.00"
                    placeholderTextColor="#666"
                    value={cashoutAmount}
                    onChangeText={setCashoutAmount}
                    keyboardType="decimal-pad"
                    maxLength={10}
                  />
                </View>
                <Text style={styles.availableText}>
                  Available: ${earnings.available.toFixed(2)}
                </Text>
                
                <View style={styles.quickAmounts}>
                  {[25, 50, 100, earnings.available].map(amt => (
                    <TouchableOpacity
                      key={amt}
                      style={styles.quickAmountButton}
                      onPress={() => setCashoutAmount(amt.toString())}
                    >
                      <Text style={styles.quickAmountText}>
                        {amt === earnings.available ? 'All' : `$${amt}`}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>
              
              <View style={styles.tierSection}>
                <Text style={styles.inputLabel}>Delivery Speed</Text>
                
                {Object.entries(CASHOUT_FEE_TIERS).map(([tier, config]) => (
                  <TouchableOpacity
                    key={tier}
                    style={[styles.tierOption,
                      selectedCashoutTier === tier && styles.tierOptionSelected
                    ]}
                    onPress={() => setSelectedCashoutTier(tier)}
                    disabled={amount < config.minAmount}
                  >
                    <View style={styles.tierLeft}>
                      <View style={styles.tierRadio}>
                        {selectedCashoutTier === tier && (
                          <View style={styles.tierRadioInner} />
                        )}
                      </View>
                      <View>
                        <Text style={styles.tierName}>
                          {tier.charAt(0).toUpperCase() + tier.slice(1)}
                        </Text>
                        <Text style={styles.tierTime}>{config.time}</Text>
                        {config.minAmount > 0 && (
                          <Text style={styles.tierMin}>Min: ${config.minAmount}</Text>
                        )}
                      </View>
                    </View>
                    <Text style={[styles.tierFee,
                      tier === 'weekly' && styles.freeText
                    ]}>
                      {tier === 'weekly' ? 'FREE' : `${(config.fee * 100).toFixed(0)}% fee`}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
              
              {feeInfo && (
                <View style={styles.feeBreakdown}>
                  <View style={styles.feeRow}>
                    <Text style={styles.feeLabel}>Amount</Text>
                    <Text style={styles.feeValue}>${feeInfo.grossAmount.toFixed(2)}</Text>
                  </View>
                  <View style={styles.feeRow}>
                    <Text style={styles.feeLabel}>Fee ({feeInfo.feePercentage}%)</Text>
                    <Text style={styles.feeValue}>-${feeInfo.fee}</Text>
                  </View>
                  <View style={[styles.feeRow, styles.totalRow]}>
                    <Text style={styles.totalLabel}>You'll receive</Text>
                    <Text style={styles.totalValue}>${feeInfo.netAmount}</Text>
                  </View>
                  <Text style={styles.arrivalText}>
                    Arrives in {feeInfo.deliveryTime}
                  </Text>
                </View>
              )}
              
              <View style={styles.paymentMethodSection}>
                <Text style={styles.inputLabel}>Payment Method</Text>
                
                {paymentMethods.length > 0 ? (
                  <TouchableOpacity
                    style={styles.paymentMethod}
                    onPress={() => navigation.navigate('PaymentMethods')}
                  >
                    <View style={styles.paymentMethodLeft}>
                      <CreditCard size={20} color="#666" />
                      <View>
                        <Text style={styles.paymentMethodName}>
                          {selectedPaymentMethod?.nickname || selectedPaymentMethod?.type}
                        </Text>
                        <Text style={styles.paymentMethodDetails}>
                          {selectedPaymentMethod?.last_four ? 
                            `•••• ${selectedPaymentMethod.last_four}` : 
                            selectedPaymentMethod?.account_id}
                        </Text>
                      </View>
                    </View>
                    <ChevronRight size={20} color="#666" />
                  </TouchableOpacity>
                ) : (
                  <TouchableOpacity
                    style={styles.addPaymentMethod}
                    onPress={() => navigation.navigate('AddPaymentMethod')}
                  >
                    <Text style={styles.addPaymentMethodText}>+ Add Payment Method</Text>
                  </TouchableOpacity>
                )}
              </View>
            </ScrollView>
            
            <View style={styles.modalFooter}>
              <TouchableOpacity
                style={[styles.confirmButton,
                  (!amount || amount < 10 || !selectedPaymentMethod) && styles.confirmButtonDisabled
                ]}
                onPress={processCashout}
                disabled={!amount || amount < 10 || !selectedPaymentMethod || loading}
              >
                {loading ? (
                  <ActivityIndicator size="small" color="#000" />
                ) : (
                  <>
                    <Check size={20} color="#000" />
                    <Text style={styles.confirmButtonText}>Request Cash Out</Text>
                  </>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    );
  };

  if (loading && !earnings.available) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#AEA36D" />
        <Text style={styles.loadingText}>Loading earnings...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Earnings</Text>
        <TouchableOpacity onPress={loadEarningsData}>
          <DollarSign size={24} color="#AEA36D" />
        </TouchableOpacity>
      </View>
      
      <ScrollView
        style={styles.content}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={handleRefresh} />
        }
      >
        {renderEarningsCard()}
        {renderStatsCards()}
        {renderPowerScore()}
        {renderWeeklyChart()}
        {renderRecentTransactions()}
      </ScrollView>
      
      {renderCashoutModal()}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000'
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#000'
  },
  loadingText: {
    color: '#AEA36D',
    marginTop: 10,
    fontSize: 16
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: Platform.OS === 'ios' ? 50 : 20,
    paddingHorizontal: 20,
    paddingBottom: 15,
    backgroundColor: '#111',
    borderBottomWidth: 1,
    borderBottomColor: '#333'
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#AEA36D'
  },
  content: {
    flex: 1
  },
  earningsCard: {
    backgroundColor: '#1a1a1a',
    margin: 20,
    padding: 20,
    borderRadius: 15,
    borderWidth: 1,
    borderColor: '#333'
  },
  availableBalance: {
    alignItems: 'center',
    marginBottom: 20
  },
  balanceLabel: {
    fontSize: 14,
    color: '#666',
    marginBottom: 5
  },
  balanceAmount: {
    fontSize: 48,
    fontWeight: 'bold',
    color: '#AEA36D',
    marginBottom: 15
  },
  cashoutButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#AEA36D',
    paddingHorizontal: 30,
    paddingVertical: 12,
    borderRadius: 25,
    gap: 8
  },
  cashoutButtonText: {
    color: '#000',
    fontSize: 16,
    fontWeight: '600'
  },
  balanceGrid: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingTop: 20,
    borderTopWidth: 1,
    borderTopColor: '#333'
  },
  balanceItem: {
    alignItems: 'center'
  },
  balanceItemLabel: {
    fontSize: 12,
    color: '#666',
    marginBottom: 5
  },
  balanceItemValue: {
    fontSize: 18,
    fontWeight: '600',
    color: '#fff'
  },
  statsGrid: {
    flexDirection: 'row',
    paddingHorizontal: 20,
    gap: 10,
    marginBottom: 20
  },
  statCard: {
    flex: 1,
    backgroundColor: '#1a1a1a',
    padding: 15,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#333'
  },
  statHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 8
  },
  statLabel: {
    fontSize: 12,
    color: '#666'
  },
  statValue: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#fff'
  },
  powerScoreCard: {
    backgroundColor: '#1a1a1a',
    marginHorizontal: 20,
    marginBottom: 20,
    padding: 20,
    borderRadius: 15,
    borderWidth: 1,
    borderColor: '#333'
  },
  powerScoreHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 15
  },
  powerScoreTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#fff'
  },
  powerScoreContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 20,
    marginBottom: 15
  },
  powerScoreCircle: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: '#111',
    borderWidth: 3,
    borderColor: '#AEA36D',
    justifyContent: 'center',
    alignItems: 'center'
  },
  powerScoreValue: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#AEA36D'
  },
  powerScoreMax: {
    fontSize: 12,
    color: '#666'
  },
  powerScoreInfo: {
    flex: 1
  },
  powerScoreLabel: {
    fontSize: 14,
    fontWeight: '500',
    color: '#fff',
    marginBottom: 5
  },
  powerScoreDescription: {
    fontSize: 12,
    color: '#666',
    lineHeight: 18
  },
  powerScoreBar: {
    height: 8,
    backgroundColor: '#111',
    borderRadius: 4,
    overflow: 'hidden'
  },
  powerScoreProgress: {
    height: '100%',
    backgroundColor: '#AEA36D',
    borderRadius: 4
  },
  chartCard: {
    backgroundColor: '#1a1a1a',
    marginHorizontal: 20,
    marginBottom: 20,
    padding: 20,
    borderRadius: 15,
    borderWidth: 1,
    borderColor: '#333'
  },
  chartTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#fff',
    marginBottom: 15
  },
  chart: {
    marginVertical: 8,
    borderRadius: 10
  },
  transactionsCard: {
    backgroundColor: '#1a1a1a',
    marginHorizontal: 20,
    marginBottom: 20,
    padding: 20,
    borderRadius: 15,
    borderWidth: 1,
    borderColor: '#333'
  },
  transactionsHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 15
  },
  transactionsTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#fff'
  },
  viewAllText: {
    fontSize: 14,
    color: '#AEA36D'
  },
  transactionItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#333'
  },
  transactionLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1
  },
  transactionIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center'
  },
  earningIcon: {
    backgroundColor: '#4CAF5020'
  },
  tipIcon: {
    backgroundColor: '#FFD70020'
  },
  cashoutIcon: {
    backgroundColor: '#007AFF20'
  },
  transactionDescription: {
    fontSize: 14,
    color: '#fff',
    marginBottom: 2
  },
  transactionDate: {
    fontSize: 12,
    color: '#666'
  },
  transactionAmount: {
    fontSize: 16,
    fontWeight: '600',
    color: '#4CAF50'
  },
  negativeAmount: {
    color: '#FF3B30'
  },
  noTransactions: {
    textAlign: 'center',
    color: '#666',
    marginTop: 20,
    fontSize: 14
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.8)',
    justifyContent: 'flex-end'
  },
  modalContent: {
    backgroundColor: '#1a1a1a',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: '90%'
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#333'
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#fff'
  },
  closeButton: {
    fontSize: 24,
    color: '#666'
  },
  modalBody: {
    padding: 20
  },
  amountSection: {
    marginBottom: 30
  },
  inputLabel: {
    fontSize: 14,
    fontWeight: '500',
    color: '#999',
    marginBottom: 10
  },
  amountInput: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#111',
    borderRadius: 10,
    paddingHorizontal: 15,
    borderWidth: 1,
    borderColor: '#333'
  },
  currencySymbol: {
    fontSize: 24,
    color: '#AEA36D',
    marginRight: 5
  },
  amountField: {
    flex: 1,
    fontSize: 24,
    color: '#fff',
    paddingVertical: 15
  },
  availableText: {
    fontSize: 12,
    color: '#666',
    marginTop: 8
  },
  quickAmounts: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 15
  },
  quickAmountButton: {
    flex: 1,
    paddingVertical: 10,
    backgroundColor: '#333',
    borderRadius: 8,
    alignItems: 'center'
  },
  quickAmountText: {
    fontSize: 14,
    fontWeight: '500',
    color: '#fff'
  },
  tierSection: {
    marginBottom: 30
  },
  tierOption: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 15,
    backgroundColor: '#111',
    borderRadius: 10,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#333'
  },
  tierOptionSelected: {
    borderColor: '#AEA36D'
  },
  tierLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 15
  },
  tierRadio: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: '#666',
    justifyContent: 'center',
    alignItems: 'center'
  },
  tierRadioInner: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#AEA36D'
  },
  tierName: {
    fontSize: 16,
    fontWeight: '500',
    color: '#fff',
    marginBottom: 2
  },
  tierTime: {
    fontSize: 12,
    color: '#666'
  },
  tierMin: {
    fontSize: 11,
    color: '#999',
    marginTop: 2
  },
  tierFee: {
    fontSize: 14,
    color: '#FF9500',
    fontWeight: '500'
  },
  freeText: {
    color: '#4CAF50'
  },
  feeBreakdown: {
    backgroundColor: '#111',
    borderRadius: 10,
    padding: 15,
    marginBottom: 30
  },
  feeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 10
  },
  feeLabel: {
    fontSize: 14,
    color: '#666'
  },
  feeValue: {
    fontSize: 14,
    color: '#fff'
  },
  totalRow: {
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#333'
  },
  totalLabel: {
    fontSize: 16,
    fontWeight: '600',
    color: '#fff'
  },
  totalValue: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#AEA36D'
  },
  arrivalText: {
    fontSize: 12,
    color: '#666',
    textAlign: 'center',
    marginTop: 10
  },
  paymentMethodSection: {
    marginBottom: 30
  },
  paymentMethod: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 15,
    backgroundColor: '#111',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#333'
  },
  paymentMethodLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 15
  },
  paymentMethodName: {
    fontSize: 14,
    fontWeight: '500',
    color: '#fff'
  },
  paymentMethodDetails: {
    fontSize: 12,
    color: '#666',
    marginTop: 2
  },
  addPaymentMethod: {
    padding: 15,
    backgroundColor: '#111',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#333',
    borderStyle: 'dashed',
    alignItems: 'center'
  },
  addPaymentMethodText: {
    fontSize: 14,
    color: '#AEA36D'
  },
  modalFooter: {
    padding: 20,
    borderTopWidth: 1,
    borderTopColor: '#333'
  },
  confirmButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#AEA36D',
    paddingVertical: 15,
    borderRadius: 10,
    gap: 8
  },
  confirmButtonDisabled: {
    backgroundColor: '#333',
    opacity: 0.5
  },
  confirmButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#000'
  }
});

export default EarningsScreen;