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
  Animated,
} from 'react-native';
import { Ionicons } from '../../utils/VectorIcons';
import { useNavigation, useRoute } from '@react-navigation/native';
import HotelInOutService from '../../src/services/HotelInOutService';

export default function HotelGuestReturnScreen() {
  const navigation = useNavigation();
  const route = useRoute();
  const { valetId, locationId } = route.params || {};

  const [licensePlate, setLicensePlate] = useState('');
  const [searching, setSearching] = useState(false);
  const [guest, setGuest] = useState(null);
  const [parkingLocation, setParkingLocation] = useState('');
  const [processing, setProcessing] = useState(false);

  // Animation values
  const welcomeScale = new Animated.Value(0);
  const welcomeOpacity = new Animated.Value(0);

  useEffect(() => {
    if (guest) {
      // Animate welcome message
      Animated.parallel([
        Animated.spring(welcomeScale, {
          toValue: 1,
          friction: 5,
          tension: 100,
          useNativeDriver: true,
        }),
        Animated.timing(welcomeOpacity, {
          toValue: 1,
          duration: 300,
          useNativeDriver: true,
        }),
      ]).start();
    }
  }, [guest]);

  const searchGuest = async () => {
    if (!licensePlate.trim()) {
      Alert.alert('Missing Info', 'Please enter license plate');
      return;
    }

    setSearching(true);
    setGuest(null);

    try {
      // Search for active hotel guest by license plate
      const result = await HotelInOutService.findActiveGuestByPlate(licensePlate);

      if (!result) {
        Alert.alert(
          'Guest Not Found',
          'No active hotel guest found with this license plate. Guest may need to check in first.',
          [
            {
              text: 'Check In New Guest',
              onPress: () => navigation.navigate('HotelGuestCheckIn', { valetId, locationId }),
            },
            { text: 'Try Again', style: 'cancel' },
          ]
        );
        return;
      }

      // Check if guest is currently out
      if (result.current_status !== 'out') {
        Alert.alert(
          'Invalid Status',
          `Guest is currently "${result.current_status}". They must be "out" to return.`,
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

  const handleReturn = async () => {
    if (!parkingLocation.trim()) {
      Alert.alert('Missing Info', 'Please enter parking location');
      return;
    }

    setProcessing(true);

    try {
      const result = await HotelInOutService.guestReturns(
        licensePlate,
        valetId || 'valet_001',
        parkingLocation
      );

      const tripCount = result.reservation.movements.filter(
        (m) => m.type === 'guest_departure' || m.type === 'guest_return'
      ).length;

      Alert.alert(
        '👋 Welcome Back!',
        `${result.reservation.guest_name} has returned!\n\n` +
        `Trip #${Math.floor(tripCount / 2)}\n` +
        `Room: ${result.reservation.room_number || 'N/A'}\n` +
        `Parked: ${parkingLocation}\n\n` +
        `Checkout Date: ${result.reservation.check_out_date}`,
        [
          { text: 'Done', onPress: () => navigation.goBack() },
        ]
      );

      // Reset form
      setLicensePlate('');
      setGuest(null);
      setParkingLocation('');
      welcomeScale.setValue(0);
      welcomeOpacity.setValue(0);
    } catch (error) {
      Alert.alert('Error', error.message || 'Failed to process return');
    } finally {
      setProcessing(false);
    }
  };

  const handleRequestVehicle = () => {
    Alert.alert(
      'Request Vehicle',
      'This guest wants to go out again. Would you like to request their vehicle?',
      [
        {
          text: 'Yes, Request Vehicle',
          onPress: () => navigation.navigate('HotelGuestDeparture', {
            guestData: guest,
            valetId,
            locationId,
          }),
        },
        { text: 'Cancel', style: 'cancel' },
      ]
    );
  };

  const getTripCount = () => {
    if (!guest || !guest.movements) return 0;
    return guest.movements.filter(
      (m) => m.type === 'guest_departure' || m.type === 'guest_return'
    ).length / 2;
  };

  const getLastDepartureTime = () => {
    if (!guest || !guest.movements) return null;
    const departures = guest.movements.filter((m) => m.type === 'guest_departure');
    if (departures.length === 0) return null;
    return new Date(departures[departures.length - 1].timestamp).toLocaleString();
  };

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
          <Ionicons name="arrow-back" size={24} color="#fff" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Guest Return</Text>
        <View style={styles.placeholder} />
      </View>

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {/* License Plate Scanner */}
        <View style={styles.scannerSection}>
          <View style={styles.scannerHeader}>
            <Ionicons name="scan-circle" size={32} color="#aea36d" />
            <Text style={styles.scannerTitle}>Scan License Plate</Text>
          </View>

          <Text style={styles.scannerSubtitle}>
            Enter plate to identify returning guest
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

        {/* Guest Found - Welcome Message */}
        {guest && (
          <Animated.View
            style={[
              styles.welcomeSection,
              {
                opacity: welcomeOpacity,
                transform: [{ scale: welcomeScale }],
              },
            ]}
          >
            <View style={styles.welcomeHeader}>
              <Ionicons name="hand-left" size={40} color="#aea36d" />
              <Text style={styles.welcomeTitle}>Welcome Back!</Text>
            </View>

            {/* Guest Info Card */}
            <View style={styles.guestCard}>
              <View style={styles.guestCardHeader}>
                <View>
                  <Text style={styles.guestName}>{guest.guest_name}</Text>
                  <Text style={styles.guestRoom}>
                    Room {guest.room_number || 'N/A'} • {guest.hotel_name}
                  </Text>
                </View>
                <View style={styles.statusBadge}>
                  <Text style={styles.statusText}>OUT</Text>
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

              {/* Trip Stats */}
              <View style={styles.statsRow}>
                <View style={styles.statItem}>
                  <Ionicons name="calendar" size={18} color="#aea36d" />
                  <Text style={styles.statLabel}>Check-Out</Text>
                  <Text style={styles.statValue}>{guest.check_out_date}</Text>
                </View>

                <View style={styles.statDivider} />

                <View style={styles.statItem}>
                  <Ionicons name="swap-horizontal" size={18} color="#aea36d" />
                  <Text style={styles.statLabel}>Trips</Text>
                  <Text style={styles.statValue}>{getTripCount()}</Text>
                </View>

                <View style={styles.statDivider} />

                <View style={styles.statItem}>
                  <Ionicons name="moon" size={18} color="#aea36d" />
                  <Text style={styles.statLabel}>Nights</Text>
                  <Text style={styles.statValue}>{guest.number_of_nights}</Text>
                </View>
              </View>

              {/* Last Departure */}
              {getLastDepartureTime() && (
                <View style={styles.lastDeparture}>
                  <Ionicons name="time" size={16} color="#7f8c8d" />
                  <Text style={styles.lastDepartureText}>
                    Departed: {getLastDepartureTime()}
                  </Text>
                </View>
              )}
            </View>

            {/* Parking Location Input */}
            <View style={styles.parkingSection}>
              <Text style={styles.parkingLabel}>Parking Location *</Text>
              <TextInput
                style={styles.parkingInput}
                value={parkingLocation}
                onChangeText={setParkingLocation}
                placeholder="Lot A - Space 12"
                placeholderTextColor="#999"
              />
            </View>

            {/* Action Buttons */}
            <View style={styles.actions}>
              <TouchableOpacity
                style={[styles.button, styles.buttonPrimary]}
                onPress={handleReturn}
                disabled={processing || !parkingLocation.trim()}
              >
                {processing ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <>
                    <Ionicons name="checkmark-circle" size={20} color="#fff" />
                    <Text style={styles.buttonText}>Park Vehicle</Text>
                  </>
                )}
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.button, styles.buttonSecondary]}
                onPress={handleRequestVehicle}
                disabled={processing}
              >
                <Ionicons name="car-sport" size={20} color="#2c3e50" />
                <Text style={styles.buttonSecondaryText}>Going Out Again</Text>
              </TouchableOpacity>
            </View>

            {/* Movement History */}
            {guest.movements && guest.movements.length > 0 && (
              <View style={styles.historySection}>
                <Text style={styles.historyTitle}>Movement History</Text>
                {guest.movements
                  .slice()
                  .reverse()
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
                        {movement.location && (
                          <Text style={styles.movementLocation}>📍 {movement.location}</Text>
                        )}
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
              </View>
            )}
          </Animated.View>
        )}

        {/* Empty State */}
        {!guest && !searching && (
          <View style={styles.emptyState}>
            <Ionicons name="scan-outline" size={80} color="#ddd" />
            <Text style={styles.emptyStateTitle}>Ready to Scan</Text>
            <Text style={styles.emptyStateText}>
              Enter license plate to identify returning hotel guest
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
    borderColor: '#aea36d',
    borderRadius: 10,
    padding: 15,
    fontSize: 20,
    fontWeight: '700',
    letterSpacing: 3,
    textAlign: 'center',
    color: '#2c3e50',
  },
  scanButton: {
    backgroundColor: '#aea36d',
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
  welcomeSection: {
    marginBottom: 20,
  },
  welcomeHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 20,
  },
  welcomeTitle: {
    fontSize: 28,
    fontWeight: '700',
    color: '#aea36d',
    marginLeft: 12,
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
    backgroundColor: '#e74c3c',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
  },
  statusText: {
    fontSize: 12,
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
  statsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 15,
    borderTopWidth: 1,
    borderTopColor: '#ecf0f1',
  },
  statItem: {
    flex: 1,
    alignItems: 'center',
  },
  statLabel: {
    fontSize: 11,
    color: '#7f8c8d',
    marginTop: 4,
  },
  statValue: {
    fontSize: 16,
    fontWeight: '700',
    color: '#2c3e50',
    marginTop: 2,
  },
  statDivider: {
    width: 1,
    height: 40,
    backgroundColor: '#ecf0f1',
  },
  lastDeparture: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#ecf0f1',
  },
  lastDepartureText: {
    fontSize: 12,
    color: '#7f8c8d',
    marginLeft: 6,
  },
  parkingSection: {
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
  parkingLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#2c3e50',
    marginBottom: 8,
  },
  parkingInput: {
    backgroundColor: '#f8f9fa',
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 8,
    padding: 12,
    fontSize: 14,
    color: '#2c3e50',
  },
  actions: {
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
  historySection: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 15,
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
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#ecf0f1',
  },
  movementIcon: {
    width: 28,
    height: 28,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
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
    fontSize: 14,
    fontWeight: '600',
    color: '#2c3e50',
  },
  movementTime: {
    fontSize: 11,
    color: '#7f8c8d',
    marginTop: 2,
  },
  movementLocation: {
    fontSize: 11,
    color: '#7f8c8d',
    marginTop: 2,
  },
  movementStatusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  movementStatusIn: {
    backgroundColor: '#d5f4e6',
  },
  movementStatusOut: {
    backgroundColor: '#fadbd8',
  },
  movementStatusText: {
    fontSize: 10,
    fontWeight: '700',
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
});
