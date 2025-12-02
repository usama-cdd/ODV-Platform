import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  FlatList,
  Image,
  RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { COLORS } from '../../constants/colors';
import UnifiedAuthService from '../../services/UnifiedAuthService';
import { supabase } from '../../utils/supabase';
import logger from '../../utils/logger/LoggerService';

const RosterViewScreen = ({ navigation }) => {
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedDate, setSelectedDate] = useState(new Date());
  const [rosterData, setRosterData] = useState([]);
  const [currentUser, setCurrentUser] = useState(null);
  const [preferredCoValets, setPreferredCoValets] = useState([]);

  useEffect(() => {
    loadRosterData();
  }, [selectedDate]);

  const loadRosterData = async () => {
    setLoading(true);
    try {
      const user = UnifiedAuthService.getCurrentUser();
      const valetId = user?.firebaseUser?.uid;
      setCurrentUser(user);

      if (!valetId) return;

      // Load preferred co-valets
      const { data: preferences } = await supabase
        .from('valet_preferences')
        .select('preferred_co_valets')
        .eq('valet_id', valetId)
        .single();

      setPreferredCoValets(preferences?.preferred_co_valets || []);

      // Format date for query
      const dateStr = selectedDate.toISOString().split('T')[0];

      // Load roster for selected date
      const { data: assignments, error } = await supabase
        .from('assignments')
        .select(`
          id,
          start_time,
          end_time,
          status,
          client:clients!assignments_client_id_fkey(name, location),
          valet:valets(id, name, email, profile_image_url, metadata)
        `)
        .gte('start_time', `${dateStr}T00:00:00`)
        .lt('start_time', `${dateStr}T23:59:59`)
        .eq('status', 'active')
        .order('start_time');

      if (error) throw error;

      // Group assignments by time slot and location
      const groupedRoster = groupAssignmentsByTimeAndLocation(assignments || []);
      setRosterData(groupedRoster);

    } catch (error) {
      logger.error('Error loading roster data:', error);
    } finally {
      setLoading(false);
    }
  };

  const formatTime12Hour = (timeStr) => {
    const date = new Date(timeStr);
    return date.toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true
    });
  };

  const groupAssignmentsByTimeAndLocation = (assignments) => {
    const grouped = {};

    assignments.forEach(assignment => {
      const startTime = new Date(assignment.start_time);
      const timeSlot12Hour = formatTime12Hour(assignment.start_time);
      const location = assignment.client?.location || 'Unknown Location';
      const key = `${timeSlot12Hour}-${location}`;

      if (!grouped[key]) {
        grouped[key] = {
          timeSlot: timeSlot12Hour,
          location,
          clientName: assignment.client?.name || 'Unknown Client',
          valets: []
        };
      }

      grouped[key].valets.push({
        ...assignment.valet,
        assignmentId: assignment.id,
        startTime: assignment.start_time,
        endTime: assignment.end_time
      });
    });

    return Object.values(grouped).sort((a, b) => {
      const aTime = new Date(`2000-01-01 ${a.timeSlot}`);
      const bTime = new Date(`2000-01-01 ${b.timeSlot}`);
      return aTime - bTime;
    });
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await loadRosterData();
    setRefreshing(false);
  };

  const formatDate = (date) => {
    return date.toLocaleDateString('en-US', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    });
  };

  const changeDate = (days) => {
    const newDate = new Date(selectedDate);
    newDate.setDate(newDate.getDate() + days);
    setSelectedDate(newDate);
  };

  const isToday = (date) => {
    const today = new Date();
    return date.toDateString() === today.toDateString();
  };

  const renderValetCard = (valet) => {
    const isPreferred = preferredCoValets.includes(valet.id);
    const isCurrentUser = valet.id === currentUser?.firebaseUser?.uid;
    const position = valet.metadata?.position || 'Valet';

    // Use 12-hour format for both start and end times
    const startTimeStr = formatTime12Hour(valet.startTime);
    const endTimeStr = formatTime12Hour(valet.endTime);
    const timeRangeStr = `${startTimeStr} - ${endTimeStr}`;

    return (
      <View
        key={valet.id}
        style={[
          styles.valetCard,
          isCurrentUser && styles.currentUserCard,
          isPreferred && styles.preferredValetCard
        ]}
      >
        {valet.profile_image_url ? (
          <Image
            source={{ uri: valet.profile_image_url }}
            style={styles.valetAvatar}
          />
        ) : (
          <View style={styles.valetAvatarPlaceholder}>
            <Icon name="person" size={20} color={COLORS.vegasGold} />
          </View>
        )}

        <View style={styles.valetInfo}>
          <Text style={styles.valetName}>
            {valet.name} {isCurrentUser && '(You)'}
          </Text>
          <Text style={styles.valetPosition}>{position}</Text>
          <Text style={styles.valetTimeRange}>{timeRangeStr}</Text>
        </View>

        <View style={styles.valetIndicators}>
          {isPreferred && (
            <Icon name="favorite" size={16} color={COLORS.vegasGold} />
          )}
          {isCurrentUser && (
            <Icon name="star" size={16} color="#FFD700" />
          )}
        </View>
      </View>
    );
  };

  const renderRosterGroup = ({ item }) => (
    <View style={styles.rosterGroup}>
      <View style={styles.groupHeader}>
        <Text style={styles.timeSlot}>{item.timeSlot}</Text>
        <Text style={styles.locationName}>{item.location}</Text>
        <Text style={styles.clientName}>{item.clientName}</Text>
      </View>
      
      <View style={styles.valetsContainer}>
        {item.valets.map(valet => renderValetCard(valet))}
      </View>
      
      {item.valets.length === 0 && (
        <Text style={styles.noValetsText}>No valets scheduled</Text>
      )}
    </View>
  );

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <Icon name="arrow-back" size={24} color={COLORS.vegasGold} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Roster</Text>
        <TouchableOpacity onPress={onRefresh}>
          <Icon name="refresh" size={24} color={COLORS.vegasGold} />
        </TouchableOpacity>
      </View>

      {/* Date Navigation */}
      <View style={styles.dateNavigation}>
        <TouchableOpacity onPress={() => changeDate(-1)} style={styles.dateButton}>
          <Icon name="chevron-left" size={24} color={COLORS.vegasGold} />
        </TouchableOpacity>
        
        <View style={styles.dateContainer}>
          <Text style={styles.dateText}>{formatDate(selectedDate)}</Text>
          {isToday(selectedDate) && (
            <Text style={styles.todayIndicator}>Today</Text>
          )}
        </View>
        
        <TouchableOpacity onPress={() => changeDate(1)} style={styles.dateButton}>
          <Icon name="chevron-right" size={24} color={COLORS.vegasGold} />
        </TouchableOpacity>
      </View>

      {/* Legend */}
      <View style={styles.legend}>
        <View style={styles.legendItem}>
          <Icon name="star" size={16} color="#FFD700" />
          <Text style={styles.legendText}>You</Text>
        </View>
        <View style={styles.legendItem}>
          <Icon name="favorite" size={16} color={COLORS.vegasGold} />
          <Text style={styles.legendText}>Preferred Co-Valet</Text>
        </View>
      </View>

      {/* Roster List */}
      <FlatList
        data={rosterData}
        renderItem={renderRosterGroup}
        keyExtractor={(item, index) => `${item.timeSlot}-${item.location}-${index}`}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={COLORS.vegasGold}
          />
        }
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.listContainer}
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <Icon name="event-busy" size={48} color="#666" />
            <Text style={styles.emptyText}>No shifts scheduled for this date</Text>
          </View>
        }
      />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.darkBg,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#333',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: COLORS.vegasGold,
  },
  dateNavigation: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#1a1a1a',
  },
  dateButton: {
    padding: 8,
  },
  dateContainer: {
    alignItems: 'center',
  },
  dateText: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#fff',
  },
  todayIndicator: {
    fontSize: 12,
    color: COLORS.vegasGold,
    marginTop: 2,
  },
  legend: {
    flexDirection: 'row',
    justifyContent: 'center',
    paddingVertical: 8,
    backgroundColor: '#1a1a1a',
    borderBottomWidth: 1,
    borderBottomColor: '#333',
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 16,
  },
  legendText: {
    fontSize: 12,
    color: '#ccc',
    marginLeft: 4,
  },
  listContainer: {
    padding: 16,
  },
  rosterGroup: {
    backgroundColor: '#1a1a1a',
    borderRadius: 8,
    marginBottom: 16,
    overflow: 'hidden',
  },
  groupHeader: {
    backgroundColor: '#333',
    padding: 12,
  },
  timeSlot: {
    fontSize: 18,
    fontWeight: 'bold',
    color: COLORS.vegasGold,
  },
  locationName: {
    fontSize: 14,
    color: '#fff',
    marginTop: 2,
  },
  clientName: {
    fontSize: 12,
    color: '#ccc',
    marginTop: 2,
  },
  valetsContainer: {
    padding: 12,
  },
  valetCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#2a2a2a',
    padding: 12,
    borderRadius: 6,
    marginBottom: 8,
  },
  currentUserCard: {
    borderWidth: 1,
    borderColor: '#FFD700',
    backgroundColor: 'rgba(255, 215, 0, 0.1)',
  },
  preferredValetCard: {
    borderWidth: 1,
    borderColor: COLORS.vegasGold,
    backgroundColor: 'rgba(174, 163, 109, 0.1)',
  },
  valetAvatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    marginRight: 12,
  },
  valetAvatarPlaceholder: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#444',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  valetInfo: {
    flex: 1,
  },
  valetName: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#fff',
  },
  valetPosition: {
    fontSize: 12,
    color: COLORS.vegasGold,
    marginTop: 2,
  },
  valetTimeRange: {
    fontSize: 13,
    fontWeight: '500',
    color: '#fff',
    marginTop: 4,
  },
  valetIndicators: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  noValetsText: {
    fontSize: 14,
    color: '#666',
    textAlign: 'center',
    padding: 16,
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 48,
  },
  emptyText: {
    fontSize: 16,
    color: '#666',
    marginTop: 16,
    textAlign: 'center',
  },
});

export default RosterViewScreen;
