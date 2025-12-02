/**
 * Payout Details Modal
 * Shows detailed breakdown of a payout including assignments worked
 */

import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  Modal,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Alert,
} from 'react-native';
import { Ionicons } from '../../utils/VectorIcons';
import { supabase } from '../../utils/supabase';
import { COLORS } from '../../constants/colors';
import logger from '../../utils/logger/LoggerService';

// Define constants
const FONTS = {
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

const MODAL_COLORS = {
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

const PayoutDetailsModal = ({ 
  visible, 
  onClose, 
  payout,
  onChallenge 
}) => {
  const [assignments, setAssignments] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (visible && payout) {
      loadAssignments();
    }
  }, [visible, payout]);

  const loadAssignments = async () => {
    if (!payout) return;

    try {
      setLoading(true);
      
      // Load assignments for this payout period
      const { data: assignments, error } = await supabase
        .from('assignments')
        .select(`
          *,
          clients (name, location),
          vehicles (make, model, year, license_plate)
        `)
        .eq('valet_id', payout.valet_id)
        .gte('created_at', payout.period_start)
        .lte('created_at', payout.period_end)
        .order('created_at', { ascending: false });

      if (error) throw error;

      setAssignments(assignments || []);
    } catch (error) {
      logger.error('Error loading assignments:', error);
      Alert.alert('Error', 'Failed to load assignment details.');
    } finally {
      setLoading(false);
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
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit'
    });
  };

  const renderPayoutSummary = () => (
    <View style={styles.summarySection}>
      <Text style={styles.modalTitle}>Payout Details</Text>
      
      <View style={styles.summaryCard}>
        <View style={styles.summaryRow}>
          <Text style={styles.summaryLabel}>Period:</Text>
          <Text style={styles.summaryValue}>
            {formatDate(payout.period_start)} - {formatDate(payout.period_end)}
          </Text>
        </View>
        
        <View style={styles.summaryRow}>
          <Text style={styles.summaryLabel}>Base Earnings:</Text>
          <Text style={styles.summaryValue}>{formatCurrency(payout.base_earnings)}</Text>
        </View>
        
        <View style={styles.summaryRow}>
          <Text style={styles.summaryLabel}>Tips:</Text>
          <Text style={styles.summaryValue}>{formatCurrency(payout.tips)}</Text>
        </View>
        
        <View style={styles.summaryRow}>
          <Text style={styles.summaryLabel}>Bonuses:</Text>
          <Text style={styles.summaryValue}>{formatCurrency(payout.bonuses)}</Text>
        </View>
        
        {payout.deductions > 0 && (
          <View style={styles.summaryRow}>
            <Text style={styles.summaryLabel}>Deductions:</Text>
            <Text style={[styles.summaryValue, { color: MODAL_COLORS.error }]}>
              -{formatCurrency(payout.deductions)}
            </Text>
          </View>
        )}
        
        <View style={[styles.summaryRow, styles.totalRow]}>
          <Text style={styles.totalLabel}>Total:</Text>
          <Text style={styles.totalValue}>{formatCurrency(payout.gross_amount)}</Text>
        </View>
      </View>
    </View>
  );

  const renderAssignmentItem = (assignment, index) => (
    <View key={assignment.id} style={styles.assignmentItem}>
      <View style={styles.assignmentHeader}>
        <Text style={styles.assignmentTitle}>
          Assignment #{assignments.length - index}
        </Text>
        <Text style={styles.assignmentDate}>
          {formatDate(assignment.created_at)}
        </Text>
      </View>
      
      <View style={styles.assignmentDetails}>
        <View style={styles.detailRow}>
          <Ionicons name="business" size={16} color={MODAL_COLORS.gray} />
          <Text style={styles.detailText}>
            {assignment.clients?.name || 'Unknown Client'}
          </Text>
        </View>
        
        <View style={styles.detailRow}>
          <Ionicons name="location" size={16} color={MODAL_COLORS.gray} />
          <Text style={styles.detailText}>
            {assignment.clients?.location || 'Unknown Location'}
          </Text>
        </View>
        
        {assignment.vehicles && (
          <View style={styles.detailRow}>
            <Ionicons name="car" size={16} color={MODAL_COLORS.gray} />
            <Text style={styles.detailText}>
              {assignment.vehicles.year} {assignment.vehicles.make} {assignment.vehicles.model}
            </Text>
          </View>
        )}
        
        <View style={styles.detailRow}>
          <Ionicons name="time" size={16} color={MODAL_COLORS.gray} />
          <Text style={styles.detailText}>
            Status: {assignment.status || 'Completed'}
          </Text>
        </View>
      </View>
    </View>
  );

  const renderAssignmentsList = () => (
    <View style={styles.assignmentsSection}>
      <Text style={styles.sectionTitle}>
        Assignments Worked ({assignments.length})
      </Text>
      
      {loading ? (
        <Text style={styles.loadingText}>Loading assignments...</Text>
      ) : assignments.length > 0 ? (
        <ScrollView style={styles.assignmentsList}>
          {assignments.map((assignment, index) => renderAssignmentItem(assignment, index))}
        </ScrollView>
      ) : (
        <Text style={styles.emptyText}>No assignment details available</Text>
      )}
    </View>
  );

  if (!payout) return null;

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      <View style={styles.container}>
        <View style={styles.header}>
          <TouchableOpacity onPress={onClose} style={styles.closeButton}>
            <Ionicons name="close" size={24} color={MODAL_COLORS.text} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Payout Details</Text>
          <TouchableOpacity 
            onPress={() => onChallenge?.(payout)} 
            style={styles.challengeButton}
          >
            <Ionicons name="flag" size={20} color={MODAL_COLORS.warning} />
            <Text style={styles.challengeText}>Challenge</Text>
          </TouchableOpacity>
        </View>

        <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
          {renderPayoutSummary()}
          {renderAssignmentsList()}
        </ScrollView>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: MODAL_COLORS.background,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: SIZES.padding,
    borderBottomWidth: 1,
    borderBottomColor: MODAL_COLORS.lightGray,
    backgroundColor: MODAL_COLORS.white,
  },
  closeButton: {
    padding: SIZES.base / 2,
  },
  headerTitle: {
    ...FONTS.h3,
    color: MODAL_COLORS.text,
  },
  challengeButton: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: SIZES.base / 2,
  },
  challengeText: {
    ...FONTS.body3,
    color: MODAL_COLORS.warning,
    marginLeft: SIZES.base / 2,
  },
  content: {
    flex: 1,
    padding: SIZES.padding,
  },
  
  // Summary Section
  summarySection: {
    marginBottom: SIZES.padding,
  },
  modalTitle: {
    ...FONTS.h2,
    color: MODAL_COLORS.text,
    marginBottom: SIZES.padding,
  },
  summaryCard: {
    backgroundColor: MODAL_COLORS.white,
    borderRadius: SIZES.radius,
    padding: SIZES.padding,
    elevation: 2,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: SIZES.base / 2,
  },
  summaryLabel: {
    ...FONTS.body3,
    color: MODAL_COLORS.gray,
  },
  summaryValue: {
    ...FONTS.body3,
    color: MODAL_COLORS.text,
    fontWeight: 'bold',
  },
  totalRow: {
    borderTopWidth: 1,
    borderTopColor: MODAL_COLORS.lightGray,
    marginTop: SIZES.base,
    paddingTop: SIZES.base,
  },
  totalLabel: {
    ...FONTS.h4,
    color: MODAL_COLORS.text,
  },
  totalValue: {
    ...FONTS.h4,
    color: MODAL_COLORS.vegasGold,
    fontWeight: 'bold',
  },
  
  // Assignments Section
  assignmentsSection: {
    flex: 1,
  },
  sectionTitle: {
    ...FONTS.h3,
    color: MODAL_COLORS.text,
    marginBottom: SIZES.padding,
  },
  assignmentsList: {
    flex: 1,
  },
  assignmentItem: {
    backgroundColor: MODAL_COLORS.white,
    borderRadius: SIZES.radius,
    padding: SIZES.padding,
    marginBottom: SIZES.base,
    elevation: 1,
  },
  assignmentHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: SIZES.base,
  },
  assignmentTitle: {
    ...FONTS.h4,
    color: MODAL_COLORS.text,
  },
  assignmentDate: {
    ...FONTS.body4,
    color: MODAL_COLORS.gray,
  },
  assignmentDetails: {
    marginTop: SIZES.base,
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: SIZES.base / 2,
  },
  detailText: {
    ...FONTS.body3,
    color: MODAL_COLORS.text,
    marginLeft: SIZES.base,
    flex: 1,
  },
  loadingText: {
    ...FONTS.body2,
    color: MODAL_COLORS.gray,
    textAlign: 'center',
    padding: SIZES.padding,
  },
  emptyText: {
    ...FONTS.body2,
    color: MODAL_COLORS.gray,
    textAlign: 'center',
    padding: SIZES.padding,
  },
});

export default PayoutDetailsModal;
