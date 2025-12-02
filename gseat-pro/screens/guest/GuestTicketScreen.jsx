// 📂 Save this file into: /valet-pro/screens/guest/GuestTicketScreen.jsx

import React, {useState, useEffect} from 'react';
import {
  View,
  Text,
  StyleSheet,
  Image,
  TouchableOpacity,
  ActivityIndicator,
  ScrollView,
  SafeAreaView,
  Linking,
  Alert,
  Platform,
  Vibration,
} from 'react-native';
import {COLORS} from '../../constants/colors';
import {Ionicons} from '../../utils/VectorIcons';
import {supabase} from '../../utils/supabase.js';
import * as FirebaseService from '../../services/FirebaseService';
import GuestMessagingComponent from '../../components/guest/GuestMessagingComponent';
import VehicleColorStrip from '../../components/common/VehicleColorStrip';
import VehicleLogo from '../../components/common/VehicleLogo';
import logger from '../../utils/logger/LoggerService.js';
import SoundService from '../../services/SoundService';

/**
 * GuestTicketScreen
 * Digital ticket experience for guests
 * @param {Object} props
 * @param {Object} props.route - Route object with ticketId parameter
 * @param {Object} props.navigation - Navigation object
 */
const GuestTicketScreen = ({route, navigation}) => {
  const {ticketId} = route.params || {};
  const [ticket, setTicket] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [refreshing, setRefreshing] = useState(false);

  // Load ticket data
  useEffect(() => {
    fetchTicket();
  }, [ticketId]);

  // Real-time subscription for ticket updates
  useEffect(() => {
    if (!ticketId) return;

    logger.info('🔔 Setting up real-time subscription for ticket:', ticketId);

    // Subscribe to changes on this specific ticket
    const ticketChannel = supabase
      .channel(`ticket-${ticketId}`)
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'tickets',
          filter: `id=eq.${ticketId}`,
        },
        (payload) => {
          logger.info('🔔 Ticket update received:', payload.new);

          const oldStatus = payload.old?.status;
          const newStatus = payload.new?.status;

          // Alert customer when valet starts pulling vehicle
          if (oldStatus === 'requested' && newStatus === 'pull') {
            Vibration.vibrate([0, 300, 100, 300]);
            Alert.alert(
              '🚗 Valet is Retrieving Your Vehicle',
              'Your valet is on the way to get your vehicle. It will be ready shortly!',
              [{text: 'Got it!'}]
            );
          }

          // Alert customer when vehicle is ready
          if (newStatus === 'ready') {
            Vibration.vibrate([0, 400, 200, 400, 200, 400]);
            Alert.alert(
              '✅ Your Vehicle is Ready!',
              'Your vehicle is now ready at the valet stand. Please proceed to pick it up!',
              [{text: 'On my way!'}]
            );
          }

          // Auto-refresh ticket data when changes detected
          fetchTicket();
        }
      )
      .subscribe();

    // Cleanup subscription on unmount
    return () => {
      logger.info('🔕 Cleaning up ticket subscription');
      supabase.removeChannel(ticketChannel);
    };
  }, [ticketId]);

  // Fetch ticket data from Firebase
  const fetchTicket = async () => {
    try {
      setLoading(true);
      setError(null);

      if (!ticketId) {
        setError('No ticket ID provided');
        setLoading(false);
        return;
      }

      // Get ticket data
      const ticketData = await FirebaseService.getTicketById(ticketId);

      if (!ticketData) {
        setError('Ticket not found');
        setLoading(false);
        return;
      }

      setTicket(ticketData);
    } catch (err) {
      logger.error('Error fetching ticket:', err);
      setError('Failed to load ticket information');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  // Handle refresh
  const handleRefresh = () => {
    setRefreshing(true);
    fetchTicket();
  };

  // Handle confirm receipt button
  const handleConfirmReceipt = async () => {
    try {
      // Update ticket to mark that customer confirmed they received the digital ticket
      const { error } = await supabase
        .from('tickets')
        .update({
          customer_confirmed_receipt: true,
          customer_confirmed_receipt_at: new Date().toISOString(),
        })
        .eq('id', ticketId);

      if (error) throw error;

      // Play power-up sound for confirmation (gamification)
      SoundService.playBadgeEarned();
      logger.info('✅ Customer confirmed receipt of digital ticket');

      // Show success message
      Alert.alert(
        'Receipt Confirmed',
        'Thank you! Your digital ticket has been confirmed. You can request your vehicle anytime.',
        [{text: 'OK'}],
      );

      // Refresh ticket data
      fetchTicket();
    } catch (err) {
      logger.error('Error confirming receipt:', err);
      Alert.alert('Error', 'Failed to confirm receipt. Please try again.');
    }
  };

  // Handle request vehicle button
  const handleRequestVehicle = async () => {
    try {
      if (ticket.status !== 'parked') {
        Alert.alert('Error', 'Vehicle can only be requested when parked');
        return;
      }

      // Update ticket status to requested in Supabase
      const { error } = await supabase
        .from('tickets')
        .update({
          status: 'requested',
          requested_at: new Date().toISOString(),
        })
        .eq('id', ticketId);

      if (error) throw error;

      // 🚗 Play honk honk sound to alert valet team
      SoundService.playHonkHonk();
      logger.info('🚗 HONK HONK! Vehicle requested');

      // Show success message
      Alert.alert(
        'Vehicle Requested',
        'Your vehicle has been requested. The valet team has been notified and will prepare your vehicle.',
        [{text: 'OK'}],
      );

      // Refresh ticket data
      fetchTicket();
    } catch (err) {
      logger.error('Error requesting vehicle:', err);
      Alert.alert('Error', 'Failed to request vehicle. Please try again.');
    }
  };

  // Handle I'm Returning button
  const handleImReturning = async () => {
    try {
      if (!['created', 'parked', 'requested'].includes(ticket.status)) {
        Alert.alert('Error', 'Vehicle cannot be requested at this time');
        return;
      }

      // Update ticket status to requested
      await FirebaseService.markGuestReturning(ticketId);

      // Show success message
      Alert.alert(
        'Thank You',
);
'The valet team has been notified that you are returning. Your vehicle will be ready shortly.',
        [{text: 'OK'}],
      );

      // Refresh ticket data
      fetchTicket();
    } catch (err) {
      logger.error('Error marking as returning:', err);
      Alert.alert('Error', 'Failed to notify valet team. Please try again.');
    }
  };

  // Handle leave tip button
  const handleLeaveTip = () => {
    // Navigate to tip screen
    navigation.navigate('TipScreen', {ticketId});
  };

  // Handle "I got my car" button
  const handleGotMyCar = async () => {
    try {
      // Update ticket status to delivered
      const { error } = await supabase
        .from('tickets')
        .update({
          status: 'delivered',
          delivered_at: new Date().toISOString(),
          customer_confirmed_delivery: true,
        })
        .eq('id', ticketId);

      if (error) throw error;

      // Show success message
      Alert.alert(
        'Thank You!',
        'Your vehicle delivery has been confirmed. We hope you enjoyed our service!',
        [
          {
            text: 'Leave Tip',
            onPress: () => navigation.navigate('TipScreen', {ticketId})
          },
          {
            text: 'Done',
            style: 'default'
          }
        ]
      );

      // Refresh ticket data
      fetchTicket();
    } catch (err) {
      logger.error('Error confirming delivery:', err);
      Alert.alert('Error', 'Failed to confirm delivery. Please try again.');
    }
  };

  // Get status color
  const getStatusColor = status => {
    const statusColors = {
      created: COLORS.vegasGold,
      parked: '#27AE60',
      requested: '#E74C3C',
      ready: '#F39C12',
      delivered: '#2ECC71',
    };
    return statusColors[status?.toLowerCase()] || COLORS.textSecondary;
  };

  // Get status text
  const getStatusText = status => {
    const statusText = {
      created: 'Check-In',
      parked: 'Parked',
      requested: 'Requested',
      ready: 'Ready',
      delivered: 'Delivered',
    };
    return statusText[status?.toLowerCase()] || 'Unknown';
  };

  // Check if the vehicle is OUT (delivered)
  const isVehicleOut = () => {
    return ticket?.status?.toLowerCase() === 'delivered';
  };

  // Render loading state
  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={COLORS.vegasGold} />
          <Text style={styles.loadingText}>Loading ticket information...</Text>
        </View>
      </SafeAreaView>
    );
  }

  // Render error state
  if (error) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.errorContainer}>
          <Ionicons
            name="alert-circle-outline"
            size={60}
            color={COLORS.vegasGold}
          />
          <Text style={styles.errorText}>{error}</Text>
          <TouchableOpacity
            style={styles.refreshButton}
            onPress={handleRefresh}>
            <Text style={styles.refreshButtonText}>Retry</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.contentContainer}>
        {/* Header */}
        <View style={styles.header}>
          <Image
            source={require('../../assets/images/logo.png')}
            style={styles.logo}
            resizeMode="contain"
          />
          <Text style={styles.title}>Digital Ticket</Text>
        </View>

        {/* Trust Banner */}
        <View style={styles.trustBanner}>
          <Ionicons
            name="shield-checkmark-outline"
            size={20}
            color={COLORS.vegasGold}
          />
          <Text style={styles.trustText}>
            Your valet service is fully protected by Open Door Valet.
          </Text>
        </View>

        {/* Ticket Card */}
        <View
          style={[
            styles.ticketCard,
            {borderLeftColor: getStatusColor(ticket.status)},
          ]}>
          {/* Ticket Header */}
          <View style={styles.ticketHeader}>
            <Text style={styles.ticketNumber}>
              Ticket #{typeof ticket.ticket_number === 'number' ? ticket.ticket_number : (ticket.ticket_number || ticket.id?.slice(-6))}
            </Text>
            <View
              style={[
                styles.statusBadge,
                {backgroundColor: getStatusColor(ticket.status)},
              ]}>
              <Text style={styles.statusText}>
                {getStatusText(ticket.status)}
              </Text>
            </View>
          </View>

          {/* Vehicle Image - Priority: vehicle photo → parking photo → client logo → ODV logo */}
          {ticket.photo_url || ticket.parking_photo || ticket.client_logo || ticket.clientLogo ? (
            <Image
              source={{uri: ticket.photo_url || ticket.parking_photo || ticket.client_logo || ticket.clientLogo}}
              style={styles.vehicleImage}
              resizeMode="cover"
            />
          ) : (
            <View style={styles.noImageContainer}>
              <Image
                source={require('../../assets/images/logo.png')}
                style={styles.placeholderLogo}
                resizeMode="contain"
              />
              <Text style={styles.noImageText}>Your vehicle is with us</Text>
            </View>
          )}

          {/* Vehicle Details */}
          <View style={styles.detailsContainer}>
            <View style={styles.detailRow}>
              <Ionicons name="car-outline" size={16} color={COLORS.vegasGold} />
              <Text style={styles.detailLabel}>Vehicle:</Text>
              <Text style={styles.detailText}>
                {ticket.vehicleMake} {ticket.vehicleModel}
              </Text>
              <View style={styles.vehicleIndicators}>
                {ticket.vehicleMake && (
                  <VehicleLogo
                    makeName={ticket.vehicleMake}
                    size={16}
                    style={styles.vehicleLogo}
                  />
                )}
                {ticket.vehicleColor && (
                  <VehicleColorStrip
                    color={ticket.vehicleColor}
                    size="small"
                    style={styles.colorStrip}
                  />
                )}
              </View>
            </View>

            <View style={styles.detailRow}>
              <Ionicons
                name="pricetag-outline"
                size={16}
                color={COLORS.vegasGold}
              />
              <Text style={styles.detailLabel}>License:</Text>
              <Text style={styles.detailText}>{ticket.licensePlate}</Text>
            </View>

            {ticket.parkingLocation && (
              <View style={styles.detailRow}>
                <Ionicons
                  name="location-outline"
                  size={16}
                  color={COLORS.vegasGold}
                />
                <Text style={styles.detailLabel}>Location:</Text>
                <Text style={styles.detailText}>{ticket.parkingLocation}</Text>
              </View>
            )}

            {ticket.valetName && (
              <View style={styles.detailRow}>
                <Ionicons
                  name="person-outline"
                  size={16}
                  color={COLORS.vegasGold}
                />
                <Text style={styles.detailLabel}>Valet:</Text>
                <Text style={styles.detailText}>{ticket.valetName}</Text>
              </View>
            )}
          </View>

          {/* Action Buttons */}
          <View style={styles.actionContainer}>
            {/* Confirm Receipt Button - Show when customer hasn't confirmed yet */}
            {!ticket.customer_confirmed_receipt && ['created', 'parked'].includes(ticket.status) && (
              <TouchableOpacity
                style={styles.confirmReceiptButton}
                onPress={handleConfirmReceipt}>
                <Ionicons name="checkmark-circle" size={20} color={COLORS.darkBg} />
                <Text style={styles.confirmReceiptButtonText}>Confirm I Received Ticket</Text>
              </TouchableOpacity>
            )}

            {ticket.status === 'parked' && (
              <TouchableOpacity
                style={styles.requestButton}
                onPress={handleRequestVehicle}>
                <Ionicons name="car" size={20} color={COLORS.darkBg} />
                <Text style={styles.requestButtonText}>Request Vehicle</Text>
              </TouchableOpacity>
            )}

            {isVehicleOut() && (
              <TouchableOpacity
                style={styles.returningButton}
                onPress={handleImReturning}>
                <Ionicons name="walk" size={20} color={COLORS.darkBg} />
                <Text style={styles.returningButtonText}>I'm Returning</Text>
              </TouchableOpacity>
            )}

            {ticket.status === 'ready' && (
              <TouchableOpacity
                style={styles.gotCarButton}
                onPress={handleGotMyCar}>
                <Ionicons name="checkmark-circle" size={20} color={COLORS.darkBg} />
                <Text style={styles.gotCarButtonText}>I Got My Car</Text>
              </TouchableOpacity>
            )}

            {ticket.status === 'delivered' && !ticket.tipAmount && (
              <View>
                <View style={styles.tipTrustBanner}>
                  <Ionicons
                    name="heart-outline"
                    size={18}
                    color={COLORS.vegasGold}
                  />
                  <Text style={styles.tipTrustText}>
                    100% of your tip goes directly to your valet.
                  </Text>
                </View>
                <TouchableOpacity
                  style={styles.tipButton}
                  onPress={handleLeaveTip}>
                  <Ionicons
                    name="cash-outline"
                    size={20}
                    color={COLORS.darkBg}
                  />
                  <Text style={styles.tipButtonText}>Leave a Tip</Text>
                </TouchableOpacity>
              </View>
            )}

            {ticket.status === 'delivered' && ticket.tipAmount && (
              <View style={styles.tipInfoContainer}>
                <Ionicons
                  name="checkmark-circle"
                  size={20}
                  color={COLORS.vegasGold}
                />
                <Text style={styles.tipInfoText}>
                  Tip of ${ticket.tipAmount.toFixed(2)} received. Thank you!
                </Text>
              </View>
            )}
          </View>
        </View>

        {/* Messaging Component */}
        <GuestMessagingComponent
          ticketId={ticket.id}
          guestPhone={ticket.guestPhone}
          valetId={ticket.valetId}
          locationName={ticket.location_name || ticket.locationName || 'the valet team'}
        />

        {/* Status Timeline */}
        <View style={styles.timelineContainer}>
          <Text style={styles.timelineTitle}>Status Timeline</Text>

          <View style={styles.timeline}>
            {/* Created */}
            <View style={styles.timelineItem}>
              <View
                style={[
                  styles.timelineDot,
                  {
                    backgroundColor: ticket.createdAt
                      ? COLORS.vegasGold
                      : COLORS.textSecondary,
                  },
                ]}
              />
              <View style={styles.timelineContent}>
                <Text style={styles.timelineLabel}>Check-In</Text>
                {ticket.createdAt && (
                  <Text style={styles.timelineTime}>
                    {new Date(ticket.createdAt.toDate()).toLocaleTimeString(
                      [],
                      {
                        hour: '2-digit',
                        minute: '2-digit',
                      },
                    )}
                  </Text>
                )}
              </View>
            </View>

            {/* Parked */}
            <View style={[styles.timelineItem, styles.timelineConnector]}>
              <View
                style={[
                  styles.timelineDot,
                  {
                    backgroundColor: ticket.parkedAt
                      ? COLORS.vegasGold
                      : COLORS.textSecondary,
                  },
                ]}
              />
              <View style={styles.timelineContent}>
                <Text style={styles.timelineLabel}>Parked</Text>
                {ticket.parkedAt && (
                  <Text style={styles.timelineTime}>
                    {new Date(ticket.parkedAt.toDate()).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </Text>
                )}
              </View>
            </View>

            {/* Requested */}
            <View style={[styles.timelineItem, styles.timelineConnector]}>
              <View
                style={[
                  styles.timelineDot,
                  {
                    backgroundColor: ticket.requestedAt
                      ? COLORS.vegasGold
                      : COLORS.textSecondary,
                  },
                ]}
              />
              <View style={styles.timelineContent}>
                <Text style={styles.timelineLabel}>Requested</Text>
                {ticket.requestedAt && (
                  <Text style={styles.timelineTime}>
                    {new Date(ticket.requestedAt.toDate()).toLocaleTimeString(
                      [],
                      {
                        hour: '2-digit',
                        minute: '2-digit',
                      },
                    )}
                  </Text>
                )}
              </View>
            </View>

            {/* Ready */}
            <View style={[styles.timelineItem, styles.timelineConnector]}>
              <View
                style={[
                  styles.timelineDot,
                  {
                    backgroundColor: ticket.readyAt
                      ? COLORS.vegasGold
                      : COLORS.textSecondary,
                  },
                ]}
              />
              <View style={styles.timelineContent}>
                <Text style={styles.timelineLabel}>Ready</Text>
                {ticket.readyAt && (
                  <Text style={styles.timelineTime}>
                    {new Date(ticket.readyAt.toDate()).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </Text>
                )}
              </View>
            </View>

            {/* Delivered */}
            <View style={[styles.timelineItem, styles.timelineConnector]}>
              <View
                style={[
                  styles.timelineDot,
                  {
                    backgroundColor: ticket.deliveredAt
                      ? COLORS.vegasGold
                      : COLORS.textSecondary,
                  },
                ]}
              />
              <View style={styles.timelineContent}>
                <Text style={styles.timelineLabel}>Delivered</Text>
                {ticket.deliveredAt && (
                  <Text style={styles.timelineTime}>
                    {new Date(ticket.deliveredAt.toDate()).toLocaleTimeString(
                      [],
                      {
                        hour: '2-digit',
                        minute: '2-digit',
                      },
                    )}
                  </Text>
                )}
              </View>
            </View>
          </View>
        </View>

        {/* Refresh Button */}
        <TouchableOpacity
          style={styles.refreshButton}
          onPress={handleRefresh}
          disabled={refreshing}>
          {refreshing ? (
            <ActivityIndicator size="small" color={COLORS.darkBg} />
          ) : (
            <>
              <Ionicons name="refresh" size={16} color={COLORS.darkBg} />
              <Text style={styles.refreshButtonText}>Refresh Status</Text>
            </>
          )}
        </TouchableOpacity>

        {/* Footer */}
        <View style={styles.footer}>
          <Text style={styles.footerText}>Thank you for using ValetPro</Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.darkBg,
  },
  scrollView: {
    flex: 1,
  },
  contentContainer: {
    padding: 16,
    paddingBottom: 40,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  loadingText: {
    marginTop: 12,
    color: COLORS.textSecondary,
    fontSize: 16,
  },
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  errorText: {
    marginTop: 12,
    marginBottom: 20,
    color: COLORS.textSecondary,
    fontSize: 16,
    textAlign: 'center',
  },
  header: {
    alignItems: 'center',
    marginBottom: 20,
  },
  logo: {
    width: 120,
    height: 40,
    marginBottom: 8,
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    color: COLORS.vegasGold,
  },
  trustBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(174, 163, 109, 0.1)',
    borderRadius: 8,
    padding: 12,
    marginBottom: 20,
  },
  trustText: {
    color: COLORS.textPrimary,
    marginLeft: 8,
    flex: 1,
  },
  ticketCard: {
    backgroundColor: COLORS.cardBackground,
    borderRadius: 12,
    padding: 16,
    marginBottom: 20,
    borderLeftWidth: 5,
    shadowColor: '#000',
    shadowOffset: {width: 0, height: 2},
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },
  ticketHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  ticketNumber: {
    fontSize: 24,
    fontWeight: 'bold',
    color: COLORS.textPrimary,
  },
  statusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  statusText: {
    color: '#FFFFFF',
    fontWeight: 'bold',
    fontSize: 12,
  },
  vehicleImage: {
    width: '100%',
    height: 180,
    borderRadius: 8,
    marginBottom: 16,
  },
  noImageContainer: {
    width: '100%',
    height: 180,
    borderRadius: 8,
    marginBottom: 16,
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  noImageText: {
    color: COLORS.textSecondary,
    marginTop: 8,
    fontSize: 14,
    fontFamily: 'Poppins-Regular',
  },
  placeholderLogo: {
    width: 120,
    height: 120,
    opacity: 0.6,
  },
  detailsContainer: {
    marginBottom: 16,
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  vehicleIndicators: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginLeft: 8,
  },
  vehicleLogo: {
    marginRight: 2,
  },
  colorStrip: {
    // Additional styling if needed
  },
  detailLabel: {
    color: COLORS.textSecondary,
    marginLeft: 8,
    marginRight: 4,
    width: 60,
  },
  detailText: {
    color: COLORS.textPrimary,
    flex: 1,
  },
  actionContainer: {
    marginTop: 8,
  },
  confirmReceiptButton: {
    backgroundColor: COLORS.vegasGold,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 12,
    borderRadius: 8,
    marginBottom: 12,
    shadowColor: COLORS.vegasGold,
    shadowOffset: {width: 0, height: 2},
    shadowOpacity: 0.4,
    shadowRadius: 4,
    elevation: 3,
  },
  confirmReceiptButtonText: {
    color: COLORS.darkBg,
    fontWeight: 'bold',
    marginLeft: 8,
    fontSize: 15,
  },
  requestButton: {
    backgroundColor: '#E74C3C',
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 12,
    borderRadius: 8,
    marginBottom: 12,
  },
  requestButtonText: {
    color: COLORS.darkBg,
    fontWeight: 'bold',
    marginLeft: 8,
  },
  returningButton: {
    backgroundColor: COLORS.vegasGold,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 12,
    borderRadius: 8,
  },
  returningButtonText: {
    color: COLORS.darkBg,
    fontWeight: 'bold',
    marginLeft: 8,
  },
  gotCarButton: {
    backgroundColor: '#27AE60',
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 12,
    borderRadius: 8,
    marginBottom: 12,
  },
  gotCarButtonText: {
    color: COLORS.darkBg,
    fontWeight: 'bold',
    marginLeft: 8,
  },
  tipButton: {
    backgroundColor: '#27AE60',
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 12,
    borderRadius: 8,
  },
  tipButtonText: {
    color: COLORS.darkBg,
    fontWeight: 'bold',
    marginLeft: 8,
  },
  tipInfoContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(174, 163, 109, 0.1)',
    padding: 12,
    borderRadius: 8,
  },
  tipTrustBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(174, 163, 109, 0.15)',
    borderRadius: 8,
    padding: 10,
    marginBottom: 10,
  },
  tipTrustText: {
    color: COLORS.textPrimary,
    marginLeft: 8,
    flex: 1,
    fontSize: 13,
  },
  tipInfoText: {
    color: COLORS.textPrimary,
    marginLeft: 8,
  },
  timelineContainer: {
    backgroundColor: COLORS.cardBackground,
    borderRadius: 12,
    padding: 16,
    marginBottom: 20,
  },
  timelineTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: COLORS.vegasGold,
    marginBottom: 16,
  },
  timeline: {
    marginLeft: 8,
  },
  timelineItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 16,
  },
  timelineConnector: {
    position: 'relative',
  },
  timelineConnector: {
    position: 'relative',
  },
  timelineConnector: {
    position: 'relative',
  },
  timelineDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    marginRight: 12,
    marginTop: 4,
  },
  timelineContent: {
    flex: 1,
  },
  timelineLabel: {
    fontSize: 14,
    fontWeight: 'bold',
    color: COLORS.textPrimary,
  },
  timelineTime: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  refreshButton: {
    backgroundColor: COLORS.vegasGold,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 12,
    borderRadius: 8,
    marginBottom: 20,
  },
  refreshButtonText: {
    color: COLORS.darkBg,
    fontWeight: 'bold',
    marginLeft: 8,
  },
  footer: {
    alignItems: 'center',
    marginTop: 20,
  },
  footerText: {
    color: COLORS.textSecondary,
    fontSize: 12,
  },
});

export default GuestTicketScreen;
