import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  ScrollView,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '../../utils/VectorIcons';
import { useNavigation, useRoute } from '@react-navigation/native';
import HotelInOutService from '../../src/services/HotelInOutService';

export default function HotelGuestCheckoutScreen() {
  const navigation = useNavigation();
  const route = useRoute();
  const { valetId, locationId } = route.params || {};

  const [licensePlate, setLicensePlate] = useState('');
  const [searching, setSearching] = useState(false);
  const [guest, setGuest] = useState(null);
  const [processing, setProcessing] = useState(false);

  const [subtotal, setSubtotal] = useState(0);
  const [taxAmount, setTaxAmount] = useState(0);
  const [total, setTotal] = useState(0);

  // Luggage assistance state
  const [luggageAssistance, setLuggageAssistance] = useState(false);
  const [luggageNotes, setLuggageNotes] = useState('');

  const TAX_RATE = 0.09; // 9%

  useEffect(() => {
    if (guest) {
      calculateBill();
    }
  }, [guest]);

  const calculateBill = () => {
    if (!guest) return;

    const sub = parseFloat((guest.number_of_nights * guest.nightly_rate).toFixed(2));
    const tax = parseFloat((sub * TAX_RATE).toFixed(2));
    const tot = parseFloat((sub + tax).toFixed(2));

    setSubtotal(sub);
    setTaxAmount(tax);
    setTotal(tot);
  };

  const searchGuest = async () => {
    if (!licensePlate.trim()) {
      Alert.alert('Missing Info', 'Please enter license plate');
      return;
    }

    setSearching(true);
    setGuest(null);

    try {
      const result = await HotelInOutService.findActiveGuestByPlate(licensePlate);

      if (!result) {
        Alert.alert(
          'Guest Not Found',
          'No active hotel guest found with this license plate.',
          [{ text: 'OK' }]
        );
        return;
      }

      // Validate guest can checkout
      if (result.current_status === 'checked_out') {
        Alert.alert(
          'Already Checked Out',
          'This guest has already been checked out.',
          [{ text: 'OK' }]
        );
        return;
      }

      setGuest(result);
    } catch (error) {
      Alert.alert('Error', error.message || 'Failed to search for guest');
    } finally {
      setSearching(false);
    }
  };

  const handleCheckout = async () => {
    const confirmMessage =
      `Checkout ${guest.guest_name}?\n\n` +
      `Total Charge: $${total.toFixed(2)}\n` +
      `Billing: ${getBillingMethodLabel(guest.billing_method)}\n\n` +
      (luggageAssistance ? `🛎️ Bellhop will assist with luggage at Room ${guest.room_number}` : '');

    Alert.alert(
      'Confirm Checkout',
      confirmMessage,
      [
        {
          text: 'Checkout',
          style: 'destructive',
          onPress: async () => {
            setProcessing(true);

            try {
              // Request luggage assistance if needed
              if (luggageAssistance && guest.room_number) {
                const luggageResult = await HotelInOutService.requestLuggageAssistance(
                  licensePlate,
                  luggageNotes || 'Guest needs luggage assistance',
                  valetId || 'valet_001'
                );

                if (!luggageResult.success) {
                  Alert.alert(
                    'Bellhop Unavailable',
                    'Bellhop service is not available right now (too busy). We can still deliver your vehicle to the front.',
                    [
                      { text: 'Continue Checkout', onPress: () => {} },
                      { text: 'Cancel', style: 'cancel', onPress: () => { setProcessing(false); return; } }
                    ]
                  );
                }
              }

              // Process checkout
              const result = await HotelInOutService.finalCheckout(
                licensePlate,
                valetId || 'valet_001'
              );

              const successMessage =
                `${result.reservation.guest_name} has been checked out.\n\n` +
                `Total: $${result.reservation.amount_due.toFixed(2)}\n` +
                `Billing: ${getBillingMethodLabel(result.reservation.billing_method)}\n\n` +
                (luggageAssistance ? `🛎️ Bellhop on the way to Room ${guest.room_number}!` : '');

              Alert.alert(
                '✅ Checkout Complete',
                successMessage,
                [
                  {
                    text: 'View Invoice',
                    onPress: () => navigation.navigate('HotelInvoice', {
                      reservationId: result.reservation.id,
                      valetId,
                      locationId,
                    }),
                  },
                  {
                    text: 'Done',
                    onPress: () => navigation.goBack(),
                  },
                ]
              );

              // Reset form
              setLicensePlate('');
              setGuest(null);
              setLuggageAssistance(false);
              setLuggageNotes('');
            } catch (error) {
              Alert.alert('Error', error.message || 'Failed to process checkout');
            } finally {
              setProcessing(false);
            }
          },
        },
        { text: 'Cancel', style: 'cancel' },
      ]
    );
  };

  const getBillingMethodLabel = (method) => {
    const labels = {
      room_bill: 'Add to Room Bill',
      hotel_invoice: 'Hotel Invoice (Direct Bill)',
      direct_bill: 'Guest Pays Directly',
    };
    return labels[method] || method;
  };

  const getTripCount = () => {
    if (!guest || !guest.movements) return 0;
    return guest.movements.filter(
      (m) => m.type === 'guest_departure' || m.type === 'guest_return'
    ).length;
  };

  const getStayDuration = () => {
    if (!guest) return '';
    const checkIn = new Date(guest.check_in_date);
    const checkOut = new Date(guest.check_out_date);
    return `${checkIn.toLocaleDateString()} - ${checkOut.toLocaleDateString()}`;
  };

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
          <Ionicons name="arrow-back" size={24} color="#fff" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Guest Checkout</Text>
        <View style={styles.placeholder} />
      </View>

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {/* License Plate Scanner */}
        <View style={styles.scannerSection}>
          <View style={styles.scannerHeader}>
            <Ionicons name="exit" size={32} color="#e74c3c" />
            <Text style={styles.scannerTitle}>Checkout Guest</Text>
          </View>

          <Text style={styles.scannerSubtitle}>
            Enter plate to checkout hotel guest
          </Text>

          <View style={styles.plateInputContainer}>
            <TextInput
              style={styles.plateInput}
              value={licensePlate}
              onChangeText={(text) => setLicensePlate(text.toUpperCase())}
              placeholder="ABC1234"
              placeholderTextColor="#999"
              autoCapitalize="characters"
              maxLength={10}
            />
            <TouchableOpacity
              style={styles.scanButton}
              onPress={searchGuest}
              disabled={searching}
            >
              {searching ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Ionicons name="search" size={24} color="#fff" />
              )}
            </TouchableOpacity>
          </View>
        </View>

        {/* Guest Checkout Summary */}
        {guest && (
          <View style={styles.checkoutSection}>
            {/* Guest Info Card */}
            <View style={styles.guestCard}>
              <View style={styles.guestCardHeader}>
                <View>
                  <Text style={styles.guestName}>{guest.guest_name}</Text>
                  <Text style={styles.guestRoom}>
                    Room {guest.room_number || 'N/A'} • {guest.hotel_name}
                  </Text>
                </View>
                <View
                  style={[
                    styles.statusBadge,
                    guest.current_status === 'checked_in' && styles.statusBadgeIn,
                    guest.current_status === 'out' && styles.statusBadgeOut,
                  ]}
                >
                  <Text style={styles.statusText}>
                    {guest.current_status.toUpperCase().replace('_', ' ')}
                  </Text>
                </View>
              </View>

              {/* Vehicle Info */}
              <View style={styles.vehicleInfo}>
                <Ionicons name="car" size={20} color="#7f8c8d" />
                <Text style={styles.vehicleText}>
                  {guest.vehicle_color} {guest.vehicle_make} {guest.vehicle_model}
                </Text>
              </View>

              {/* License Plate */}
              <View style={styles.licensePlateDisplay}>
                <Text style={styles.licensePlateText}>{guest.license_plate}</Text>
              </View>

              {/* Stay Summary */}
              <View style={styles.staySummary}>
                <View style={styles.summaryRow}>
                  <Text style={styles.summaryLabel}>Stay Period</Text>
                  <Text style={styles.summaryValue}>{getStayDuration()}</Text>
                </View>

                <View style={styles.summaryRow}>
                  <Text style={styles.summaryLabel}>Number of Nights</Text>
                  <Text style={styles.summaryValue}>{guest.number_of_nights}</Text>
                </View>

                <View style={styles.summaryRow}>
                  <Text style={styles.summaryLabel}>Total Trips (In/Out)</Text>
                  <Text style={styles.summaryValue}>{getTripCount()}</Text>
                </View>

                <View style={styles.summaryRow}>
                  <Text style={styles.summaryLabel}>Nightly Rate</Text>
                  <Text style={styles.summaryValue}>${guest.nightly_rate}/night</Text>
                </View>
              </View>
            </View>

            {/* Billing Breakdown */}
            <View style={styles.billingCard}>
              <Text style={styles.billingTitle}>Billing Summary</Text>

              <View style={styles.billingRow}>
                <Text style={styles.billingLabel}>
                  Valet In/Out Service ({guest.number_of_nights} nights)
                </Text>
                <Text style={styles.billingValue}>${subtotal.toFixed(2)}</Text>
              </View>

              <View style={styles.billingRow}>
                <Text style={styles.billingLabel}>Tax (9%)</Text>
                <Text style={styles.billingValue}>${taxAmount.toFixed(2)}</Text>
              </View>

              <View style={styles.billingDivider} />

              <View style={styles.billingRow}>
                <Text style={styles.billingLabelTotal}>Total</Text>
                <Text style={styles.billingValueTotal}>${total.toFixed(2)}</Text>
              </View>

              {/* Billing Method */}
              <View style={styles.billingMethodBadge}>
                <Ionicons name="card" size={18} color="#aea36d" />
                <Text style={styles.billingMethodText}>
                  {getBillingMethodLabel(guest.billing_method)}
                </Text>
              </View>
            </View>

            {/* Luggage Assistance */}
            {guest.room_number && (
              <View style={styles.luggageCard}>
                <View style={styles.luggageHeader}>
                  <Ionicons name="briefcase" size={24} color="#aea36d" />
                  <Text style={styles.luggageTitle}>Bellhop Service</Text>
                </View>

                <Text style={styles.luggageDescription}>
                  Need help with luggage? We'll come up to Room {guest.room_number} to assist you.
                </Text>

                <TouchableOpacity
                  style={[styles.luggageToggle, luggageAssistance && styles.luggageToggleActive]}
                  onPress={() => setLuggageAssistance(!luggageAssistance)}
                >
                  <Ionicons
                    name={luggageAssistance ? 'checkbox' : 'square-outline'}
                    size={24}
                    color={luggageAssistance ? '#aea36d' : '#7f8c8d'}
                  />
                  <Text style={[styles.luggageToggleText, luggageAssistance && styles.luggageToggleTextActive]}>
                    Yes, I need help with luggage
                  </Text>
                </TouchableOpacity>

                {luggageAssistance && (
                  <View style={styles.luggageNotesContainer}>
                    <Text style={styles.luggageNotesLabel}>Special Instructions (optional)</Text>
                    <TextInput
                      style={styles.luggageNotesInput}
                      value={luggageNotes}
                      onChangeText={setLuggageNotes}
                      placeholder="e.g., Heavy luggage, wheelchair needed..."
                      placeholderTextColor="#999"
                      multiline
                      numberOfLines={2}
                    />
                    <View style={styles.luggageInfoBadge}>
                      <Ionicons name="information-circle" size={16} color="#aea36d" />
                      <Text style={styles.luggageInfoText}>
                        Bellhop will arrive at your room within 5-10 minutes
                      </Text>
                    </View>
                  </View>
                )}
              </View>
            )}

            {/* Movement History */}
            {guest.movements && guest.movements.length > 0 && (
              <View style={styles.historyCard}>
                <Text style={styles.historyTitle}>Movement History</Text>
                {guest.movements
                  .slice()
                  .reverse()
                  .slice(0, 5)
                  .map((movement, index) => (
                    <View key={index} style={styles.movementItem}>
                      <View
                        style={[
                          styles.movementIcon,
                          movement.status === 'in'
                            ? styles.movementIconIn
                            : styles.movementIconOut,
                        ]}
                      >
                        <Ionicons
                          name={movement.status === 'in' ? 'arrow-down' : 'arrow-up'}
                          size={14}
                          color="#fff"
                        />
                      </View>
                      <View style={styles.movementDetails}>
                        <Text style={styles.movementType}>
                          {movement.type.replace(/_/g, ' ').replace(/\b\w/g, (l) => l.toUpperCase())}
                        </Text>
                        <Text style={styles.movementTime}>
                          {new Date(movement.timestamp).toLocaleString()}
                        </Text>
                      </View>
                      <View
                        style={[
                          styles.movementStatusBadge,
                          movement.status === 'in'
                            ? styles.movementStatusIn
                            : styles.movementStatusOut,
                        ]}
                      >
                        <Text style={styles.movementStatusText}>
                          {movement.status.toUpperCase()}
                        </Text>
                      </View>
                    </View>
                  ))}
                {guest.movements.length > 5 && (
                  <Text style={styles.historyMoreText}>
                    + {guest.movements.length - 5} more movements
                  </Text>
                )}
              </View>
            )}

            {/* Action Buttons */}
            <View style={styles.actions}>
              <TouchableOpacity
                style={[styles.button, styles.buttonPrimary]}
                onPress={handleCheckout}
                disabled={processing}
              >
                {processing ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <>
                    <Ionicons name="checkmark-done" size={20} color="#fff" />
                    <Text style={styles.buttonText}>Complete Checkout</Text>
                  </>
                )}
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.button, styles.buttonSecondary]}
                onPress={() => navigation.goBack()}
                disabled={processing}
              >
                <Text style={styles.buttonSecondaryText}>Cancel</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

        {/* Empty State */}
        {!guest && !searching && (
          <View style={styles.emptyState}>
            <Ionicons name="exit-outline" size={80} color="#ddd" />
            <Text style={styles.emptyStateTitle}>Ready to Checkout</Text>
            <Text style={styles.emptyStateText}>
              Enter license plate to checkout hotel guest
            </Text>
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#2c3e50',
    paddingTop: 50,
    paddingBottom: 15,
    paddingHorizontal: 15,
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
  },
  backButton: {
    padding: 5,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#fff',
  },
  placeholder: {
    width: 34,
  },
  content: {
    flex: 1,
    padding: 15,
  },
  scannerSection: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 20,
    marginBottom: 20,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
  },
  scannerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  scannerTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#2c3e50',
    marginLeft: 10,
  },
  scannerSubtitle: {
    fontSize: 14,
    color: '#7f8c8d',
    marginBottom: 20,
  },
  plateInputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  plateInput: {
    flex: 1,
    backgroundColor: '#f8f9fa',
    borderWidth: 2,
    borderColor: '#e74c3c',
    borderRadius: 10,
    padding: 15,
    fontSize: 20,
    fontWeight: '700',
    letterSpacing: 3,
    textAlign: 'center',
    color: '#2c3e50',
  },
  scanButton: {
    backgroundColor: '#e74c3c',
    width: 56,
    height: 56,
    borderRadius: 28,
    justifyContent: 'center',
    alignItems: 'center',
    elevation: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 3,
  },
  checkoutSection: {
    marginBottom: 20,
  },
  guestCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 20,
    marginBottom: 15,
    elevation: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 4,
  },
  guestCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 15,
  },
  guestName: {
    fontSize: 22,
    fontWeight: '700',
    color: '#2c3e50',
  },
  guestRoom: {
    fontSize: 14,
    color: '#7f8c8d',
    marginTop: 4,
  },
  statusBadge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
    backgroundColor: '#95a5a6',
  },
  statusBadgeIn: {
    backgroundColor: '#27ae60',
  },
  statusBadgeOut: {
    backgroundColor: '#e74c3c',
  },
  statusText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#fff',
  },
  vehicleInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  vehicleText: {
    fontSize: 15,
    color: '#2c3e50',
    marginLeft: 8,
  },
  licensePlateDisplay: {
    backgroundColor: '#faf9f7',
    borderWidth: 2,
    borderColor: '#aea36d',
    borderRadius: 8,
    padding: 12,
    marginBottom: 15,
    alignItems: 'center',
  },
  licensePlateText: {
    fontSize: 24,
    fontWeight: '700',
    letterSpacing: 4,
    color: '#2c3e50',
  },
  staySummary: {
    paddingTop: 15,
    borderTopWidth: 1,
    borderTopColor: '#ecf0f1',
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  summaryLabel: {
    fontSize: 14,
    color: '#7f8c8d',
  },
  summaryValue: {
    fontSize: 14,
    fontWeight: '600',
    color: '#2c3e50',
  },
  billingCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 20,
    marginBottom: 15,
    elevation: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 4,
  },
  billingTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#2c3e50',
    marginBottom: 15,
  },
  billingRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  billingLabel: {
    fontSize: 14,
    color: '#7f8c8d',
    flex: 1,
  },
  billingValue: {
    fontSize: 14,
    fontWeight: '600',
    color: '#2c3e50',
  },
  billingDivider: {
    height: 1,
    backgroundColor: '#ecf0f1',
    marginVertical: 15,
  },
  billingLabelTotal: {
    fontSize: 18,
    fontWeight: '700',
    color: '#2c3e50',
  },
  billingValueTotal: {
    fontSize: 22,
    fontWeight: '700',
    color: '#aea36d',
  },
  billingMethodBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#faf9f7',
    paddingHorizontal: 15,
    paddingVertical: 10,
    borderRadius: 8,
    marginTop: 15,
    borderWidth: 1,
    borderColor: '#aea36d',
  },
  billingMethodText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#2c3e50',
    marginLeft: 8,
  },
  historyCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 15,
    marginBottom: 15,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
  },
  historyTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#2c3e50',
    marginBottom: 15,
  },
  movementItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#ecf0f1',
  },
  movementIcon: {
    width: 24,
    height: 24,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 10,
  },
  movementIconIn: {
    backgroundColor: '#27ae60',
  },
  movementIconOut: {
    backgroundColor: '#e74c3c',
  },
  movementDetails: {
    flex: 1,
  },
  movementType: {
    fontSize: 13,
    fontWeight: '600',
    color: '#2c3e50',
  },
  movementTime: {
    fontSize: 10,
    color: '#7f8c8d',
    marginTop: 2,
  },
  movementStatusBadge: {
    paddingHorizontal: 6,
    paddingVertical: 3,
    borderRadius: 6,
  },
  movementStatusIn: {
    backgroundColor: '#d5f4e6',
  },
  movementStatusOut: {
    backgroundColor: '#fadbd8',
  },
  movementStatusText: {
    fontSize: 9,
    fontWeight: '700',
    color: '#2c3e50',
  },
  historyMoreText: {
    fontSize: 12,
    color: '#7f8c8d',
    textAlign: 'center',
    marginTop: 10,
  },
  actions: {
    marginTop: 10,
  },
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
    borderRadius: 10,
    marginBottom: 10,
  },
  buttonPrimary: {
    backgroundColor: '#aea36d',
    elevation: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 3,
  },
  buttonSecondary: {
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#ddd',
  },
  buttonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#fff',
    marginLeft: 8,
  },
  buttonSecondaryText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#2c3e50',
  },
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
  },
  emptyStateTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#7f8c8d',
    marginTop: 20,
  },
  emptyStateText: {
    fontSize: 14,
    color: '#95a5a6',
    marginTop: 8,
    textAlign: 'center',
    paddingHorizontal: 40,
  },
  luggageCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 20,
    marginBottom: 15,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    borderWidth: 1,
    borderColor: '#aea36d',
  },
  luggageHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10,
  },
  luggageTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#2c3e50',
    marginLeft: 10,
  },
  luggageDescription: {
    fontSize: 14,
    color: '#7f8c8d',
    marginBottom: 15,
    lineHeight: 20,
  },
  luggageToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    backgroundColor: '#f8f9fa',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#ddd',
  },
  luggageToggleActive: {
    backgroundColor: '#faf9f7',
    borderColor: '#aea36d',
  },
  luggageToggleText: {
    fontSize: 15,
    color: '#7f8c8d',
    marginLeft: 10,
    fontWeight: '500',
  },
  luggageToggleTextActive: {
    color: '#2c3e50',
    fontWeight: '600',
  },
  luggageNotesContainer: {
    marginTop: 15,
  },
  luggageNotesLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: '#2c3e50',
    marginBottom: 8,
  },
  luggageNotesInput: {
    backgroundColor: '#f8f9fa',
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 8,
    padding: 12,
    fontSize: 14,
    color: '#2c3e50',
    textAlignVertical: 'top',
    minHeight: 60,
  },
  luggageInfoBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#faf9f7',
    padding: 10,
    borderRadius: 6,
    marginTop: 10,
  },
  luggageInfoText: {
    fontSize: 12,
    color: '#7f8c8d',
    marginLeft: 6,
    flex: 1,
  },
});
