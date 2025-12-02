/**
 * TICKET SCANNER SCREEN - GSeat Pro Native
 * Real-time QR code scanning and ticket management
 * Core interface for valet operations
 */

import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  Modal,
  TextInput,
  ScrollView,
  Alert,
  StyleSheet,
  Dimensions,
  Platform,
  Vibration,
  ActivityIndicator,
  KeyboardAvoidingView
} from 'react-native';
import {
  Camera as CameraIcon,
  X,
  CheckCircle,
  AlertTriangle,
  Car,
  Clock,
  DollarSign,
  MapPin,
  Phone,
  User,
  FileText,
  Search,
  Flashlight,
  FlashlightOff
} from 'lucide-react-native';
import { RNCamera } from 'react-native-camera';
import QRCodeScanner from 'react-native-qrcode-scanner';
import { format } from 'date-fns';

import TicketManagementService from '../services/tickets/TicketManagementService';
import { supabase } from '../utils/supabase';
import logger from '../utils/logger/LoggerService';

const { width, height } = Dimensions.get('window');

const TicketScannerScreen = ({ navigation, route }) => {
  const { user, assignmentId, locationId } = route.params || {};
  
  // State
  const [scanMode, setScanMode] = useState('scan'); // scan, create, search
  const [flashOn, setFlashOn] = useState(false);
  const [scannedTicket, setScannedTicket] = useState(null);
  const [showTicketModal, setShowTicketModal] = useState(false);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [loading, setLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [stats, setStats] = useState(null);
  
  // New ticket form
  const [vehicleInfo, setVehicleInfo] = useState({
    make: '',
    model: '',
    color: '',
    licensePlate: '',
    year: ''
  });
  const [customerInfo, setCustomerInfo] = useState({
    name: '',
    phone: '',
    email: ''
  });
  const [specialInstructions, setSpecialInstructions] = useState('');
  const [parkingLocation, setParkingLocation] = useState({
    zone: '',
    spot: ''
  });
  
  // Refs
  const scannerRef = useRef(null);

  // Load stats on mount
  useEffect(() => {
    loadStats();
  }, []);

  // Load valet stats
  const loadStats = async () => {
    try {
      const dailyStats = await TicketManagementService.getValetStats(user.id, 'today');
      setStats(dailyStats);
    } catch (error) {
      logger.error('Failed to load stats:', error);
    }
  };

  // Handle QR code scan
  const onScanSuccess = async (e) => {
    try {
      // Vibrate on scan
      Vibration.vibrate(100);
      
      // Parse QR data
      let ticketData;
      try {
        ticketData = JSON.parse(e.data);
      } catch {
        // If not JSON, assume it's a ticket ID
        ticketData = { id: e.data };
      }
      
      if (!ticketData.id) {
        Alert.alert('Invalid QR Code', 'This is not a valid ticket QR code');
        return;
      }
      
      setLoading(true);
      
      // Scan the ticket
      const ticket = await TicketManagementService.scanTicket(ticketData.id, user.id);
      
      setScannedTicket(ticket);
      setShowTicketModal(true);
      
      // Show success message based on status
      let message = '';
      switch (ticket.status) {
        case 'parked':
          message = 'Vehicle parked successfully';
          break;
        case 'retrieved':
          message = 'Vehicle retrieved for customer';
          break;
        case 'scanned_out':
          message = 'Vehicle returned to customer';
          break;
        default:
          message = 'Ticket scanned successfully';
      }
      
      Alert.alert('Success', message);
      
      // Reload stats
      loadStats();
      
      // Reactivate scanner after delay
      setTimeout(() => {
        scannerRef.current?.reactivate();
      }, 3000);
    } catch (error) {
      Alert.alert('Scan Error', error.message || 'Failed to process ticket');
      scannerRef.current?.reactivate();
    } finally {
      setLoading(false);
    }
  };

  // Create new ticket
  const createTicket = async () => {
    try {
      // Validate required fields
      if (!vehicleInfo.licensePlate || !customerInfo.phone) {
        Alert.alert('Missing Information', 'License plate and phone number are required');
        return;
      }
      
      setLoading(true);
      
      // Check vehicle history
      const history = await TicketManagementService.getVehicleHistory(vehicleInfo.licensePlate);
      
      // Auto-fill from history if available
      const finalVehicleInfo = history?.vehicleInfo ? 
        { ...history.vehicleInfo, ...vehicleInfo } : 
        vehicleInfo;
      
      const finalCustomerInfo = history?.customerInfo ? 
        { ...history.customerInfo, ...customerInfo } : 
        customerInfo;
      
      // Create ticket
      const ticket = await TicketManagementService.createTicket({
        valetId: user.id,
        locationId,
        assignmentId,
        vehicleInfo: finalVehicleInfo,
        customerInfo: {
          ...finalCustomerInfo,
          isVip: history?.isVip || false
        },
        specialInstructions,
        photos: [] // TODO: Add photo capture
      });
      
      // Update parking location if provided
      if (parkingLocation.zone && parkingLocation.spot) {
        await TicketManagementService.updateParkingLocation(
          ticket.id,
          parkingLocation,
          user.id
        );
      }
      
      Alert.alert(
        'Ticket Created',
        `Ticket #${ticket.ticketNumber}\nSMS sent to ${customerInfo.phone}`,
        [
          { text: 'OK', onPress: () => {
            setShowCreateModal(false);
            clearForm();
            loadStats();
          }}
        ]
      );
    } catch (error) {
      Alert.alert('Error', 'Failed to create ticket');
    } finally {
      setLoading(false);
    }
  };

  // Search tickets
  const searchTickets = async () => {
    if (!searchQuery.trim()) return;
    
    try {
      setLoading(true);
      const results = await TicketManagementService.searchTickets(searchQuery);
      setSearchResults(results);
    } catch (error) {
      Alert.alert('Search Error', 'Failed to search tickets');
    } finally {
      setLoading(false);
    }
  };

  // Auto-detect vehicle from license plate
  const handleLicensePlateChange = async (plate) => {
    setVehicleInfo({ ...vehicleInfo, licensePlate: plate });
    
    // Auto-search history after 6 characters
    if (plate.length >= 6) {
      try {
        const history = await TicketManagementService.getVehicleHistory(plate);
        
        if (history && history.vehicleInfo) {
          // Auto-fill vehicle info
          setVehicleInfo({
            ...vehicleInfo,
            licensePlate: plate,
            make: history.vehicleInfo.make || '',
            model: history.vehicleInfo.model || '',
            color: history.vehicleInfo.color || '',
            year: history.vehicleInfo.year || ''
          });
          
          // Auto-fill customer info
          if (history.customerInfo) {
            setCustomerInfo({
              name: history.customerInfo.name || '',
              phone: history.customerInfo.phone || '',
              email: history.customerInfo.email || ''
            });
          }
          
          // Show VIP badge if applicable
          if (history.isVip) {
            Alert.alert('VIP Customer', `Welcome back! ${history.visits} previous visits`);
          }
        }
      } catch (error) {
        logger.error('Failed to fetch vehicle history:', error);
      }
    }
  };

  // Clear form
  const clearForm = () => {
    setVehicleInfo({
      make: '',
      model: '',
      color: '',
      licensePlate: '',
      year: ''
    });
    setCustomerInfo({
      name: '',
      phone: '',
      email: ''
    });
    setSpecialInstructions('');
    setParkingLocation({
      zone: '',
      spot: ''
    });
  };

  // Render scanner view
  const renderScanner = () => (
    <View style={styles.scannerContainer}>
      <QRCodeScanner
        ref={scannerRef}
        onRead={onScanSuccess}
        flashMode={flashOn ? RNCamera.Constants.FlashMode.torch : RNCamera.Constants.FlashMode.off}
        topContent={
          <View style={styles.scannerHeader}>
            <Text style={styles.scannerTitle}>Scan Ticket QR Code</Text>
            <Text style={styles.scannerSubtitle}>Position the QR code within the frame</Text>
          </View>
        }
        bottomContent={
          <View style={styles.scannerControls}>
            <TouchableOpacity
              style={styles.flashButton}
              onPress={() => setFlashOn(!flashOn)}
            >
              {flashOn ? (
                <FlashlightOff size={24} color="#fff" />
              ) : (
                <Flashlight size={24} color="#fff" />
              )}
            </TouchableOpacity>
            
            <TouchableOpacity
              style={styles.createButton}
              onPress={() => setShowCreateModal(true)}
            >
              <Car size={24} color="#000" />
              <Text style={styles.createButtonText}>New Ticket</Text>
            </TouchableOpacity>
            
            <TouchableOpacity
              style={styles.searchButton}
              onPress={() => setScanMode('search')}
            >
              <Search size={24} color="#fff" />
            </TouchableOpacity>
          </View>
        }
        showMarker={true}
        markerStyle={styles.marker}
        cameraStyle={styles.camera}
      />
      
      {loading && (
        <View style={styles.loadingOverlay}>
          <ActivityIndicator size="large" color="#AEA36D" />
          <Text style={styles.loadingText}>Processing...</Text>
        </View>
      )}
    </View>
  );

  // Render search view
  const renderSearch = () => (
    <View style={styles.searchContainer}>
      <View style={styles.searchHeader}>
        <TextInput
          style={styles.searchInput}
          placeholder="Search by ticket #, license plate, or name"
          placeholderTextColor="#666"
          value={searchQuery}
          onChangeText={setSearchQuery}
          onSubmitEditing={searchTickets}
          autoFocus
        />
        <TouchableOpacity onPress={searchTickets}>
          <Search size={24} color="#AEA36D" />
        </TouchableOpacity>
      </View>
      
      <ScrollView style={styles.searchResults}>
        {searchResults.map(ticket => (
          <TouchableOpacity
            key={ticket.id}
            style={styles.searchResult}
            onPress={() => {
              setScannedTicket(ticket);
              setShowTicketModal(true);
            }}
          >
            <View style={styles.resultHeader}>
              <Text style={styles.ticketNumber}>#{ticket.ticketNumber}</Text>
              <Text style={[styles.status, styles[`status_${ticket.status}`]]}>
                {ticket.status.toUpperCase()}
              </Text>
            </View>
            <Text style={styles.vehicleText}>
              {ticket.vehicleInfo.make} {ticket.vehicleInfo.model} - {ticket.vehicleInfo.color}
            </Text>
            <Text style={styles.plateText}>{ticket.vehicleInfo.licensePlate}</Text>
            <Text style={styles.timeText}>
              {format(new Date(ticket.checkInTime), 'MMM d, h:mm a')}
            </Text>
          </TouchableOpacity>
        ))}
        
        {searchResults.length === 0 && searchQuery && (
          <Text style={styles.noResults}>No tickets found</Text>
        )}
      </ScrollView>
      
      <TouchableOpacity
        style={styles.backButton}
        onPress={() => setScanMode('scan')}
      >
        <Text style={styles.backButtonText}>Back to Scanner</Text>
      </TouchableOpacity>
    </View>
  );

  // Render ticket details modal
  const renderTicketModal = () => (
    <Modal
      visible={showTicketModal}
      animationType="slide"
      transparent={true}
    >
      <View style={styles.modalOverlay}>
        <View style={styles.modalContent}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Ticket Details</Text>
            <TouchableOpacity onPress={() => setShowTicketModal(false)}>
              <X size={24} color="#666" />
            </TouchableOpacity>
          </View>
          
          {scannedTicket && (
            <ScrollView style={styles.ticketDetails}>
              <View style={styles.detailSection}>
                <Text style={styles.ticketNumberLarge}>#{scannedTicket.ticketNumber}</Text>
                <Text style={[styles.statusLarge, styles[`status_${scannedTicket.status}`]]}>
                  {scannedTicket.status.replace('_', ' ').toUpperCase()}
                </Text>
              </View>
              
              <View style={styles.detailSection}>
                <Text style={styles.sectionTitle}>Vehicle</Text>
                <View style={styles.detailRow}>
                  <Car size={20} color="#666" />
                  <Text style={styles.detailText}>
                    {scannedTicket.vehicleInfo.year} {scannedTicket.vehicleInfo.make} {scannedTicket.vehicleInfo.model}
                  </Text>
                </View>
                <View style={styles.detailRow}>
                  <Text style={styles.labelText}>Color:</Text>
                  <Text style={styles.detailText}>{scannedTicket.vehicleInfo.color}</Text>
                </View>
                <View style={styles.detailRow}>
                  <Text style={styles.labelText}>Plate:</Text>
                  <Text style={styles.detailText}>{scannedTicket.vehicleInfo.licensePlate}</Text>
                </View>
              </View>
              
              <View style={styles.detailSection}>
                <Text style={styles.sectionTitle}>Customer</Text>
                <View style={styles.detailRow}>
                  <User size={20} color="#666" />
                  <Text style={styles.detailText}>{scannedTicket.customerInfo.name || 'Guest'}</Text>
                  {scannedTicket.customerInfo.isVip && (
                    <Text style={styles.vipBadge}>VIP</Text>
                  )}
                </View>
                <View style={styles.detailRow}>
                  <Phone size={20} color="#666" />
                  <Text style={styles.detailText}>{scannedTicket.customerInfo.phone}</Text>
                </View>
              </View>
              
              {scannedTicket.parkingLocation && (
                <View style={styles.detailSection}>
                  <Text style={styles.sectionTitle}>Parking Location</Text>
                  <View style={styles.detailRow}>
                    <MapPin size={20} color="#666" />
                    <Text style={styles.detailText}>
                      Zone {scannedTicket.parkingLocation.zone} - Spot {scannedTicket.parkingLocation.spot}
                    </Text>
                  </View>
                </View>
              )}
              
              <View style={styles.detailSection}>
                <Text style={styles.sectionTitle}>Time</Text>
                <View style={styles.detailRow}>
                  <Clock size={20} color="#666" />
                  <Text style={styles.detailText}>
                    Check In: {format(new Date(scannedTicket.checkInTime), 'h:mm a')}
                  </Text>
                </View>
                {scannedTicket.checkOutTime && (
                  <View style={styles.detailRow}>
                    <Clock size={20} color="#666" />
                    <Text style={styles.detailText}>
                      Check Out: {format(new Date(scannedTicket.checkOutTime), 'h:mm a')}
                    </Text>
                  </View>
                )}
                <View style={styles.detailRow}>
                  <Text style={styles.labelText}>Duration:</Text>
                  <Text style={styles.detailText}>
                    {TicketManagementService.calculateDuration(scannedTicket.checkInTime).formatted}
                  </Text>
                </View>
              </View>
              
              {scannedTicket.specialInstructions && (
                <View style={styles.detailSection}>
                  <Text style={styles.sectionTitle}>Special Instructions</Text>
                  <Text style={styles.instructionsText}>{scannedTicket.specialInstructions}</Text>
                </View>
              )}
              
              {scannedTicket.damages && scannedTicket.damages.length > 0 && (
                <View style={styles.detailSection}>
                  <Text style={styles.sectionTitle}>Damage Reports</Text>
                  {scannedTicket.damages.map((damage, index) => (
                    <View key={damage.id} style={styles.damageItem}>
                      <AlertTriangle size={20} color="#FF9500" />
                      <Text style={styles.damageText}>
                        {damage.type} - {damage.location} ({damage.severity})
                      </Text>
                    </View>
                  ))}
                </View>
              )}
            </ScrollView>
          )}
          
          <View style={styles.modalFooter}>
            {scannedTicket?.status === 'parked' && (
              <TouchableOpacity
                style={[styles.actionButton, styles.retrieveButton]}
                onPress={async () => {
                  await onScanSuccess({ data: scannedTicket.id });
                  setShowTicketModal(false);
                }}
              >
                <Text style={styles.actionButtonText}>Retrieve Vehicle</Text>
              </TouchableOpacity>
            )}
            
            {scannedTicket?.status === 'retrieved' && (
              <TouchableOpacity
                style={[styles.actionButton, styles.completeButton]}
                onPress={() => {
                  // Navigate to payment screen
                  navigation.navigate('Payment', { ticket: scannedTicket });
                  setShowTicketModal(false);
                }}
              >
                <DollarSign size={20} color="#fff" />
                <Text style={styles.actionButtonText}>Process Payment</Text>
              </TouchableOpacity>
            )}
          </View>
        </View>
      </View>
    </Modal>
  );

  // Render create ticket modal
  const renderCreateModal = () => (
    <Modal
      visible={showCreateModal}
      animationType="slide"
      transparent={true}
    >
      <KeyboardAvoidingView 
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.modalOverlay}
      >
        <View style={styles.createModalContent}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>New Valet Ticket</Text>
            <TouchableOpacity onPress={() => setShowCreateModal(false)}>
              <X size={24} color="#666" />
            </TouchableOpacity>
          </View>
          
          <ScrollView style={styles.formContainer}>
            <View style={styles.formSection}>
              <Text style={styles.formSectionTitle}>Vehicle Information</Text>
              
              <TextInput
                style={styles.input}
                placeholder="License Plate *"
                placeholderTextColor="#666"
                value={vehicleInfo.licensePlate}
                onChangeText={handleLicensePlateChange}
                autoCapitalize="characters"
              />
              
              <View style={styles.inputRow}>
                <TextInput
                  style={[styles.input, styles.halfInput]}
                  placeholder="Make"
                  placeholderTextColor="#666"
                  value={vehicleInfo.make}
                  onChangeText={(text) => setVehicleInfo({ ...vehicleInfo, make: text })}
                />
                
                <TextInput
                  style={[styles.input, styles.halfInput]}
                  placeholder="Model"
                  placeholderTextColor="#666"
                  value={vehicleInfo.model}
                  onChangeText={(text) => setVehicleInfo({ ...vehicleInfo, model: text })}
                />
              </View>
              
              <View style={styles.inputRow}>
                <TextInput
                  style={[styles.input, styles.halfInput]}
                  placeholder="Color"
                  placeholderTextColor="#666"
                  value={vehicleInfo.color}
                  onChangeText={(text) => setVehicleInfo({ ...vehicleInfo, color: text })}
                />
                
                <TextInput
                  style={[styles.input, styles.halfInput]}
                  placeholder="Year"
                  placeholderTextColor="#666"
                  value={vehicleInfo.year}
                  onChangeText={(text) => setVehicleInfo({ ...vehicleInfo, year: text })}
                  keyboardType="numeric"
                />
              </View>
            </View>
            
            <View style={styles.formSection}>
              <Text style={styles.formSectionTitle}>Customer Information</Text>
              
              <TextInput
                style={styles.input}
                placeholder="Phone Number *"
                placeholderTextColor="#666"
                value={customerInfo.phone}
                onChangeText={(text) => setCustomerInfo({ ...customerInfo, phone: text })}
                keyboardType="phone-pad"
              />
              
              <TextInput
                style={styles.input}
                placeholder="Name (Optional)"
                placeholderTextColor="#666"
                value={customerInfo.name}
                onChangeText={(text) => setCustomerInfo({ ...customerInfo, name: text })}
              />
              
              <TextInput
                style={styles.input}
                placeholder="Email (Optional)"
                placeholderTextColor="#666"
                value={customerInfo.email}
                onChangeText={(text) => setCustomerInfo({ ...customerInfo, email: text })}
                keyboardType="email-address"
              />
            </View>
            
            <View style={styles.formSection}>
              <Text style={styles.formSectionTitle}>Parking Location</Text>
              
              <View style={styles.inputRow}>
                <TextInput
                  style={[styles.input, styles.halfInput]}
                  placeholder="Zone"
                  placeholderTextColor="#666"
                  value={parkingLocation.zone}
                  onChangeText={(text) => setParkingLocation({ ...parkingLocation, zone: text })}
                />
                
                <TextInput
                  style={[styles.input, styles.halfInput]}
                  placeholder="Spot #"
                  placeholderTextColor="#666"
                  value={parkingLocation.spot}
                  onChangeText={(text) => setParkingLocation({ ...parkingLocation, spot: text })}
                />
              </View>
            </View>
            
            <View style={styles.formSection}>
              <Text style={styles.formSectionTitle}>Special Instructions</Text>
              
              <TextInput
                style={[styles.input, styles.textArea]}
                placeholder="Any special requests or notes..."
                placeholderTextColor="#666"
                value={specialInstructions}
                onChangeText={setSpecialInstructions}
                multiline
                numberOfLines={3}
              />
            </View>
          </ScrollView>
          
          <View style={styles.modalFooter}>
            <TouchableOpacity
              style={[styles.footerButton, styles.cancelButton]}
              onPress={() => {
                setShowCreateModal(false);
                clearForm();
              }}
            >
              <Text style={styles.cancelButtonText}>Cancel</Text>
            </TouchableOpacity>
            
            <TouchableOpacity
              style={[styles.footerButton, styles.submitButton]}
              onPress={createTicket}
              disabled={loading}
            >
              {loading ? (
                <ActivityIndicator size="small" color="#000" />
              ) : (
                <>
                  <CheckCircle size={20} color="#000" />
                  <Text style={styles.submitButtonText}>Create Ticket</Text>
                </>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );

  // Render stats bar
  const renderStatsBar = () => (
    <View style={styles.statsBar}>
      <View style={styles.statItem}>
        <Text style={styles.statValue}>{stats?.totalTickets || 0}</Text>
        <Text style={styles.statLabel}>Scanned</Text>
      </View>
      <View style={styles.statItem}>
        <Text style={styles.statValue}>{stats?.activeTickets || 0}</Text>
        <Text style={styles.statLabel}>Active</Text>
      </View>
      <View style={styles.statItem}>
        <Text style={styles.statValue}>${stats?.totalTips || 0}</Text>
        <Text style={styles.statLabel}>Tips</Text>
      </View>
      <View style={styles.statItem}>
        <Text style={styles.statValue}>{stats?.averageTicketTime || 0}m</Text>
        <Text style={styles.statLabel}>Avg Time</Text>
      </View>
    </View>
  );

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <X size={24} color="#AEA36D" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Ticket Scanner</Text>
        <TouchableOpacity onPress={loadStats}>
          <CameraIcon size={24} color="#AEA36D" />
        </TouchableOpacity>
      </View>
      
      {renderStatsBar()}
      
      {scanMode === 'scan' ? renderScanner() : renderSearch()}
      
      {renderTicketModal()}
      {renderCreateModal()}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000'
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: Platform.OS === 'ios' ? 50 : 20,
    paddingHorizontal: 20,
    paddingBottom: 15,
    backgroundColor: '#111',
    borderBottomWidth: 1,
    borderBottomColor: '#333'
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#AEA36D'
  },
  statsBar: {
    flexDirection: 'row',
    backgroundColor: '#1a1a1a',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#333'
  },
  statItem: {
    flex: 1,
    alignItems: 'center'
  },
  statValue: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#AEA36D'
  },
  statLabel: {
    fontSize: 11,
    color: '#666',
    marginTop: 2
  },
  scannerContainer: {
    flex: 1
  },
  camera: {
    flex: 1
  },
  scannerHeader: {
    padding: 20,
    backgroundColor: 'transparent'
  },
  scannerTitle: {
    fontSize: 22,
    fontWeight: 'bold',
    color: '#fff',
    textAlign: 'center'
  },
  scannerSubtitle: {
    fontSize: 14,
    color: '#999',
    textAlign: 'center',
    marginTop: 5
  },
  scannerControls: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
    paddingVertical: 30,
    paddingHorizontal: 20,
    backgroundColor: '#000'
  },
  flashButton: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#333',
    justifyContent: 'center',
    alignItems: 'center'
  },
  createButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#AEA36D',
    paddingHorizontal: 30,
    paddingVertical: 15,
    borderRadius: 25,
    gap: 10
  },
  createButtonText: {
    color: '#000',
    fontSize: 16,
    fontWeight: '600'
  },
  searchButton: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#333',
    justifyContent: 'center',
    alignItems: 'center'
  },
  marker: {
    borderColor: '#AEA36D',
    borderWidth: 2
  },
  loadingOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.8)',
    justifyContent: 'center',
    alignItems: 'center'
  },
  loadingText: {
    color: '#AEA36D',
    marginTop: 10,
    fontSize: 16
  },
  searchContainer: {
    flex: 1,
    padding: 20
  },
  searchHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1a1a1a',
    borderRadius: 10,
    paddingHorizontal: 15,
    marginBottom: 20
  },
  searchInput: {
    flex: 1,
    height: 50,
    color: '#fff',
    fontSize: 16
  },
  searchResults: {
    flex: 1
  },
  searchResult: {
    backgroundColor: '#1a1a1a',
    borderRadius: 10,
    padding: 15,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#333'
  },
  resultHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8
  },
  ticketNumber: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#AEA36D'
  },
  status: {
    fontSize: 11,
    fontWeight: '600',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 4
  },
  status_created: {
    backgroundColor: '#007AFF20',
    color: '#007AFF'
  },
  status_parked: {
    backgroundColor: '#FF950020',
    color: '#FF9500'
  },
  status_retrieved: {
    backgroundColor: '#4CAF5020',
    color: '#4CAF50'
  },
  status_completed: {
    backgroundColor: '#66666620',
    color: '#666'
  },
  vehicleText: {
    fontSize: 14,
    color: '#fff',
    marginBottom: 4
  },
  plateText: {
    fontSize: 14,
    color: '#AEA36D',
    fontWeight: '500',
    marginBottom: 4
  },
  timeText: {
    fontSize: 12,
    color: '#666'
  },
  noResults: {
    textAlign: 'center',
    color: '#666',
    marginTop: 50,
    fontSize: 16
  },
  backButton: {
    backgroundColor: '#333',
    paddingVertical: 15,
    borderRadius: 10,
    alignItems: 'center',
    marginTop: 20
  },
  backButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '500'
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.8)',
    justifyContent: 'flex-end'
  },
  modalContent: {
    backgroundColor: '#1a1a1a',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: height * 0.8
  },
  createModalContent: {
    backgroundColor: '#1a1a1a',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: height * 0.9
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#333'
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#fff'
  },
  ticketDetails: {
    padding: 20
  },
  detailSection: {
    marginBottom: 20
  },
  ticketNumberLarge: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#AEA36D',
    marginBottom: 5
  },
  statusLarge: {
    fontSize: 14,
    fontWeight: '600',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
    alignSelf: 'flex-start'
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#999',
    marginBottom: 10,
    textTransform: 'uppercase'
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
    gap: 10
  },
  labelText: {
    fontSize: 14,
    color: '#666',
    width: 60
  },
  detailText: {
    fontSize: 14,
    color: '#fff',
    flex: 1
  },
  vipBadge: {
    backgroundColor: '#FFD700',
    color: '#000',
    fontSize: 11,
    fontWeight: 'bold',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 4
  },
  instructionsText: {
    fontSize: 14,
    color: '#fff',
    backgroundColor: '#111',
    padding: 10,
    borderRadius: 8
  },
  damageItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 8
  },
  damageText: {
    fontSize: 14,
    color: '#FF9500'
  },
  modalFooter: {
    flexDirection: 'row',
    padding: 20,
    gap: 15,
    borderTopWidth: 1,
    borderTopColor: '#333'
  },
  actionButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 15,
    borderRadius: 10,
    gap: 8
  },
  retrieveButton: {
    backgroundColor: '#007AFF'
  },
  completeButton: {
    backgroundColor: '#4CAF50'
  },
  actionButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600'
  },
  formContainer: {
    padding: 20,
    maxHeight: height * 0.6
  },
  formSection: {
    marginBottom: 25
  },
  formSectionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#AEA36D',
    marginBottom: 15
  },
  input: {
    backgroundColor: '#111',
    borderRadius: 10,
    paddingHorizontal: 15,
    paddingVertical: 12,
    color: '#fff',
    fontSize: 14,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#333'
  },
  inputRow: {
    flexDirection: 'row',
    gap: 12
  },
  halfInput: {
    flex: 1
  },
  textArea: {
    minHeight: 80,
    textAlignVertical: 'top'
  },
  footerButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 15,
    borderRadius: 10,
    gap: 8
  },
  cancelButton: {
    backgroundColor: '#333'
  },
  submitButton: {
    backgroundColor: '#AEA36D'
  },
  cancelButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '500'
  },
  submitButtonText: {
    color: '#000',
    fontSize: 16,
    fontWeight: '600'
  }
});

export default TicketScannerScreen;