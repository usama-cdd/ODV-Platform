/**
 * LOCATION TICKET DASHBOARD - GSeat Ticketing
 * Real-time parking lot management for a specific location
 * Shows all parked cars, requests, and delivery status
 * 
 * Core operational view for valet teams
 */

import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  Alert,
  TextInput,
  Modal,
  StyleSheet,
  Dimensions,
  Platform,
  ActivityIndicator,
  FlatList,
  SectionList
} from 'react-native';
import {
  Car,
  Clock,
  MapPin,
  Phone,
  User,
  Search,
  Filter,
  Bell,
  CheckCircle,
  AlertCircle,
  ArrowUpCircle,
  ArrowDownCircle,
  Key,
  Timer,
  DollarSign,
  MessageSquare,
  ChevronRight,
  Users,
  Zap
} from 'lucide-react-native';
import { format, differenceInMinutes } from 'date-fns';

import TicketManagementService from '../services/tickets/TicketManagementService';
import ValetProfileService from '../services/ValetProfileService';
import { supabase } from '../utils/supabase';
import logger from '../utils/logger/LoggerService';

const { width, height } = Dimensions.get('window');

const TICKET_CATEGORIES = {
  REQUESTED: 'requested',      // Customer requested car
  RETRIEVING: 'retrieving',    // Valet getting car
  READY: 'ready',             // Car at valet stand
  DELIVERING: 'delivering',     // Being delivered to customer
  PARKED: 'parked',           // Currently parked
  COMPLETED: 'completed'       // Completed today
};

const URGENCY_LEVELS = {
  URGENT: { minutes: 5, color: '#FF3B30', label: 'URGENT' },
  SOON: { minutes: 10, color: '#FF9500', label: 'SOON' },
  NORMAL: { minutes: 15, color: '#34C759', label: 'NORMAL' }
};

