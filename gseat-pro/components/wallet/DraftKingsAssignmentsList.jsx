/**
 * DraftKings-Style Assignments List
 * Vertical scrolling list of pending assignments with consistent branding
 * Uses Vegas Gold (#AEA36D) and dark theme to match app design
 */

import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
} from 'react-native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { COLORS } from '../../constants/colors';
import logger from '../../utils/logger/LoggerService';

/**
 * Breaking Bread Formula - SACRED PERCENTAGES
 */
const BREAKING_BREAD_TIERS = {
  rookie: { split: "50/50", valetPercentage: 0.50, color: '#6B7280' },
  field: { split: "60/40", valetPercentage: 0.60, color: '#AEA36D' },
  pro: { split: "70/30", valetPercentage: 0.70, color: '#AEA36D' },
  elite: { 
    split: "70/30", 
    valetPercentage: 0.70,
    bonusMultiplier: 1.1,
    color: '#FFD700'
  }
};

/**
 * DraftKings-style cashout speeds with consistent branding
 */
const CASHOUT_OPTIONS = {
  instant: {
    days: 0,
    fee: 0.22,
    label: 'Instant Cash',
    description: 'Get paid right now',
    icon: 'flash',
    color: '#DC2626',
    urgent: true
  },
  express: {
    days: 3,
    fee: 0.18,
    label: '3-Day Express',
    description: 'Receive in 3 business days',
    icon: 'rocket',
    color: '#AEA36D', // Vegas Gold
    popular: true
  },
  regular: {
    days: 12,
    fee: 0,
    label: 'NET 12',
    description: 'Regular payout schedule (no fee)',
    icon: 'checkmark-circle',
    color: '#10B981',
    recommended: true
  }
};

