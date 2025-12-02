/**
 * Valets Management Screen - KOT/Council Only
 *
 * Full valet roster management interface for GSEAT Pro
 * Imports shared logic from BricksOS/valets
 *
 * @requires KOT or Council badge
 */

import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  RefreshControl,
  TextInput,
  ActivityIndicator,
  Alert,
  Image
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';

// Import shared BricksOS logic
import ValetProfileService from '../../../bricksOS/valets/logic/ValetProfileService.js';
import { AttributeService } from '../../../bricksOS/valets/logic/AttributeService.js';

// Import badge permission checking
import BadgePermissionService from '../../services/BadgePermissionService';

// Import auth context for current user
import { useAuth } from '../../contexts/AuthContext';

const VEGAS_GOLD = '#AEA36D';
const DARK_BG = '#0A0A0A';
const CARD_BG = '#1A1A1A';

const ValetsManagementScreen = () => {
  const navigation = useNavigation();
  const { user, userProfile } = useAuth();

  const [valets, setValets] = useState([]);
  const [filteredValets, setFilteredValets] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [filterStatus, setFilterStatus] = useState('all'); // all, active, inactive
  const [hasPermission, setHasPermission] = useState(false);

  // Check permissions on mount
  useEffect(() => {
    checkPermissions();
  }, [user, userProfile]);

  // Load valets when permission is granted
  useEffect(() => {
    if (hasPermission) {
      loadValets();
    }
  }, [hasPermission]);

  // Filter valets when search or status filter changes
  useEffect(() => {
    filterValets();
  }, [searchQuery, filterStatus, valets]);

  /**
   * Check if user has KOT/Council badge
   */
  const checkPermissions = async () => {
    const userId = user?.id || userProfile?.id;

    if (!userId) {
      setHasPermission(false);
      return;
    }

    try {
      const permissions = await BadgePermissionService.getPermissionSummary(userId);

      if (permissions.isKOT || permissions.isCouncil || permissions.hasManagementAccess) {
        setHasPermission(true);
      } else {
        setHasPermission(false);
        Alert.alert(
          'Access Denied',
          'This feature requires KOT or Council badge.',
          [{ text: 'OK', onPress: () => navigation.goBack() }]
        );
      }
    } catch (error) {
      console.error('Error checking permissions:', error);
      setHasPermission(false);
    }
  };

  /**
   * Load all valets from BricksOS service
   */
  const loadValets = async () => {
    try {
      setLoading(true);
      const valetsData = await ValetProfileService.getAll();
      setValets(valetsData);
    } catch (error) {
      console.error('Error loading valets:', error);
      Alert.alert('Error', 'Failed to load valets');
    } finally {
      setLoading(false);
    }
  };

  /**
   * Refresh valets list
   */
  const onRefresh = async () => {
    setRefreshing(true);
    await loadValets();
    setRefreshing(false);
  };

  /**
   * Filter valets by search query and status
   */
  const filterValets = () => {
    let filtered = [...valets];

    // Filter by status
    if (filterStatus !== 'all') {
      filtered = filtered.filter(valet =>
        filterStatus === 'active' ? valet.is_active : !valet.is_active
      );
    }

    // Filter by search
    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase();
      filtered = filtered.filter(valet =>
        valet.first_name?.toLowerCase().includes(query) ||
        valet.last_name?.toLowerCase().includes(query) ||
        valet.email?.toLowerCase().includes(query) ||
        valet.phone?.includes(query)
      );
    }

    setFilteredValets(filtered);
  };

  /**
   * Navigate to valet detail screen
   */
  const handleValetPress = (valet) => {
    navigation.navigate('ValetDetail', { valetId: valet.id, valet });
  };

  /**
   * Get power score color based on value
   */
  const getPowerScoreColor = (score) => {
    if (score >= 90) return '#10B981'; // Green - Elite
    if (score >= 75) return '#3B82F6'; // Blue - Excellent
    if (score >= 60) return '#F59E0B'; // Yellow - Good
    if (score >= 45) return '#F97316'; // Orange - Fair
    return '#DC2626'; // Red - Needs Improvement
  };

  /**
   * Calculate power score from attributes
   */
  const calculatePowerScore = (attributes) => {
    if (!attributes) return 0;
    const sum = Object.values(attributes).reduce((acc, val) => acc + (val || 0), 0);
    return Math.round(sum / 10); // Average of 10 attributes (0-100 scale)
  };

  /**
   * Render valet card
   */
  const renderValetCard = (valet) => {
    const powerScore = calculatePowerScore(valet.attributes);
    const scoreColor = getPowerScoreColor(powerScore);
    const fullName = `${valet.first_name} ${valet.last_name}`;

    return (
      <TouchableOpacity
        key={valet.id}
        style={styles.valetCard}
        onPress={() => handleValetPress(valet)}
        activeOpacity={0.7}
      >
        {/* Valet Header */}
        <View style={styles.valetHeader}>
          {/* Avatar */}
          <View style={styles.avatarContainer}>
            {valet.avatar_url ? (
              <Image source={{ uri: valet.avatar_url }} style={styles.avatar} />
            ) : (
              <View style={[styles.avatar, styles.avatarPlaceholder]}>
                <Text style={styles.avatarText}>
                  {valet.first_name?.[0]}{valet.last_name?.[0]}
                </Text>
              </View>
            )}
            {/* Status Indicator */}
            <View style={[
              styles.statusDot,
              { backgroundColor: valet.is_active ? '#10B981' : '#DC2626' }
            ]} />
          </View>

          {/* Valet Info */}
          <View style={styles.valetInfo}>
            <Text style={styles.valetName}>{fullName}</Text>
            <Text style={styles.valetEmail}>{valet.email}</Text>
            {valet.phone && (
              <Text style={styles.valetPhone}>{valet.phone}</Text>
            )}
          </View>

          {/* Power Score Badge */}
          <View style={[styles.powerScoreBadge, { borderColor: scoreColor }]}>
            <Text style={[styles.powerScoreValue, { color: scoreColor }]}>
              {powerScore}
            </Text>
            <Text style={styles.powerScoreLabel}>PWR</Text>
          </View>
        </View>

        {/* Stats Row */}
        <View style={styles.statsRow}>
          <View style={styles.statItem}>
            <Icon name="briefcase" size={16} color={VEGAS_GOLD} />
            <Text style={styles.statValue}>{valet.stats?.totalAssignments || 0}</Text>
            <Text style={styles.statLabel}>Assignments</Text>
          </View>
          <View style={styles.statItem}>
            <Icon name="cash" size={16} color={VEGAS_GOLD} />
            <Text style={styles.statValue}>
              ${(valet.stats?.totalEarnings || 0).toLocaleString()}
            </Text>
            <Text style={styles.statLabel}>Earnings</Text>
          </View>
          <View style={styles.statItem}>
            <Icon name="star" size={16} color={VEGAS_GOLD} />
            <Text style={styles.statValue}>
              {(valet.stats?.avgRating || 0).toFixed(1)}
            </Text>
            <Text style={styles.statLabel}>Rating</Text>
          </View>
          <View style={styles.statItem}>
            <Icon name="trophy" size={16} color={VEGAS_GOLD} />
            <Text style={styles.statValue}>{valet.stats?.badgeCount || 0}</Text>
            <Text style={styles.statLabel}>Badges</Text>
          </View>
        </View>

        {/* Arrow Icon */}
        <View style={styles.arrowIcon}>
          <Icon name="chevron-right" size={24} color={VEGAS_GOLD} />
        </View>
      </TouchableOpacity>
    );
  };

  // Show loading spinner
  if (loading) {
    return (
      <View style={styles.container}>
        <View style={styles.centerContent}>
          <ActivityIndicator size="large" color={VEGAS_GOLD} />
          <Text style={styles.loadingText}>Loading valets...</Text>
        </View>
      </View>
    );
  }

  // Show permission denied (shouldn't happen due to redirect, but safety check)
  if (!hasPermission) {
    return (
      <View style={styles.container}>
        <View style={styles.centerContent}>
          <Icon name="shield-lock" size={80} color="#DC2626" />
          <Text style={styles.errorText}>Access Denied</Text>
          <Text style={styles.errorSubtext}>KOT or Council badge required</Text>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
          <Icon name="arrow-left" size={24} color={VEGAS_GOLD} />
        </TouchableOpacity>
        <View>
          <Text style={styles.headerTitle}>Valet Roster</Text>
          <Text style={styles.headerSubtitle}>{filteredValets.length} valets</Text>
        </View>
        <TouchableOpacity onPress={loadValets} style={styles.refreshButton}>
          <Icon name="refresh" size={24} color={VEGAS_GOLD} />
        </TouchableOpacity>
      </View>

      {/* Search Bar */}
      <View style={styles.searchContainer}>
        <Icon name="magnify" size={20} color={VEGAS_GOLD} style={styles.searchIcon} />
        <TextInput
          style={styles.searchInput}
          placeholder="Search valets..."
          placeholderTextColor="#666"
          value={searchQuery}
          onChangeText={setSearchQuery}
        />
      </View>

      {/* Filter Buttons */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.filterRow}>
        {['all', 'active', 'inactive'].map(status => (
          <TouchableOpacity
            key={status}
            style={[
              styles.filterButton,
              filterStatus === status && styles.filterButtonActive
            ]}
            onPress={() => setFilterStatus(status)}
          >
            <Text style={[
              styles.filterButtonText,
              filterStatus === status && styles.filterButtonTextActive
            ]}>
              {status.charAt(0).toUpperCase() + status.slice(1)}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {/* Valets List */}
      <ScrollView
        style={styles.valetsList}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={VEGAS_GOLD}
          />
        }
      >
        {filteredValets.length > 0 ? (
          filteredValets.map(valet => renderValetCard(valet))
        ) : (
          <View style={styles.emptyState}>
            <Icon name="account-group" size={64} color="#666" />
            <Text style={styles.emptyText}>
              {searchQuery ? 'No valets match your search' : 'No valets found'}
            </Text>
          </View>
        )}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: DARK_BG,
  },
  centerContent: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    color: '#999',
    marginTop: 16,
    fontSize: 16,
  },
  errorText: {
    color: '#DC2626',
    fontSize: 24,
    fontWeight: 'bold',
    marginTop: 16,
  },
  errorSubtext: {
    color: '#999',
    fontSize: 14,
    marginTop: 8,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#333',
  },
  backButton: {
    padding: 8,
  },
  headerTitle: {
    color: '#FFFFFF',
    fontSize: 20,
    fontWeight: 'bold',
  },
  headerSubtitle: {
    color: '#999',
    fontSize: 14,
    marginTop: 2,
  },
  refreshButton: {
    padding: 8,
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: CARD_BG,
    marginHorizontal: 20,
    marginVertical: 16,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#333',
  },
  searchIcon: {
    marginRight: 12,
  },
  searchInput: {
    flex: 1,
    color: '#FFFFFF',
    fontSize: 16,
  },
  filterRow: {
    paddingHorizontal: 20,
    marginBottom: 16,
    maxHeight: 44,
  },
  filterButton: {
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 20,
    backgroundColor: CARD_BG,
    borderWidth: 1,
    borderColor: '#333',
    marginRight: 12,
  },
  filterButtonActive: {
    backgroundColor: `${VEGAS_GOLD}20`,
    borderColor: VEGAS_GOLD,
  },
  filterButtonText: {
    color: '#999',
    fontSize: 14,
    fontWeight: '600',
  },
  filterButtonTextActive: {
    color: VEGAS_GOLD,
  },
  valetsList: {
    flex: 1,
    paddingHorizontal: 20,
  },
  valetCard: {
    backgroundColor: CARD_BG,
    borderRadius: 16,
    padding: 20,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#333',
    position: 'relative',
  },
  valetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  avatarContainer: {
    position: 'relative',
    marginRight: 16,
  },
  avatar: {
    width: 60,
    height: 60,
    borderRadius: 30,
  },
  avatarPlaceholder: {
    backgroundColor: VEGAS_GOLD,
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarText: {
    color: DARK_BG,
    fontSize: 20,
    fontWeight: 'bold',
  },
  statusDot: {
    position: 'absolute',
    bottom: 2,
    right: 2,
    width: 16,
    height: 16,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: CARD_BG,
  },
  valetInfo: {
    flex: 1,
  },
  valetName: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 4,
  },
  valetEmail: {
    color: '#999',
    fontSize: 13,
    marginBottom: 2,
  },
  valetPhone: {
    color: '#666',
    fontSize: 12,
  },
  powerScoreBadge: {
    alignItems: 'center',
    padding: 12,
    borderRadius: 12,
    borderWidth: 2,
    minWidth: 70,
  },
  powerScoreValue: {
    fontSize: 24,
    fontWeight: 'bold',
  },
  powerScoreLabel: {
    color: '#999',
    fontSize: 10,
    marginTop: 2,
    fontWeight: '600',
  },
  statsRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: '#333',
  },
  statItem: {
    alignItems: 'center',
  },
  statValue: {
    color: VEGAS_GOLD,
    fontSize: 16,
    fontWeight: 'bold',
    marginTop: 4,
  },
  statLabel: {
    color: '#999',
    fontSize: 11,
    marginTop: 2,
  },
  arrowIcon: {
    position: 'absolute',
    right: 20,
    top: '50%',
    transform: [{ translateY: -12 }],
  },
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
  },
  emptyText: {
    color: '#999',
    fontSize: 16,
    marginTop: 16,
  },
});

export default ValetsManagementScreen;