const LocationTicketDashboard = ({ navigation, route }) => {
  const { user, location } = route.params || {};
  
  // State
  const [tickets, setTickets] = useState({
    requested: [],
    retrieving: [],
    ready: [],
    delivering: [],
    parked: [],
    completed: []
  });
  const [selectedTicket, setSelectedTicket] = useState(null);
  const [showTicketModal, setShowTicketModal] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterZone, setFilterZone] = useState('all');
  const [stats, setStats] = useState({
    totalParked: 0,
    averageWaitTime: 0,
    activeRequests: 0,
    readyForPickup: 0,
    totalToday: 0,
    currentOccupancy: 0
  });
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [activeValets, setActiveValets] = useState([]);
  const [parkingZones, setParkingZones] = useState([]);
  
  // Refs
  const ticketSubscription = useRef(null);
  const autoRefreshInterval = useRef(null);

  // Initialize
  useEffect(() => {
    if (location?.id) {
      loadLocationData();
      subscribeToTickets();
      startAutoRefresh();
    }

    return () => {
      if (ticketSubscription.current) {
        ticketSubscription.current.unsubscribe();
      }
      if (autoRefreshInterval.current) {
        clearInterval(autoRefreshInterval.current);
      }
    };
  }, [location?.id]);

  // Load location data
  const loadLocationData = async () => {
    try {
      setLoading(true);
      
      // Get all tickets for this location
      const { data: ticketData, error: ticketError } = await supabase
        .from('tickets')
        .select('*')
        .eq('locationId', location.id)
        .gte('checkInTime', new Date().setHours(0, 0, 0, 0))
        .order('checkInTime', { ascending: false });

      if (ticketError) throw ticketError;

      // Categorize tickets
      const categorized = categorizeTickets(ticketData || []);
      setTickets(categorized);

      // Calculate stats
      const statsData = calculateStats(ticketData || []);
      setStats(statsData);

      // Get active valets at this location
      const { data: valetData, error: valetError } = await supabase
        .from('active_valets')
        .select('*')
        .eq('locationId', location.id)
        .eq('status', 'on_duty');

      if (valetError) throw valetError;
      setActiveValets(valetData || []);

      // Get parking zones
      const { data: zoneData, error: zoneError } = await supabase
        .from('parking_zones')
        .select('*')
        .eq('locationId', location.id)
        .order('zone_name');

      if (zoneError) throw zoneError;
      setParkingZones(zoneData || []);

    } catch (error) {
      logger.error('Failed to load location data:', error);
      Alert.alert('Error', 'Failed to load parking data');
    } finally {
      setLoading(false);
    }
  };

  // Categorize tickets by status
  const categorizeTickets = (ticketList) => {
    const categories = {
      requested: [],
      retrieving: [],
      ready: [],
      delivering: [],
      parked: [],
      completed: []
    };

    ticketList.forEach(ticket => {
      // Add urgency level
      ticket.urgency = getUrgencyLevel(ticket);
      
      switch (ticket.status) {
        case 'requested':
          categories.requested.push(ticket);
          break;
        case 'retrieving':
          categories.retrieving.push(ticket);
          break;
        case 'ready':
          categories.ready.push(ticket);
          break;
        case 'delivering':
          categories.delivering.push(ticket);
          break;
        case 'parked':
        case 'scanned_in':
          categories.parked.push(ticket);
          break;
        case 'completed':
        case 'scanned_out':
          categories.completed.push(ticket);
          break;
      }
    });

    // Sort by urgency and time
    categories.requested.sort((a, b) => {
      if (a.urgency.minutes !== b.urgency.minutes) {
        return a.urgency.minutes - b.urgency.minutes;
      }
      return new Date(a.requestedAt) - new Date(b.requestedAt);
    });

    return categories;
  };

  // Get urgency level for ticket
  const getUrgencyLevel = (ticket) => {
    if (!ticket.requestedAt) return URGENCY_LEVELS.NORMAL;
    
    const waitTime = differenceInMinutes(new Date(), new Date(ticket.requestedAt));
    
    if (waitTime >= 10) return URGENCY_LEVELS.URGENT;
    if (waitTime >= 5) return URGENCY_LEVELS.SOON;
    return URGENCY_LEVELS.NORMAL;
  };

  // Calculate statistics
  const calculateStats = (ticketList) => {
    const now = new Date();
    const activeTickets = ticketList.filter(t => t.status !== 'completed');
    const completedTickets = ticketList.filter(t => t.status === 'completed');
    
    // Calculate average wait time
    let totalWaitTime = 0;
    let waitCount = 0;
    
    completedTickets.forEach(ticket => {
      if (ticket.requestedAt && ticket.deliveredAt) {
        const waitTime = differenceInMinutes(
          new Date(ticket.deliveredAt),
          new Date(ticket.requestedAt)
        );
        totalWaitTime += waitTime;
        waitCount++;
      }
    });

    return {
      totalParked: activeTickets.filter(t => 
        ['parked', 'scanned_in'].includes(t.status)
      ).length,
      averageWaitTime: waitCount > 0 ? Math.round(totalWaitTime / waitCount) : 0,
      activeRequests: activeTickets.filter(t => 
        ['requested', 'retrieving'].includes(t.status)
      ).length,
      readyForPickup: activeTickets.filter(t => t.status === 'ready').length,
      totalToday: ticketList.length,
      currentOccupancy: Math.round((activeTickets.length / (location?.capacity || 100)) * 100)
    };
  };

  // Subscribe to real-time updates
  const subscribeToTickets = () => {
    ticketSubscription.current = supabase
      .channel(`location_${location.id}`)
      .on('postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'tickets',
          filter: `locationId=eq.${location.id}`
        },
        payload => {
          logger.info('Ticket update:', payload);
          handleTicketUpdate(payload);
        }
      )
      .subscribe();
  };

  // Handle real-time ticket updates
  const handleTicketUpdate = (payload) => {
    const { eventType, new: newTicket, old: oldTicket } = payload;
    
    switch (eventType) {
      case 'INSERT':
        // New ticket created
        playNotificationSound();
        showNotification('New Ticket', `${newTicket.vehicleInfo?.make} ${newTicket.vehicleInfo?.model}`);
        break;
      
      case 'UPDATE':
        // Ticket status changed
        if (newTicket.status === 'requested' && oldTicket?.status !== 'requested') {
          playAlertSound();
          showNotification('Car Requested', `${newTicket.vehicleInfo?.licensePlate}`);
        }
        break;
    }
    
    // Reload data
    loadLocationData();
  };

  // Start auto-refresh
  const startAutoRefresh = () => {
    autoRefreshInterval.current = setInterval(() => {
      loadLocationData();
    }, 30000); // Refresh every 30 seconds
  };

  // Handle refresh
  const handleRefresh = async () => {
    setRefreshing(true);
    await loadLocationData();
    setRefreshing(false);
  };

  // Request vehicle retrieval
  const requestVehicle = async (ticket) => {
    Alert.alert(
      'Request Vehicle',
      `Request ${ticket.vehicleInfo.make} ${ticket.vehicleInfo.model} (${ticket.vehicleInfo.licensePlate})?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Request',
          onPress: async () => {
            try {
              const { data, error } = await supabase
                .from('tickets')
                .update({
                  status: 'requested',
                  requestedAt: new Date().toISOString(),
                  requestedBy: user.id
                })
                .eq('id', ticket.id);

              if (error) throw error;

              // Send notification to valets
              await notifyValets(ticket, 'requested');
              
              Alert.alert('Success', 'Vehicle requested. A valet will retrieve it shortly.');
              loadLocationData();
            } catch (error) {
              Alert.alert('Error', 'Failed to request vehicle');
            }
          }
        }
      ]
    );
  };

  // Mark vehicle as retrieving
  const markRetrieving = async (ticket) => {
    try {
      const { data, error } = await supabase
        .from('tickets')
        .update({
          status: 'retrieving',
          retrievingStartedAt: new Date().toISOString(),
          retrievingValetId: user.id
        })
        .eq('id', ticket.id);

      if (error) throw error;

      Alert.alert('Success', 'You are now retrieving this vehicle');
      loadLocationData();
    } catch (error) {
      Alert.alert('Error', 'Failed to update status');
    }
  };

  // Mark vehicle as ready
  const markReady = async (ticket) => {
    try {
      // Get current valet ID
      const valetId = await ValetProfileService.getCurrentValetId();

      const { data, error } = await supabase
        .from('tickets')
        .update({
          status: 'ready',
          readyAt: new Date().toISOString(),
          readyLocation: 'Valet Stand',
          marked_ready_by: valetId,
          marked_ready_at: new Date().toISOString(),
        })
        .eq('id', ticket.id);

      if (error) throw error;

      // Notify customer
      await notifyCustomer(ticket, 'ready');

      Alert.alert('Success', 'Vehicle is ready for pickup');
      loadLocationData();
    } catch (error) {
      Alert.alert('Error', 'Failed to update status');
    }
  };

  // Mark vehicle as delivered with tip prompt
  const markDelivered = async (ticket) => {
    try {
      // Prompt for cash tip before marking as delivered
      Alert.prompt(
        '💰 Cash Tip Received?',
        'Enter any cash tip amount (leave blank if no tip)',
        [
          {
            text: 'No Tip',
            onPress: async () => {
              await updateTicketToDelivered(ticket, 0);
            },
            style: 'cancel'
          },
          {
            text: 'Add Tip',
            onPress: async (tipAmount) => {
              const amount = parseFloat(tipAmount) || 0;
              await updateTicketToDelivered(ticket, amount);
            }
          }
        ],
        'plain-text',
        '',
        'numeric'
      );
    } catch (error) {
      Alert.alert('Error', 'Failed to update status');
    }
  };

  // Helper function to update ticket to delivered with optional tip
  const updateTicketToDelivered = async (ticket, tipAmount = 0) => {
    try {
      const updateData = {
        status: 'delivered',
        delivered_at: new Date().toISOString(),
        delivered_by: user.id,
      };

      // Add tip information if provided
      if (tipAmount > 0) {
        updateData.tip_amount = tipAmount;
        updateData.tip_method = 'cash';
        updateData.tip_received_at = new Date().toISOString();
        updateData.tip_received_by = user.id;
      }

      const { data, error } = await supabase
        .from('tickets')
        .update(updateData)
        .eq('id', ticket.id);

      if (error) throw error;

      // Show success message
      const tipMessage = tipAmount > 0 ? ` with $${tipAmount.toFixed(2)} cash tip` : '';
      Alert.alert(
        '✅ Vehicle Delivered',
        `Vehicle delivered to customer${tipMessage}`,
        [{text: 'OK'}]
      );

      loadLocationData();
    } catch (error) {
      console.error('Error updating ticket to delivered:', error);
      Alert.alert('Error', 'Failed to mark vehicle as delivered');
    }
  };

  // Complete delivery
  const completeDelivery = async (ticket) => {
    navigation.navigate('PaymentScreen', {
      ticket,
      onComplete: () => {
        loadLocationData();
        setShowTicketModal(false);
      }
    });
  };

  // Notify valets
  const notifyValets = async (ticket, type) => {
    // This would send push notifications to all active valets
    logger.info(`Notifying valets: ${type} - ${ticket.id}`);
  };

  // Notify customer
  const notifyCustomer = async (ticket, type) => {
    // This would send SMS to customer
    logger.info(`Notifying customer: ${type} - ${ticket.customerInfo?.phone}`);
  };

  // Play notification sound
  const playNotificationSound = () => {
    // Play sound for new ticket
  };

  // Play alert sound
  const playAlertSound = () => {
    // Play sound for urgent request
  };

  // Show notification
  const showNotification = (title, message) => {
    // Show local notification
    Alert.alert(title, message);
  };

  // Search tickets
  const searchTickets = (query) => {
    if (!query) return tickets;
    
    const filtered = {};
    Object.keys(tickets).forEach(category => {
      filtered[category] = tickets[category].filter(ticket =>
        ticket.vehicleInfo?.licensePlate?.toLowerCase().includes(query.toLowerCase()) ||
        ticket.vehicleInfo?.make?.toLowerCase().includes(query.toLowerCase()) ||
        ticket.vehicleInfo?.model?.toLowerCase().includes(query.toLowerCase()) ||
        ticket.ticketNumber?.includes(query) ||
        ticket.customerInfo?.name?.toLowerCase().includes(query.toLowerCase())
      );
    });
    
    return filtered;
  };

  // Filter by zone
  const filterByZone = (ticketList) => {
    if (filterZone === 'all') return ticketList;
    
    const filtered = {};
    Object.keys(ticketList).forEach(category => {
      filtered[category] = ticketList[category].filter(ticket =>
        ticket.parkingLocation?.zone === filterZone
      );
    });
    
    return filtered;
  };

  // Get display tickets
  const getDisplayTickets = () => {
    let displayTickets = tickets;
    
    if (searchQuery) {
      displayTickets = searchTickets(searchQuery);
    }
    
    if (filterZone !== 'all') {
      displayTickets = filterByZone(displayTickets);
    }
    
    return displayTickets;
  };

  // Render ticket card
  const renderTicketCard = (ticket, category) => {
    const waitTime = ticket.requestedAt ? 
      differenceInMinutes(new Date(), new Date(ticket.requestedAt)) : 0;
    
    return (
      <TouchableOpacity
        key={ticket.id}
        style={[styles.ticketCard,
          category === TICKET_CATEGORIES.REQUESTED && styles.requestedCard,
          category === TICKET_CATEGORIES.READY && styles.readyCard
        ]}
        onPress={() => {
          setSelectedTicket(ticket);
          setShowTicketModal(true);
        }}
      >
        <View style={styles.ticketHeader}>
          <View style={styles.ticketVehicle}>
            <Car size={20} color="#fff" />
            <Text style={styles.vehicleText}>
              {ticket.vehicleInfo?.make} {ticket.vehicleInfo?.model}
            </Text>
          </View>
          {ticket.urgency && category === TICKET_CATEGORIES.REQUESTED && (
            <View style={[styles.urgencyBadge, { backgroundColor: ticket.urgency.color }]}>
              <Text style={styles.urgencyText}>{ticket.urgency.label}</Text>
            </View>
          )}
        </View>
        
        <View style={styles.ticketInfo}>
          <View style={styles.infoRow}>
            <Text style={styles.plateNumber}>{ticket.vehicleInfo?.licensePlate}</Text>
            <Text style={styles.ticketNumber}>#{ticket.ticketNumber}</Text>
          </View>
          
          {ticket.parkingLocation && (
            <View style={styles.infoRow}>
              <MapPin size={14} color="#999" />
              <Text style={styles.locationText}>
                Zone {ticket.parkingLocation.zone} - Spot {ticket.parkingLocation.spot}
              </Text>
            </View>
          )}
          
          {waitTime > 0 && category === TICKET_CATEGORIES.REQUESTED && (
            <View style={styles.infoRow}>
              <Clock size={14} color="#FF9500" />
              <Text style={styles.waitTimeText}>
                Waiting {waitTime} min
              </Text>
            </View>
          )}
          
          {ticket.customerInfo?.isVip && (
            <View style={styles.vipBadge}>
              <Text style={styles.vipText}>VIP</Text>
            </View>
          )}
        </View>
        
        <View style={styles.ticketActions}>
          {category === TICKET_CATEGORIES.REQUESTED && (
            <TouchableOpacity
              style={styles.actionButton}
              onPress={() => markRetrieving(ticket)}
            >
              <ArrowUpCircle size={20} color="#fff" />
              <Text style={styles.actionText}>Get Car</Text>
            </TouchableOpacity>
          )}
          
          {category === TICKET_CATEGORIES.RETRIEVING && (
            <TouchableOpacity
              style={styles.actionButton}
              onPress={() => markReady(ticket)}
            >
              <CheckCircle size={20} color="#fff" />
              <Text style={styles.actionText}>Mark Ready</Text>
            </TouchableOpacity>
          )}
          
          {category === TICKET_CATEGORIES.READY && (
            <TouchableOpacity
              style={styles.actionButton}
              onPress={() => markDelivered(ticket)}
            >
              <Key size={20} color="#fff" />
              <Text style={styles.actionText}>Deliver</Text>
            </TouchableOpacity>
          )}
          
          {category === TICKET_CATEGORIES.DELIVERING && (
            <TouchableOpacity
              style={[styles.actionButton, styles.completeButton]}
              onPress={() => completeDelivery(ticket)}
            >
              <DollarSign size={20} color="#000" />
              <Text style={[styles.actionText, styles.completeText]}>Complete</Text>
            </TouchableOpacity>
          )}
        </View>
      </TouchableOpacity>
    );
  };

  // Render category section
  const renderCategorySection = (title, category, data, color) => {
    if (data.length === 0 && !['parked', 'requested'].includes(category)) {
      return null;
    }
    
    return (
      <View style={styles.categorySection}>
        <View style={[styles.categoryHeader, { borderLeftColor: color }]}>
          <Text style={styles.categoryTitle}>{title}</Text>
          <Text style={styles.categoryCount}>{data.length}</Text>
        </View>
        
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          <View style={styles.categoryCards}>
            {data.length > 0 ? (
              data.map(ticket => renderTicketCard(ticket, category))
            ) : (
              <View style={styles.emptyCategory}>
                <Text style={styles.emptyCategoryText}>No {title.toLowerCase()}</Text>
              </View>
            )}
          </View>
        </ScrollView>
      </View>
    );
  };

  // Render stats bar
  const renderStatsBar = () => (
    <View style={styles.statsBar}>
      <View style={styles.statItem}>
        <Car size={16} color="#AEA36D" />
        <Text style={styles.statValue}>{stats.totalParked}</Text>
        <Text style={styles.statLabel}>Parked</Text>
      </View>
      
      <View style={styles.statItem}>
        <Clock size={16} color="#FF9500" />
        <Text style={styles.statValue}>{stats.averageWaitTime}m</Text>
        <Text style={styles.statLabel}>Avg Wait</Text>
      </View>
      
      <View style={styles.statItem}>
        <Bell size={16} color="#FF3B30" />
        <Text style={styles.statValue}>{stats.activeRequests}</Text>
        <Text style={styles.statLabel}>Requests</Text>
      </View>
      
      <View style={styles.statItem}>
        <CheckCircle size={16} color="#34C759" />
        <Text style={styles.statValue}>{stats.readyForPickup}</Text>
        <Text style={styles.statLabel}>Ready</Text>
      </View>
      
      <View style={styles.statItem}>
        <Users size={16} color="#007AFF" />
        <Text style={styles.statValue}>{activeValets.length}</Text>
        <Text style={styles.statLabel}>Valets</Text>
      </View>
    </View>
  );

  // Render ticket modal
  const renderTicketModal = () => {
    if (!selectedTicket) return null;
    
    return (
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
                <Text style={styles.closeButton}>✕</Text>
              </TouchableOpacity>
            </View>
            
            <ScrollView style={styles.modalBody}>
              {/* Ticket details here - similar to previous implementation */}
              <View style={styles.detailSection}>
                <Text style={styles.ticketNumberLarge}>#{selectedTicket.ticketNumber}</Text>
                <Text style={styles.statusBadge}>{selectedTicket.status.toUpperCase()}</Text>
              </View>
              
              <View style={styles.detailSection}>
                <Text style={styles.sectionTitle}>Vehicle</Text>
                <Text style={styles.vehicleInfoText}>
                  {selectedTicket.vehicleInfo?.year} {selectedTicket.vehicleInfo?.make} {selectedTicket.vehicleInfo?.model}
                </Text>
                <Text style={styles.plateText}>
                  {selectedTicket.vehicleInfo?.licensePlate}
                </Text>
              </View>
              
              {selectedTicket.customerInfo && (
                <View style={styles.detailSection}>
                  <Text style={styles.sectionTitle}>Customer</Text>
                  <TouchableOpacity style={styles.customerRow}>
                    <User size={20} color="#666" />
                    <Text style={styles.customerName}>
                      {selectedTicket.customerInfo.name || 'Guest'}
                    </Text>
                  </TouchableOpacity>
                  
                  <TouchableOpacity 
                    style={styles.customerRow}
                    onPress={() => {
                      // Call customer
                    }}
                  >
                    <Phone size={20} color="#007AFF" />
                    <Text style={styles.phoneNumber}>
                      {selectedTicket.customerInfo.phone}
                    </Text>
                  </TouchableOpacity>
                </View>
              )}
              
              {selectedTicket.specialInstructions && (
                <View style={styles.detailSection}>
                  <Text style={styles.sectionTitle}>Special Instructions</Text>
                  <Text style={styles.instructionsText}>
                    {selectedTicket.specialInstructions}
                  </Text>
                </View>
              )}
            </ScrollView>
            
            <View style={styles.modalFooter}>
              {selectedTicket.status === 'parked' && (
                <TouchableOpacity
                  style={styles.primaryButton}
                  onPress={() => {
                    requestVehicle(selectedTicket);
                    setShowTicketModal(false);
                  }}
                >
                  <Bell size={20} color="#000" />
                  <Text style={styles.primaryButtonText}>Request Vehicle</Text>
                </TouchableOpacity>
              )}
            </View>
          </View>
        </View>
      </Modal>
    );
  };

  const displayTickets = getDisplayTickets();

  if (loading && !refreshing) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#AEA36D" />
        <Text style={styles.loadingText}>Loading parking lot...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <View>
          <Text style={styles.headerTitle}>{location?.name || 'Parking Lot'}</Text>
          <Text style={styles.headerSubtitle}>
            {stats.currentOccupancy}% Capacity • {stats.totalToday} Today
          </Text>
        </View>
        <TouchableOpacity onPress={() => navigation.navigate('NewTicket', { location })}>
          <Car size={24} color="#AEA36D" />
        </TouchableOpacity>
      </View>
      
      {renderStatsBar()}
      
      <View style={styles.searchBar}>
        <View style={styles.searchInput}>
          <Search size={20} color="#666" />
          <TextInput
            style={styles.searchField}
            placeholder="Search by plate, ticket #, or name..."
            placeholderTextColor="#666"
            value={searchQuery}
            onChangeText={setSearchQuery}
          />
        </View>
        
        <TouchableOpacity style={styles.filterButton}>
          <Filter size={20} color="#AEA36D" />
        </TouchableOpacity>
      </View>
      
      <ScrollView
        style={styles.content}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={handleRefresh} />
        }
      >
        {/* Urgent Requests */}
        {displayTickets.requested.length > 0 && (
          renderCategorySection('Requested', TICKET_CATEGORIES.REQUESTED, displayTickets.requested, '#FF3B30')
        )}
        
        {/* Being Retrieved */}
        {displayTickets.retrieving.length > 0 && (
          renderCategorySection('Retrieving', TICKET_CATEGORIES.RETRIEVING, displayTickets.retrieving, '#FF9500')
        )}
        
        {/* Ready for Pickup */}
        {renderCategorySection('Ready for Pickup', TICKET_CATEGORIES.READY, displayTickets.ready, '#34C759')}
        
        {/* Being Delivered */}
        {displayTickets.delivering.length > 0 && (
          renderCategorySection('Delivering', TICKET_CATEGORIES.DELIVERING, displayTickets.delivering, '#007AFF')
        )}
        
        {/* Currently Parked */}
        {renderCategorySection('Parked Vehicles', TICKET_CATEGORIES.PARKED, displayTickets.parked, '#666')}
        
        {/* Completed Today */}
        {displayTickets.completed.length > 0 && (
          renderCategorySection('Completed', TICKET_CATEGORIES.COMPLETED, displayTickets.completed.slice(0, 10), '#333')
        )}
      </ScrollView>
      
      {renderTicketModal()}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000'
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#000'
  },
  loadingText: {
    color: '#AEA36D',
    marginTop: 10,
    fontSize: 16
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
    fontSize: 24,
    fontWeight: 'bold',
    color: '#AEA36D'
  },
  headerSubtitle: {
    fontSize: 14,
    color: '#666',
    marginTop: 2
  },
  statsBar: {
    flexDirection: 'row',
    backgroundColor: '#1a1a1a',
    paddingVertical: 15,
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
    color: '#fff',
    marginTop: 4
  },
  statLabel: {
    fontSize: 11,
    color: '#666',
    marginTop: 2
  },
  searchBar: {
    flexDirection: 'row',
    padding: 15,
    gap: 10,
    backgroundColor: '#111'
  },
  searchInput: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1a1a1a',
    borderRadius: 10,
    paddingHorizontal: 15,
    borderWidth: 1,
    borderColor: '#333'
  },
  searchField: {
    flex: 1,
    height: 44,
    color: '#fff',
    fontSize: 14,
    marginLeft: 10
  },
  filterButton: {
    width: 44,
    height: 44,
    backgroundColor: '#1a1a1a',
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#333'
  },
  content: {
    flex: 1
  },
  categorySection: {
    marginBottom: 20
  },
  categoryHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 10,
    backgroundColor: '#111',
    borderLeftWidth: 3
  },
  categoryTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#fff'
  },
  categoryCount: {
    fontSize: 14,
    fontWeight: '600',
    color: '#AEA36D',
    backgroundColor: '#1a1a1a',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12
  },
  categoryCards: {
    flexDirection: 'row',
    paddingHorizontal: 20,
    paddingVertical: 10,
    gap: 15
  },
  ticketCard: {
    width: 280,
    backgroundColor: '#1a1a1a',
    borderRadius: 12,
    padding: 15,
    borderWidth: 1,
    borderColor: '#333'
  },
  requestedCard: {
    borderColor: '#FF3B30',
    backgroundColor: '#FF3B3010'
  },
  readyCard: {
    borderColor: '#34C759',
    backgroundColor: '#34C75910'
  },
  ticketHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10
  },
  ticketVehicle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8
  },
  vehicleText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#fff'
  },
  urgencyBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 4
  },
  urgencyText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#fff'
  },
  ticketInfo: {
    marginBottom: 12
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 6,
    gap: 6
  },
  plateNumber: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#AEA36D',
    flex: 1
  },
  ticketNumber: {
    fontSize: 12,
    color: '#666'
  },
  locationText: {
    fontSize: 13,
    color: '#999'
  },
  waitTimeText: {
    fontSize: 13,
    color: '#FF9500',
    fontWeight: '500'
  },
  vipBadge: {
    position: 'absolute',
    top: -5,
    right: 0,
    backgroundColor: '#FFD700',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 4
  },
  vipText: {
    fontSize: 10,
    fontWeight: 'bold',
    color: '#000'
  },
  ticketActions: {
    flexDirection: 'row',
    gap: 10
  },
  actionButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#333',
    paddingVertical: 10,
    borderRadius: 8,
    gap: 6
  },
  completeButton: {
    backgroundColor: '#AEA36D'
  },
  actionText: {
    fontSize: 14,
    fontWeight: '500',
    color: '#fff'
  },
  completeText: {
    color: '#000'
  },
  emptyCategory: {
    width: 280,
    height: 100,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#1a1a1a',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#333',
    borderStyle: 'dashed'
  },
  emptyCategoryText: {
    color: '#666',
    fontSize: 14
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
    maxHeight: '80%'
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
  closeButton: {
    fontSize: 24,
    color: '#666'
  },
  modalBody: {
    padding: 20
  },
  detailSection: {
    marginBottom: 20
  },
  ticketNumberLarge: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#AEA36D'
  },
  statusBadge: {
    fontSize: 12,
    fontWeight: '600',
    color: '#fff',
    backgroundColor: '#333',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 4,
    alignSelf: 'flex-start',
    marginTop: 5
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#999',
    marginBottom: 10,
    textTransform: 'uppercase'
  },
  vehicleInfoText: {
    fontSize: 18,
    fontWeight: '600',
    color: '#fff',
    marginBottom: 5
  },
  plateText: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#AEA36D'
  },
  customerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 10
  },
  customerName: {
    fontSize: 16,
    color: '#fff'
  },
  phoneNumber: {
    fontSize: 16,
    color: '#007AFF'
  },
  instructionsText: {
    fontSize: 14,
    color: '#fff',
    backgroundColor: '#111',
    padding: 10,
    borderRadius: 8
  },
  modalFooter: {
    padding: 20,
    borderTopWidth: 1,
    borderTopColor: '#333'
  },
  primaryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#AEA36D',
    paddingVertical: 15,
    borderRadius: 10,
    gap: 8
  },
  primaryButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#000'
  }
});

export default LocationTicketDashboard;