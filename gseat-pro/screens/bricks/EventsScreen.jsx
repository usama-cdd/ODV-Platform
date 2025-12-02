// screens/bricks/EventsScreen.jsx
import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
  Alert,
  Modal,
  TextInput,
  Platform,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import MaterialCommunityIcons from 'react-native-vector-icons/MaterialCommunityIcons';
import { supabase } from '../../utils/supabase';
import logger from '../../utils/logger/LoggerService';

// Import BricksOS Events services
import { EventsDataService } from '../../../bricksOS/events/logic/EventsDataService.js';
import { GatsbyEventService } from '../../../bricksOS/events/logic/GatsbyEventService.js';

const VEGAS_GOLD = '#AEA36D';
const COLORS = {
  darkBg: '#000',
  cardBackground: '#1E2132',
  textPrimary: '#FFFFFF',
  textSecondary: '#888888',
  vegasGold: VEGAS_GOLD,
  success: '#4ADE80',
  warning: '#F59E0B',
  error: '#EF4444',
  info: '#3B82F6',
};

const STATUS_CONFIG = {
  inquiry: { color: COLORS.info, icon: 'email-outline', label: 'Inquiry' },
  quoted: { color: COLORS.warning, icon: 'file-document-outline', label: 'Quoted' },
  booked: { color: COLORS.vegasGold, icon: 'calendar-check', label: 'Booked' },
  scheduled: { color: COLORS.success, icon: 'calendar-clock', label: 'Scheduled' },
  in_progress: { color: '#9333EA', icon: 'car-multiple', label: 'Live' },
  completed: { color: COLORS.success, icon: 'check-circle', label: 'Completed' },
};

