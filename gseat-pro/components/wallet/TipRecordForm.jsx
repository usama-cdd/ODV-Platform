// 📂 Save this file into: /valet-pro/components/wallet/TipRecordForm.jsx

import React, {useState} from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
} from 'react-native';
import {COLORS} from '../../constants/colors';
import {Ionicons} from '../../utils/VectorIcons';
import WalletService from '../../services/WalletService';
import logger from '../../utils/logger/LoggerService.js';

/**
 * TipRecordForm
 * Form for recording tips (cash or card)
 * @param {Object} props
 * @param {string} props.ticketId - The ticket ID associated with the tip
 * @param {Function} props.onSuccess - Callback when tip is successfully recorded
 * @param {Function} props.onCancel - Callback when form is cancelled
 */
const TipRecordForm = ({ticketId, onSuccess, onCancel}) => {
  const [amount, setAmount] = useState('');
  const [tipType, setTipType] = useState('card'); // Default to card
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  // Handle amount change with validation
  const handleAmountChange = text => {
    // Only allow numbers and a single decimal point
    if (text === '' || /^\d+(\.\d{0,2})?$/.test(text)) {
      setAmount(text);
    }
  };

  // Handle form submission
  const handleSubmit = async () => {
    // Validate amount
    if (!amount || parseFloat(amount) <= 0) {
      setError('Please enter a valid tip amount');
      return;
    }

    try {
      setLoading(true);
      setError(null);

      // Record tip in Firebase
      await WalletService.recordTip({
        amount: parseFloat(amount),
        type: tipType,
        ticketId,
      });

      // Show success message
      Alert.alert(
        'Tip Recorded',
        `${
          tipType.charAt(0).toUpperCase() + tipType.slice(1)
        } tip of $${parseFloat(amount).toFixed(2)} has been recorded.`,
        [{text: 'OK'}],
      );

      // Call success callback
      if (onSuccess) {
        onSuccess();
      }
    } catch (err) {
      logger.error('Error recording tip:', err);
      setError(err.message || 'Failed to record tip. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Record Tip</Text>
      <Text style={styles.subtitle}>Ticket #{ticketId}</Text>

      {error && (
        <View style={styles.errorContainer}>
          <Text style={styles.errorText}>{error}</Text>
        </View>
      )}

      <View style={styles.inputContainer}>
        <Text style={styles.label}>Tip Amount</Text>
        <View style={styles.amountInputContainer}>
          <Text style={styles.dollarSign}>$</Text>
          <TextInput
            style={styles.amountInput}
            value={amount}
            onChangeText={handleAmountChange}
            placeholder="0.00"
            keyboardType="decimal-pad"
            placeholderTextColor={COLORS.textSecondary}
          />
        </View>
      </View>

      <View style={styles.tipTypeContainer}>
        <Text style={styles.label}>Tip Type</Text>
        <View style={styles.tipTypeButtons}>
          <TouchableOpacity
            style={[
              styles.tipTypeButton,
              tipType === 'card' && styles.activeTipType,
            ]}
            onPress={() => setTipType('card')}>
            <Ionicons
              name="card-outline"
              size={20}
              color={tipType === 'card' ? COLORS.darkBg : COLORS.textPrimary}
            />
            <Text
              style={[
                styles.tipTypeText,
                tipType === 'card' && styles.activeTipTypeText,
              ]}>
              Card
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[
              styles.tipTypeButton,
              tipType === 'cash' && styles.activeTipType,
            ]}
            onPress={() => setTipType('cash')}>
            <Ionicons
              name="cash-outline"
              size={20}
              color={tipType === 'cash' ? COLORS.darkBg : COLORS.textPrimary}
            />
            <Text
              style={[
                styles.tipTypeText,
                tipType === 'cash' && styles.activeTipTypeText,
              ]}>
              Cash
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      <View style={styles.buttonContainer}>
        <TouchableOpacity
          style={styles.cancelButton}
          onPress={onCancel}
          disabled={loading}>
          <Text style={styles.cancelButtonText}>Cancel</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.submitButton}
          onPress={handleSubmit}
          disabled={loading}>
          {loading ? (
            <ActivityIndicator size="small" color={COLORS.darkBg} />
          ) : (
            <Text style={styles.submitButtonText}>Record Tip</Text>
          )}
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: COLORS.cardBackground,
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
  },
  title: {
    fontSize: 18,
    fontWeight: 'bold',
    color: COLORS.vegasGold,
    marginBottom: 4,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 14,
    color: COLORS.textSecondary,
    marginBottom: 16,
    textAlign: 'center',
  },
  errorContainer: {
    backgroundColor: 'rgba(231, 76, 60, 0.1)',
    padding: 10,
    borderRadius: 8,
    marginBottom: 16,
  },
  errorText: {
    color: '#E74C3C',
    fontSize: 14,
    textAlign: 'center',
  },
  inputContainer: {
    marginBottom: 16,
  },
  label: {
    fontSize: 14,
    color: COLORS.textSecondary,
    marginBottom: 8,
  },
  amountInputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    borderRadius: 8,
    paddingHorizontal: 12,
  },
  dollarSign: {
    fontSize: 20,
    color: COLORS.textPrimary,
    marginRight: 4,
  },
  amountInput: {
    flex: 1,
    height: 48,
    color: COLORS.textPrimary,
    fontSize: 20,
  },
  tipTypeContainer: {
    marginBottom: 24,
  },
  tipTypeButtons: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  tipTypeButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    borderRadius: 8,
    paddingVertical: 12,
    paddingHorizontal: 24,
    flex: 1,
    marginHorizontal: 4,
  },
  activeTipType: {
    backgroundColor: COLORS.vegasGold,
  },
  tipTypeText: {
    fontSize: 14,
    fontWeight: 'bold',
    color: COLORS.textPrimary,
    marginLeft: 8,
  },
  activeTipTypeText: {
    color: COLORS.darkBg,
  },
  buttonContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  cancelButton: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 8,
    marginRight: 8,
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
  },
  cancelButtonText: {
    fontSize: 14,
    fontWeight: 'bold',
    color: COLORS.textPrimary,
  },
  submitButton: {
    flex: 2,
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: 'center',
    backgroundColor: COLORS.vegasGold,
  },
  submitButtonText: {
    fontSize: 14,
    fontWeight: 'bold',
    color: COLORS.darkBg,
  },
});

export default TipRecordForm;
