import React, {useState, useEffect} from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
} from 'react-native';
import {Ionicons} from '../../utils/VectorIcons';
import {COLORS} from '../../constants/colors';
import {supabase} from '../../utils/supabase';
import ValetColorService from '../../services/ValetColorService';
import logger from '../../utils/logger/LoggerService.js';

/**
 * ServiceDashboardModal - Command center for active service
 *
 * Shows:
 * - Service stats (cars parked, delivered, in progress)
 * - Active valets (who's checked in, their colors, ratings, shift duration)
 * - AI insights (party intel, reservations, OpenTable data)
 * - Reports (credit card tips, performance metrics)
 */
const ServiceDashboardModal = ({visible, onClose, assignmentId, locationId}) => {
  const [loading, setLoading] = useState(true);
  const [serviceStats, setServiceStats] = useState({
    parked: 0,
    delivered: 0,
    ready: 0,
    requested: 0,
    intake: 0,
    total: 0,
  });
  const [activeValets, setActiveValets] = useState([]);
  const [aiInsights, setAiInsights] = useState(null);
  const [tipStats, setTipStats] = useState({
    cashTotal: 0,
    cardTotal: 0,
    count: 0,
  });

  useEffect(() => {
    if (visible) {
      loadServiceDashboard();
    }
  }, [visible, assignmentId, locationId]);

  const loadServiceDashboard = async () => {
    setLoading(true);
    try {
      await Promise.all([
        loadServiceStats(),
        loadActiveValets(),
        loadTipStats(),
        loadAiInsights(),
      ]);
    } catch (error) {
      logger.error('[ServiceDashboard] Error loading dashboard:', error);
    } finally {
      setLoading(false);
    }
  };

  // Load service statistics
  const loadServiceStats = async () => {
    try {
      const {data: tickets, error} = await supabase
        .from('tickets')
        .select('status')
        .eq('location_id', locationId);

      if (error) throw error;

      const stats = {
        parked: tickets.filter(t => t.status === 'parked').length,
        delivered: tickets.filter(t => t.status === 'delivered').length,
        ready: tickets.filter(t => t.status === 'ready').length,
        requested: tickets.filter(t => ['requested', 'retrieving'].includes(t.status)).length,
        intake: tickets.filter(t => ['created', 'received'].includes(t.status)).length,
        total: tickets.length,
      };

      setServiceStats(stats);
    } catch (error) {
      logger.error('[ServiceDashboard] Error loading stats:', error);
    }
  };

  // Load active valets (checked in via badges)
  const loadActiveValets = async () => {
    try {
      // Get all badges for this location/assignment with active check-ins
      const {data: badges, error} = await supabase
        .from('badges')
        .select(`
          *,
          valet:valet_id (
            id,
            display_name,
            name,
            first_name,
            last_name,
            avatar_url
          )
        `)
        .eq('location_id', locationId)
        .eq('status', 'checked_in')
        .order('checked_in_at', {ascending: false});

      if (error) throw error;

      // Enrich with color, ratings, shift duration
      const enrichedValets = await Promise.all(
        badges.map(async (badge) => {
          const valetId = badge.valet_id;
          const color = ValetColorService.getValetColor(valetId);

          // Calculate shift duration
          const checkedInAt = new Date(badge.checked_in_at);
          const now = new Date();
          const diffMs = now - checkedInAt;
          const diffMins = Math.floor(diffMs / 60000);
          let shiftDuration = '';
          if (diffMins < 60) {
            shiftDuration = `${diffMins}m`;
          } else {
            const hours = Math.floor(diffMins / 60);
            const mins = diffMins % 60;
            shiftDuration = mins > 0 ? `${hours}h ${mins}m` : `${hours}h`;
          }

          // Get ratings from tickets
          const {data: valetTickets} = await supabase
            .from('tickets')
            .select('rating')
            .eq('location_id', locationId)
            .or(`parked_by.eq.${valetId},delivered_by.eq.${valetId}`)
            .not('rating', 'is', null);

          const ratings = valetTickets?.filter(t => t.rating).map(t => t.rating) || [];
          const avgRating = ratings.length > 0
            ? (ratings.reduce((sum, r) => sum + r, 0) / ratings.length).toFixed(1)
            : 'N/A';

          // Get ticket counts for this valet
          const {data: allValetTickets} = await supabase
            .from('tickets')
            .select('status')
            .eq('location_id', locationId)
            .or(`parked_by.eq.${valetId},delivered_by.eq.${valetId}`);

          const ticketCounts = {
            parked: allValetTickets?.filter(t => t.status === 'parked').length || 0,
            delivered: allValetTickets?.filter(t => t.status === 'delivered').length || 0,
          };

          return {
            ...badge,
            color,
            shiftDuration,
            avgRating,
            ticketCounts,
          };
        })
      );

      setActiveValets(enrichedValets);
    } catch (error) {
      logger.error('[ServiceDashboard] Error loading valets:', error);
    }
  };

  // Load tip statistics
  const loadTipStats = async () => {
    try {
      const {data: tickets, error} = await supabase
        .from('tickets')
        .select('tip_amount, tip_method')
        .eq('location_id', locationId)
        .not('tip_amount', 'is', null)
        .gt('tip_amount', 0);

      if (error) throw error;

      const cashTips = tickets.filter(t => t.tip_method === 'cash');
      const cardTips = tickets.filter(t => t.tip_method === 'card' || t.tip_method === 'digital');

      setTipStats({
        cashTotal: cashTips.reduce((sum, t) => sum + (t.tip_amount || 0), 0),
        cardTotal: cardTips.reduce((sum, t) => sum + (t.tip_amount || 0), 0),
        count: tickets.length,
      });
    } catch (error) {
      logger.error('[ServiceDashboard] Error loading tip stats:', error);
    }
  };

  // Load AI insights (placeholder for future AI integration)
  const loadAiInsights = async () => {
    // TODO: Integrate with AI agent for:
    // - Party/event detection
    // - OpenTable reservation integration
    // - Special guest intel
    // - Service recommendations
    setAiInsights({
      events: [],
      reservations: [],
      recommendations: [
        'Consider adding valet during peak hours (7-9 PM)',
        'Average wait time is within acceptable range',
      ],
    });
  };

  const formatCurrency = (amount) => {
    return `$${amount.toFixed(2)}`;
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      onRequestClose={onClose}
      presentationStyle="pageSheet"
    >
      <View style={styles.container}>
        {/* Header */}
        <View style={styles.header}>
          <View style={styles.headerLeft}>
            <Ionicons name="stats-chart" size={24} color={COLORS.vegasGold} />
            <Text style={styles.headerTitle}>Service Dashboard</Text>
          </View>
          <TouchableOpacity onPress={onClose} style={styles.closeButton}>
            <Ionicons name="close-circle" size={32} color={COLORS.text} />
          </TouchableOpacity>
        </View>

        {loading ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color={COLORS.vegasGold} />
            <Text style={styles.loadingText}>Loading dashboard...</Text>
          </View>
        ) : (
          <ScrollView style={styles.scrollView} showsVerticalScrollIndicator={false}>
            {/* Service Stats */}
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>📊 Service Statistics</Text>
              <View style={styles.statsGrid}>
                <View style={styles.statCard}>
                  <Text style={styles.statValue}>{serviceStats.intake}</Text>
                  <Text style={styles.statLabel}>Intake</Text>
                </View>
                <View style={styles.statCard}>
                  <Text style={styles.statValue}>{serviceStats.parked}</Text>
                  <Text style={styles.statLabel}>Parked</Text>
                </View>
                <View style={styles.statCard}>
                  <Text style={styles.statValue}>{serviceStats.requested}</Text>
                  <Text style={styles.statLabel}>Requested</Text>
                </View>
                <View style={styles.statCard}>
                  <Text style={styles.statValue}>{serviceStats.ready}</Text>
                  <Text style={styles.statLabel}>Ready</Text>
                </View>
                <View style={styles.statCard}>
                  <Text style={styles.statValue}>{serviceStats.delivered}</Text>
                  <Text style={styles.statLabel}>Delivered</Text>
                </View>
                <View style={[styles.statCard, styles.statCardHighlight]}>
                  <Text style={styles.statValue}>{serviceStats.total}</Text>
                  <Text style={styles.statLabel}>Total</Text>
                </View>
              </View>
            </View>

            {/* Active Valets */}
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>👥 Active Valets ({activeValets.length})</Text>
              {activeValets.length === 0 ? (
                <Text style={styles.emptyText}>No valets checked in</Text>
              ) : (
                activeValets.map((valet) => (
                  <View key={valet.id} style={styles.valetCard}>
                    {/* Valet color border */}
                    <View style={[styles.valetColorBar, {backgroundColor: valet.color}]} />

                    <View style={styles.valetInfo}>
                      <View style={styles.valetHeader}>
                        <Text style={styles.valetName}>
                          {valet.valet?.display_name || valet.valet?.name || 'Unknown Valet'}
                        </Text>
                        <View style={styles.valetRating}>
                          <Ionicons name="star" size={14} color={COLORS.vegasGold} />
                          <Text style={styles.valetRatingText}>{valet.avgRating}</Text>
                        </View>
                      </View>

                      <View style={styles.valetStats}>
                        <View style={styles.valetStatItem}>
                          <Ionicons name="time" size={14} color={COLORS.textSecondary} />
                          <Text style={styles.valetStatText}>{valet.shiftDuration}</Text>
                        </View>
                        <View style={styles.valetStatItem}>
                          <Ionicons name="car" size={14} color={COLORS.textSecondary} />
                          <Text style={styles.valetStatText}>
                            {valet.ticketCounts.parked} parked
                          </Text>
                        </View>
                        <View style={styles.valetStatItem}>
                          <Ionicons name="checkmark-circle" size={14} color={COLORS.textSecondary} />
                          <Text style={styles.valetStatText}>
                            {valet.ticketCounts.delivered} delivered
                          </Text>
                        </View>
                      </View>

                      {/* XP Badge */}
                      <View style={styles.valetXp}>
                        <Text style={styles.valetXpText}>
                          {valet.total_xp?.toLocaleString() || 0} XP
                        </Text>
                      </View>
                    </View>
                  </View>
                ))
              )}
            </View>

            {/* Tip Statistics */}
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>💰 Tip Statistics</Text>
              <View style={styles.tipStatsContainer}>
                <View style={styles.tipStatCard}>
                  <Ionicons name="cash" size={24} color="#4ade80" />
                  <Text style={styles.tipStatValue}>{formatCurrency(tipStats.cashTotal)}</Text>
                  <Text style={styles.tipStatLabel}>Cash Tips</Text>
                </View>
                <View style={styles.tipStatCard}>
                  <Ionicons name="card" size={24} color="#60a5fa" />
                  <Text style={styles.tipStatValue}>{formatCurrency(tipStats.cardTotal)}</Text>
                  <Text style={styles.tipStatLabel}>Card Tips</Text>
                </View>
                <View style={styles.tipStatCard}>
                  <Ionicons name="trophy" size={24} color={COLORS.vegasGold} />
                  <Text style={styles.tipStatValue}>
                    {formatCurrency(tipStats.cashTotal + tipStats.cardTotal)}
                  </Text>
                  <Text style={styles.tipStatLabel}>Total Tips</Text>
                </View>
              </View>
              <Text style={styles.tipCountText}>
                {tipStats.count} tip{tipStats.count !== 1 ? 's' : ''} received
              </Text>
            </View>

            {/* AI Insights (placeholder for future) */}
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>🤖 AI Insights</Text>
              <View style={styles.aiInsightsContainer}>
                <View style={styles.aiInsightCard}>
                  <Ionicons name="information-circle" size={20} color={COLORS.vegasGold} />
                  <Text style={styles.aiInsightText}>
                    AI briefing coming soon: Party intel, OpenTable reservations, special guest alerts
                  </Text>
                </View>
                {aiInsights?.recommendations?.map((rec, index) => (
                  <View key={index} style={styles.aiRecommendation}>
                    <Ionicons name="bulb" size={16} color="#eab308" />
                    <Text style={styles.aiRecommendationText}>{rec}</Text>
                  </View>
                ))}
              </View>
            </View>

            {/* Reports Section (placeholder) */}
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>📈 Reports</Text>
              <TouchableOpacity style={styles.reportButton}>
                <Ionicons name="document-text" size={20} color={COLORS.vegasGold} />
                <Text style={styles.reportButtonText}>Generate Shift Report</Text>
                <Ionicons name="chevron-forward" size={20} color={COLORS.textSecondary} />
              </TouchableOpacity>
              <TouchableOpacity style={styles.reportButton}>
                <Ionicons name="analytics" size={20} color={COLORS.vegasGold} />
                <Text style={styles.reportButtonText}>Valet Performance Report</Text>
                <Ionicons name="chevron-forward" size={20} color={COLORS.textSecondary} />
              </TouchableOpacity>
              <TouchableOpacity style={styles.reportButton}>
                <Ionicons name="card" size={20} color={COLORS.vegasGold} />
                <Text style={styles.reportButtonText}>Credit Card Tip Report</Text>
                <Ionicons name="chevron-forward" size={20} color={COLORS.textSecondary} />
              </TouchableOpacity>
            </View>

            {/* Bottom padding */}
            <View style={{height: 40}} />
          </ScrollView>
        )}
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 20,
    paddingTop: 50,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.vegasGold,
    backgroundColor: COLORS.darkBg,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  headerTitle: {
    fontSize: 20,
    fontFamily: 'Poppins-SemiBold',
    color: COLORS.text,
  },
  closeButton: {
    padding: 5,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    marginTop: 15,
    fontSize: 16,
    color: COLORS.text,
    fontFamily: 'Poppins-Regular',
  },
  scrollView: {
    flex: 1,
  },
  section: {
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(174, 163, 109, 0.2)',
  },
  sectionTitle: {
    fontSize: 18,
    fontFamily: 'Poppins-SemiBold',
    color: COLORS.text,
    marginBottom: 15,
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  statCard: {
    flex: 1,
    minWidth: '30%',
    backgroundColor: COLORS.inputBg,
    borderRadius: 12,
    padding: 15,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  statCardHighlight: {
    borderColor: COLORS.vegasGold,
    backgroundColor: 'rgba(174, 163, 109, 0.1)',
  },
  statValue: {
    fontSize: 28,
    fontFamily: 'Poppins-Bold',
    color: COLORS.vegasGold,
    marginBottom: 5,
  },
  statLabel: {
    fontSize: 12,
    fontFamily: 'Poppins-Regular',
    color: COLORS.textSecondary,
  },
  emptyText: {
    fontSize: 14,
    fontFamily: 'Poppins-Regular',
    color: COLORS.textSecondary,
    textAlign: 'center',
    paddingVertical: 20,
  },
  valetCard: {
    backgroundColor: COLORS.inputBg,
    borderRadius: 12,
    marginBottom: 12,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  valetColorBar: {
    height: 4,
    width: '100%',
  },
  valetInfo: {
    padding: 15,
  },
  valetHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  valetName: {
    fontSize: 16,
    fontFamily: 'Poppins-SemiBold',
    color: COLORS.text,
  },
  valetRating: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  valetRatingText: {
    fontSize: 14,
    fontFamily: 'Poppins-Medium',
    color: COLORS.text,
  },
  valetStats: {
    flexDirection: 'row',
    gap: 15,
    marginBottom: 10,
  },
  valetStatItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  valetStatText: {
    fontSize: 12,
    fontFamily: 'Poppins-Regular',
    color: COLORS.textSecondary,
  },
  valetXp: {
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(174, 163, 109, 0.2)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  valetXpText: {
    fontSize: 12,
    fontFamily: 'Poppins-SemiBold',
    color: COLORS.vegasGold,
  },
  tipStatsContainer: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 10,
  },
  tipStatCard: {
    flex: 1,
    backgroundColor: COLORS.inputBg,
    borderRadius: 12,
    padding: 15,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  tipStatValue: {
    fontSize: 20,
    fontFamily: 'Poppins-Bold',
    color: COLORS.text,
    marginVertical: 5,
  },
  tipStatLabel: {
    fontSize: 11,
    fontFamily: 'Poppins-Regular',
    color: COLORS.textSecondary,
  },
  tipCountText: {
    fontSize: 12,
    fontFamily: 'Poppins-Regular',
    color: COLORS.textSecondary,
    textAlign: 'center',
    marginTop: 5,
  },
  aiInsightsContainer: {
    gap: 10,
  },
  aiInsightCard: {
    flexDirection: 'row',
    backgroundColor: 'rgba(174, 163, 109, 0.1)',
    borderRadius: 8,
    padding: 12,
    gap: 10,
    borderWidth: 1,
    borderColor: COLORS.vegasGold,
  },
  aiInsightText: {
    flex: 1,
    fontSize: 13,
    fontFamily: 'Poppins-Regular',
    color: COLORS.text,
  },
  aiRecommendation: {
    flexDirection: 'row',
    backgroundColor: COLORS.inputBg,
    borderRadius: 8,
    padding: 12,
    gap: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  aiRecommendationText: {
    flex: 1,
    fontSize: 12,
    fontFamily: 'Poppins-Regular',
    color: COLORS.textSecondary,
  },
  reportButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.inputBg,
    borderRadius: 8,
    padding: 15,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  reportButtonText: {
    flex: 1,
    fontSize: 14,
    fontFamily: 'Poppins-Medium',
    color: COLORS.text,
    marginLeft: 10,
  },
});

export default ServiceDashboardModal;
