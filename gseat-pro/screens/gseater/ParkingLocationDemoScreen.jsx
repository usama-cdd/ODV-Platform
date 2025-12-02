/**
 * ParkingLocationDemoScreen - Demonstrates the parking location map picker functionality
 * Shows both manual zone-spot input and GPS coordinate-based pin drop selection
 */

import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  SafeAreaView,
} from 'react-native';
import { Ionicons } from '../../utils/VectorIcons';
import { COLORS } from '../../constants/colors';
import ParkingLocationInput from '../../components/parking/ParkingLocationInput';
import ParkingLocationMapPicker from '../../components/parking/ParkingLocationMapPicker';

const ParkingLocationDemoScreen = ({ navigation }) => {
  const [manualLocation, setManualLocation] = useState(null);
  const [mapLocation, setMapLocation] = useState(null);
  const [showMapPicker, setShowMapPicker] = useState(false);
  const [demoTickets, setDemoTickets] = useState([]);

  // Demo location ID (you can replace with actual location)
  const demoLocationId = '12345678-1234-1234-1234-123456789012';

  useEffect(() => {
    // Initialize with some demo data
    setDemoTickets([
      {
        id: 1,
        customerName: 'John Smith',
        vehicleMake: 'Toyota',
        vehicleModel: 'Camry',
        licensePlate: 'ABC123',
        parkingLocation: null,
      },
      {
        id: 2,
        customerName: 'Sarah Johnson',
        vehicleMake: 'BMW',
        vehicleModel: '3 Series',
        licensePlate: 'XYZ789',
        parkingLocation: null,
      },
    ]);
  }, []);

  const handleManualLocationChange = (locationData) => {
    setManualLocation(locationData);
    console.log('Manual location selected:', locationData);
  };

  const handleMapLocationSelected = (locationData) => {
    setMapLocation(locationData);
    console.log('Map location selected:', locationData);
  };

  const handleParkVehicle = (ticketId, locationData) => {
    Alert.alert(
      'Vehicle Parked',
      `Vehicle parked at: ${locationData.formatted}\n\nCoordinates: ${
        locationData.coordinates 
          ? `${locationData.coordinates.latitude.toFixed(6)}, ${locationData.coordinates.longitude.toFixed(6)}`
          : 'N/A'
      }`,
      [{ text: 'OK' }]
    );

    // Update demo ticket
    setDemoTickets(prev => 
      prev.map(ticket => 
        ticket.id === ticketId 
          ? { ...ticket, parkingLocation: locationData }
          : ticket
      )
    );
  };

  const renderLocationInfo = (location, title) => {
    if (!location) {
      return (
        <View style={styles.locationInfo}>
          <Text style={styles.locationTitle}>{title}</Text>
          <Text style={styles.noLocation}>No location selected</Text>
        </View>
      );
    }

    return (
      <View style={styles.locationInfo}>
        <Text style={styles.locationTitle}>{title}</Text>
        <Text style={styles.locationText}>📍 {location.formatted}</Text>
        
        {location.inputMode === 'manual' && (
          <View style={styles.locationDetails}>
            <Text style={styles.detailText}>Zone: {location.zone}</Text>
            <Text style={styles.detailText}>Spot: {location.spot}</Text>
            <Text style={styles.detailText}>Level: {location.level}</Text>
            {location.notes && (
              <Text style={styles.detailText}>Notes: {location.notes}</Text>
            )}
          </View>
        )}

        {location.inputMode === 'map' && location.coordinates && (
          <View style={styles.locationDetails}>
            <Text style={styles.detailText}>
              Lat: {location.coordinates.latitude.toFixed(6)}
            </Text>
            <Text style={styles.detailText}>
              Lng: {location.coordinates.longitude.toFixed(6)}
            </Text>
            <Text style={styles.detailText}>Zone: {location.zone}</Text>
            {location.notes && (
              <Text style={styles.detailText}>Notes: {location.notes}</Text>
            )}
          </View>
        )}
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView style={styles.scrollView} showsVerticalScrollIndicator={false}>
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity onPress={() => navigation.goBack()}>
            <Ionicons name="arrow-back" size={24} color={COLORS.text} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Parking Location Demo</Text>
          <View style={{ width: 24 }} />
        </View>

        {/* Description */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>🗺️ Interactive Parking Location</Text>
          <Text style={styles.description}>
            GSeat Pro now supports both manual zone-spot input and GPS coordinate-based 
            parking location selection with interactive maps and pin drop functionality.
          </Text>
        </View>

        {/* Manual Location Input Demo */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Manual Zone-Spot Input</Text>
          <Text style={styles.sectionDescription}>
            Traditional zone and spot number selection with level support
          </Text>
          
          <ParkingLocationInput
            value={manualLocation}
            onChange={handleManualLocationChange}
            locationId={demoLocationId}
          />

          {renderLocationInfo(manualLocation, 'Manual Selection Result')}
        </View>

        {/* Map Location Picker Demo */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>GPS Map Pin Drop</Text>
          <Text style={styles.sectionDescription}>
            Interactive map with parking zones and coordinate-based selection
          </Text>

          <TouchableOpacity
            style={styles.mapPickerButton}
            onPress={() => setShowMapPicker(true)}
          >
            <Ionicons name="map" size={24} color={COLORS.vegasGold} />
            <Text style={styles.mapPickerText}>Open Map Picker</Text>
            <Ionicons name="chevron-forward" size={20} color={COLORS.textSecondary} />
          </TouchableOpacity>

          {renderLocationInfo(mapLocation, 'Map Selection Result')}
        </View>

        {/* Demo Tickets */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Demo Tickets</Text>
          <Text style={styles.sectionDescription}>
            Try parking these demo vehicles using either method
          </Text>

          {demoTickets.map((ticket) => (
            <View key={ticket.id} style={styles.ticketCard}>
              <View style={styles.ticketHeader}>
                <Text style={styles.ticketTitle}>
                  {ticket.vehicleMake} {ticket.vehicleModel}
                </Text>
                <Text style={styles.licensePlate}>{ticket.licensePlate}</Text>
              </View>
              
              <Text style={styles.customerName}>{ticket.customerName}</Text>

              <ParkingLocationInput
                value={ticket.parkingLocation}
                onChange={(locationData) => handleParkVehicle(ticket.id, locationData)}
                onPark={(locationData) => handleParkVehicle(ticket.id, locationData)}
                locationId={demoLocationId}
                ticketId={ticket.id}
              />

              {ticket.parkingLocation && (
                <View style={styles.parkedStatus}>
                  <Ionicons name="checkmark-circle" size={16} color={COLORS.success} />
                  <Text style={styles.parkedText}>Vehicle Parked</Text>
                </View>
              )}
            </View>
          ))}
        </View>

        {/* Features List */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>✨ Features</Text>
          <View style={styles.featuresList}>
            <Text style={styles.featureItem}>📍 GPS coordinate-based parking</Text>
            <Text style={styles.featureItem}>🗺️ Interactive map with parking zones</Text>
            <Text style={styles.featureItem}>📌 Draggable pin drop selection</Text>
            <Text style={styles.featureItem}>🏢 Multi-level parking support</Text>
            <Text style={styles.featureItem}>🚗 Real-time occupied spot display</Text>
            <Text style={styles.featureItem}>📱 Seamless mobile experience</Text>
            <Text style={styles.featureItem}>🔄 Hybrid manual/GPS input modes</Text>
          </View>
        </View>
      </ScrollView>

      {/* Map Picker Modal */}
      <ParkingLocationMapPicker
        visible={showMapPicker}
        onClose={() => setShowMapPicker(false)}
        onLocationSelected={handleMapLocationSelected}
        locationId={demoLocationId}
        initialLocation={mapLocation?.coordinates}
      />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  scrollView: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 15,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: COLORS.text,
  },
  section: {
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: COLORS.text,
    marginBottom: 8,
  },
  sectionDescription: {
    fontSize: 14,
    color: COLORS.textSecondary,
    marginBottom: 15,
  },
  description: {
    fontSize: 16,
    color: COLORS.textSecondary,
    lineHeight: 24,
  },
  mapPickerButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.inputBg,
    borderRadius: 8,
    padding: 15,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  mapPickerText: {
    flex: 1,
    marginLeft: 10,
    fontSize: 16,
    color: COLORS.text,
  },
  locationInfo: {
    backgroundColor: COLORS.inputBg,
    borderRadius: 8,
    padding: 15,
    marginTop: 15,
  },
  locationTitle: {
    fontSize: 14,
    fontWeight: 'bold',
    color: COLORS.textSecondary,
    marginBottom: 8,
  },
  noLocation: {
    fontSize: 16,
    color: COLORS.textSecondary,
    fontStyle: 'italic',
  },
  locationText: {
    fontSize: 16,
    color: COLORS.vegasGold,
    fontWeight: 'bold',
    marginBottom: 8,
  },
  locationDetails: {
    marginTop: 8,
  },
  detailText: {
    fontSize: 14,
    color: COLORS.textSecondary,
    marginBottom: 4,
  },
  ticketCard: {
    backgroundColor: COLORS.inputBg,
    borderRadius: 8,
    padding: 15,
    marginBottom: 15,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  ticketHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 5,
  },
  ticketTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: COLORS.text,
  },
  licensePlate: {
    fontSize: 14,
    color: COLORS.vegasGold,
    fontWeight: 'bold',
  },
  customerName: {
    fontSize: 14,
    color: COLORS.textSecondary,
    marginBottom: 15,
  },
  parkedStatus: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 10,
    gap: 5,
  },
  parkedText: {
    fontSize: 14,
    color: COLORS.success,
    fontWeight: 'bold',
  },
  featuresList: {
    marginTop: 10,
  },
  featureItem: {
    fontSize: 16,
    color: COLORS.text,
    marginBottom: 8,
    lineHeight: 24,
  },
});

export default ParkingLocationDemoScreen;
