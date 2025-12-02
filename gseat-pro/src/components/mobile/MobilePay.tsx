import React, {useState, useEffect} from 'react';
import {
  View,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  Alert,
  ActivityIndicator,
  Modal,
  Platform,
} from 'react-native';
import {
  CreditCard,
  DollarSign,
  Receipt,
  CheckCircle,
  X,
  Printer,
  Share,
  AlertTriangle,
  Clock,
} from 'lucide-react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {format} from 'date-fns';

interface PaymentInfo {
  id: string;
  ticketId: string;
  amount: number;
  method: 'cash' | 'card' | 'digital';
  cardLast4?: string;
  cardType?: 'visa' | 'mastercard' | 'amex' | 'discover';
  transactionId?: string;
  timestamp: number;
  valetId: string;
  lotId: string;
  customerEmail?: string;
  receiptSent: boolean;
  status: 'pending' | 'completed' | 'failed' | 'refunded';
  notes?: string;
}

interface MobilePayProps {
  ticketId: string;
  valetId: string;
  lotId: string;
  onPaymentComplete: (payment: PaymentInfo) => void;
  onClose: () => void;
  suggestedAmount?: number;
}

const PAYMENT_METHODS = [
  {id: 'cash', label: 'Cash', icon: DollarSign},
  {id: 'card', label: 'Credit/Debit', icon: CreditCard},
];

