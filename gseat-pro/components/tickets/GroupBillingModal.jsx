/**
 * Group Billing Modal - Field-Optimized for GSEAT Pro
 * Host pays for entire group - one transaction
 * Designed for quick field operations (3 taps max)
 */

import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  Modal,
  ScrollView,
  TouchableOpacity,
  TextInput,
  StyleSheet,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '../../utils/VectorIcons';
import { COLORS } from '../../constants/colors';
import { supabase } from '../../lib/supabase';
import SquarePaymentService from '../../src/services/SquarePaymentService';
import logger from '../../utils/logger/LoggerService';
import VehicleColorStrip from '../common/VehicleColorStrip';
import VehicleLogo from '../common/VehicleLogo';

const GroupBillingModal = ({ visible, onClose, assignmentId, clientId, clientName }) => {
  const [tickets, setTickets] = useState([]);
  const [hostInfo, setHostInfo] = useState({
    name: '',
    phone: '',
    email: '',
  });
  const [eventName, setEventName] = useState('');
  const [parkingFee, setParkingFee] = useState(20);
  const [paymentMethod, setPaymentMethod] = useState('card'); // card, invoice, cash
  const [processing, setProcessing] = useState(false);
  const [loadingTickets, setLoadingTickets] = useState(false);

  // Load active tickets for this assignment
  useEffect(() => {
    if (visible && assignmentId) {
      loadActiveTickets();
    }
  }, [visible, assignmentId]);

  const loadActiveTickets = async () => {
    try {
      setLoadingTickets(true);
      const { data, error } = await supabase
        .from('tickets')
        .select('*')
        .eq('assignment_id', assignmentId)
        .eq('status', 'active')
        .order('created_at', { ascending: false });

      if (error) throw error;

      // Pre-select all tickets
      setTickets(data.map(t => ({ ...t, selected: true })));
    } catch (error) {
      logger.error('Failed to load tickets:', error);
      Alert.alert('Error', 'Failed to load tickets');
    } finally {
      setLoadingTickets(false);
    }
  };

  const toggleTicket = (ticketId) => {
    setTickets(prev =>
      prev.map(t =>
        t.id === ticketId ? { ...t, selected: !t.selected } : t
      )
    );
  };

  const calculateTotal = () => {
    const selectedCount = tickets.filter(t => t.selected).length;
    return selectedCount * parkingFee;
  };

  const handleProcessPayment = async () => {
    try {
      const selectedTickets = tickets.filter(t => t.selected);

      if (selectedTickets.length === 0) {
        Alert.alert('No Tickets', 'Please select at least one ticket');
        return;
      }

      if (!hostInfo.name.trim()) {
        Alert.alert('Missing Info', 'Please enter host name');
        return;
      }

      setProcessing(true);

      const totalAmount = calculateTotal();
      const groupBillingId = `GROUP_${Date.now()}`;

      // Create group billing record
      const { data: groupBilling, error: groupError } = await supabase
        .from('group_billings')
        .insert({
          assignment_id: assignmentId,
          client_id: clientId,
          client_name: clientName,
          host_name: hostInfo.name,
          host_phone: hostInfo.phone || null,
          host_email: hostInfo.email || null,
          event_name: eventName || 'Group Event',
          ticket_ids: selectedTickets.map(t => t.id),
          ticket_count: selectedTickets.length,
          fee_per_ticket: parkingFee,
          total_amount: totalAmount,
          payment_method: paymentMethod,
          status: 'pending',
          created_at: new Date().toISOString(),
        })
        .select()
        .single();

      if (groupError) throw groupError;

      // Process payment based on method
      let paymentResult;

      switch (paymentMethod) {
        case 'card':
          paymentResult = await SquarePaymentService.processPayment({
            amount: totalAmount,
            clientId,
            assignmentId,
            paymentMethod: 'card_present',
            note: `Group billing: ${eventName || 'Event'} - ${selectedTickets.length} vehicles`,
          });
          break;

        case 'invoice':
          // Create Square invoice
          paymentResult = await SquarePaymentService.createInvoicePayment(
            totalAmount,
            clientId,
            `Group billing: ${eventName || 'Event'} - ${selectedTickets.length} vehicles for ${hostInfo.name}`
          );
          break;

        case 'cash':
          paymentResult = await SquarePaymentService.processCashPayment(
            totalAmount,
            0,
            `Group billing: ${eventName || 'Event'} - Cash payment`
          );
          break;

        default:
          throw new Error('Invalid payment method');
      }

      // Update group billing with payment info
      await supabase
        .from('group_billings')
        .update({
          payment_id: paymentResult.transactionId,
          status: paymentResult.success ? 'paid' : 'failed',
          payment_details: paymentResult,
          paid_at: paymentResult.success ? new Date().toISOString() : null,
        })
        .eq('id', groupBilling.id);

      // Update all tickets with group billing reference
      await supabase
        .from('tickets')
        .update({
          group_billing_id: groupBilling.id,
          billing_status: 'group_billed',
          updated_at: new Date().toISOString(),
        })
        .in('id', selectedTickets.map(t => t.id));

      Alert.alert(
        'Success',
        `Group billing processed!\n${selectedTickets.length} tickets\nTotal: $${totalAmount}`,
        [{ text: 'OK', onPress: () => onClose(true) }]
      );
    } catch (error) {
      logger.error('Group billing failed:', error);
      Alert.alert(
        'Payment Failed',
        error.message || 'Failed to process group billing'
      );
    } finally {
      setProcessing(false);
    }
  };

  const selectedCount = tickets.filter(t => t.selected).length;
  const total = calculateTotal();

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent={false}
      onRequestClose={onClose}
    >
      <View style={styles.container}>
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity onPress={onClose} style={styles.closeButton}>
            <Ionicons name="arrow-back" size={24} color={COLORS.vegasGold} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Group Billing</Text>
          <View style={styles.placeholder} />
        </View>

        <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
          {/* Event Name (Optional) */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Event Name (Optional)</Text>
            <TextInput
              style={styles.input}
              value={eventName}
              onChangeText={setEventName}
              placeholder="Wedding, Corporate Event, etc."
              placeholderTextColor={COLORS.textSecondary}
            />
          </View>

          {/* Host Information */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Host Information *</Text>
            <TextInput
              style={styles.input}
              value={hostInfo.name}
              onChangeText={(val) => setHostInfo(prev => ({ ...prev, name: val }))}
              placeholder="Host Name"
              placeholderTextColor={COLORS.textSecondary}
            />
            <TextInput
              style={[styles.input, styles.inputMargin]}
              value={hostInfo.phone}
              onChangeText={(val) => setHostInfo(prev => ({ ...prev, phone: val }))}
              placeholder="Phone (Optional)"
              placeholderTextColor={COLORS.textSecondary}
              keyboardType="phone-pad"
            />
            <TextInput
              style={[styles.input, styles.inputMargin]}
              value={hostInfo.email}
              onChangeText={(val) => setHostInfo(prev => ({ ...prev, email: val }))}
              placeholder="Email (Optional)"
              placeholderTextColor={COLORS.textSecondary}
              keyboardType="email-address"
              autoCapitalize="none"
            />
          </View>

          {/* Parking Fee */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Fee Per Vehicle</Text>
            <TextInput
              style={styles.input}
              value={String(parkingFee)}
              onChangeText={(val) => setParkingFee(parseFloat(val) || 0)}
              keyboardType="numeric"
              placeholder="20.00"
              placeholderTextColor={COLORS.textSecondary}
            />
          </View>

          {/* Tickets Selection */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>
              Select Vehicles ({selectedCount} selected)
            </Text>
            {loadingTickets ? (
              <ActivityIndicator size="large" color={COLORS.vegasGold} style={styles.loader} />
            ) : tickets.length === 0 ? (
              <Text style={styles.emptyText}>No active tickets</Text>
            ) : (
              tickets.map((ticket) => (
                <TouchableOpacity
                  key={ticket.id}
                  style={[styles.ticketItem, ticket.selected && styles.ticketItemSelected]}
                  onPress={() => toggleTicket(ticket.id)}
                >
                  <View style={styles.ticketInfo}>
                    <View style={styles.ticketHeader}>
                      <Text style={styles.ticketNumber}>#{ticket.ticket_number}</Text>
                      <View style={styles.vehicleIndicators}>
                        {ticket.vehicle_make && (
                          <VehicleLogo
                            makeName={ticket.vehicle_make}
                            size={20}
                            style={styles.vehicleLogo}
                          />
                        )}
                        <VehicleColorStrip
                          color={ticket.vehicle_color}
                          size="medium"
                          style={styles.colorStrip}
                        />
                      </View>
                    </View>
                    <Text style={styles.ticketDetails}>
                      {ticket.vehicle_make} {ticket.vehicle_model}
                    </Text>
                  </View>
                  <View style={[styles.checkbox, ticket.selected && styles.checkboxSelected]}>
                    {ticket.selected && (
                      <Ionicons name="checkmark" size={18} color={COLORS.darkBg} />
                    )}
                  </View>
                </TouchableOpacity>
              ))
            )}
          </View>

          {/* Payment Method */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Payment Method</Text>
            <View style={styles.paymentMethods}>
              <TouchableOpacity
                style={[styles.paymentButton, paymentMethod === 'card' && styles.paymentButtonActive]}
                onPress={() => setPaymentMethod('card')}
              >
                <Ionicons name="card" size={20} color={paymentMethod === 'card' ? COLORS.darkBg : COLORS.textSecondary} />
                <Text style={[styles.paymentButtonText, paymentMethod === 'card' && styles.paymentButtonTextActive]}>
                  Card
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.paymentButton, paymentMethod === 'invoice' && styles.paymentButtonActive]}
                onPress={() => setPaymentMethod('invoice')}
              >
                <Ionicons name="document-text" size={20} color={paymentMethod === 'invoice' ? COLORS.darkBg : COLORS.textSecondary} />
                <Text style={[styles.paymentButtonText, paymentMethod === 'invoice' && styles.paymentButtonTextActive]}>
                  Invoice
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.paymentButton, paymentMethod === 'cash' && styles.paymentButtonActive]}
                onPress={() => setPaymentMethod('cash')}
              >
                <Ionicons name="cash" size={20} color={paymentMethod === 'cash' ? COLORS.darkBg : COLORS.textSecondary} />
                <Text style={[styles.paymentButtonText, paymentMethod === 'cash' && styles.paymentButtonTextActive]}>
                  Cash
                </Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* Summary */}
          <View style={styles.summaryCard}>
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>Vehicles:</Text>
              <Text style={styles.summaryValue}>{selectedCount}</Text>
            </View>
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>Fee per vehicle:</Text>
              <Text style={styles.summaryValue}>${parkingFee.toFixed(2)}</Text>
            </View>
            <View style={[styles.summaryRow, styles.summaryRowTotal]}>
              <Text style={styles.summaryTotal}>Total:</Text>
              <Text style={styles.summaryTotalValue}>${total.toFixed(2)}</Text>
            </View>
          </View>
        </ScrollView>

        {/* Process Button */}
        <View style={styles.footer}>
          <TouchableOpacity
            style={[styles.processButton, (processing || selectedCount === 0) && styles.processButtonDisabled]}
            onPress={handleProcessPayment}
            disabled={processing || selectedCount === 0}
          >
            {processing ? (
              <ActivityIndicator size="small" color={COLORS.darkBg} />
            ) : (
              <>
                <Ionicons name="card" size={20} color={COLORS.darkBg} style={styles.buttonIcon} />
                <Text style={styles.processButtonText}>
                  Process ${total.toFixed(2)}
                </Text>
              </>
            )}
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.darkBg,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(174, 163, 109, 0.3)',
  },
  closeButton: {
    padding: 8,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: COLORS.vegasGold,
  },
  placeholder: {
    width: 40,
  },
  content: {
    flex: 1,
    padding: 16,
  },
  section: {
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.vegasGold,
    marginBottom: 12,
  },
  input: {
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.2)',
    borderRadius: 8,
    padding: 12,
    color: COLORS.textPrimary,
    fontSize: 16,
  },
  inputMargin: {
    marginTop: 8,
  },
  ticketItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 12,
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
    borderRadius: 8,
    marginBottom: 8,
  },
  ticketItemSelected: {
    backgroundColor: 'rgba(174, 163, 109, 0.2)',
    borderColor: COLORS.vegasGold,
  },
  ticketInfo: {
    flex: 1,
  },
  ticketHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  vehicleIndicators: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  vehicleLogo: {
    marginRight: 4,
  },
  colorStrip: {
    // Additional styling if needed
  },
  ticketNumber: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  ticketDetails: {
    fontSize: 13,
    color: COLORS.textSecondary,
  },
  checkbox: {
    width: 24,
    height: 24,
    borderRadius: 4,
    borderWidth: 2,
    borderColor: COLORS.textSecondary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxSelected: {
    backgroundColor: COLORS.vegasGold,
    borderColor: COLORS.vegasGold,
  },
  loader: {
    marginVertical: 20,
  },
  emptyText: {
    textAlign: 'center',
    color: COLORS.textSecondary,
    fontSize: 14,
    padding: 20,
  },
  paymentMethods: {
    flexDirection: 'row',
    gap: 8,
  },
  paymentButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: COLORS.textSecondary,
    backgroundColor: 'transparent',
  },
  paymentButtonActive: {
    backgroundColor: COLORS.vegasGold,
    borderColor: COLORS.vegasGold,
  },
  paymentButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  paymentButtonTextActive: {
    color: COLORS.darkBg,
  },
  summaryCard: {
    backgroundColor: 'rgba(174, 163, 109, 0.1)',
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: 'rgba(174, 163, 109, 0.3)',
    marginTop: 8,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  summaryRowTotal: {
    marginTop: 8,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: 'rgba(174, 163, 109, 0.3)',
  },
  summaryLabel: {
    fontSize: 14,
    color: COLORS.textSecondary,
  },
  summaryValue: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  summaryTotal: {
    fontSize: 18,
    fontWeight: 'bold',
    color: COLORS.vegasGold,
  },
  summaryTotalValue: {
    fontSize: 18,
    fontWeight: 'bold',
    color: COLORS.vegasGold,
  },
  footer: {
    padding: 16,
    borderTopWidth: 1,
    borderTopColor: 'rgba(174, 163, 109, 0.3)',
  },
  processButton: {
    backgroundColor: COLORS.vegasGold,
    paddingVertical: 16,
    borderRadius: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  processButtonDisabled: {
    opacity: 0.5,
  },
  buttonIcon: {
    marginRight: 8,
  },
  processButtonText: {
    fontSize: 18,
    fontWeight: 'bold',
    color: COLORS.darkBg,
  },
});

export default GroupBillingModal;
