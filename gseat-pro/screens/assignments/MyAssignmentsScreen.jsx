// screens/assignments/MyAssignmentsScreen.jsx
// Shows only the current user's assignments

import React, {useState, useEffect} from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
  StyleSheet,
  Alert,
} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import {Ionicons} from '../../utils/VectorIcons';
import {COLORS} from '../../constants/colors';
import {getUserAssignments} from '../../services/getUserAssignments';
import {useLocationContext} from '../../hooks/useLocationContext';
import ProfileHeader from '../../components/common/ProfileHeader';
import logger from '../../utils/logger/LoggerService.js';
import AssignmentService from '../../services/AssignmentService';

const MyAssignmentsScreen = () => {
  const navigation = useNavigation();
  const {setActiveAssignment, assignmentId: currentAssignmentId, setCurrentLocation} =
    useLocationContext();

  const [assignments, setAssignments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [activeTab, setActiveTab] = useState('past'); // Default to history

  useEffect(() => {
    loadAssignments();
  }, [activeTab]);

  const loadAssignments = async () => {
    try {
      setLoading(true);
      const userAssignments = await getUserAssignments(activeTab);
      setAssignments(userAssignments);
    } catch (error) {
      logger.error('Error loading assignments:', error);
      Alert.alert('Error', 'Failed to load assignments');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const handleRefresh = () => {
    setRefreshing(true);
    loadAssignments();
  };

  const handleSelectAssignment = async assignment => {
    try {
      // Check in to the assignment (updates status to 'in_progress')
      const result = await AssignmentService.checkInAssignment(assignment.id);

      if (!result.success) {
        Alert.alert('Check-In Failed', result.error || 'Failed to check in to assignment');
        return;
      }

      logger.info(`✅ Checked into assignment at ${assignment.location}`);

      // Set as active assignment for context
      setActiveAssignment(assignment);

      // Prepare location data for Gseater
      const locationData = {
        id: assignment.location_id,
        name: assignment.location || assignment.client_name,
        display_name: assignment.location || assignment.client_name,
        location_name: assignment.location || assignment.client_name,
        clientId: assignment.client_id,
        clientName: assignment.client_name,
        logoUrl: assignment.client_logo,
        logo_url: assignment.client_logo,
        rosterRole: 'paid_valet',
        assignmentId: assignment.id,
        status: 'in_progress'
      };

      // Update location context (this will sync with Gseater)
      setCurrentLocation(locationData);

      Alert.alert(
        'Checked In Successfully',
        `You are now working at ${assignment.location} - ${assignment.client_name}`,
        [
          {
            text: 'Go to GSEATer',
            onPress: () => {
              // Navigate to Gseater with location params
              navigation.navigate('Gseater', {
                locationId: assignment.location_id,
                assignmentId: assignment.id
              });
            },
          },
          {text: 'Stay Here', style: 'cancel'},
        ],
      );
    } catch (error) {
      logger.error('Error handling assignment selection:', error);
      Alert.alert('Error', 'Failed to check in to assignment');
    }
  };

  const renderAssignment = ({item}) => {
    console.log('item====',item)
    const isActive = item.id === currentAssignmentId;
    const assignmentDate = item.displayDate || new Date();

    // Show pay rate from product or assignment
    const payRate = item.valet_rate || item.total_earnings || item.base_rate;
    const payType = item.rate_type || 'hourly';

    // Format pay display
    const payDisplay = payRate ?
      (payType === 'flat' ? `$${payRate}/flat` : `$${payRate}/hr`) :
      null;
    const statusColor = {
      completed: COLORS.success,
      in_progress: COLORS.vegasGold,
      accepted: COLORS.info,
      pending: COLORS.textSecondary,
      valet_queued: COLORS.warning,
    }[item.status] || COLORS.textSecondary;

    return (
      <TouchableOpacity
        style={[styles.assignmentCard, isActive && styles.activeCard]}
        onPress={() => handleSelectAssignment(item)}>
        {isActive && (
          <View style={styles.activeBadge}>
            <Text style={styles.activeBadgeText}>ACTIVE</Text>
          </View>
        )}

        <View style={styles.headerRow}>
          <Text style={styles.clientName}>
            {item.client_name || 'Unknown Client'}
          </Text>
          <View style={styles.dateEarnings}>
            <Text style={styles.date}>
              {assignmentDate.toLocaleDateString('en-US', {
                month: 'short',
                day: 'numeric',
                year: assignmentDate.getFullYear() !== new Date().getFullYear() ? 'numeric' : undefined,
              })}
            </Text>
            {payDisplay && (
              <Text style={styles.earnings}>{payDisplay}</Text>
            )}
          </View>
        </View>

        <View style={styles.locationRow}>
          <Ionicons
            name="location-outline"
            size={16}
            color={COLORS.textSecondary}
          />
          <Text style={styles.location}>
            {item.location || 'Unknown Location'}
          </Text>
        </View>

        <View style={styles.detailsRow}>
          <View style={styles.timeRow}>
            <Ionicons
              name="time-outline"
              size={16}
              color={COLORS.textSecondary}
            />
            <Text style={styles.time}>
              {item.start_time || 'TBD'} - {item.end_time || 'TBD'}
            </Text>
          </View>

          <View style={[styles.statusBadge, {borderColor: statusColor}]}>
            <Text style={[styles.statusText, {color: statusColor}]}>
              {item.status.replace('_', ' ').toUpperCase()}
            </Text>
          </View>
        </View>

        {item.notes && (
          <Text style={styles.notes} numberOfLines={2}>
            {item.notes}
          </Text>
        )}
      </TouchableOpacity>
    );
  };

  const renderEmpty = () => (
    <View style={styles.emptyContainer}>
      <Ionicons
        name="calendar-outline"
        size={64}
        color={COLORS.textSecondary}
      />
      <Text style={styles.emptyText}>No {activeTab} assignments</Text>
      <Text style={styles.emptySubtext}>
        Check back later or contact your KOT
      </Text>
    </View>
  );

  return (
    <View style={styles.container}>
      <ProfileHeader />

      <View style={styles.tabContainer}>
        {['upcoming', 'past'].map(tab => (
          <TouchableOpacity
            key={tab}
            style={[styles.tab, activeTab === tab && styles.activeTab]}
            onPress={() => setActiveTab(tab)}>
            <Text
              style={[
                styles.tabText,
                activeTab === tab && styles.activeTabText,
              ]}>
              {tab.charAt(0).toUpperCase() + tab.slice(1)}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {loading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={COLORS.vegasGold} />
          <Text style={styles.loadingText}>Loading your assignments...</Text>
        </View>
      ) : (
        <FlatList
          data={assignments}
          renderItem={renderAssignment}
          keyExtractor={item => item.id}
          contentContainerStyle={styles.listContent}
          ListEmptyComponent={renderEmpty}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={handleRefresh}
              tintColor={COLORS.vegasGold}
            />
          }
        />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.darkBg,
  },
  tabContainer: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingVertical: 8,
    backgroundColor: COLORS.cardBackground,
  },
  tab: {
    flex: 1,
    paddingVertical: 8,
    alignItems: 'center',
  },
  activeTab: {
    borderBottomWidth: 2,
    borderBottomColor: COLORS.vegasGold,
  },
  tabText: {
    color: COLORS.textSecondary,
    fontSize: 14,
    fontWeight: '500',
  },
  activeTabText: {
    color: COLORS.vegasGold,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    marginTop: 12,
    color: COLORS.textSecondary,
  },
  listContent: {
    padding: 16,
  },
  assignmentCard: {
    backgroundColor: COLORS.cardBackground,
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  activeCard: {
    borderColor: COLORS.vegasGold,
    backgroundColor: 'rgba(174, 163, 109, 0.1)',
  },
  activeBadge: {
    position: 'absolute',
    top: 8,
    right: 8,
    backgroundColor: COLORS.vegasGold,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 4,
  },
  activeBadgeText: {
    color: COLORS.darkBg,
    fontSize: 10,
    fontWeight: 'bold',
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  clientName: {
    fontSize: 18,
    fontWeight: '600',
    color: COLORS.textPrimary,
    flex: 1,
  },
  date: {
    fontSize: 14,
    color: COLORS.vegasGold,
  },
  locationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
  },
  location: {
    marginLeft: 4,
    color: COLORS.textSecondary,
    fontSize: 14,
  },
  timeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  time: {
    marginLeft: 4,
    color: COLORS.textSecondary,
    fontSize: 14,
  },
  notes: {
    color: COLORS.textSecondary,
    fontSize: 12,
    fontStyle: 'italic',
    marginBottom: 12,
  },
  dateEarnings: {
    alignItems: 'flex-end',
  },
  earnings: {
    fontSize: 16,
    fontWeight: 'bold',
    color: COLORS.success,
    marginTop: 2,
  },
  detailsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  statusBadge: {
    borderWidth: 1,
    borderRadius: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  statusText: {
    fontSize: 10,
    fontWeight: '600',
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingTop: 100,
  },
  emptyText: {
    color: COLORS.textPrimary,
    fontSize: 18,
    marginTop: 16,
  },
  emptySubtext: {
    color: COLORS.textSecondary,
    fontSize: 14,
    marginTop: 8,
  },
});

export default MyAssignmentsScreen;
