import React, {useState, useEffect} from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  Image,
  Alert,
} from 'react-native';
import {Ionicons} from '../../utils/VectorIcons';
import {COLORS} from '../../constants/colors';
import {supabase} from '../../utils/supabase';
import logger from '../../utils/logger/LoggerService.js';

/**
 * HotelInOutModal - Shows guests who currently have their cars (temporarily delivered)
 * Allows valets to quickly find and return guests to parked status
 */
const HotelInOutModal = ({visible, onClose, locationId, onTicketReturn}) => {
  const [loading, setLoading] = useState(true);
  const [outTickets, setOutTickets] = useState([]);

  useEffect(() => {
    if (visible && locationId) {
      loadOutTickets();
    }
  }, [visible, locationId]);

  const loadOutTickets = async () => {
    setLoading(true);
    try {
      // Use the helper function from migration to get tickets currently "out"
      const {data, error} = await supabase.rpc('get_out_tickets', {
        p_location_id: locationId,
      });

      if (error) throw error;

      setOutTickets(data || []);
    } catch (error) {
      logger.error('[HotelInOut] Error loading out tickets:', error);
      Alert.alert('Error', 'Failed to load out tickets');
    } finally {
      setLoading(false);
    }
  };

  const handleTicketSelect = (ticket) => {
    Alert.alert(
      '🚗 Guest Returned',
      `${ticket.customer_name || 'Guest'} returned with ${ticket.vehicle_make} ${ticket.vehicle_model}?\n\nLicense: ${ticket.license_plate}`,
      [
        {
          text: 'Cancel',
          style: 'cancel',
        },
        {
          text: 'Mark Returned',
          onPress: async () => {
            try {
              // Update ticket status back to 'parked' and increment in_out_count
              const {error: updateError} = await supabase
                .from('tickets')
                .update({
                  status: 'parked',
                  delivery_type: null, // Clear delivery type until next delivery
                  in_out_count: (ticket.in_out_count || 0) + 1,
                  parked_at: new Date().toISOString(),
                })
                .eq('id', ticket.id);

              if (updateError) throw updateError;

              // Add transaction to history
              await supabase.rpc('add_ticket_transaction', {
                p_ticket_id: ticket.id,
                p_action: 'returned_in',
                p_valet_id: ticket.delivered_by, // Use same valet for now
                p_notes: `Guest returned (in/out cycle #${(ticket.in_out_count || 0) + 1})`,
              });

              Alert.alert('✅ Success', 'Guest marked as returned. Vehicle back in parking.');

              // Refresh the list
              await loadOutTickets();

              // Callback to parent to refresh main ticket list
              if (onTicketReturn) {
                onTicketReturn(ticket);
              }
            } catch (error) {
              logger.error('[HotelInOut] Error marking ticket returned:', error);
              Alert.alert('Error', 'Failed to mark ticket as returned');
            }
          },
        },
      ]
    );
  };

  const getTimeOut = (deliveredAt) => {
    if (!deliveredAt) return '—';

    const delivered = new Date(deliveredAt);
    const now = new Date();
    const diffMs = now - delivered;
    const diffMins = Math.floor(diffMs / 60000);

    if (diffMins < 1) return '< 1m';
    if (diffMins < 60) return `${diffMins}m`;

    const hours = Math.floor(diffMins / 60);
    const mins = diffMins % 60;
    return mins > 0 ? `${hours}h ${mins}m` : `${hours}h`;
  };

  const formatBilling = (ticket) => {
    if (!ticket.created_at) return '$0.00';

    // Calculate nights based on check-in time
    const checkIn = new Date(ticket.created_at);
    const now = new Date();
    const diffMs = now - checkIn;
    const nights = Math.ceil(diffMs / (1000 * 60 * 60 * 24)); // Round up to full day
    const rate = 30; // $30 per night (can be made configurable later)
    const total = nights * rate;

    return `$${total.toFixed(2)} (${nights} ${nights === 1 ? 'night' : 'nights'})`;
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      onRequestClose={onClose}
      presentationStyle="pageSheet">
      <View style={styles.container}>
        {/* Header */}
        <View style={styles.header}>
          <View style={styles.headerLeft}>
            <Ionicons name="car-sport" size={24} color={COLORS.vegasGold} />
            <Text style={styles.headerTitle}>In/Out - Guests w/ Cars</Text>
          </View>
          <TouchableOpacity onPress={onClose} style={styles.closeButton}>
            <Ionicons name="close-circle" size={32} color={COLORS.text} />
          </TouchableOpacity>
        </View>

        <View style={styles.subheader}>
          <Text style={styles.subheaderText}>
            {outTickets.length} {outTickets.length === 1 ? 'guest' : 'guests'} currently out
          </Text>
          <TouchableOpacity onPress={loadOutTickets} style={styles.refreshButton}>
            <Ionicons name="refresh" size={20} color={COLORS.vegasGold} />
          </TouchableOpacity>
        </View>

        {loading ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color={COLORS.vegasGold} />
            <Text style={styles.loadingText}>Loading out tickets...</Text>
          </View>
        ) : outTickets.length === 0 ? (
          <View style={styles.emptyContainer}>
            <Ionicons name="checkmark-circle" size={64} color="#4ade80" />
            <Text style={styles.emptyTitle}>All Vehicles In</Text>
            <Text style={styles.emptyText}>
              No guests currently have their cars out
            </Text>
          </View>
        ) : (
          <ScrollView style={styles.scrollView} showsVerticalScrollIndicator={false}>
            {outTickets.map((ticket) => (
              <TouchableOpacity
                key={ticket.id}
                style={styles.ticketCard}
                onPress={() => handleTicketSelect(ticket)}
                activeOpacity={0.7}>
                {/* Photo */}
                {ticket.photo_url ? (
                  <Image source={{uri: ticket.photo_url}} style={styles.vehiclePhoto} />
                ) : (
                  <View style={styles.photoPlaceholder}>
                    <Ionicons name="car" size={32} color={COLORS.textSecondary} />
                  </View>
                )}

                {/* Ticket Info */}
                <View style={styles.ticketInfo}>
                  {/* Customer Name */}
                  <Text style={styles.customerName}>
                    {ticket.customer_name || 'Guest'}
                  </Text>

                  {/* Vehicle Info */}
                  <Text style={styles.vehicleInfo}>
                    {ticket.vehicle_color} {ticket.vehicle_make} {ticket.vehicle_model}
                  </Text>

                  {/* License Plate */}
                  <View style={styles.licensePlate}>
                    <Text style={styles.licensePlateText}>{ticket.license_plate}</Text>
                  </View>

                  {/* Bottom Row: Time Out + In/Out Count */}
                  <View style={styles.bottomRow}>
                    <View style={styles.infoItem}>
                      <Ionicons name="time" size={14} color={COLORS.textSecondary} />
                      <Text style={styles.infoText}>Out {getTimeOut(ticket.delivered_at)}</Text>
                    </View>

                    {ticket.in_out_count > 0 && (
                      <View style={styles.infoItem}>
                        <Ionicons name="repeat" size={14} color={COLORS.vegasGold} />
                        <Text style={styles.infoText}>{ticket.in_out_count}x in/out</Text>
                      </View>
                    )}

                    {/* Billing Preview */}
                    <View style={styles.billingBadge}>
                      <Ionicons name="cash" size={14} color="#4ade80" />
                      <Text style={styles.billingText}>{formatBilling(ticket)}</Text>
                    </View>
                  </View>
                </View>

                {/* Return Arrow */}
                <View style={styles.returnIcon}>
                  <Ionicons name="arrow-back-circle" size={32} color={COLORS.vegasGold} />
                </View>
              </TouchableOpacity>
            ))}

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
    paddingHorizontal: 16,
    paddingTop: 60,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: COLORS.text,
  },
  closeButton: {
    padding: 4,
  },
  subheader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: 'rgba(174, 163, 109, 0.1)',
  },
  subheaderText: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.text,
  },
  refreshButton: {
    padding: 8,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 16,
  },
  loadingText: {
    fontSize: 16,
    color: COLORS.textSecondary,
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 16,
    paddingHorizontal: 32,
  },
  emptyTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: COLORS.text,
  },
  emptyText: {
    fontSize: 16,
    color: COLORS.textSecondary,
    textAlign: 'center',
  },
  scrollView: {
    flex: 1,
  },
  ticketCard: {
    flexDirection: 'row',
    padding: 12,
    marginHorizontal: 16,
    marginTop: 12,
    backgroundColor: COLORS.card,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 12,
    shadowColor: '#000',
    shadowOffset: {width: 0, height: 2},
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  vehiclePhoto: {
    width: 80,
    height: 80,
    borderRadius: 8,
  },
  photoPlaceholder: {
    width: 80,
    height: 80,
    borderRadius: 8,
    backgroundColor: COLORS.muted,
    justifyContent: 'center',
    alignItems: 'center',
  },
  ticketInfo: {
    flex: 1,
    gap: 4,
  },
  customerName: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.text,
  },
  vehicleInfo: {
    fontSize: 14,
    color: COLORS.text,
  },
  licensePlate: {
    alignSelf: 'flex-start',
    backgroundColor: COLORS.vegasGold,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 4,
    marginTop: 4,
  },
  licensePlateText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.background,
  },
  bottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginTop: 8,
    flexWrap: 'wrap',
  },
  infoItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  infoText: {
    fontSize: 12,
    color: COLORS.textSecondary,
  },
  billingBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(74, 222, 128, 0.1)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 4,
  },
  billingText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#4ade80',
  },
  returnIcon: {
    justifyContent: 'center',
    alignItems: 'center',
  },
});

export default HotelInOutModal;
