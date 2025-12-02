/**
 * Clients Management Screen - KOT/Council Only
 *
 * Full client management interface for GSEAT Pro
 * Imports shared logic from BricksOS/clients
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
  Alert
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';

// Import shared BricksOS logic
import { ClientService } from '../../../bricksOS/clients/logic/ClientService.js';
import { ClientFinancialService } from '../../../bricksOS/clients/logic/ClientFinancialService.js';

// Import badge permission checking
import BadgePermissionService from '../../services/BadgePermissionService';

// Import auth context for current user
import { useAuth } from '../../contexts/AuthContext';

const VEGAS_GOLD = '#AEA36D';
const DARK_BG = '#0A0A0A';
const CARD_BG = '#1A1A1A';

const ClientsManagementScreen = () => {
  const navigation = useNavigation();
  const { user, userProfile } = useAuth();

  const [clients, setClients] = useState([]);
  const [filteredClients, setFilteredClients] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [filterType, setFilterType] = useState('all'); // all, account, venue, event
  const [hasPermission, setHasPermission] = useState(false);

  // Check permissions on mount
  useEffect(() => {
    checkPermissions();
  }, [user, userProfile]);

  // Load clients when permission is granted
  useEffect(() => {
    if (hasPermission) {
      loadClients();
    }
  }, [hasPermission]);

  // Filter clients when search or type filter changes
  useEffect(() => {
    filterClients();
  }, [searchQuery, filterType, clients]);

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
   * Load all clients from BricksOS service
   */
  const loadClients = async () => {
    try {
      setLoading(true);
      const clientsData = await ClientService.getAll();
      setClients(clientsData);
    } catch (error) {
      console.error('Error loading clients:', error);
      Alert.alert('Error', 'Failed to load clients');
    } finally {
      setLoading(false);
    }
  };

  /**
   * Refresh clients list
   */
  const onRefresh = async () => {
    setRefreshing(true);
    await loadClients();
    setRefreshing(false);
  };

  /**
   * Filter clients by search query and type
   */
  const filterClients = () => {
    let filtered = [...clients];

    // Filter by type
    if (filterType !== 'all') {
      filtered = filtered.filter(client => client.client_type === filterType);
    }

    // Filter by search
    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase();
      filtered = filtered.filter(client =>
        client.name?.toLowerCase().includes(query) ||
        client.primary_location?.city?.toLowerCase().includes(query) ||
        client.primary_location?.state?.toLowerCase().includes(query)
      );
    }

    setFilteredClients(filtered);
  };

  /**
   * Navigate to client detail screen
   */
  const handleClientPress = (client) => {
    navigation.navigate('ClientDetail', { clientId: client.id, client });
  };

  /**
   * Get client type badge color
   */
  const getTypeColor = (type) => {
    switch (type) {
      case 'account': return '#10B981'; // Green
      case 'venue': return '#8B5CF6'; // Purple
      case 'event': return '#F59E0B'; // Yellow
      default: return VEGAS_GOLD;
    }
  };

  /**
   * Get client type icon
   */
  const getTypeIcon = (type) => {
    switch (type) {
      case 'account': return 'briefcase';
      case 'venue': return 'office-building';
      case 'event': return 'calendar-star';
      default: return 'domain';
    }
  };

  /**
   * Render client card
   */
  const renderClientCard = (client) => {
    const typeColor = getTypeColor(client.client_type);

    return (
      <TouchableOpacity
        key={client.id}
        style={styles.clientCard}
        onPress={() => handleClientPress(client)}
        activeOpacity={0.7}
      >
        {/* Client Header */}
        <View style={styles.clientHeader}>
          <View style={styles.clientInfo}>
            <Text style={styles.clientName}>{client.name}</Text>
            <Text style={styles.clientLocation}>
              {client.primary_location?.city}, {client.primary_location?.state}
            </Text>
          </View>

          {/* Type Badge */}
          <View style={[styles.typeBadge, { backgroundColor: `${typeColor}20`, borderColor: typeColor }]}>
            <Icon name={getTypeIcon(client.client_type)} size={16} color={typeColor} />
            <Text style={[styles.typeText, { color: typeColor }]}>
              {(client.client_type || 'standard').toUpperCase()}
            </Text>
          </View>
        </View>

        {/* Client Stats */}
        <View style={styles.statsRow}>
          <View style={styles.statItem}>
            <Text style={styles.statValue}>{client.assignmentStats?.totalAssignments || 0}</Text>
            <Text style={styles.statLabel}>Assignments</Text>
          </View>
          <View style={styles.statItem}>
            <Text style={styles.statValue}>
              ${(client.assignmentStats?.totalRevenue || 0).toLocaleString()}
            </Text>
            <Text style={styles.statLabel}>Revenue</Text>
          </View>
          <View style={styles.statItem}>
            <Text style={styles.statValue}>{client.ranking?.rank || '-'}</Text>
            <Text style={styles.statLabel}>Rank</Text>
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
          <Text style={styles.loadingText}>Loading clients...</Text>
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
          <Text style={styles.headerTitle}>Client Management</Text>
          <Text style={styles.headerSubtitle}>{filteredClients.length} clients</Text>
        </View>
        <TouchableOpacity onPress={loadClients} style={styles.refreshButton}>
          <Icon name="refresh" size={24} color={VEGAS_GOLD} />
        </TouchableOpacity>
      </View>

      {/* Search Bar */}
      <View style={styles.searchContainer}>
        <Icon name="magnify" size={20} color={VEGAS_GOLD} style={styles.searchIcon} />
        <TextInput
          style={styles.searchInput}
          placeholder="Search clients..."
          placeholderTextColor="#666"
          value={searchQuery}
          onChangeText={setSearchQuery}
        />
      </View>

      {/* Filter Buttons */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.filterRow}>
        {['all', 'account', 'venue', 'event'].map(type => (
          <TouchableOpacity
            key={type}
            style={[
              styles.filterButton,
              filterType === type && styles.filterButtonActive
            ]}
            onPress={() => setFilterType(type)}
          >
            <Text style={[
              styles.filterButtonText,
              filterType === type && styles.filterButtonTextActive
            ]}>
              {type === 'all' ? 'All' : type.charAt(0).toUpperCase() + type.slice(1)}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {/* Clients List */}
      <ScrollView
        style={styles.clientsList}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={VEGAS_GOLD}
          />
        }
      >
        {filteredClients.length > 0 ? (
          filteredClients.map(client => renderClientCard(client))
        ) : (
          <View style={styles.emptyState}>
            <Icon name="domain" size={64} color="#666" />
            <Text style={styles.emptyText}>
              {searchQuery ? 'No clients match your search' : 'No clients found'}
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
  clientsList: {
    flex: 1,
    paddingHorizontal: 20,
  },
  clientCard: {
    backgroundColor: CARD_BG,
    borderRadius: 16,
    padding: 20,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#333',
    position: 'relative',
  },
  clientHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 16,
  },
  clientInfo: {
    flex: 1,
  },
  clientName: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 4,
  },
  clientLocation: {
    color: '#999',
    fontSize: 14,
  },
  typeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
    borderWidth: 1,
    gap: 6,
  },
  typeText: {
    fontSize: 12,
    fontWeight: 'bold',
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
    fontSize: 18,
    fontWeight: 'bold',
  },
  statLabel: {
    color: '#999',
    fontSize: 12,
    marginTop: 4,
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

export default ClientsManagementScreen;
