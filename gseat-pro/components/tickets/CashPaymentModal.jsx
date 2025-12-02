import React, { useState } from 'react';
import {
  View,
  Text,
  Modal,
  TouchableOpacity,
  StyleSheet,
  TextInput,
  Alert,
} from 'react-native';
import { COLORS } from '../../constants/colors';
import { Ionicons } from '../../utils/VectorIcons';
import { supabase } from '../../utils/supabase';
import VehicleColorStrip from '../common/VehicleColorStrip';
import VehicleLogo from '../common/VehicleLogo';

/**
 * CashPaymentModal
 * Modal for valets to mark cash payments on tickets
 * CRITICAL: Valet must mark payment immediately when they receive cash
 */
const CashPaymentModal = ({ visible, ticket, valetId, onClose, onPaymentMarked }) => {
  const [cashAmount, setCashAmount] = useState(ticket?.price_amount?.toString() || '');
  const [tipAmount, setTipAmount] = useState('0');
  const [marking, setMarking] = useState(false);

  const handleMarkPaid = async () => {
    if (!cashAmount || parseFloat(cashAmount) <= 0) {
      Alert.alert('Error', 'Please enter a valid cash amount');
      return;
    }

    try {
      setMarking(true);

      const totalAmount = parseFloat(cashAmount);
      const tip = parseFloat(tipAmount) || 0;
      const basePay = totalAmount - tip;

      // Update ticket with cash payment verification
      const { error: updateError } = await supabase
        .from('tickets')
        .update({
          payment_status: 'paid',
          payment_method: 'cash',
          payment_verified_at: new Date().toISOString(),
          payment_verified_by: valetId,
          cash_amount: basePay,
          tip_amount: tip,
        })
        .eq('id', ticket.id);

      if (updateError) throw updateError;

      // Record the payment in wallet/earnings
      // TODO: Integrate with wallet service for cash tracking

      Alert.alert(
        'Payment Marked',
        `Cash payment of $${totalAmount.toFixed(2)} has been recorded.\n${tip > 0 ? `Includes $${tip.toFixed(2)} tip.` : ''}`,
        [
          {
            text: 'OK',
            onPress: () => {
              onPaymentMarked && onPaymentMarked();
              onClose();
            },
          },
        ]
      );
    } catch (error) {
      console.error('Error marking cash payment:', error);
      Alert.alert('Error', 'Failed to mark payment. Please try again.');
    } finally {
      setMarking(false);
    }
  };

  if (!ticket) return null;

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent={true}
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <View style={styles.modalContainer}>
          {/* Header */}
          <View style={styles.header}>
            <Text style={styles.title}>💵 Mark Cash Payment</Text>
            <TouchableOpacity onPress={onClose} disabled={marking}>
              <Ionicons name="close" size={24} color={COLORS.textSecondary} />
            </TouchableOpacity>
          </View>

          {/* Warning Banner */}
          <View style={styles.warningBanner}>
            <Ionicons name="alert-circle" size={20} color="#f59e0b" />
            <Text style={styles.warningText}>
              Mark payment IMMEDIATELY when you receive cash
            </Text>
          </View>

          {/* Ticket Info */}
          <View style={styles.ticketInfo}>
            <View style={styles.ticketHeader}>
              <Text style={styles.ticketNumber}>
                Ticket #{ticket.ticket_number || ticket.id.substring(0, 8)}
              </Text>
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
            <Text style={styles.vehicleInfo}>
              {ticket.vehicle_make} {ticket.vehicle_model}
            </Text>
            {ticket.license_plate && (
              <Text style={styles.plateInfo}>{ticket.license_plate}</Text>
            )}
          </View>

          {/* Cash Amount Input */}
          <View style={styles.inputSection}>
            <Text style={styles.label}>Cash Received ($)</Text>
            <View style={styles.inputWrapper}>
              <Text style={styles.dollarSign}>$</Text>
              <TextInput
                style={styles.input}
                value={cashAmount}
                onChangeText={setCashAmount}
                keyboardType="decimal-pad"
                placeholder="0.00"
                placeholderTextColor={COLORS.textSecondary}
                editable={!marking}
              />
            </View>
            {ticket.price_amount && (
              <Text style={styles.expectedAmount}>
                Expected: ${parseFloat(ticket.price_amount).toFixed(2)}
              </Text>
            )}
          </View>

          {/* Tip Amount Input */}
          <View style={styles.inputSection}>
            <Text style={styles.label}>Tip Included (Optional)</Text>
            <View style={styles.inputWrapper}>
              <Text style={styles.dollarSign}>$</Text>
              <TextInput
                style={styles.input}
                value={tipAmount}
                onChangeText={setTipAmount}
                keyboardType="decimal-pad"
                placeholder="0.00"
                placeholderTextColor={COLORS.textSecondary}
                editable={!marking}
              />
            </View>
          </View>

          {/* Total Display */}
          {parseFloat(cashAmount) > 0 && (
            <View style={styles.totalSection}>
              <View style={styles.totalRow}>
                <Text style={styles.totalLabel}>Base Payment:</Text>
                <Text style={styles.totalValue}>
                  ${(parseFloat(cashAmount) - parseFloat(tipAmount || 0)).toFixed(2)}
                </Text>
              </View>
              {parseFloat(tipAmount) > 0 && (
                <View style={styles.totalRow}>
                  <Text style={styles.totalLabel}>Tip:</Text>
                  <Text style={[styles.totalValue, styles.tipValue]}>
                    ${parseFloat(tipAmount).toFixed(2)}
                  </Text>
                </View>
              )}
              <View style={[styles.totalRow, styles.grandTotal]}>
                <Text style={styles.grandTotalLabel}>Total Cash:</Text>
                <Text style={styles.grandTotalValue}>
                  ${parseFloat(cashAmount).toFixed(2)}
                </Text>
              </View>
            </View>
          )}

          {/* Action Buttons */}
          <View style={styles.buttonContainer}>
            <TouchableOpacity
              style={[styles.button, styles.cancelButton]}
              onPress={onClose}
              disabled={marking}
            >
              <Text style={styles.cancelButtonText}>Cancel</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.button, styles.confirmButton, marking && styles.buttonDisabled]}
              onPress={handleMarkPaid}
              disabled={marking}
            >
              {marking ? (
                <Text style={styles.confirmButtonText}>Marking...</Text>
              ) : (
                <>
                  <Ionicons name="checkmark-circle" size={20} color="#000" />
                  <Text style={styles.confirmButtonText}>Mark as Paid</Text>
                </>
              )}
            </TouchableOpacity>
          </View>

          {/* Instructions */}
          <View style={styles.instructions}>
            <Text style={styles.instructionText}>
              ℹ️ Customer will see GREEN "PAID ✓" screen after you mark this
            </Text>
          </View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.8)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalContainer: {
    backgroundColor: COLORS.darkBg,
    borderRadius: 16,
    padding: 20,
    width: '100%',
    maxWidth: 500,
    borderWidth: 1,
    borderColor: COLORS.vegasGold + '40',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    color: COLORS.vegasGold,
  },
  warningBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(245, 158, 11, 0.1)',
    borderRadius: 8,
    padding: 12,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: 'rgba(245, 158, 11, 0.3)',
  },
  warningText: {
    color: '#f59e0b',
    fontWeight: '600',
    marginLeft: 8,
    flex: 1,
  },
  ticketInfo: {
    backgroundColor: 'rgba(174, 163, 109, 0.1)',
    borderRadius: 8,
    padding: 12,
    marginBottom: 20,
  },
  ticketHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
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
    fontWeight: 'bold',
    color: COLORS.vegasGold,
    marginBottom: 4,
  },
  vehicleInfo: {
    fontSize: 14,
    color: COLORS.textPrimary,
    marginBottom: 2,
  },
  plateInfo: {
    fontSize: 12,
    color: COLORS.textSecondary,
  },
  inputSection: {
    marginBottom: 16,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.textPrimary,
    marginBottom: 8,
  },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(174, 163, 109, 0.3)',
  },
  dollarSign: {
    fontSize: 20,
    fontWeight: 'bold',
    color: COLORS.vegasGold,
    paddingLeft: 16,
  },
  input: {
    flex: 1,
    fontSize: 20,
    fontWeight: 'bold',
    color: COLORS.textPrimary,
    padding: 16,
  },
  expectedAmount: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginTop: 4,
    marginLeft: 4,
  },
  totalSection: {
    backgroundColor: 'rgba(174, 163, 109, 0.1)',
    borderRadius: 8,
    padding: 16,
    marginBottom: 20,
  },
  totalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  totalLabel: {
    fontSize: 14,
    color: COLORS.textSecondary,
  },
  totalValue: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  tipValue: {
    color: COLORS.vegasGold,
  },
  grandTotal: {
    borderTopWidth: 1,
    borderTopColor: 'rgba(174, 163, 109, 0.3)',
    paddingTop: 12,
    marginTop: 4,
    marginBottom: 0,
  },
  grandTotalLabel: {
    fontSize: 18,
    fontWeight: 'bold',
    color: COLORS.textPrimary,
  },
  grandTotalValue: {
    fontSize: 24,
    fontWeight: 'bold',
    color: COLORS.vegasGold,
  },
  buttonContainer: {
    flexDirection: 'row',
    gap: 12,
  },
  button: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    borderRadius: 8,
    gap: 8,
  },
  cancelButton: {
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
  },
  cancelButtonText: {
    color: COLORS.textSecondary,
    fontSize: 16,
    fontWeight: '600',
  },
  confirmButton: {
    backgroundColor: COLORS.vegasGold,
  },
  confirmButtonText: {
    color: '#000',
    fontSize: 16,
    fontWeight: 'bold',
  },
  buttonDisabled: {
    opacity: 0.5,
  },
  instructions: {
    marginTop: 16,
    padding: 12,
    backgroundColor: 'rgba(59, 130, 246, 0.1)',
    borderRadius: 8,
  },
  instructionText: {
    fontSize: 12,
    color: '#60a5fa',
    textAlign: 'center',
  },
});

export default CashPaymentModal;