export default function EventsScreen() {
  const navigation = useNavigation();

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [currentUser, setCurrentUser] = useState(null);
  const [events, setEvents] = useState([]);
  const [filter, setFilter] = useState('upcoming'); // 'upcoming', 'all', 'completed'
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedEvent, setSelectedEvent] = useState(null);
  const [showEventModal, setShowEventModal] = useState(false);
  const [hasEventBadge, setHasEventBadge] = useState(false);

  useEffect(() => {
    initializeData();
  }, []);

  const initializeData = async () => {
    try {
      setLoading(true);

      // Get current user
      const { data: { user } } = await supabase.auth.getUser();
      setCurrentUser(user);

      if (!user) {
        Alert.alert('Error', 'Please log in to access events');
        navigation.goBack();
        return;
      }

      // Initialize EventsDataService with Supabase client
      EventsDataService.initializeSupabase(supabase);

      // Check badge access
      const { data: badges } = await supabase
        .from('badge_assignments')
        .select('badge_definitions(badge_type)')
        .eq('user_id', user.id);

      const hasAccess = badges?.some(
        b => b.badge_definitions?.badge_type === 'events' ||
             b.badge_definitions?.badge_type === 'coordinator' ||
             b.badge_definitions?.badge_type === 'manager' ||
             b.badge_definitions?.badge_type === 'admin'
      );
      setHasEventBadge(hasAccess);

      // Load events
      await loadEvents();

      // Set up real-time subscription
      const unsubscribe = EventsDataService.subscribeToEvents((payload) => {
        logger.info('Event update received:', payload);
        loadEvents();
      });

      return () => {
        if (unsubscribe) unsubscribe();
      };

    } catch (error) {
      logger.error('Error initializing events:', error);
      Alert.alert('Error', 'Failed to load events');
    } finally {
      setLoading(false);
    }
  };

  const loadEvents = async () => {
    try {
      const params = {};

      if (filter === 'upcoming') {
        params.status = ['inquiry', 'quoted', 'booked', 'scheduled', 'in_progress'];
      } else if (filter === 'completed') {
        params.status = ['completed'];
      }

      const { data, error } = await EventsDataService.fetchEvents(1, params);

      if (error) throw error;

      setEvents(data || []);
    } catch (error) {
      logger.error('Error loading events:', error);
      Alert.alert('Error', 'Failed to load events');
    } finally {
      setRefreshing(false);
    }
  };

  const handleRefresh = () => {
    setRefreshing(true);
    loadEvents();
  };

  const handleEventPress = async (event) => {
    try {
      const { data, error } = await EventsDataService.fetchSingleEvent(event.id);
      if (error) throw error;
      setSelectedEvent(data);
      setShowEventModal(true);
    } catch (error) {
      logger.error('Error loading event details:', error);
      Alert.alert('Error', 'Failed to load event details');
    }
  };

  const handleGenerateQuote = async (event) => {
    try {
      Alert.alert(
        'Generate Quote',
        'Request Gatsby AI to generate a quote for this event?',
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Generate',
            onPress: async () => {
              try {
                setLoading(true);
                const result = await GatsbyEventService.execute(
                  'generate_event_quote',
                  { event },
                  { user_id: currentUser?.id }
                );

                Alert.alert('Success', 'Quote generated successfully');
                loadEvents();
              } catch (error) {
                logger.error('Error generating quote:', error);
                Alert.alert('Error', 'Failed to generate quote');
              } finally {
                setLoading(false);
              }
            }
          }
        ]
      );
    } catch (error) {
      logger.error('Error in quote generation:', error);
    }
  };

  const filteredEvents = events.filter(event => {
    if (!searchQuery) return true;
    const query = searchQuery.toLowerCase();
    return (
      event.title?.toLowerCase().includes(query) ||
      event.client?.name?.toLowerCase().includes(query) ||
      event.venue?.name?.toLowerCase().includes(query)
    );
  });

  const getStatusConfig = (status) => {
    return STATUS_CONFIG[status] || STATUS_CONFIG.inquiry;
  };

  const formatEventDate = (dateStr, startTime) => {
    if (!dateStr) return 'TBD';
    const date = new Date(dateStr);
    const month = date.toLocaleDateString('en-US', { month: 'short' });
    const day = date.getDate();
    const time = startTime ? ` • ${startTime}` : '';
    return `${month} ${day}${time}`;
  };

  const renderEventCard = (event) => {
    const statusConfig = getStatusConfig(event.status);

    return (
      <TouchableOpacity
        key={event.id}
        style={styles.eventCard}
        onPress={() => handleEventPress(event)}
        activeOpacity={0.7}
      >
        {/* Status Indicator */}
        <View style={[styles.statusBar, { backgroundColor: statusConfig.color }]} />

        <View style={styles.eventContent}>
          {/* Header Row */}
          <View style={styles.eventHeader}>
            <View style={styles.eventTitleContainer}>
              <Text style={styles.eventTitle} numberOfLines={1}>
                {event.title}
              </Text>
              <View style={[styles.statusBadge, { backgroundColor: statusConfig.color + '33' }]}>
                <MaterialCommunityIcons
                  name={statusConfig.icon}
                  size={12}
                  color={statusConfig.color}
                />
                <Text style={[styles.statusText, { color: statusConfig.color }]}>
                  {statusConfig.label}
                </Text>
              </View>
            </View>
          </View>

          {/* Event Details */}
          <View style={styles.eventDetails}>
            {/* Date & Time */}
            <View style={styles.detailRow}>
              <MaterialCommunityIcons name="calendar" size={16} color={COLORS.vegasGold} />
              <Text style={styles.detailText}>
                {formatEventDate(event.event_date, event.start_time)}
              </Text>
            </View>

            {/* Client */}
            {event.client?.name && (
              <View style={styles.detailRow}>
                <MaterialCommunityIcons name="account" size={16} color={COLORS.vegasGold} />
                <Text style={styles.detailText}>{event.client.name}</Text>
              </View>
            )}

            {/* Venue */}
            {event.venue?.name && (
              <View style={styles.detailRow}>
                <MaterialCommunityIcons name="map-marker" size={16} color={COLORS.vegasGold} />
                <Text style={styles.detailText} numberOfLines={1}>
                  {event.venue.name}
                  {event.venue.city && ` • ${event.venue.city}`}
                </Text>
              </View>
            )}

            {/* Guest Count & Quote */}
            <View style={styles.detailRow}>
              <MaterialCommunityIcons name="account-group" size={16} color={COLORS.vegasGold} />
              <Text style={styles.detailText}>
                {event.guest_count || 0} guests
              </Text>
              {event.quote_amount && (
                <>
                  <Text style={styles.separator}>•</Text>
                  <Text style={[styles.detailText, styles.quoteAmount]}>
                    ${event.quote_amount.toLocaleString()}
                  </Text>
                </>
              )}
            </View>
          </View>

          {/* Quick Actions */}
          {hasEventBadge && event.status === 'inquiry' && (
            <TouchableOpacity
              style={styles.quickActionButton}
              onPress={(e) => {
                e.stopPropagation();
                handleGenerateQuote(event);
              }}
            >
              <MaterialCommunityIcons name="robot" size={16} color={COLORS.darkBg} />
              <Text style={styles.quickActionText}>Generate Quote</Text>
            </TouchableOpacity>
          )}
        </View>
      </TouchableOpacity>
    );
  };

  const renderEventModal = () => {
    if (!selectedEvent) return null;

    const statusConfig = getStatusConfig(selectedEvent.status);

    return (
      <Modal
        visible={showEventModal}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setShowEventModal(false)}
      >
        <View style={styles.modalContainer}>
          {/* Modal Header */}
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>{selectedEvent.title}</Text>
            <TouchableOpacity onPress={() => setShowEventModal(false)}>
              <MaterialCommunityIcons name="close" size={24} color={COLORS.textPrimary} />
            </TouchableOpacity>
          </View>

          <ScrollView style={styles.modalContent}>
            {/* Status */}
            <View style={[styles.modalStatusBadge, { backgroundColor: statusConfig.color + '22' }]}>
              <MaterialCommunityIcons
                name={statusConfig.icon}
                size={20}
                color={statusConfig.color}
              />
              <Text style={[styles.modalStatusText, { color: statusConfig.color }]}>
                {statusConfig.label}
              </Text>
            </View>

            {/* Date & Time */}
            <View style={styles.modalSection}>
              <Text style={styles.modalSectionTitle}>Date & Time</Text>
              <Text style={styles.modalSectionText}>
                {selectedEvent.event_date ? new Date(selectedEvent.event_date).toLocaleDateString('en-US', {
                  weekday: 'long',
                  year: 'numeric',
                  month: 'long',
                  day: 'numeric'
                }) : 'TBD'}
              </Text>
              {selectedEvent.start_time && (
                <Text style={styles.modalSectionText}>
                  {selectedEvent.start_time} - {selectedEvent.end_time || 'TBD'}
                </Text>
              )}
            </View>

            {/* Client */}
            {selectedEvent.client && (
              <View style={styles.modalSection}>
                <Text style={styles.modalSectionTitle}>Client</Text>
                <Text style={styles.modalSectionText}>{selectedEvent.client.name}</Text>
                {selectedEvent.client.email && (
                  <Text style={styles.modalSectionSubtext}>{selectedEvent.client.email}</Text>
                )}
                {selectedEvent.client.phone && (
                  <Text style={styles.modalSectionSubtext}>{selectedEvent.client.phone}</Text>
                )}
              </View>
            )}

            {/* Venue */}
            {selectedEvent.venue && (
              <View style={styles.modalSection}>
                <Text style={styles.modalSectionTitle}>Venue</Text>
                <Text style={styles.modalSectionText}>{selectedEvent.venue.name}</Text>
                {selectedEvent.venue.address && (
                  <Text style={styles.modalSectionSubtext}>
                    {selectedEvent.venue.address}
                    {'\n'}
                    {[selectedEvent.venue.city, selectedEvent.venue.state, selectedEvent.venue.zip]
                      .filter(Boolean).join(', ')}
                  </Text>
                )}
              </View>
            )}

            {/* Event Details */}
            <View style={styles.modalSection}>
              <Text style={styles.modalSectionTitle}>Event Details</Text>
              <View style={styles.detailGrid}>
                <View style={styles.detailGridItem}>
                  <Text style={styles.detailGridLabel}>Guests</Text>
                  <Text style={styles.detailGridValue}>{selectedEvent.guest_count || 0}</Text>
                </View>
                <View style={styles.detailGridItem}>
                  <Text style={styles.detailGridLabel}>Vehicles</Text>
                  <Text style={styles.detailGridValue}>{selectedEvent.expected_vehicles || 0}</Text>
                </View>
                <View style={styles.detailGridItem}>
                  <Text style={styles.detailGridLabel}>Tier</Text>
                  <Text style={styles.detailGridValue}>
                    {selectedEvent.tier ? selectedEvent.tier.toUpperCase() : 'N/A'}
                  </Text>
                </View>
              </View>
            </View>

            {/* Quote */}
            {selectedEvent.quote_amount && (
              <View style={styles.modalSection}>
                <Text style={styles.modalSectionTitle}>Quote</Text>
                <Text style={[styles.modalSectionText, styles.quoteAmount, { fontSize: 28 }]}>
                  ${selectedEvent.quote_amount.toLocaleString()}
                </Text>
              </View>
            )}

            {/* Assigned Valets */}
            {selectedEvent.valets && selectedEvent.valets.length > 0 && (
              <View style={styles.modalSection}>
                <Text style={styles.modalSectionTitle}>Assigned Valets</Text>
                {selectedEvent.valets.map((valet, index) => (
                  <Text key={index} style={styles.modalSectionSubtext}>
                    • {valet.name || `Valet ${index + 1}`}
                  </Text>
                ))}
              </View>
            )}

            {/* Notes */}
            {selectedEvent.notes && (
              <View style={styles.modalSection}>
                <Text style={styles.modalSectionTitle}>Notes</Text>
                <Text style={styles.modalSectionSubtext}>{selectedEvent.notes}</Text>
              </View>
            )}
          </ScrollView>
        </View>
      </Modal>
    );
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={COLORS.vegasGold} />
        <Text style={styles.loadingText}>Loading events...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.title}>Events</Text>
        <Text style={styles.subtitle}>Gatsby Event Coordination</Text>
      </View>

      {/* Search Bar */}
      <View style={styles.searchContainer}>
        <MaterialCommunityIcons name="magnify" size={20} color={COLORS.textSecondary} />
        <TextInput
          style={styles.searchInput}
          placeholder="Search events..."
          placeholderTextColor={COLORS.textSecondary}
          value={searchQuery}
          onChangeText={setSearchQuery}
        />
      </View>

      {/* Filter Tabs */}
      <View style={styles.filterTabs}>
        <TouchableOpacity
          style={[styles.filterTab, filter === 'upcoming' && styles.filterTabActive]}
          onPress={() => {
            setFilter('upcoming');
            loadEvents();
          }}
        >
          <Text style={[styles.filterTabText, filter === 'upcoming' && styles.filterTabTextActive]}>
            Upcoming
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.filterTab, filter === 'all' && styles.filterTabActive]}
          onPress={() => {
            setFilter('all');
            loadEvents();
          }}
        >
          <Text style={[styles.filterTabText, filter === 'all' && styles.filterTabTextActive]}>
            All
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.filterTab, filter === 'completed' && styles.filterTabActive]}
          onPress={() => {
            setFilter('completed');
            loadEvents();
          }}
        >
          <Text style={[styles.filterTabText, filter === 'completed' && styles.filterTabTextActive]}>
            Completed
          </Text>
        </TouchableOpacity>
      </View>

      {/* Events List */}
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            tintColor={COLORS.vegasGold}
          />
        }
      >
        {filteredEvents.length > 0 ? (
          filteredEvents.map(renderEventCard)
        ) : (
          <View style={styles.emptyState}>
            <MaterialCommunityIcons name="calendar-blank" size={64} color={COLORS.textSecondary} />
            <Text style={styles.emptyText}>No events found</Text>
            <Text style={styles.emptySubtext}>
              {searchQuery ? 'Try adjusting your search' : 'Events will appear here once created'}
            </Text>
          </View>
        )}
      </ScrollView>

      {/* Event Detail Modal */}
      {renderEventModal()}

      {/* Badge Required Notice */}
      {!hasEventBadge && (
        <View style={styles.badgeNotice}>
          <MaterialCommunityIcons name="shield-alert" size={20} color={COLORS.warning} />
          <Text style={styles.badgeNoticeText}>
            Event Coordinator badge required for full access
          </Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.darkBg,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: COLORS.darkBg,
  },
  loadingText: {
    color: COLORS.textSecondary,
    marginTop: 12,
    fontSize: 14,
  },
  header: {
    paddingHorizontal: 16,
    paddingTop: Platform.OS === 'ios' ? 60 : 20,
    paddingBottom: 16,
    backgroundColor: COLORS.darkBg,
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    color: COLORS.vegasGold,
  },
  subtitle: {
    fontSize: 14,
    color: COLORS.textSecondary,
    marginTop: 4,
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.cardBackground,
    marginHorizontal: 16,
    marginBottom: 16,
    paddingHorizontal: 12,
    borderRadius: 8,
    height: 44,
  },
  searchInput: {
    flex: 1,
    color: COLORS.textPrimary,
    fontSize: 16,
    marginLeft: 8,
  },
  filterTabs: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    marginBottom: 16,
  },
  filterTab: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    marginRight: 8,
    borderRadius: 6,
    backgroundColor: COLORS.cardBackground,
  },
  filterTabActive: {
    backgroundColor: COLORS.vegasGold,
  },
  filterTabText: {
    color: COLORS.textSecondary,
    fontSize: 14,
    fontWeight: '600',
  },
  filterTabTextActive: {
    color: COLORS.darkBg,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 32,
  },
  eventCard: {
    backgroundColor: COLORS.cardBackground,
    borderRadius: 12,
    marginBottom: 12,
    overflow: 'hidden',
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
  },
  statusBar: {
    height: 4,
    width: '100%',
  },
  eventContent: {
    padding: 16,
  },
  eventHeader: {
    marginBottom: 12,
  },
  eventTitleContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  eventTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: COLORS.textPrimary,
    flex: 1,
    marginRight: 8,
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  statusText: {
    fontSize: 11,
    fontWeight: '600',
    marginLeft: 4,
  },
  eventDetails: {
    gap: 8,
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  detailText: {
    color: COLORS.textSecondary,
    fontSize: 14,
    marginLeft: 8,
    flex: 1,
  },
  separator: {
    color: COLORS.textSecondary,
    marginHorizontal: 8,
  },
  quoteAmount: {
    color: COLORS.vegasGold,
    fontWeight: 'bold',
  },
  quickActionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.vegasGold,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 6,
    marginTop: 12,
  },
  quickActionText: {
    color: COLORS.darkBg,
    fontSize: 14,
    fontWeight: '600',
    marginLeft: 6,
  },
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
  },
  emptyText: {
    color: COLORS.textSecondary,
    fontSize: 18,
    fontWeight: '600',
    marginTop: 16,
  },
  emptySubtext: {
    color: COLORS.textSecondary,
    fontSize: 14,
    marginTop: 8,
    textAlign: 'center',
  },
  badgeNotice: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.warning + '22',
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderTopWidth: 1,
    borderTopColor: COLORS.warning + '44',
  },
  badgeNoticeText: {
    color: COLORS.warning,
    fontSize: 12,
    marginLeft: 8,
    flex: 1,
  },

  // Modal Styles
  modalContainer: {
    flex: 1,
    backgroundColor: COLORS.darkBg,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: Platform.OS === 'ios' ? 60 : 20,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.cardBackground,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: COLORS.textPrimary,
    flex: 1,
  },
  modalContent: {
    flex: 1,
    padding: 20,
  },
  modalStatusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    marginBottom: 24,
  },
  modalStatusText: {
    fontSize: 14,
    fontWeight: '600',
    marginLeft: 8,
  },
  modalSection: {
    marginBottom: 24,
  },
  modalSectionTitle: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.vegasGold,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 8,
  },
  modalSectionText: {
    fontSize: 16,
    color: COLORS.textPrimary,
    lineHeight: 24,
  },
  modalSectionSubtext: {
    fontSize: 14,
    color: COLORS.textSecondary,
    lineHeight: 20,
    marginTop: 4,
  },
  detailGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  detailGridItem: {
    flex: 1,
    backgroundColor: COLORS.cardBackground,
    padding: 12,
    borderRadius: 8,
    marginRight: 8,
    alignItems: 'center',
  },
  detailGridLabel: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginBottom: 4,
  },
  detailGridValue: {
    fontSize: 18,
    fontWeight: 'bold',
    color: COLORS.vegasGold,
  },
});