export const MobilePay: React.FC<MobilePayProps> = ({
  ticketId,
  valetId,
  lotId,
  onPaymentComplete,
  onClose,
  suggestedAmount = 0,
}) => {
  const [amount, setAmount] = useState(
    suggestedAmount > 0 ? suggestedAmount.toString() : '',
  );
  const [paymentMethod, setPaymentMethod] = useState<
    'cash' | 'card' | 'digital'
  >('cash');
  const [customerEmail, setCustomerEmail] = useState('');
  const [notes, setNotes] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [showReceipt, setShowReceipt] = useState(false);
  const [completedPayment, setCompletedPayment] = useState<PaymentInfo | null>(
    null,
  );

  // Card payment specific states
  const [cardLast4, setCardLast4] = useState('');
  const [cardType, setCardType] = useState<
    'visa' | 'mastercard' | 'amex' | 'discover'
  >('visa');

  useEffect(() => {
    if (suggestedAmount > 0) {
      setAmount(suggestedAmount.toFixed(2));
    }
  }, [suggestedAmount]);

  const validatePayment = (): boolean => {
    const paymentAmount = parseFloat(amount);

    if (!amount || isNaN(paymentAmount) || paymentAmount <= 0) {
      Alert.alert('Invalid Amount', 'Please enter a valid payment amount');
      return false;
    }

    if (paymentAmount > 999.99) {
      Alert.alert('Amount Too Large', 'Maximum payment amount is $999.99');
      return false;
    }

    if (paymentMethod === 'card' && (!cardLast4 || cardLast4.length !== 4)) {
      Alert.alert(
        'Card Information',
        'Please enter the last 4 digits of the card',
      );
      return false;
    }

    if (customerEmail && !isValidEmail(customerEmail)) {
      Alert.alert(
        'Invalid Email',
        'Please enter a valid email address for receipt',
      );
      return false;
    }

    return true;
  };

  const isValidEmail = (email: string): boolean => {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
  };

  const processPayment = async (): Promise<PaymentInfo | null> => {
    try {
      const paymentAmount = parseFloat(amount);

      const payment: PaymentInfo = {
        id: `payment_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
        ticketId,
        amount: paymentAmount,
        method: paymentMethod,
        cardLast4: paymentMethod === 'card' ? cardLast4 : undefined,
        cardType: paymentMethod === 'card' ? cardType : undefined,
        transactionId: generateTransactionId(),
        timestamp: Date.now(),
        valetId,
        lotId,
        customerEmail: customerEmail || undefined,
        receiptSent: false,
        status: 'pending',
        notes: notes || undefined,
      };

      // Simulate payment processing based on method
      if (paymentMethod === 'card') {
        // Simulate card processing delay
        await new Promise(resolve => setTimeout(resolve, 2000));

        // Simulate random success/failure (95% success rate)
        if (Math.random() < 0.95) {
          payment.status = 'completed';
          payment.transactionId = `TXN_${Date.now()}`;
        } else {
          payment.status = 'failed';
          throw new Error('Card declined - insufficient funds');
        }
      } else {
        // Cash payments are immediately completed
        payment.status = 'completed';
      }

      // Store payment locally
      await storePaymentLocally(payment);

      // Send receipt if email provided
      if (payment.customerEmail && payment.status === 'completed') {
        await sendReceipt(payment);
        payment.receiptSent = true;
      }

      return payment;
    } catch (error) {
      console.error('Payment processing error:', error);
      throw error;
    }
  };

  const storePaymentLocally = async (payment: PaymentInfo): Promise<void> => {
    try {
      const stored = await AsyncStorage.getItem('@GSeatPro:Payments');
      const payments: PaymentInfo[] = stored ? JSON.parse(stored) : [];

      payments.unshift(payment);

      // Keep only last 100 payments
      const trimmedPayments = payments.slice(0, 100);

      await AsyncStorage.setItem(
        '@GSeatPro:Payments',
        JSON.stringify(trimmedPayments),
      );
    } catch (error) {
      console.error('Failed to store payment locally:', error);
    }
  };

  const sendReceipt = async (payment: PaymentInfo): Promise<void> => {
    try {
      // Simulate sending receipt
      console.log(
        `Sending receipt to ${payment.customerEmail} for payment ${payment.id}`,

      // This would integrate with your email service
      await new Promise(resolve => setTimeout(resolve, 500));
    } catch (error) {
      console.error('Failed to send receipt:', error);
    }
  };

  const generateTransactionId = (): string => {
    return `TXN_${Date.now()}_${Math.random()
      .toString(36)
      .substr(2, 6)
      .toUpperCase()}`;
  };

  const handlePayment = async () => {
    if (!validatePayment()) {return;}

    setIsProcessing(true);

    try {
      const payment = await processPayment();

      if (payment) {
        setCompletedPayment(payment);
        setShowReceipt(true);
        onPaymentComplete(payment);

        // Auto-close receipt after 5 seconds for cash payments
        if (payment.method === 'cash') {
          setTimeout(() => {
            setShowReceipt(false);
            onClose();
          }, 5000);
        }
      }
    } catch (error: any) {
      Alert.alert(
        'Payment Failed',
        error.message || 'Payment could not be processed. Please try again.',
        [
          {text: 'Retry', onPress: () => setIsProcessing(false)},
          {text: 'Cancel', onPress: onClose},
        ],
      );
    } finally {
      setIsProcessing(false);
    }
  };

  const handlePrintReceipt = async () => {
    try {
      // This would integrate with a receipt printer
      Alert.alert('Print Receipt', 'Receipt sent to printer');
    } catch (error) {
      Alert.alert('Print Error', 'Unable to print receipt');
    }
  };

  const handleShareReceipt = async () => {
    try {
      // This would share the receipt
      Alert.alert('Share Receipt', 'Receipt shared successfully');
    } catch (error) {
      Alert.alert('Share Error', 'Unable to share receipt');
    }
  };

  const formatCurrency = (value: number): string => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
    }).format(value);
  };

  return (
    <Modal visible={true} animationType="slide" presentationStyle="pageSheet">
      <View style={styles.container}>
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity onPress={onClose}>
            <X size={24} color="#666" />
          </TouchableOpacity>
          <Text style={styles.title}>Process Payment</Text>
          <View style={styles.placeholder} />
        </View>

        <ScrollView style={styles.content}>
          {/* Ticket Info */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Ticket Information</Text>
            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>Ticket ID:</Text>
              <Text style={styles.infoValue}>{ticketId}</Text>
            </View>
            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>Lot:</Text>
              <Text style={styles.infoValue}>{lotId}</Text>
            </View>
            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>Time:</Text>
              <Text style={styles.infoValue}>
                {format(new Date(), 'HH:mm')}
              </Text>
            </View>
          </View>

          {/* Amount */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Payment Amount</Text>
            <View style={styles.amountContainer}>
              <Text style={styles.currencySymbol}>$</Text>
              <TextInput
                style={styles.amountInput}
                value={amount}
                onChangeText={setAmount}
                keyboardType="decimal-pad"
                placeholder="0.00"
                selectTextOnFocus
              />
            </View>
          </View>

          {/* Payment Method */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Payment Method</Text>
            <View style={styles.methodContainer}>
              {PAYMENT_METHODS.map(method => (
                <TouchableOpacity
                  key={method.id}
                  style={[
                    styles.methodButton,
                    paymentMethod === method.id && styles.selectedMethod,
                  ]}
                  onPress={() => setPaymentMethod(method.id as any)}>
                  <method.icon
                    size={24}
                    color={paymentMethod === method.id ? '#007AFF' : '#666'}
                  />
                  <Text
                    style={[
                      styles.methodText,
                      paymentMethod === method.id && styles.selectedMethodText,
                    ]}>
                    {method.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            {/* Card Details */}
            {paymentMethod === 'card' && (
              <View style={styles.cardDetails}>
                <Text style={styles.label}>Last 4 Digits</Text>
                <TextInput
                  style={styles.cardInput}
                  value={cardLast4}
                  onChangeText={text =>
                    setCardLast4(text.replace(/\D/g, '').slice(0, 4))
                  }
                  keyboardType="numeric"
                  placeholder="1234"
                  maxLength={4}
                />

                <Text style={styles.label}>Card Type</Text>
                <View style={styles.cardTypeContainer}>
                  {['visa', 'mastercard', 'amex', 'discover'].map(type => (
                    <TouchableOpacity
                      key={type}
                      style={[
                        styles.cardTypeButton,
                        cardType === type && styles.selectedCardType,
                      ]}
                      onPress={() => setCardType(type as any)}>
                      <Text
                        style={[
                          styles.cardTypeText,
                          cardType === type && styles.selectedCardTypeText,
                        ]}>
                        {type.toUpperCase()}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>
            )}
          </View>

          {/* Customer Email */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Receipt (Optional)</Text>
            <TextInput
              style={styles.textInput}
              value={customerEmail}
              onChangeText={setCustomerEmail}
              placeholder="customer@email.com"
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
            />
            <Text style={styles.helpText}>
              Enter customer email to send receipt
            </Text>
          </View>

          {/* Notes */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Notes (Optional)</Text>
            <TextInput
              style={[styles.textInput, styles.notesInput]}
              value={notes}
              onChangeText={setNotes}
              placeholder="Any additional notes..."
              multiline
              numberOfLines={2}
              textAlignVertical="top"
            />
          </View>
        </ScrollView>

        {/* Payment Button */}
        <View style={styles.footer}>
          <TouchableOpacity
            style={[
              styles.paymentButton,
              isProcessing && styles.disabledButton,
            ]}
            onPress={handlePayment}
            disabled={isProcessing}>
            {isProcessing ? (
              <ActivityIndicator color="#ffffff" />
            ) : (
              <>
                <CheckCircle size={20} color="#ffffff" />
                <Text style={styles.paymentButtonText}>
                  Process Payment{' '}
                  {amount ? `(${formatCurrency(parseFloat(amount) || 0)})` : ''}
                </Text>
              </>
            )}
          </TouchableOpacity>
        </View>

        {/* Receipt Modal */}
        <Modal visible={showReceipt} transparent animationType="fade">
          <View style={styles.receiptOverlay}>
            <View style={styles.receiptContainer}>
              <View style={styles.receiptHeader}>
                <CheckCircle size={48} color="#4CAF50" />
                <Text style={styles.receiptTitle}>Payment Successful!</Text>
              </View>

              {completedPayment && (
                <View style={styles.receiptContent}>
                  <Text style={styles.receiptAmount}>
                    {formatCurrency(completedPayment.amount)}
                  </Text>

                  <View style={styles.receiptDetails}>
                    <View style={styles.receiptRow}>
                      <Text style={styles.receiptLabel}>Transaction ID:</Text>
                      <Text style={styles.receiptValue}>
                        {completedPayment.transactionId}
                      </Text>
                    </View>

                    <View style={styles.receiptRow}>
                      <Text style={styles.receiptLabel}>Payment Method:</Text>
                      <Text style={styles.receiptValue}>
                        {completedPayment.method === 'card'
                          ? `${completedPayment.cardType?.toUpperCase()} ****${
                              completedPayment.cardLast4
                            }`
                          : 'Cash'}
                      </Text>
                    </View>

                    <View style={styles.receiptRow}>
                      <Text style={styles.receiptLabel}>Date & Time:</Text>
                      <Text style={styles.receiptValue}>
                        {format(
                          new Date(completedPayment.timestamp),
                          'MMM dd, yyyy HH:mm',
                        )}
                      </Text>
                    </View>

                    <View style={styles.receiptRow}>
                      <Text style={styles.receiptLabel}>Ticket ID:</Text>
                      <Text style={styles.receiptValue}>
                        {completedPayment.ticketId}
                      </Text>
                    </View>

                    {completedPayment.receiptSent && (
                      <View style={styles.emailSent}>
                        <CheckCircle size={16} color="#4CAF50" />
                        <Text style={styles.emailSentText}>
                          Receipt sent to {completedPayment.customerEmail}
                        </Text>
                      </View>
                    )}
                  </View>

                  <View style={styles.receiptActions}>
                    <TouchableOpacity
                      style={styles.receiptActionButton}
                      onPress={handlePrintReceipt}>
                      <Printer size={20} color="#007AFF" />
                      <Text style={styles.receiptActionText}>Print</Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={styles.receiptActionButton}
                      onPress={handleShareReceipt}>
                      <Share size={20} color="#007AFF" />
                      <Text style={styles.receiptActionText}>Share</Text>
                    </TouchableOpacity>
                  </View>

                  <TouchableOpacity
                    style={styles.doneButton}
                    onPress={() => {
                      setShowReceipt(false);
                      onClose();
                    }}>
                    <Text style={styles.doneButtonText}>Done</Text>
                  </TouchableOpacity>
                </View>
              )}
            </View>
          </View>
        </Modal>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: Platform.OS === 'ios' ? 50 : 20,
    paddingHorizontal: 20,
    paddingBottom: 15,
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
  },
  title: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
  },
  placeholder: {
    width: 24,
  },
  content: {
    flex: 1,
    paddingHorizontal: 20,
  },
  section: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 20,
    marginTop: 20,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
    marginBottom: 15,
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  infoLabel: {
    fontSize: 16,
    color: '#666',
  },
  infoValue: {
    fontSize: 16,
    fontWeight: '500',
    color: '#333',
  },
  amountContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#007AFF',
    borderRadius: 12,
    paddingHorizontal: 20,
    paddingVertical: 15,
    backgroundColor: '#f8f9ff',
  },
  currencySymbol: {
    fontSize: 24,
    fontWeight: '600',
    color: '#007AFF',
    marginRight: 5,
  },
  amountInput: {
    flex: 1,
    fontSize: 24,
    fontWeight: '600',
    color: '#333',
  },
  methodContainer: {
    flexDirection: 'row',
    gap: 15,
  },
  methodButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 15,
    paddingHorizontal: 20,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#ddd',
    backgroundColor: '#ffffff',
    gap: 8,
  },
  selectedMethod: {
    borderColor: '#007AFF',
    backgroundColor: '#f8f9ff',
  },
  methodText: {
    fontSize: 16,
    color: '#666',
  },
  selectedMethodText: {
    color: '#007AFF',
    fontWeight: '500',
  },
  cardDetails: {
    marginTop: 20,
    paddingTop: 20,
    borderTopWidth: 1,
    borderTopColor: '#f0f0f0',
  },
  label: {
    fontSize: 16,
    fontWeight: '500',
    color: '#333',
    marginBottom: 8,
    marginTop: 15,
  },
  cardInput: {
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 8,
    paddingHorizontal: 15,
    paddingVertical: 12,
    fontSize: 18,
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
    textAlign: 'center',
    letterSpacing: 2,
  },
  cardTypeContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  cardTypeButton: {
    paddingHorizontal: 15,
    paddingVertical: 8,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#ddd',
    backgroundColor: '#ffffff',
  },
  selectedCardType: {
    borderColor: '#007AFF',
    backgroundColor: '#f8f9ff',
  },
  cardTypeText: {
    fontSize: 12,
    fontWeight: '500',
    color: '#666',
  },
  selectedCardTypeText: {
    color: '#007AFF',
  },
  textInput: {
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 8,
    paddingHorizontal: 15,
    paddingVertical: 12,
    fontSize: 16,
    backgroundColor: '#ffffff',
  },
  notesInput: {
    height: 60,
    textAlignVertical: 'top',
  },
  helpText: {
    fontSize: 14,
    color: '#999',
    marginTop: 5,
  },
  footer: {
    paddingHorizontal: 20,
    paddingVertical: 20,
    backgroundColor: '#ffffff',
    borderTopWidth: 1,
    borderTopColor: '#e0e0e0',
  },
  paymentButton: {
    backgroundColor: '#4CAF50',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
    borderRadius: 12,
    gap: 8,
  },
  paymentButtonText: {
    color: '#ffffff',
    fontSize: 18,
    fontWeight: '600',
  },
  disabledButton: {
    backgroundColor: '#ccc',
  },
  // Receipt Modal Styles
  receiptOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.8)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
  receiptContainer: {
    backgroundColor: '#ffffff',
    borderRadius: 20,
    padding: 30,
    width: '100%',
    maxWidth: 400,
  },
  receiptHeader: {
    alignItems: 'center',
    marginBottom: 25,
  },
  receiptTitle: {
    fontSize: 20,
    fontWeight: '600',
    color: '#333',
    marginTop: 10,
  },
  receiptContent: {
    alignItems: 'center',
  },
  receiptAmount: {
    fontSize: 32,
    fontWeight: '700',
    color: '#4CAF50',
    marginBottom: 20,
  },
  receiptDetails: {
    width: '100%',
    marginBottom: 25,
  },
  receiptRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 12,
    paddingVertical: 4,
  },
  receiptLabel: {
    fontSize: 16,
    color: '#666',
    flex: 1,
  },
  receiptValue: {
    fontSize: 16,
    fontWeight: '500',
    color: '#333',
    flex: 1,
    textAlign: 'right',
  },
  emailSent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 15,
    paddingVertical: 8,
    paddingHorizontal: 15,
    backgroundColor: '#e8f5e8',
    borderRadius: 8,
    gap: 8,
  },
  emailSentText: {
    fontSize: 14,
    color: '#4CAF50',
    fontWeight: '500',
  },
  receiptActions: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 30,
    marginBottom: 25,
  },
  receiptActionButton: {
    alignItems: 'center',
    gap: 5,
  },
  receiptActionText: {
    fontSize: 14,
    color: '#007AFF',
    fontWeight: '500',
  },
  doneButton: {
    backgroundColor: '#007AFF',
    paddingVertical: 15,
    paddingHorizontal: 40,
    borderRadius: 8,
    alignItems: 'center',
  },
  doneButtonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '600',
  },
});

export default MobilePay;
