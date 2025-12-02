import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  Alert,
  ActivityIndicator,
  Share,
} from 'react-native';
import { Ionicons } from '../../utils/VectorIcons';
import { useNavigation, useRoute } from '@react-navigation/native';
import HotelInOutService from '../../src/services/HotelInOutService';

export default function HotelInvoiceScreen() {
  const navigation = useNavigation();
  const route = useRoute();
  const { reservationId, valetId, locationId } = route.params || {};

  const [reservation, setReservation] = useState(null);
  const [loading, setLoading] = useState(true);
  const [sharing, setSharing] = useState(false);

  useEffect(() => {
    loadReservation();
  }, [reservationId]);

  const loadReservation = async () => {
    if (!reservationId) {
      Alert.alert('Error', 'No reservation ID provided');
      navigation.goBack();
      return;
    }

    setLoading(true);

    try {
      const result = await HotelInOutService.getReservationById(reservationId);
      setReservation(result);
    } catch (error) {
      Alert.alert('Error', error.message || 'Failed to load reservation');
      navigation.goBack();
    } finally {
      setLoading(false);
    }
  };

  const handleShare = async () => {
    if (!reservation) return;

    const invoiceText = generateInvoiceText();

    setSharing(true);

    try {
      await Share.share({
        message: invoiceText,
        title: `Invoice - ${reservation.guest_name}`,
      });
    } catch (error) {
      Alert.alert('Error', 'Failed to share invoice');
    } finally {
      setSharing(false);
    }
  };

  const handleEmail = () => {
    Alert.alert(
      'Email Invoice',
      'Invoice email functionality will be integrated with your email service.',
      [{ text: 'OK' }]
    );
  };

  const handlePrint = () => {
    Alert.alert(
      'Print Invoice',
      'Invoice printing functionality will be available in the next update.',
      [{ text: 'OK' }]
    );
  };

  const generateInvoiceText = () => {
    if (!reservation) return '';

    return `
━━━━━━━━━━━━━━━━━━━━━━━━━━━━
OPEN DOOR VALET
Hotel In/Out Service Invoice
━━━━━━━━━━━━━━━━━━━━━━━━━━━━

INVOICE #: ${reservation.id.substring(0, 12)}
DATE: ${new Date(reservation.checked_out_at || reservation.created_at).toLocaleDateString()}

━━━━━━━━━━━━━━━━━━━━━━━━━━━━
GUEST INFORMATION
━━━━━━━━━━━━━━━━━━━━━━━━━━━━
Name: ${reservation.guest_name}
Room: ${reservation.room_number || 'N/A'}
Hotel: ${reservation.hotel_name}
Confirmation: ${reservation.hotel_confirmation || 'N/A'}

━━━━━━━━━━━━━━━━━━━━━━━━━━━━
VEHICLE INFORMATION
━━━━━━━━━━━━━━━━━━━━━━━━━━━━
License Plate: ${reservation.license_plate}
Vehicle: ${reservation.vehicle_color} ${reservation.vehicle_make} ${reservation.vehicle_model}

━━━━━━━━━━━━━━━━━━━━━━━━━━━━
STAY DETAILS
━━━━━━━━━━━━━━━━━━━━━━━━━━━━
Check-In: ${reservation.check_in_date}
Check-Out: ${reservation.check_out_date}
Number of Nights: ${reservation.number_of_nights}
Total Trips: ${getTripCount()}

━━━━━━━━━━━━━━━━━━━━━━━━━━━━
CHARGES
━━━━━━━━━━━━━━━━━━━━━━━━━━━━
Valet In/Out Service
${reservation.number_of_nights} nights × $${reservation.nightly_rate}/night
Subtotal: $${getSubtotal().toFixed(2)}

Tax (9%): $${getTaxAmount().toFixed(2)}

━━━━━━━━━━━━━━━━━━━━━━━━━━━━
TOTAL: $${reservation.amount_due.toFixed(2)}
━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Billing Method: ${getBillingMethodLabel(reservation.billing_method)}
Payment Status: ${reservation.payment_status.toUpperCase()}

${reservation.special_instructions ? `\nNotes: ${reservation.special_instructions}` : ''}

━━━━━━━━━━━━━━━━━━━━━━━━━━━━
Thank you for using Open Door Valet!
━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    `.trim();
  };

  const getSubtotal = () => {
    if (!reservation) return 0;
    return parseFloat((reservation.number_of_nights * reservation.nightly_rate).toFixed(2));
  };

  const getTaxAmount = () => {
    if (!reservation) return 0;
    const subtotal = getSubtotal();
    return parseFloat((subtotal * 0.09).toFixed(2));
  };

  const getTripCount = () => {
    if (!reservation || !reservation.movements) return 0;
    return reservation.movements.filter(
      (m) => m.type === 'guest_departure' || m.type === 'guest_return'
    ).length;
  };

  const getBillingMethodLabel = (method) => {
    const labels = {
      room_bill: 'Add to Room Bill',
      hotel_invoice: 'Hotel Invoice (Direct Bill)',
      direct_bill: 'Guest Pays Directly',
    };
    return labels[method] || method;
  };

  const getPaymentStatusColor = (status) => {
    const colors = {
      pending: '#f39c12',
      paid: '#27ae60',
      failed: '#e74c3c',
    };
    return colors[status] || '#95a5a6';
  };

  if (loading) {
    return (
      <View style={styles.container}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
            <Ionicons name="arrow-back" size={24} color="#fff" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Invoice</Text>
          <View style={styles.placeholder} />
        </View>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#aea36d" />
          <Text style={styles.loadingText}>Loading invoice...</Text>
        </View>
      </View>
    );
  }

  if (!reservation) {
    return (
      <View style={styles.container}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
            <Ionicons name="arrow-back" size={24} color="#fff" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Invoice</Text>
          <View style={styles.placeholder} />
        </View>
        <View style={styles.emptyState}>
          <Ionicons name="document-text-outline" size={80} color="#ddd" />
          <Text style={styles.emptyStateTitle}>Invoice Not Found</Text>
          <Text style={styles.emptyStateText}>Unable to load invoice details</Text>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
          <Ionicons name="arrow-back" size={24} color="#fff" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Invoice</Text>
        <TouchableOpacity onPress={handleShare} style={styles.shareButton} disabled={sharing}>
          {sharing ? (
            <ActivityIndicator color="#fff" size="small" />
          ) : (
            <Ionicons name="share-outline" size={24} color="#fff" />
          )}
        </TouchableOpacity>
      </View>

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {/* Company Header */}
        <View style={styles.invoiceHeader}>
          <View style={styles.companyLogo}>
            <Ionicons name="car-sport" size={40} color="#aea36d" />
          </View>
          <Text style={styles.companyName}>Open Door Valet</Text>
          <Text style={styles.companyTagline}>Hotel In/Out Service</Text>
        </View>

        {/* Invoice Info Bar */}
        <View style={styles.invoiceInfoBar}>
          <View style={styles.invoiceInfoItem}>
            <Text style={styles.invoiceInfoLabel}>Invoice #</Text>
            <Text style={styles.invoiceInfoValue}>
              {reservation.id.substring(0, 12)}
            </Text>
          </View>
          <View style={styles.invoiceInfoItem}>
            <Text style={styles.invoiceInfoLabel}>Date</Text>
            <Text style={styles.invoiceInfoValue}>
              {new Date(reservation.checked_out_at || reservation.created_at).toLocaleDateString()}
            </Text>
          </View>
          <View
            style={[
              styles.statusBadge,
              { backgroundColor: getPaymentStatusColor(reservation.payment_status) },
            ]}
          >
            <Text style={styles.statusText}>
              {reservation.payment_status.toUpperCase()}
            </Text>
          </View>
        </View>

        {/* Guest Information */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Guest Information</Text>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Name</Text>
            <Text style={styles.infoValue}>{reservation.guest_name}</Text>
          </View>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Room</Text>
            <Text style={styles.infoValue}>{reservation.room_number || 'N/A'}</Text>
          </View>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Hotel</Text>
            <Text style={styles.infoValue}>{reservation.hotel_name}</Text>
          </View>
          {reservation.hotel_confirmation && (
            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>Confirmation</Text>
              <Text style={styles.infoValue}>{reservation.hotel_confirmation}</Text>
            </View>
          )}
        </View>

        {/* Vehicle Information */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Vehicle Information</Text>
          <View style={styles.vehicleCard}>
            <View style={styles.licensePlateDisplay}>
              <Text style={styles.licensePlateText}>{reservation.license_plate}</Text>
            </View>
            <Text style={styles.vehicleDescription}>
              {reservation.vehicle_color} {reservation.vehicle_make} {reservation.vehicle_model}
            </Text>
          </View>
        </View>

        {/* Stay Details */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Stay Details</Text>
          <View style={styles.stayGrid}>
            <View style={styles.stayItem}>
              <Ionicons name="log-in" size={20} color="#aea36d" />
              <Text style={styles.stayItemLabel}>Check-In</Text>
              <Text style={styles.stayItemValue}>{reservation.check_in_date}</Text>
            </View>
            <View style={styles.stayItem}>
              <Ionicons name="log-out" size={20} color="#aea36d" />
              <Text style={styles.stayItemLabel}>Check-Out</Text>
              <Text style={styles.stayItemValue}>{reservation.check_out_date}</Text>
            </View>
            <View style={styles.stayItem}>
              <Ionicons name="moon" size={20} color="#aea36d" />
              <Text style={styles.stayItemLabel}>Nights</Text>
              <Text style={styles.stayItemValue}>{reservation.number_of_nights}</Text>
            </View>
            <View style={styles.stayItem}>
              <Ionicons name="swap-horizontal" size={20} color="#aea36d" />
              <Text style={styles.stayItemLabel}>Trips</Text>
              <Text style={styles.stayItemValue}>{getTripCount()}</Text>
            </View>
          </View>
        </View>

        {/* Charges */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Charges</Text>

          <View style={styles.lineItem}>
            <View style={styles.lineItemDescription}>
              <Text style={styles.lineItemTitle}>Valet In/Out Service</Text>
              <Text style={styles.lineItemDetails}>
                {reservation.number_of_nights} nights × ${reservation.nightly_rate}/night
              </Text>
            </View>
            <Text style={styles.lineItemAmount}>${getSubtotal().toFixed(2)}</Text>
          </View>

          <View style={styles.lineItem}>
            <View style={styles.lineItemDescription}>
              <Text style={styles.lineItemTitle}>Tax (9%)</Text>
            </View>
            <Text style={styles.lineItemAmount}>${getTaxAmount().toFixed(2)}</Text>
          </View>

          <View style={styles.totalRow}>
            <Text style={styles.totalLabel}>TOTAL</Text>
            <Text style={styles.totalAmount}>${reservation.amount_due.toFixed(2)}</Text>
          </View>
        </View>

        {/* Billing Method */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Billing Method</Text>
          <View style={styles.billingMethodCard}>
            <Ionicons name="card" size={24} color="#aea36d" />
            <Text style={styles.billingMethodText}>
              {getBillingMethodLabel(reservation.billing_method)}
            </Text>
          </View>
        </View>

        {/* Special Instructions */}
        {reservation.special_instructions && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Notes</Text>
            <Text style={styles.specialInstructions}>
              {reservation.special_instructions}
            </Text>
          </View>
        )}

        {/* Action Buttons */}
        <View style={styles.actions}>
          <TouchableOpacity style={[styles.button, styles.buttonPrimary]} onPress={handleEmail}>
            <Ionicons name="mail" size={20} color="#fff" />
            <Text style={styles.buttonText}>Email Invoice</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.button, styles.buttonSecondary]}
            onPress={handlePrint}
          >
            <Ionicons name="print" size={20} color="#2c3e50" />
            <Text style={styles.buttonSecondaryText}>Print Invoice</Text>
          </TouchableOpacity>
        </View>

        {/* Footer */}
        <View style={styles.footer}>
          <Text style={styles.footerText}>Thank you for using Open Door Valet!</Text>
          <Text style={styles.footerSubtext}>Questions? Contact your hotel concierge.</Text>
        </View>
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
  shareButton: {
    padding: 5,
  },
  placeholder: {
    width: 34,
  },
  content: {
    flex: 1,
    padding: 15,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    fontSize: 16,
    color: '#7f8c8d',
    marginTop: 15,
  },
  emptyState: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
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
  },
  invoiceHeader: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 30,
    alignItems: 'center',
    marginBottom: 15,
    elevation: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 4,
  },
  companyLogo: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: '#faf9f7',
    borderWidth: 3,
    borderColor: '#aea36d',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 15,
  },
  companyName: {
    fontSize: 24,
    fontWeight: '700',
    color: '#2c3e50',
    marginBottom: 5,
  },
  companyTagline: {
    fontSize: 14,
    color: '#7f8c8d',
  },
  invoiceInfoBar: {
    flexDirection: 'row',
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 15,
    marginBottom: 15,
    justifyContent: 'space-between',
    alignItems: 'center',
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
  },
  invoiceInfoItem: {
    alignItems: 'center',
  },
  invoiceInfoLabel: {
    fontSize: 11,
    color: '#7f8c8d',
    marginBottom: 4,
  },
  invoiceInfoValue: {
    fontSize: 13,
    fontWeight: '600',
    color: '#2c3e50',
  },
  statusBadge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
  },
  statusText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#fff',
  },
  section: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 20,
    marginBottom: 15,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#2c3e50',
    marginBottom: 15,
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 10,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#ecf0f1',
  },
  infoLabel: {
    fontSize: 14,
    color: '#7f8c8d',
  },
  infoValue: {
    fontSize: 14,
    fontWeight: '600',
    color: '#2c3e50',
  },
  vehicleCard: {
    alignItems: 'center',
  },
  licensePlateDisplay: {
    backgroundColor: '#faf9f7',
    borderWidth: 2,
    borderColor: '#aea36d',
    borderRadius: 8,
    paddingHorizontal: 20,
    paddingVertical: 12,
    marginBottom: 12,
  },
  licensePlateText: {
    fontSize: 22,
    fontWeight: '700',
    letterSpacing: 4,
    color: '#2c3e50',
  },
  vehicleDescription: {
    fontSize: 15,
    color: '#2c3e50',
  },
  stayGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  stayItem: {
    width: '48%',
    alignItems: 'center',
    backgroundColor: '#faf9f7',
    borderRadius: 10,
    padding: 15,
    marginBottom: 10,
  },
  stayItemLabel: {
    fontSize: 11,
    color: '#7f8c8d',
    marginTop: 6,
  },
  stayItemValue: {
    fontSize: 15,
    fontWeight: '700',
    color: '#2c3e50',
    marginTop: 4,
  },
  lineItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 15,
    paddingBottom: 15,
    borderBottomWidth: 1,
    borderBottomColor: '#ecf0f1',
  },
  lineItemDescription: {
    flex: 1,
  },
  lineItemTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#2c3e50',
    marginBottom: 4,
  },
  lineItemDetails: {
    fontSize: 12,
    color: '#7f8c8d',
  },
  lineItemAmount: {
    fontSize: 16,
    fontWeight: '600',
    color: '#2c3e50',
  },
  totalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#faf9f7',
    padding: 15,
    borderRadius: 8,
    marginTop: 10,
    borderWidth: 2,
    borderColor: '#aea36d',
  },
  totalLabel: {
    fontSize: 18,
    fontWeight: '700',
    color: '#2c3e50',
  },
  totalAmount: {
    fontSize: 24,
    fontWeight: '700',
    color: '#aea36d',
  },
  billingMethodCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#faf9f7',
    padding: 15,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#aea36d',
  },
  billingMethodText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#2c3e50',
    marginLeft: 12,
  },
  specialInstructions: {
    fontSize: 14,
    color: '#2c3e50',
    lineHeight: 20,
  },
  actions: {
    marginTop: 10,
    marginBottom: 20,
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
    marginLeft: 8,
  },
  footer: {
    alignItems: 'center',
    paddingVertical: 30,
  },
  footerText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#2c3e50',
    marginBottom: 5,
  },
  footerSubtext: {
    fontSize: 13,
    color: '#7f8c8d',
  },
});
