// Migrated from Firebase to pure Supabase
// 📂 Save this file into: /valet-pro/screens/badges/XpLeaderboardScreen.jsx

import React, {useState, useEffect} from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
  Image,
  RefreshControl,
  Modal,
  SafeAreaView,
} from 'react-native';
import {COLORS} from '../../constants/colors';
import {Ionicons, FontAwesome5} from '../../utils/VectorIcons';
import { supabase } from '../../utils/supabase';
import supabaseService from '../../services/supabase/SupabaseService';
import LevelProgressBar from '../../components/common/LevelProgressBar';
import logger from '../../utils/logger/LoggerService.js';

/**
 * XpLeaderboardScreen
 * Displays XP leaderboard with weekly, monthly, and all-time rankings
 */
const XpLeaderboardScreen = ({navigation}) => {
  // State variables
  const [leaderboardData, setLeaderboardData] = useState([]);
  const [timeFilter, setTimeFilter] = useState('weekly'); // 'weekly', 'monthly', 'allTime'
  const [locationFilter, setLocationFilter] = useState(null);
  const [locations, setLocations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);
  const [showLocationModal, setShowLocationModal] = useState(false);
  const [currentUserId, setCurrentUserId] = useState(null);

  // Set current user ID
  useEffect(() => {
    const getCurrentUser = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      setCurrentUserId(user?.id);
    };
    getCurrentUser();
  }, []);

  // Load locations
  useEffect(() => {
    const fetchLocations = async () => {
      try {
        const locationsData = await supabaseService.getMany('locations', {
          active: true,
        });

        setLocations(locationsData || []);
      } catch (err) {
        logger.error('Error fetching locations:', err);
      }
    };

    fetchLocations();
  }, []);

  // Load leaderboard data
  useEffect(() => {
    fetchLeaderboardData();
  }, [timeFilter, locationFilter]);

  // Fetch leaderboard data based on filters
  const fetchLeaderboardData = async () => {
    try {
      setLoading(true);
      setError(null);

      // Determine collection based on time filter
      let collectionPath = 'xpLeaderboard';
      if (timeFilter === 'weekly') {
        collectionPath = 'xpLeaderboardWeekly';
      } else if (timeFilter === 'monthly') {
        collectionPath = 'xpLeaderboardMonthly';
      }

      // Build query filters
      const filters = {};

      // Apply location filter if selected
      // Note: For array-contains, we'll need to filter in memory
      // or use a custom query if SupabaseService supports it

      // Execute query with ordering and limit
      let leaderboardRecords = await supabaseService.getMany(
        collectionPath,
        filters,
        {
          orderBy: {column: 'totalXp', ascending: false},
          limit: 50,
        }
      );

      // Apply location filter in memory if needed
      if (locationFilter && leaderboardRecords) {
        leaderboardRecords = leaderboardRecords.filter(record =>
          record.locationIds && record.locationIds.includes(locationFilter)
        );
      }

      // Process results
      const leaderboardEntries = await Promise.all(
        (leaderboardRecords || []).map(async (record, index) => {
          const userId = record.id;

          // Fetch user profile data
          let userProfile = null;
          try {
            userProfile = await supabaseService.getById('valets', userId);
          } catch (err) {
            logger.error(`Error fetching user profile for ${userId}:`, err);
          }

          // Fetch badge count from badges table
          let badgeCount = 0;
          try {
            const badges = await supabaseService.getMany('badges', {
              valet_id: userId,
            });
            badgeCount = badges ? badges.length : 0;
          } catch (err) {
            logger.error(`Error fetching badge count for ${userId}:`, err);
          }

          return {
            id: userId,
            rank: index + 1,
            name:
              userProfile?.displayName || record.displayName || 'Unknown Valet',
            photoUrl: userProfile?.photoURL || record.photoURL,
            totalXp: record.totalXp || 0,
            level: record.level || 1,
            badgeCount,
            isCurrentUser: userId === currentUserId,
          };
        }),
      );

      setLeaderboardData(leaderboardEntries);
    } catch (err) {
      logger.error('Error fetching leaderboard data:', err);
      setError('Failed to load leaderboard data. Please try again.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  // Handle refresh
  const handleRefresh = () => {
    setRefreshing(true);
    fetchLeaderboardData();
  };

  // Handle time filter change
  const handleTimeFilterChange = filter => {
    setTimeFilter(filter);
  };

  // Handle location filter change
  const handleLocationFilterChange = locationId => {
    setLocationFilter(locationId);
    setShowLocationModal(false);
  };

  // Clear location filter
  const clearLocationFilter = () => {
    setLocationFilter(null);
    setShowLocationModal(false);
  };

  // Render loading state
  if (loading && !refreshing) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={COLORS.vegasGold} />
        <Text style={styles.loadingText}>Loading leaderboard...</Text>
      </View>
    );
  }

  // Render error state
  if (error) {
    return (
      <View style={styles.errorContainer}>
        <Ionicons
          name="alert-circle-outline"
          size={48}
          color={COLORS.vegasGold}
        />
        <Text style={styles.errorText}>{error}</Text>
        <TouchableOpacity
          style={styles.retryButton}
          onPress={fetchLeaderboardData}>
          <Text style={styles.retryButtonText}>Retry</Text>
        </TouchableOpacity>
      </View>
    );
  }

  // Find selected location name
  const selectedLocation = locations.find(loc => loc.id === locationFilter);

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.title}>XP Leaderboard</Text>
      </View>

      {/* Time Filter */}
      <View style={styles.filterContainer}>
        <View style={styles.timeFilterContainer}>
          <TouchableOpacity
            style={[
              styles.filterButton,
              timeFilter === 'weekly' && styles.activeFilterButton,
            ]}
            onPress={() => handleTimeFilterChange('weekly')}>
            <Text
              style={[
                styles.filterButtonText,
                timeFilter === 'weekly' && styles.activeFilterButtonText,
              ]}>
              Weekly
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[
              styles.filterButton,
              timeFilter === 'monthly' && styles.activeFilterButton,
            ]}
            onPress={() => handleTimeFilterChange('monthly')}>
            <Text
              style={[
                styles.filterButtonText,
                timeFilter === 'monthly' && styles.activeFilterButtonText,
              ]}>
              Monthly
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[
              styles.filterButton,
              timeFilter === 'allTime' && styles.activeFilterButton,
            ]}
            onPress={() => handleTimeFilterChange('allTime')}>
            <Text
              style={[
                styles.filterButtonText,
                timeFilter === 'allTime' && styles.activeFilterButtonText,
              ]}>
              All Time
            </Text>
          </TouchableOpacity>
        </View>

        {/* Location Filter */}
        <TouchableOpacity
          style={[
            styles.locationFilterButton,
            locationFilter && styles.activeLocationFilterButton,
          ]}
          onPress={() => setShowLocationModal(true)}>
          <Ionicons
            name="location"
            size={16}
            color={locationFilter ? COLORS.darkBg : COLORS.textSecondary}
          />
          <Text
            style={[
              styles.locationFilterText,
              locationFilter && styles.activeLocationFilterText,
            ]}>
            {locationFilter ? 'Location' : 'All Locations'}
          </Text>
        </TouchableOpacity>
      </View>

      {/* Location Filter Badge */}
      {locationFilter && (
        <View style={styles.locationBadgeContainer}>
          <View style={styles.locationBadge}>
            <Text style={styles.locationBadgeText}>
              {selectedLocation?.name || 'Selected Location'}
            </Text>
            <TouchableOpacity onPress={clearLocationFilter}>
              <Ionicons name="close-circle" size={16} color={COLORS.darkBg} />
            </TouchableOpacity>
          </View>
        </View>
      )}

      {/* Leaderboard List */}
      <FlatList
        data={leaderboardData}
        keyExtractor={item => item.id}
        renderItem={({item}) => (
          <View
            style={[
              styles.leaderboardItem,
              item.isCurrentUser && styles.currentUserItem,
            ]}>
            {/* Rank */}
            <View
              style={[
                styles.rankContainer,
                item.rank === 1 && styles.firstPlaceRank,
                item.rank === 2 && styles.secondPlaceRank,
                item.rank === 3 && styles.thirdPlaceRank,
              ]}>
              {item.rank === 1 ? (
                <FontAwesome5 name="crown" size={16} color={COLORS.darkBg} />
              ) : (
                <Text style={styles.rankText}>{item.rank}</Text>
              )}
            </View>

            {/* User Info */}
            <View style={styles.userInfoContainer}>
              {/* Profile Photo */}
              <View style={styles.profilePhotoContainer}>
                {item.photoUrl ? (
                  <Image
                    source={{uri: item.photoUrl}}
                    style={styles.profilePhoto}
                  />
                ) : (
                  <View style={styles.profilePhotoPlaceholder}>
                    <Text style={styles.profilePhotoPlaceholderText}>
                      {item.name.charAt(0)}
                    </Text>
                  </View>
                )}
              </View>

              {/* User Details */}
              <View style={styles.userDetails}>
                <Text style={styles.userName}>{item.name}</Text>
                <View style={styles.levelContainer}>
                  <View style={styles.levelBadge}>
                    <Text style={styles.levelText}>Lvl {item.level}</Text>
                  </View>
                  <View style={styles.badgeContainer}>
                    <Ionicons
                      name="shield"
                      size={12}
                      color={COLORS.vegasGold}
                    />
                    <Text style={styles.badgeText}>{item.badgeCount}</Text>
                  </View>
                </View>
              </View>
            </View>

            {/* XP */}
            <View style={styles.xpContainer}>
              <Text style={styles.xpText}>{item.totalXp}</Text>
              <Text style={styles.xpLabel}>XP</Text>
            </View>
          </View>
        )}
        ListEmptyComponent={() => (
          <View style={styles.emptyContainer}>
            <Ionicons
              name="trophy-outline"
              size={48}
              color={COLORS.textSecondary}
            />
            <Text style={styles.emptyText}>No leaderboard data available</Text>
          </View>
        )}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            colors={[COLORS.vegasGold]}
            tintColor={COLORS.vegasGold}
          />
        }
        contentContainerStyle={styles.listContent}
      />

      {/* Location Filter Modal */}
      <Modal
        visible={showLocationModal}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setShowLocationModal(false)}>
        <SafeAreaView style={styles.modalContainer}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Select Location</Text>
              <TouchableOpacity
                style={styles.modalCloseButton}
                onPress={() => setShowLocationModal(false)}>
                <Ionicons name="close" size={24} color={COLORS.textSecondary} />
              </TouchableOpacity>
            </View>

            <FlatList
              data={locations}
              keyExtractor={item => item.id}
              renderItem={({item}) => (
                <TouchableOpacity
                  style={[
                    styles.locationItem,
                    locationFilter === item.id && styles.selectedLocationItem,
                  ]}
                  onPress={() => handleLocationFilterChange(item.id)}>
                  <Text
                    style={[
                      styles.locationItemText,
                      locationFilter === item.id &&
                        styles.selectedLocationItemText,
                    ]}>
                    {item.name}
                  </Text>
                  {locationFilter === item.id && (
                    <Ionicons
                      name="checkmark"
                      size={20}
                      color={COLORS.vegasGold}
                    />
                  )}
                </TouchableOpacity>
              )}
              ListHeaderComponent={() => (
                <TouchableOpacity
                  style={[
                    styles.locationItem,
                    !locationFilter && styles.selectedLocationItem,
                  ]}
                  onPress={clearLocationFilter}>
                  <Text
                    style={[
                      styles.locationItemText,
                      !locationFilter && styles.selectedLocationItemText,
                    ]}>
                    All Locations
                  </Text>
                  {!locationFilter && (
                    <Ionicons
                      name="checkmark"
                      size={20}
                      color={COLORS.vegasGold}
                    />
                  )}
                </TouchableOpacity>
              )}
              contentContainerStyle={styles.locationListContent}
            />
          </View>
        </SafeAreaView>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.darkBg,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    marginTop: 12,
    fontSize: 14,
    color: COLORS.textSecondary,
  },
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  errorText: {
    marginTop: 12,
    fontSize: 14,
    color: COLORS.textSecondary,
    textAlign: 'center',
    marginBottom: 20,
  },
  retryButton: {
    backgroundColor: COLORS.vegasGold,
    paddingVertical: 10,
    paddingHorizontal: 20,
    borderRadius: 8,
  },
  retryButtonText: {
    color: COLORS.darkBg,
    fontWeight: 'bold',
  },
  header: {
    paddingHorizontal: 16,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.1)',
  },
  title: {
    fontSize: 20,
    fontWeight: 'bold',
    color: COLORS.vegasGold,
  },
  filterContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.1)',
  },
  timeFilterContainer: {
    flexDirection: 'row',
  },
  filterButton: {
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 16,
    marginRight: 8,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
  },
  activeFilterButton: {
    backgroundColor: COLORS.vegasGold,
  },
  filterButtonText: {
    fontSize: 12,
    fontWeight: 'bold',
    color: COLORS.textSecondary,
  },
  activeFilterButtonText: {
    color: COLORS.darkBg,
  },
  locationFilterButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 16,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
  },
  activeLocationFilterButton: {
    backgroundColor: COLORS.vegasGold,
  },
  locationFilterText: {
    fontSize: 12,
    fontWeight: 'bold',
    color: COLORS.textSecondary,
    marginLeft: 4,
  },
  activeLocationFilterText: {
    color: COLORS.darkBg,
  },
  locationBadgeContainer: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.1)',
  },
  locationBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.vegasGold,
    paddingVertical: 4,
    paddingHorizontal: 10,
    borderRadius: 16,
    alignSelf: 'flex-start',
  },
  locationBadgeText: {
    fontSize: 12,
    fontWeight: 'bold',
    color: COLORS.darkBg,
    marginRight: 4,
  },
  listContent: {
    paddingHorizontal: 16,
    paddingBottom: 20,
  },
  leaderboardItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.cardBackground,
    borderRadius: 12,
    padding: 12,
    marginTop: 12,
  },
  currentUserItem: {
    borderWidth: 1,
    borderColor: COLORS.vegasGold,
  },
  rankContainer: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  firstPlaceRank: {
    backgroundColor: COLORS.vegasGold,
  },
  secondPlaceRank: {
    backgroundColor: '#BEC2CB', // Silver
  },
  thirdPlaceRank: {
    backgroundColor: '#CD7F32', // Bronze
  },
  rankText: {
    fontSize: 14,
    fontWeight: 'bold',
    color: COLORS.textPrimary,
  },
  userInfoContainer: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
  },
  profilePhotoContainer: {
    marginRight: 12,
  },
  profilePhoto: {
    width: 40,
    height: 40,
    borderRadius: 20,
  },
  profilePhotoPlaceholder: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(174, 163, 109, 0.2)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  profilePhotoPlaceholderText: {
    fontSize: 16,
    fontWeight: 'bold',
    color: COLORS.vegasGold,
  },
  userDetails: {
    flex: 1,
  },
  userName: {
    fontSize: 14,
    fontWeight: 'bold',
    color: COLORS.textPrimary,
    marginBottom: 4,
  },
  levelContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  levelBadge: {
    backgroundColor: 'rgba(174, 163, 109, 0.2)',
    paddingVertical: 2,
    paddingHorizontal: 6,
    borderRadius: 10,
    marginRight: 8,
  },
  levelText: {
    fontSize: 10,
    fontWeight: 'bold',
    color: COLORS.vegasGold,
  },
  badgeContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  badgeText: {
    fontSize: 10,
    color: COLORS.textSecondary,
    marginLeft: 4,
  },
  xpContainer: {
    alignItems: 'center',
    minWidth: 60,
  },
  xpText: {
    fontSize: 16,
    fontWeight: 'bold',
    color: COLORS.vegasGold,
  },
  xpLabel: {
    fontSize: 10,
    color: COLORS.textSecondary,
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: 40,
  },
  emptyText: {
    color: COLORS.textSecondary,
    marginTop: 12,
    textAlign: 'center',
  },
  modalContainer: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContent: {
    width: '80%',
    maxHeight: '70%',
    backgroundColor: COLORS.darkBg,
    borderRadius: 12,
    overflow: 'hidden',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.1)',
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: COLORS.vegasGold,
  },
  modalCloseButton: {
    padding: 4,
  },
  locationListContent: {
    paddingBottom: 20,
  },
  locationItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.05)',
  },
  selectedLocationItem: {
    backgroundColor: 'rgba(174, 163, 109, 0.1)',
  },
  locationItemText: {
    fontSize: 14,
    color: COLORS.textPrimary,
  },
  selectedLocationItemText: {
    fontWeight: 'bold',
    color: COLORS.vegasGold,
  },
});

export default XpLeaderboardScreen;
