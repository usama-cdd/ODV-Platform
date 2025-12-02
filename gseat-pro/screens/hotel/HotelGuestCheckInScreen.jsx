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
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { Ionicons } from '../../utils/VectorIcons';
import { useNavigation, useRoute } from '@react-navigation/native';
import HotelInOutService from '../../src/services/HotelInOutService';

const HOTEL_TEMPLATES = [
  { id: 'renaissance', name: 'Renaissance Hotel', rate: 30.00, color: '#1a4d8f' },
  { id: 'moxy', name: 'Moxy Hotel', rate: 30.00, color: '#e74c3c' },
  { id: 'heldrich', name: 'The Heldrich', rate: 30.00, color: '#2c3e50' },
];

export default function HotelGuestCheckInScreen() {
  const navigation = useNavigation();
  const route = useRoute();
  const { valetId, locationId } = route.params || {};

  // Form state
  const [selectedHotel, setSelectedHotel] = useState(null);
  const [guestName, setGuestName] = useState('');
  const [roomNumber, setRoomNumber] = useState('');
  const [hotelConfirmation, setHotelConfirmation] = useState('');
  const [licensePlate, setLicensePlate] = useState('');
  const [vehicleMake, setVehicleMake] = useState('');
  const [vehicleModel, setVehicleModel] = useState('');
  const [vehicleColor, setVehicleColor] = useState('');
  const [checkInDate, setCheckInDate] = useState(new Date().toISOString().split('T')[0]);
  const [checkOutDate, setCheckOutDate] = useState('');
  const [numberOfNights, setNumberOfNights] = useState(1);
  const [parkingLocation, setParkingLocation] = useState('');
  const [billingMethod, setBillingMethod] = useState('room_bill');
  const [specialInstructions, setSpecialInstructions] = useState('');

  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState({});

  // Calculate number of nights when dates change
  useEffect(() => {
    if (checkInDate && checkOutDate) {
      const start = new Date(checkInDate);
      const end = new Date(checkOutDate);
      const diffTime = Math.abs(end - start);
      const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
      setNumberOfNights(diffDays);
    }
  }, [checkInDate, checkOutDate]);

  // Set default check-out date to tomorrow
  useEffect(() => {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    setCheckOutDate(tomorrow.toISOString().split('T')[0]);
  }, []);

  const validateForm = () => {
    const newErrors = {};

    if (!selectedHotel) newErrors.hotel = 'Please select a hotel';
    if (!guestName.trim()) newErrors.guestName = 'Guest name is required';
    if (!licensePlate.trim()) newErrors.licensePlate = 'License plate is required';
    if (!checkInDate) newErrors.checkInDate = 'Check-in date is required';
    if (!checkOutDate) newErrors.checkOutDate = 'Check-out date is required';
    if (!parkingLocation.trim()) newErrors.parkingLocation = 'Parking location is required';

    // Validate dates
    if (checkInDate && checkOutDate) {
      const start = new Date(checkInDate);
      const end = new Date(checkOutDate);
      if (end <= start) {
        newErrors.checkOutDate = 'Check-out must be after check-in';
      }
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleQuickSetup = async (hotelType) => {
    if (!licensePlate.trim()) {
      Alert.alert('Missing Info', 'Please enter license plate first');
      return;
    }

    setLoading(true);
    try {
      const guestData = {
        guest_name: guestName || 'Guest',
        room_number: roomNumber,
        license_plate: licensePlate,
        vehicle_make: vehicleMake,
        vehicle_model: vehicleModel,
        vehicle_color: vehicleColor,
        check_in_date: checkInDate,
        check_out_date: checkOutDate,
      };

      const reservation = await HotelInOutService.quickHotelSetup(
        hotelType,
        guestData,
        valetId || 'valet_001'
      );

      Alert.alert(
        'Reservation Created',
        `${reservation.guest_name} is now checked in at ${reservation.hotel_name}`,
        [
          {
            text: 'Check In Vehicle',
            onPress: () => handleInitialCheckIn(reservation.license_plate),
          },
          {
            text: 'Done',
            onPress: () => navigation.goBack(),
          },
        ]
      );
    } catch (error) {
      Alert.alert('Error', error.message || 'Failed to create reservation');
    } finally {
      setLoading(false);
    }
  };

  const handleInitialCheckIn = async (plate) => {
    if (!parkingLocation.trim()) {
      Alert.alert('Missing Info', 'Please enter parking location');
      return;
    }

    setLoading(true);
    try {
      const result = await HotelInOutService.initialCheckIn(
        plate || licensePlate,
        valetId || 'valet_001',
        parkingLocation
      );

      Alert.alert(
        '✅ Vehicle Checked In',
        `${result.reservation.guest_name}'s ${result.reservation.vehicle_make} ${result.reservation.vehicle_model} is parked at ${parkingLocation}`,
        [{ text: 'Done', onPress: () => navigation.goBack() }]
      );
    } catch (error) {
      Alert.alert('Error', error.message || 'Failed to check in vehicle');
    } finally {
      setLoading(false);
    }
  };

  const handleManualCheckIn = async () => {
    if (!validateForm()) {
      Alert.alert('Invalid Form', 'Please fill in all required fields');
      return;
    }

    setLoading(true);
    try {
      // Create reservation
      const reservationData = {
        guest_name: guestName,
        room_number: roomNumber,
        hotel_confirmation: hotelConfirmation,
        license_plate: licensePlate,
        vehicle_make: vehicleMake,
        vehicle_model: vehicleModel,
        vehicle_color: vehicleColor,
        check_in_date: checkInDate,
        check_out_date: checkOutDate,
        number_of_nights: numberOfNights,
        hotel_id: selectedHotel.id,
        hotel_name: selectedHotel.name,
        nightly_rate: selectedHotel.rate,
        billing_method: billingMethod,
        special_instructions: specialInstructions,
      };

      const reservation = await HotelInOutService.createHotelReservation(
        reservationData,
        valetId || 'valet_001'
      );

      // Check in vehicle
      await HotelInOutService.initialCheckIn(
        licensePlate,
        valetId || 'valet_001',
        parkingLocation
      );

      Alert.alert(
        '✅ Guest Checked In',
        `${guestName} is now checked in with in/out privileges through ${checkOutDate}`,
        [{ text: 'Done', onPress: () => navigation.goBack() }]
      );
    } catch (error) {
      Alert.alert('Error', error.message || 'Failed to check in guest');
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
          <Ionicons name="arrow-back" size={24} color="#fff" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Hotel Guest Check-In</Text>
        <View style={styles.placeholder} />
      </View>

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {/* Quick Setup Templates */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Quick Setup</Text>
          <Text style={styles.sectionSubtitle}>Select hotel for instant setup</Text>
          <View style={styles.hotelGrid}>
            {HOTEL_TEMPLATES.map((hotel) => (
              <TouchableOpacity
                key={hotel.id}
                style={[
                  styles.hotelCard,
                  selectedHotel?.id === hotel.id && styles.hotelCardSelected,
                  { borderColor: hotel.color },
                ]}
                onPress={() => setSelectedHotel(hotel)}
              >
                <View style={[styles.hotelIcon, { backgroundColor: hotel.color }]}>
                  <Ionicons name="business" size={24} color="#fff" />
                </View>
                <Text style={styles.hotelName}>{hotel.name}</Text>
                <Text style={styles.hotelRate}>${hotel.rate}/night</Text>
              </TouchableOpacity>
            ))}
          </View>
          {errors.hotel && <Text style={styles.errorText}>{errors.hotel}</Text>}
        </View>

        {/* Guest Information */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Guest Information</Text>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>Guest Name *</Text>
            <TextInput
              style={[styles.input, errors.guestName && styles.inputError]}
              value={guestName}
              onChangeText={setGuestName}
              placeholder="John Smith"
              placeholderTextColor="#999"
            />
            {errors.guestName && <Text style={styles.errorText}>{errors.guestName}</Text>}
          </View>

          <View style={styles.row}>
            <View style={[styles.inputGroup, styles.halfWidth]}>
              <Text style={styles.label}>Room Number</Text>
              <TextInput
                style={styles.input}
                value={roomNumber}
                onChangeText={setRoomNumber}
                placeholder="305"
                placeholderTextColor="#999"
              />
            </View>

            <View style={[styles.inputGroup, styles.halfWidth]}>
              <Text style={styles.label}>Confirmation #</Text>
              <TextInput
                style={styles.input}
                value={hotelConfirmation}
                onChangeText={setHotelConfirmation}
                placeholder="ABC123"
                placeholderTextColor="#999"
              />
            </View>
          </View>
        </View>

        {/* Vehicle Information */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Vehicle Information</Text>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>License Plate *</Text>
            <TextInput
              style={[styles.input, styles.licensePlateInput, errors.licensePlate && styles.inputError]}
              value={licensePlate}
              onChangeText={(text) => setLicensePlate(text.toUpperCase())}
              placeholder="ABC1234"
              placeholderTextColor="#999"
              autoCapitalize="characters"
            />
            {errors.licensePlate && <Text style={styles.errorText}>{errors.licensePlate}</Text>}
          </View>

          <View style={styles.row}>
            <View style={[styles.inputGroup, styles.halfWidth]}>
              <Text style={styles.label}>Make</Text>
              <TextInput
                style={styles.input}
                value={vehicleMake}
                onChangeText={setVehicleMake}
                placeholder="Toyota"
                placeholderTextColor="#999"
              />
            </View>

            <View style={[styles.inputGroup, styles.halfWidth]}>
              <Text style={styles.label}>Model</Text>
              <TextInput
                style={styles.input}
                value={vehicleModel}
                onChangeText={setVehicleModel}
                placeholder="Camry"
                placeholderTextColor="#999"
              />
            </View>
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>Color</Text>
            <TextInput
              style={styles.input}
              value={vehicleColor}
              onChangeText={setVehicleColor}
              placeholder="Silver"
              placeholderTextColor="#999"
            />
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>Parking Location *</Text>
            <TextInput
              style={[styles.input, errors.parkingLocation && styles.inputError]}
              value={parkingLocation}
              onChangeText={setParkingLocation}
              placeholder="Lot A - Space 12"
              placeholderTextColor="#999"
            />
            {errors.parkingLocation && <Text style={styles.errorText}>{errors.parkingLocation}</Text>}
          </View>
        </View>

        {/* Stay Dates */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Stay Dates</Text>

          <View style={styles.row}>
            <View style={[styles.inputGroup, styles.halfWidth]}>
              <Text style={styles.label}>Check-In *</Text>
              <TextInput
                style={[styles.input, errors.checkInDate && styles.inputError]}
                value={checkInDate}
                onChangeText={setCheckInDate}
                placeholder="YYYY-MM-DD"
                placeholderTextColor="#999"
              />
            </View>

            <View style={[styles.inputGroup, styles.halfWidth]}>
              <Text style={styles.label}>Check-Out *</Text>
              <TextInput
                style={[styles.input, errors.checkOutDate && styles.inputError]}
                value={checkOutDate}
                onChangeText={setCheckOutDate}
                placeholder="YYYY-MM-DD"
                placeholderTextColor="#999"
              />
            </View>
          </View>

          {errors.checkOutDate && <Text style={styles.errorText}>{errors.checkOutDate}</Text>}

          <View style={styles.nightsInfo}>
            <Ionicons name="moon" size={20} color="#aea36d" />
            <Text style={styles.nightsText}>{numberOfNights} night{numberOfNights !== 1 ? 's' : ''}</Text>
            <Text style={styles.nightsSubtext}>
              Total: ${(numberOfNights * (selectedHotel?.rate || 30)).toFixed(2)} + tax
            </Text>
          </View>
        </View>

        {/* Billing Method */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Billing Method</Text>

          <View style={styles.billingOptions}>
            <TouchableOpacity
              style={[styles.billingOption, billingMethod === 'room_bill' && styles.billingOptionSelected]}
              onPress={() => setBillingMethod('room_bill')}
            >
              <Ionicons
                name={billingMethod === 'room_bill' ? 'radio-button-on' : 'radio-button-off'}
                size={24}
                color={billingMethod === 'room_bill' ? '#aea36d' : '#999'}
              />
              <Text style={styles.billingOptionText}>Add to Room Bill</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.billingOption, billingMethod === 'hotel_invoice' && styles.billingOptionSelected]}
              onPress={() => setBillingMethod('hotel_invoice')}
            >
              <Ionicons
                name={billingMethod === 'hotel_invoice' ? 'radio-button-on' : 'radio-button-off'}
                size={24}
                color={billingMethod === 'hotel_invoice' ? '#aea36d' : '#999'}
              />
              <Text style={styles.billingOptionText}>Hotel Invoice (Direct Bill)</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.billingOption, billingMethod === 'direct_bill' && styles.billingOptionSelected]}
              onPress={() => setBillingMethod('direct_bill')}
            >
              <Ionicons
                name={billingMethod === 'direct_bill' ? 'radio-button-on' : 'radio-button-off'}
                size={24}
                color={billingMethod === 'direct_bill' ? '#aea36d' : '#999'}
              />
              <Text style={styles.billingOptionText}>Guest Pays Directly</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Special Instructions */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Special Instructions</Text>
          <TextInput
            style={[styles.input, styles.textArea]}
            value={specialInstructions}
            onChangeText={setSpecialInstructions}
            placeholder="Any special requests or notes..."
            placeholderTextColor="#999"
            multiline
            numberOfLines={3}
          />
        </View>

        {/* Action Buttons */}
        <View style={styles.actions}>
          <TouchableOpacity
            style={[styles.button, styles.buttonPrimary]}
            onPress={handleManualCheckIn}
            disabled={loading}
          >
            {loading ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <>
                <Ionicons name="checkmark-circle" size={20} color="#fff" />
                <Text style={styles.buttonText}>Check In Guest</Text>
              </>
            )}
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.button, styles.buttonSecondary]}
            onPress={() => navigation.goBack()}
            disabled={loading}
          >
            <Text style={styles.buttonSecondaryText}>Cancel</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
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
  section: {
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
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#2c3e50',
    marginBottom: 5,
  },
  sectionSubtitle: {
    fontSize: 13,
    color: '#7f8c8d',
    marginBottom: 15,
  },
  hotelGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  hotelCard: {
    width: '48%',
    backgroundColor: '#fff',
    borderRadius: 10,
    padding: 12,
    marginBottom: 10,
    borderWidth: 2,
    borderColor: '#ddd',
    alignItems: 'center',
  },
  hotelCardSelected: {
    borderColor: '#aea36d',
    backgroundColor: '#faf9f7',
  },
  hotelIcon: {
    width: 50,
    height: 50,
    borderRadius: 25,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8,
  },
  hotelName: {
    fontSize: 13,
    fontWeight: '600',
    color: '#2c3e50',
    textAlign: 'center',
    marginBottom: 4,
  },
  hotelRate: {
    fontSize: 12,
    color: '#7f8c8d',
  },
  inputGroup: {
    marginBottom: 15,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
    color: '#2c3e50',
    marginBottom: 6,
  },
  input: {
    backgroundColor: '#f8f9fa',
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 8,
    padding: 12,
    fontSize: 14,
    color: '#2c3e50',
  },
  inputError: {
    borderColor: '#e74c3c',
  },
  licensePlateInput: {
    fontSize: 16,
    fontWeight: '600',
    letterSpacing: 2,
  },
  textArea: {
    height: 80,
    textAlignVertical: 'top',
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  halfWidth: {
    width: '48%',
  },
  nightsInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#faf9f7',
    padding: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#aea36d',
  },
  nightsText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#2c3e50',
    marginLeft: 8,
  },
  nightsSubtext: {
    fontSize: 13,
    color: '#7f8c8d',
    marginLeft: 'auto',
  },
  billingOptions: {
    gap: 10,
  },
  billingOption: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#ddd',
    backgroundColor: '#f8f9fa',
  },
  billingOptionSelected: {
    borderColor: '#aea36d',
    backgroundColor: '#faf9f7',
  },
  billingOptionText: {
    fontSize: 14,
    color: '#2c3e50',
    marginLeft: 10,
  },
  actions: {
    marginTop: 10,
    marginBottom: 30,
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
  errorText: {
    fontSize: 12,
    color: '#e74c3c',
    marginTop: 4,
  },
});
