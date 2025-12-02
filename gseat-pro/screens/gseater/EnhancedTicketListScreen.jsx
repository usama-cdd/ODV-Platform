import React, {useState, useEffect, useRef} from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator,
  Alert,
  ScrollView,
  Vibration,
  Animated,
} from 'react-native';
import {Ionicons} from '../../utils/VectorIcons';
import {COLORS} from '../../constants/colors';
import TicketWorkflowService from '../../services/TicketWorkflowService';
import TicketRoleTracker from '../../components/tickets/TicketRoleTracker';
import {useNavigation} from '@react-navigation/native';
import { supabase } from '../../utils/supabase';
import logger from '../../utils/logger/LoggerService.js';
import SoundService from '../../services/SoundService';

/**
 * EnhancedTicketListScreen - Complete ticket workflow following bricksOS blueprint
 *
 * Displays tickets grouped by status with proper state transitions:
 * intake → parked → requested → pull → ready → delivered
 */
const EnhancedTicketListScreen = ({route}) => {
  const navigation = useNavigation();
  const [activeTab, setActiveTab] = useState('intake');
  const [tickets, setTickets] = useState({
    intake: [],
    parked: [],
    requested: [],
    pull: [],
    ready: [],
  });
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [stats, setStats] = useState(null);
  const [newlyRequestedTickets, setNewlyRequestedTickets] = useState(new Set());
  const assignmentId = route?.params?.assignmentId || null;

  // Animation refs for pulsing
  const requestedTabPulse = useRef(new Animated.Value(1)).current;

  // Status tabs configuration
  const statusTabs = [
    {key: 'intake', label: 'New', icon: 'time', color: COLORS.info},
    {key: 'parked', label: 'Parked', icon: 'car', color: COLORS.success},
    {
      key: 'requested',
      label: 'Requested',
      icon: 'notifications',
      color: COLORS.warning,
    },
    {key: 'pull', label: 'Pulling', icon: 'key', color: COLORS.warning},
    {
      key: 'ready',
      label: 'Ready',
      icon: 'checkmark-circle',
      color: COLORS.vegasGold,
    },
  ];

  useEffect(() => {
    loadTickets();
  }, [assignmentId]);

  // Real-time subscription for ticket changes
  useEffect(() => {
    logger.info('🔔 Setting up real-time subscription for tickets');

    // Subscribe to all ticket changes (INSERT, UPDATE, DELETE)
    const ticketChannel = supabase
      .channel('tickets-realtime')
      .on(
        'postgres_changes',
        {
          event: '*', // Listen to all events (INSERT, UPDATE, DELETE)
          schema: 'public',
          table: 'tickets',
        },
        (payload) => {
          logger.info('🔔 Ticket change detected:', payload.eventType, payload.new || payload.old);

          // Alert valet when ticket is requested
          if (payload.eventType === 'UPDATE' && payload.new?.status === 'requested') {
            logger.info('🚗 HONK HONK! Vehicle requested - alerting valet');

            // Play honk sound
            SoundService.playHonkHonk();

            // Vibrate device (pattern: [wait, vibrate, wait, vibrate])
            Vibration.vibrate([0, 400, 200, 400]);

            // Track this ticket as newly requested (for pulsing)
            setNewlyRequestedTickets(prev => new Set(prev).add(payload.new.id));

            // Start pulsing animation for Requested tab
            Animated.loop(
              Animated.sequence([
                Animated.timing(requestedTabPulse, {
                  toValue: 1.15,
                  duration: 600,
                  useNativeDriver: true,
                }),
                Animated.timing(requestedTabPulse, {
                  toValue: 1,
                  duration: 600,
                  useNativeDriver: true,
                }),
              ])
            ).start();

            // Auto-switch to requested tab
            setActiveTab('requested');

            // Clear the pulse after 10 seconds
            setTimeout(() => {
              setNewlyRequestedTickets(prev => {
                const updated = new Set(prev);
                updated.delete(payload.new.id);
                return updated;
              });
              requestedTabPulse.setValue(1);
            }, 10000);
          }

          // Auto-refresh ticket list when changes detected
          loadTickets();
        }
      )
      .subscribe();

    // Cleanup subscription on unmount
    return () => {
      logger.info('🔕 Cleaning up tickets subscription');
      supabase.removeChannel(ticketChannel);
    };
  }, []);

  const loadTickets = async () => {
    try {
      setLoading(true);
      const [ticketData, statsData] = await Promise.all([
        TicketWorkflowService.getActiveTickets(assignmentId),
        TicketWorkflowService.getTicketStats(assignmentId),
      ]);

      setTickets(ticketData);
      setStats(statsData);
    } catch (error) {
      logger.error('Error loading tickets:', error);
      Alert.alert('Error', 'Failed to load tickets');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const handleRefresh = () => {
    setRefreshing(true);
    loadTickets();
  };

  const handleTransition = async (ticket, newStatus) => {
    try {
      const result = await TicketWorkflowService.transitionTicket(
        ticket.id,
        newStatus,
      );

      if (result.success) {
        Alert.alert('Success', result.message);
        loadTickets(); // Refresh the list
      } else {
        Alert.alert('Error', result.error);
      }
    } catch (error) {
      Alert.alert('Error', 'Failed to update ticket status');
    }
  };

  const navigateToDetail = ticket => {
    navigation.navigate('TicketDetail', {ticketId: ticket.id});
  };

  const renderTicketCard = ({item: ticket}) => {
    const [currentUser, setCurrentUser] = React.useState(null);
    const cardPulse = React.useRef(new Animated.Value(1)).current;

    React.useEffect(() => {
      const getCurrentUser = async () => {
        const { data: { user } } = await supabase.auth.getUser();
        setCurrentUser(user);
      };
      getCurrentUser();
    }, []);

    // Pulse animation for newly requested tickets
    React.useEffect(() => {
      if (newlyRequestedTickets.has(ticket.id)) {
        Animated.loop(
          Animated.sequence([
            Animated.timing(cardPulse, {
              toValue: 1.05,
              duration: 600,
              useNativeDriver: true,
            }),
            Animated.timing(cardPulse, {
              toValue: 1,
              duration: 600,
              useNativeDriver: true,
            }),
          ])
        ).start();
      } else {
        cardPulse.setValue(1);
      }
    }, [newlyRequestedTickets, ticket.id]);

    const isMyPull =
      ticket.status === 'pull' && ticket.retrieverId === currentUser?.id;

    const isNewlyRequested = newlyRequestedTickets.has(ticket.id);

    return (
      <Animated.View style={{transform: [{scale: cardPulse}]}}>
        <TouchableOpacity
          style={[
            styles.ticketCard,
            isNewlyRequested && styles.highlightedCard,
          ]}
          onPress={() => navigateToDetail(ticket)}>
        {/* Vehicle Info */}
        <View style={styles.ticketHeader}>
          <View style={styles.vehicleInfo}>
            <Text style={styles.vehicleText}>
              {ticket.vehicle || 'Vehicle'}
            </Text>
            <Text style={styles.plateText}>{ticket.licensePlate}</Text>
          </View>
          <View style={styles.ticketTime}>
            <Text style={styles.timeText}>
              {ticket.createdAt?.toDate().toLocaleTimeString([], {
                hour: '2-digit',
                minute: '2-digit',
              })}
            </Text>
          </View>
        </View>

        {/* Customer Info */}
        {ticket.customerPhone && (
          <View style={styles.customerRow}>
            <Ionicons name="call" size={14} color={COLORS.textSecondary} />
            <Text style={styles.customerPhone}>{ticket.customerPhone}</Text>
          </View>
        )}

        {/* Parking Location */}
        {ticket.parkingLocation && (
          <View style={styles.locationRow}>
            <Ionicons name="location" size={14} color={COLORS.vegasGold} />
            <Text style={styles.locationText}>{ticket.parkingLocation}</Text>
          </View>
        )}

        {/* Role Tracker (Compact) */}
        <TicketRoleTracker ticket={ticket} compact={true} />

        {/* Action Buttons based on status */}
        <View style={styles.actions}>
          {ticket.status === 'intake' && (
            <TouchableOpacity
              style={[styles.actionButton, styles.primaryAction]}
              onPress={() => navigateToDetail(ticket)}>
              <Text style={styles.actionText}>Set Location & Park</Text>
            </TouchableOpacity>
          )}

          {ticket.status === 'parked' && (
            <View style={styles.parkedInfo}>
              <Ionicons name="time" size={16} color={COLORS.textSecondary} />
              <Text style={styles.parkedText}>
                Waiting for customer request
              </Text>
            </View>
          )}

          {ticket.status === 'requested' && (
            <TouchableOpacity
              style={[styles.actionButton, styles.warningAction]}
              onPress={() => handleTransition(ticket, 'pull')}>
              <Ionicons name="key" size={16} color={COLORS.textPrimary} />
              <Text style={styles.actionText}>Pull Vehicle</Text>
            </TouchableOpacity>
          )}

          {ticket.status === 'pull' && isMyPull && (
            <TouchableOpacity
              style={[styles.actionButton, styles.successAction]}
              onPress={() => handleTransition(ticket, 'ready')}>
              <Text style={styles.actionText}>Mark as Ready</Text>
            </TouchableOpacity>
          )}

          {ticket.status === 'pull' && !isMyPull && (
            <View style={styles.pullingInfo}>
              <ActivityIndicator size="small" color={COLORS.warning} />
              <Text style={styles.pullingText}>
                {ticket.retrieverName} is retrieving
              </Text>
            </View>
          )}

          {ticket.status === 'ready' && (
            <TouchableOpacity
              style={[styles.actionButton, styles.deliverAction]}
              onPress={() => handleTransition(ticket, 'delivered')}>
              <Text style={styles.actionText}>Deliver to Customer</Text>
            </TouchableOpacity>
          )}
        </View>
      </TouchableOpacity>
      </Animated.View>
    );
  };

  const renderEmptyState = () => (
    <View style={styles.emptyState}>
      <Ionicons name="car-outline" size={64} color={COLORS.textSecondary} />
      <Text style={styles.emptyTitle}>No tickets</Text>
      <Text style={styles.emptySubtitle}>
        {activeTab === 'intake'
          ? 'Create a new ticket to get started'
          : `No ${activeTab} tickets at the moment`}
      </Text>
    </View>
  );

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={COLORS.vegasGold} />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Header with Stats */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Ticket Management</Text>
        {stats && (
          <View style={styles.statsRow}>
            <Text style={styles.statText}>{stats.total} Active</Text>
          </View>
        )}
      </View>

      {/* Status Tabs */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.tabContainer}>
        {statusTabs.map(tab => {
          const TabComponent = tab.key === 'requested' ? Animated.View : View;
          const animatedStyle = tab.key === 'requested' ? {
            transform: [{scale: requestedTabPulse}]
          } : {};

          return (
            <TabComponent key={tab.key} style={animatedStyle}>
              <TouchableOpacity
                style={[
                  styles.tab,
                  activeTab === tab.key && styles.activeTab,
                  {
                    borderBottomColor:
                      activeTab === tab.key ? tab.color : 'transparent',
                  },
                ]}
                onPress={() => setActiveTab(tab.key)}>
                <Ionicons
                  name={tab.icon}
                  size={20}
                  color={activeTab === tab.key ? tab.color : COLORS.textSecondary}
                />
                <Text
                  style={[
                    styles.tabText,
                    activeTab === tab.key && {color: tab.color},
                  ]}>
                  {tab.label}
                </Text>
                {stats && stats.byStatus[tab.key] > 0 && (
                  <View style={[styles.badge, {backgroundColor: tab.color}]}>
                    <Text style={styles.badgeText}>{stats.byStatus[tab.key]}</Text>
                  </View>
                )}
              </TouchableOpacity>
            </TabComponent>
          );
        })}
      </ScrollView>

      {/* Ticket List */}
      <FlatList
        data={tickets[activeTab] || []}
        renderItem={renderTicketCard}
        keyExtractor={item => item.id}
        contentContainerStyle={styles.listContent}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={handleRefresh} />
        }
        ListEmptyComponent={renderEmptyState}
      />

      {/* Create Ticket FAB */}
      <TouchableOpacity
        style={styles.fab}
        onPress={() => navigation.navigate('TicketCreation', {assignmentId})}>
        <Ionicons name="add" size={28} color="#000" />
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.darkBg,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: COLORS.darkBg,
  },
  header: {
    padding: 16,
    backgroundColor: COLORS.cardBackground,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.darkGold,
  },
  headerTitle: {
    fontSize: 24,
    fontFamily: 'Poppins-Bold',
    color: COLORS.textPrimary,
  },
  statsRow: {
    flexDirection: 'row',
    marginTop: 4,
  },
  statText: {
    fontSize: 14,
    fontFamily: 'Poppins-Regular',
    color: COLORS.textSecondary,
  },
  tabContainer: {
    backgroundColor: COLORS.cardBackground,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.darkGold,
  },
  tab: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderBottomWidth: 3,
    borderBottomColor: 'transparent',
    gap: 8,
  },
  activeTab: {
    borderBottomWidth: 3,
  },
  tabText: {
    fontSize: 14,
    fontFamily: 'Poppins-Medium',
    color: COLORS.textSecondary,
  },
  badge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 12,
    marginLeft: 4,
  },
  badgeText: {
    fontSize: 12,
    fontFamily: 'Poppins-SemiBold',
    color: COLORS.textPrimary,
  },
  listContent: {
    padding: 16,
  },
  ticketCard: {
    backgroundColor: COLORS.cardBackground,
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: {width: 0, height: 2},
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  highlightedCard: {
    borderWidth: 2,
    borderColor: COLORS.warning,
    backgroundColor: 'rgba(255, 193, 7, 0.1)',
    shadowColor: COLORS.warning,
    shadowOffset: {width: 0, height: 0},
    shadowOpacity: 0.4,
    shadowRadius: 10,
    elevation: 8,
  },
  ticketHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  vehicleInfo: {
    flex: 1,
  },
  vehicleText: {
    fontSize: 16,
    fontFamily: 'Poppins-SemiBold',
    color: COLORS.textPrimary,
  },
  plateText: {
    fontSize: 14,
    fontFamily: 'Poppins-Medium',
    color: COLORS.vegasGold,
    letterSpacing: 1,
  },
  ticketTime: {
    alignItems: 'flex-end',
  },
  timeText: {
    fontSize: 14,
    fontFamily: 'Poppins-Regular',
    color: COLORS.textSecondary,
  },
  customerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 4,
  },
  customerPhone: {
    fontSize: 14,
    fontFamily: 'Poppins-Regular',
    color: COLORS.textPrimary,
  },
  locationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 8,
  },
  locationText: {
    fontSize: 14,
    fontFamily: 'Poppins-Medium',
    color: COLORS.vegasGold,
  },
  actions: {
    marginTop: 12,
  },
  actionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 8,
    gap: 8,
  },
  primaryAction: {
    backgroundColor: COLORS.vegasGold,
  },
  warningAction: {
    backgroundColor: COLORS.warning,
  },
  successAction: {
    backgroundColor: COLORS.success,
  },
  deliverAction: {
    backgroundColor: COLORS.vegasGold,
  },
  actionText: {
    fontSize: 14,
    fontFamily: 'Poppins-SemiBold',
    color: COLORS.textPrimary,
  },
  parkedInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 8,
  },
  parkedText: {
    fontSize: 14,
    fontFamily: 'Poppins-Regular',
    color: COLORS.textSecondary,
  },
  pullingInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 8,
  },
  pullingText: {
    fontSize: 14,
    fontFamily: 'Poppins-Regular',
    color: COLORS.warning,
  },
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 100,
  },
  emptyTitle: {
    fontSize: 20,
    fontFamily: 'Poppins-SemiBold',
    color: COLORS.textPrimary,
    marginTop: 16,
  },
  emptySubtitle: {
    fontSize: 14,
    fontFamily: 'Poppins-Regular',
    color: COLORS.textSecondary,
    marginTop: 8,
    textAlign: 'center',
  },
  fab: {
    position: 'absolute',
    right: 16,
    bottom: 24,
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: COLORS.vegasGold,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: {width: 0, height: 4},
    shadowOpacity: 0.3,
    shadowRadius: 6,
    elevation: 8,
  },
});

export default EnhancedTicketListScreen;
