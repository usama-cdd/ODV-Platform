/**
 * Pending Assignments Section - Shows assignments awaiting payout
 * Horizontal scrolling cards with individual and group cashout options
 */

import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Dimensions,
  ActivityIndicator,
} from 'react-native';
import { Ionicons, FontAwesome5 } from '../../utils/VectorIcons';
import { COLORS } from '../../constants/colors';
import logger from '../../utils/logger/LoggerService.js';

const { width: screenWidth } = Dimensions.get('window');
const CARD_WIDTH = screenWidth * 0.75;
const CARD_MARGIN = 12;

/**
 * Breaking Bread Formula - SACRED PERCENTAGES
 */
const BREAKING_BREAD_TIERS = {
  rookie: { split: "50/50", valetPercentage: 0.50, badgeColor: '#6B7280' },
  field: { split: "60/40", valetPercentage: 0.60, badgeColor: '#059669' },
  pro: { split: "70/30", valetPercentage: 0.70, badgeColor: '#047857' },
  elite: {
    split: "70/30",
    valetPercentage: 0.70,
    bonusMultiplier: 1.1,
    badgeColor: '#D97706'
  }
};

const PendingAssignmentsSection = ({ valetId, onCashoutPress }) => {
  const [pendingAssignments, setPendingAssignments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [totalPending, setTotalPending] = useState(0);
  const [valetTier, setValetTier] = useState('rookie');

  useEffect(() => {
    loadPendingAssignments();
  }, [valetId]);

  const loadPendingAssignments = async () => {
    try {
      setLoading(true);
      
      // TODO: Replace with actual service call
      // const assignments = await PendingPayoutService.getPendingAssignments(valetId);
      
      // Mock data for now - replace with real data
      const mockAssignments = [
        {
          id: 'ASG-001',
          client_name: 'Tesla Showroom',
          location: 'Downtown Austin',
          date: '2025-10-20',
          hours_worked: 8,
          base_rate: 25,
          gross_amount: 200,
          valet_earnings: 140, // 70% for pro tier
          status: 'completed_pending_approval',
          service_type: 'paid_valet',
          tips: 25,
          completion_date: '2025-10-20T18:00:00Z'
        },
        {
          id: 'ASG-002', 
          client_name: 'BMW Experience',
          location: 'The Domain',
          date: '2025-10-21',
          hours_worked: 6,
          base_rate: 30,
          gross_amount: 180,
          valet_earnings: 126, // 70% for pro tier
          status: 'approved_pending_payout',
          service_type: 'curbside_sales',
          tips: 40,
          completion_date: '2025-10-21T16:00:00Z'
        }
      ];

      // Calculate valet earnings based on Breaking Bread formula
      const tierConfig = BREAKING_BREAD_TIERS[valetTier];
      const processedAssignments = mockAssignments.map(assignment => {
        let valetEarnings = assignment.gross_amount * tierConfig.valetPercentage;
        
        // Apply elite bonus if applicable
        if (valetTier === 'elite' && tierConfig.bonusMultiplier) {
          valetEarnings *= tierConfig.bonusMultiplier;
        }

        return {
          ...assignment,
          valet_earnings: valetEarnings,
          tips_total: assignment.tips || 0,
          total_payout: valetEarnings + (assignment.tips || 0),
          days_since_completion: Math.floor(
            (new Date() - new Date(assignment.completion_date)) / (1000 * 60 * 60 * 24)
          )
        };
      });

      setPendingAssignments(processedAssignments);
      
      const total = processedAssignments.reduce((sum, assignment) => 
        sum + assignment.total_payout, 0
      );
      setTotalPending(total);

      logger.debug(`Loaded ${processedAssignments.length} pending assignments, total: $${total.toFixed(2)}`);
      
    } catch (error) {
      logger.error('Error loading pending assignments:', error);
    } finally {
      setLoading(false);
    }
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'completed_pending_approval':
        return '#D97706'; // Luxury Gold
      case 'approved_pending_payout':
        return '#047857'; // Luxury Green
      default:
        return '#6B7280'; // Gray
    }
  };

  const getStatusText = (status) => {
    switch (status) {
      case 'completed_pending_approval':
        return 'Pending Approval';
      case 'approved_pending_payout':
        return 'Approved - Ready for Payout';
      default:
        return 'Processing';
    }
  };

  const renderAssignmentCard = (assignment) => (
    <View key={assignment.id} style={styles.assignmentCard}>
      {/* Header */}
      <View style={styles.cardHeader}>
        <View style={styles.clientInfo}>
          <Text style={styles.clientName}>{assignment.client_name}</Text>
          <Text style={styles.location}>{assignment.location}</Text>
        </View>
        <View style={[styles.statusBadge, { backgroundColor: getStatusColor(assignment.status) }]}>
          <Text style={styles.statusText}>{getStatusText(assignment.status)}</Text>
        </View>
      </View>

      {/* Earnings Breakdown */}
      <View style={styles.earningsSection}>
        <View style={styles.earningsRow}>
          <Text style={styles.earningsLabel}>Base Pay ({BREAKING_BREAD_TIERS[valetTier].split})</Text>
          <Text style={styles.earningsValue}>${assignment.valet_earnings.toFixed(2)}</Text>
        </View>
        {assignment.tips_total > 0 && (
          <View style={styles.earningsRow}>
            <Text style={styles.earningsLabel}>Tips</Text>
            <Text style={styles.earningsValue}>+${assignment.tips_total.toFixed(2)}</Text>
          </View>
        )}
        <View style={[styles.earningsRow, styles.totalRow]}>
          <Text style={styles.totalLabel}>Total Payout</Text>
          <Text style={styles.totalValue}>${assignment.total_payout.toFixed(2)}</Text>
        </View>
      </View>

      {/* Assignment Details */}
      <View style={styles.detailsSection}>
        <View style={styles.detailRow}>
          <Ionicons name="calendar" size={14} color={COLORS.textSecondary} />
          <Text style={styles.detailText}>{assignment.date}</Text>
        </View>
        <View style={styles.detailRow}>
          <Ionicons name="time" size={14} color={COLORS.textSecondary} />
          <Text style={styles.detailText}>{assignment.hours_worked}h worked</Text>
        </View>
        <View style={styles.detailRow}>
          <Ionicons name="hourglass" size={14} color={COLORS.textSecondary} />
          <Text style={styles.detailText}>{assignment.days_since_completion} days ago</Text>
        </View>
      </View>

      {/* Individual Cashout Button */}
      {assignment.status === 'approved_pending_payout' && (
        <TouchableOpacity 
          style={styles.individualCashoutButton}
          onPress={() => onCashoutPress([assignment])}
        >
          <FontAwesome5 name="bolt" size={16} color="#000" />
          <Text style={styles.individualCashoutText}>Cash Out This Assignment</Text>
        </TouchableOpacity>
      )}
    </View>
  );

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={COLORS.vegasGold} />
        <Text style={styles.loadingText}>Loading pending assignments...</Text>
      </View>
    );
  }

  if (pendingAssignments.length === 0) {
    return (
      <View style={styles.emptyContainer}>
        <Ionicons name="checkmark-circle" size={48} color={COLORS.success} />
        <Text style={styles.emptyTitle}>All Caught Up!</Text>
        <Text style={styles.emptySubtitle}>No pending assignments for payout</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Section Header */}
      <View style={styles.sectionHeader}>
        <View style={styles.headerLeft}>
          <FontAwesome5 name="clock" size={20} color={COLORS.vegasGold} />
          <Text style={styles.sectionTitle}>Pending Payouts</Text>
        </View>
        <View style={styles.totalBadge}>
          <Text style={styles.totalText}>${totalPending.toFixed(2)}</Text>
        </View>
      </View>

      {/* Horizontal Scrolling Cards */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.scrollContainer}
        snapToInterval={CARD_WIDTH + CARD_MARGIN}
        decelerationRate="fast"
      >
        {pendingAssignments.map(renderAssignmentCard)}
      </ScrollView>

      {/* Group Cashout Button */}
      {pendingAssignments.some(a => a.status === 'approved_pending_payout') && (
        <TouchableOpacity 
          style={styles.groupCashoutButton}
          onPress={() => onCashoutPress(pendingAssignments.filter(a => a.status === 'approved_pending_payout'))}
        >
          <FontAwesome5 name="rocket" size={20} color="#000" />
          <Text style={styles.groupCashoutText}>Cash Out All Ready Assignments</Text>
          <Text style={styles.groupCashoutSubtext}>
            {pendingAssignments.filter(a => a.status === 'approved_pending_payout').length} assignments ready
          </Text>
        </TouchableOpacity>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginVertical: 8,
    marginTop: 0, // RIGHT IN YOUR FACE!
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    marginBottom: 16,
    backgroundColor: 'linear-gradient(135deg, #047857, #D97706)', // Green to Gold gradient
    paddingVertical: 12,
    borderRadius: 12,
    marginHorizontal: 16,
    elevation: 8,
    shadowColor: '#D97706',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: '#FFFFFF',
    marginLeft: 8,
    textShadowColor: 'rgba(0, 0, 0, 0.3)',
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 2,
  },
  totalBadge: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
  },
  totalText: {
    fontSize: 18,
    fontWeight: '900',
    color: '#047857',
    textShadowColor: 'rgba(4, 120, 87, 0.2)',
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 1,
  },
  scrollContainer: {
    paddingLeft: 20,
    paddingRight: 8,
  },
  assignmentCard: {
    width: CARD_WIDTH,
    backgroundColor: '#1F2937', // Dark luxury background
    borderRadius: 20,
    padding: 20,
    marginRight: CARD_MARGIN,
    borderWidth: 2,
    borderColor: '#D97706', // Gold border
    elevation: 12,
    shadowColor: '#D97706',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.4,
    shadowRadius: 12,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  clientInfo: {
    flex: 1,
  },
  clientName: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.text,
  },
  location: {
    fontSize: 14,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  statusText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#FFF',
  },
  earningsSection: {
    marginBottom: 12,
  },
  earningsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  earningsLabel: {
    fontSize: 14,
    color: COLORS.textSecondary,
  },
  earningsValue: {
    fontSize: 14,
    fontWeight: '500',
    color: COLORS.text,
  },
  totalRow: {
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    paddingTop: 8,
    marginTop: 4,
  },
  totalLabel: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.text,
  },
  totalValue: {
    fontSize: 18,
    fontWeight: '900',
    color: '#D97706', // Shiny Gold
    textShadowColor: 'rgba(217, 119, 6, 0.5)',
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 2,
  },
  detailsSection: {
    marginBottom: 12,
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
  },
  detailText: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginLeft: 6,
  },
  individualCashoutButton: {
    backgroundColor: '#D97706', // Luxury Gold
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    borderRadius: 12,
    elevation: 6,
    shadowColor: '#D97706',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.4,
    shadowRadius: 6,
  },
  individualCashoutText: {
    fontSize: 15,
    fontWeight: '800',
    color: '#FFFFFF',
    marginLeft: 6,
    textShadowColor: 'rgba(0, 0, 0, 0.3)',
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 1,
  },
  groupCashoutButton: {
    backgroundColor: '#047857', // Luxury Green
    marginHorizontal: 20,
    marginTop: 20,
    paddingVertical: 20,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 12,
    shadowColor: '#047857',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.5,
    shadowRadius: 12,
    borderWidth: 2,
    borderColor: '#D97706', // Gold border
  },
  groupCashoutText: {
    fontSize: 18,
    fontWeight: '900',
    color: '#FFFFFF',
    marginTop: 4,
    textShadowColor: 'rgba(0, 0, 0, 0.3)',
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 2,
  },
  groupCashoutSubtext: {
    fontSize: 13,
    color: '#D97706', // Gold text
    fontWeight: '600',
    marginTop: 4,
    textShadowColor: 'rgba(0, 0, 0, 0.2)',
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 1,
  },
  loadingContainer: {
    alignItems: 'center',
    paddingVertical: 40,
  },
  loadingText: {
    fontSize: 14,
    color: COLORS.textSecondary,
    marginTop: 8,
  },
  emptyContainer: {
    alignItems: 'center',
    paddingVertical: 40,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: COLORS.text,
    marginTop: 12,
  },
  emptySubtitle: {
    fontSize: 14,
    color: COLORS.textSecondary,
    marginTop: 4,
  },
});

export default PendingAssignmentsSection;