const DraftKingsAssignmentsList = ({ 
  assignments = [], 
  onCashoutPress,
  loading = false 
}) => {
  const [selectedAssignments, setSelectedAssignments] = useState(new Set());
  const [totalSelected, setTotalSelected] = useState(0);

  // Calculate total when selection changes
  useEffect(() => {
    const total = assignments
      .filter(a => selectedAssignments.has(a.id))
      .reduce((sum, assignment) => sum + (assignment.total_payout || 0), 0);
    setTotalSelected(total);
  }, [selectedAssignments, assignments]);

  const toggleAssignment = (assignmentId) => {
    const newSelected = new Set(selectedAssignments);
    if (newSelected.has(assignmentId)) {
      newSelected.delete(assignmentId);
    } else {
      newSelected.add(assignmentId);
    }
    setSelectedAssignments(newSelected);
  };

  const selectAll = () => {
    const readyAssignments = assignments.filter(a => a.payout_status === 'approved_pending_payout');
    setSelectedAssignments(new Set(readyAssignments.map(a => a.id)));
  };

  const clearSelection = () => {
    setSelectedAssignments(new Set());
  };

  const handleCashout = () => {
    const selected = assignments.filter(a => selectedAssignments.has(a.id));
    if (selected.length === 0) {
      Alert.alert('No Selection', 'Please select assignments to cash out');
      return;
    }
    onCashoutPress(selected);
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'completed_pending_approval':
        return '#F59E0B';
      case 'approved_pending_payout':
        return '#AEA36D'; // Vegas Gold
      default:
        return '#6B7280';
    }
  };

  const getStatusText = (status) => {
    switch (status) {
      case 'completed_pending_approval':
        return 'Pending Approval';
      case 'approved_pending_payout':
        return 'Ready for Payout';
      default:
        return 'Processing';
    }
  };

  const renderAssignmentItem = ({ item: assignment }) => {
    const isSelected = selectedAssignments.has(assignment.id);
    const isReady = assignment.payout_status === 'approved_pending_payout';
    const statusColor = getStatusColor(assignment.payout_status);

    return (
      <TouchableOpacity
        style={[
          styles.assignmentCard,
          isSelected && styles.selectedCard,
          !isReady && styles.disabledCard
        ]}
        onPress={() => isReady && toggleAssignment(assignment.id)}
        disabled={!isReady}
        activeOpacity={0.7}
      >
        {/* Selection Indicator */}
        <View style={styles.cardHeader}>
          <View style={styles.selectionArea}>
            {isReady && (
              <View style={[styles.checkbox, isSelected && styles.checkboxSelected]}>
                {isSelected && (
                  <Ionicons name="checkmark" size={16} color="#000" />
                )}
              </View>
            )}
            <View style={styles.clientInfo}>
              <Text style={styles.clientName}>{assignment.client_name}</Text>
              <Text style={styles.location}>{assignment.location}</Text>
            </View>
          </View>
          
          <View style={[styles.statusBadge, { backgroundColor: statusColor }]}>
            <Text style={styles.statusText}>{getStatusText(assignment.payout_status)}</Text>
          </View>
        </View>

        {/* Assignment Details */}
        <View style={styles.assignmentDetails}>
          <View style={styles.detailRow}>
            <Ionicons name="calendar" size={14} color={COLORS.textSecondary} />
            <Text style={styles.detailText}>{assignment.shift_date}</Text>
          </View>
          <View style={styles.detailRow}>
            <Ionicons name="time" size={14} color={COLORS.textSecondary} />
            <Text style={styles.detailText}>{assignment.hours_worked}h worked</Text>
          </View>
          <View style={styles.detailRow}>
            <Ionicons name="trending-up" size={14} color={COLORS.textSecondary} />
            <Text style={styles.detailText}>
              {assignment.breaking_bread_split || '70/30'} split
            </Text>
          </View>
        </View>

        {/* Earnings Breakdown */}
        <View style={styles.earningsSection}>
          <View style={styles.earningsRow}>
            <Text style={styles.earningsLabel}>Base Pay</Text>
            <Text style={styles.earningsValue}>
              ${(assignment.valet_earnings || 0).toFixed(2)}
            </Text>
          </View>
          {(assignment.total_tips || 0) > 0 && (
            <View style={styles.earningsRow}>
              <Text style={styles.earningsLabel}>Tips</Text>
              <Text style={styles.earningsValue}>
                +${(assignment.total_tips || 0).toFixed(2)}
              </Text>
            </View>
          )}
          <View style={[styles.earningsRow, styles.totalRow]}>
            <Text style={styles.totalLabel}>Total Payout</Text>
            <Text style={styles.totalValue}>
              ${(assignment.total_payout || 0).toFixed(2)}
            </Text>
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  const renderHeader = () => (
    <View style={styles.headerSection}>
      <View style={styles.headerTop}>
        <Text style={styles.sectionTitle}>Pending Assignments</Text>
        <Text style={styles.assignmentCount}>
          {assignments.length} assignment{assignments.length !== 1 ? 's' : ''}
        </Text>
      </View>
      
      {assignments.some(a => a.payout_status === 'approved_pending_payout') && (
        <View style={styles.selectionControls}>
          <TouchableOpacity onPress={selectAll} style={styles.controlButton}>
            <Text style={styles.controlButtonText}>Select All Ready</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={clearSelection} style={styles.controlButton}>
            <Text style={styles.controlButtonText}>Clear</Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );

  const renderFooter = () => {
    if (selectedAssignments.size === 0) return null;

    return (
      <View style={styles.footerSection}>
        <View style={styles.selectionSummary}>
          <Text style={styles.summaryText}>
            {selectedAssignments.size} assignment{selectedAssignments.size !== 1 ? 's' : ''} selected
          </Text>
          <Text style={styles.summaryAmount}>
            ${totalSelected.toFixed(2)}
          </Text>
        </View>
        
        <TouchableOpacity style={styles.cashoutButton} onPress={handleCashout}>
          <Ionicons name="flash" size={20} color="#000" />
          <Text style={styles.cashoutButtonText}>Cash Out Selected</Text>
        </TouchableOpacity>
      </View>
    );
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#AEA36D" />
        <Text style={styles.loadingText}>Loading assignments...</Text>
      </View>
    );
  }

  if (assignments.length === 0) {
    return (
      <View style={styles.emptyContainer}>
        <Ionicons name="checkmark-circle" size={48} color="#10B981" />
        <Text style={styles.emptyTitle}>All Caught Up!</Text>
        <Text style={styles.emptySubtitle}>No pending assignments for payout</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <FlatList
        data={assignments}
        renderItem={renderAssignmentItem}
        keyExtractor={(item) => item.id}
        ListHeaderComponent={renderHeader}
        ListFooterComponent={renderFooter}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.listContainer}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  listContainer: {
    padding: 16,
  },
  headerSection: {
    marginBottom: 16,
  },
  headerTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  assignmentCount: {
    fontSize: 14,
    color: '#AEA36D',
    fontWeight: '600',
  },
  selectionControls: {
    flexDirection: 'row',
    gap: 12,
  },
  controlButton: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#AEA36D',
  },
  controlButtonText: {
    fontSize: 12,
    color: '#AEA36D',
    fontWeight: '600',
  },
  assignmentCard: {
    backgroundColor: '#1F2937',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#374151',
  },
  selectedCard: {
    borderColor: '#AEA36D',
    backgroundColor: '#1F2937',
  },
  disabledCard: {
    opacity: 0.6,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  selectionArea: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  checkbox: {
    width: 20,
    height: 20,
    borderRadius: 4,
    borderWidth: 2,
    borderColor: '#AEA36D',
    marginRight: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxSelected: {
    backgroundColor: '#AEA36D',
  },
  clientInfo: {
    flex: 1,
  },
  clientName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  location: {
    fontSize: 14,
    color: '#9CA3AF',
    marginTop: 2,
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  statusText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#000',
  },
  assignmentDetails: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  detailText: {
    fontSize: 12,
    color: '#9CA3AF',
    marginLeft: 4,
  },
  earningsSection: {
    borderTopWidth: 1,
    borderTopColor: '#374151',
    paddingTop: 12,
  },
  earningsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  earningsLabel: {
    fontSize: 14,
    color: '#9CA3AF',
  },
  earningsValue: {
    fontSize: 14,
    fontWeight: '500',
    color: '#FFFFFF',
  },
  totalRow: {
    borderTopWidth: 1,
    borderTopColor: '#374151',
    paddingTop: 8,
    marginTop: 4,
  },
  totalLabel: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  totalValue: {
    fontSize: 16,
    fontWeight: '700',
    color: '#AEA36D',
  },
  footerSection: {
    marginTop: 16,
    padding: 16,
    backgroundColor: '#1F2937',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#AEA36D',
  },
  selectionSummary: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  summaryText: {
    fontSize: 14,
    color: '#9CA3AF',
  },
  summaryAmount: {
    fontSize: 18,
    fontWeight: '700',
    color: '#AEA36D',
  },
  cashoutButton: {
    backgroundColor: '#AEA36D',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    borderRadius: 8,
  },
  cashoutButtonText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#000',
    marginLeft: 6,
  },
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 40,
  },
  loadingText: {
    fontSize: 14,
    color: '#9CA3AF',
    marginTop: 8,
  },
  emptyContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 40,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#FFFFFF',
    marginTop: 12,
  },
  emptySubtitle: {
    fontSize: 14,
    color: '#9CA3AF',
    marginTop: 4,
    textAlign: 'center',
  },
});

export default DraftKingsAssignmentsList;
