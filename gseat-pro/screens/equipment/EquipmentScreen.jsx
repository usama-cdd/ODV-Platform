// screens/equipment/EquipmentScreen.jsx
import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
  Alert,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import MaterialCommunityIcons from 'react-native-vector-icons/MaterialCommunityIcons';
import { supabase } from '../../utils/supabase';
import logger from '../../utils/logger/LoggerService';

// Import shared Equipment services (mobile-compatible)
import EquipmentService from '../../services/SharedEquipmentService';
import PurchasingService from '../../services/SharedPurchasingService';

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
};

export default function EquipmentScreen() {
  const navigation = useNavigation();
  
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [currentUser, setCurrentUser] = useState(null);
  const [locationEquipment, setLocationEquipment] = useState([]);
  const [activeRequests, setActiveRequests] = useState([]);
  const [purchaseAuthority, setPurchaseAuthority] = useState(null);
  const [currentLocation, setCurrentLocation] = useState(null);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      setLoading(true);
      
      // Get current user
      const { data: { user } } = await supabase.auth.getUser();
      setCurrentUser(user);
      
      if (!user) {
        Alert.alert('Error', 'Please log in to access equipment');
        navigation.goBack();
        return;
      }

      // Get current location from active assignment
      const { data: assignments } = await supabase
        .from('assignments')
        .select('*, location:locations(*)')
        .eq('valet_id', user.id)
        .eq('status', 'active')
        .limit(1)
        .single();

      const location = assignments?.location;
      setCurrentLocation(location);

      if (location) {
        // Get equipment at location
        const { data: equipment } = await EquipmentService.getEquipmentByLocation(location.id);
        setLocationEquipment(equipment || []);
      }

      // Get active equipment requests
      const { data: requests } = await supabase
        .from('equipment_requests')
        .select('*')
        .or(`requester_id.eq.${user.id},location_id.eq.${location?.id}`)
        .in('status', ['pending', 'approved', 'ordered'])
        .order('created_at', { ascending: false });

      setActiveRequests(requests || []);

      // Check purchase authority
      if (user?.id) {
        const authority = await PurchasingService.checkPurchaseAuthority(user.id, 100);
        setPurchaseAuthority(authority);
      }

    } catch (error) {
      logger.error('Error loading equipment data:', error);
      Alert.alert('Error', 'Failed to load equipment data');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const handleRefresh = () => {
    setRefreshing(true);
    loadData();
  };

  const handleRequestEquipment = () => {
    navigation.navigate('EquipmentRequest', {
      locationId: currentLocation?.id,
      locationName: currentLocation?.name,
      onComplete: loadData,
    });
  };

  const handleViewRequest = (request) => {
    navigation.navigate('EquipmentRequestDetail', {
      requestId: request.id,
      onUpdate: loadData,
    });
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'pending': return COLORS.warning;
      case 'approved': return COLORS.success;
      case 'ordered': return COLORS.vegasGold;
      case 'delivered': return COLORS.success;
      case 'rejected': return COLORS.error;
      default: return COLORS.textSecondary;
    }
  };

  const renderEquipmentItem = (item) => (
    <View key={item.id} style={styles.equipmentItem}>
      <MaterialCommunityIcons
        name={item.icon || 'tools'}
        size={24}
        color={COLORS.vegasGold}
      />
      <View style={styles.equipmentInfo}>
        <Text style={styles.equipmentName}>{item.name}</Text>
        <Text style={styles.equipmentDetails}>
          {item.condition} • Qty: {item.quantity}
        </Text>
      </View>
      {item.value && (
        <Text style={styles.equipmentValue}>${item.value}</Text>
      )}
    </View>
  );

  const renderRequestItem = (request) => (
    <TouchableOpacity
      key={request.id}
      style={styles.requestCard}
      onPress={() => handleViewRequest(request)}
    >
      <View style={styles.requestHeader}>
        <Text style={styles.requestTitle}>{request.items?.[0]?.name || 'Equipment Request'}</Text>
        <View style={[styles.statusBadge, { backgroundColor: getStatusColor(request.status) }]}>
          <Text style={styles.statusText}>{request.status.toUpperCase()}</Text>
        </View>
      </View>
      <Text style={styles.requestDetails}>
        ${request.total_amount} • {request.items?.length || 0} items
      </Text>
      <Text style={styles.requestDate}>
        {new Date(request.created_at).toLocaleDateString()}
      </Text>
    </TouchableOpacity>
  );

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={COLORS.vegasGold} />
        <Text style={styles.loadingText}>Loading equipment...</Text>
      </View>
    );
  }

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={handleRefresh}
          tintColor={COLORS.vegasGold}
        />
      }
    >
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.title}>Equipment Management</Text>
        {currentLocation && (
          <Text style={styles.locationText}>{currentLocation.name}</Text>
        )}
      </View>

      {/* Purchase Authority */}
      {purchaseAuthority && (
        <View style={styles.authorityCard}>
          <MaterialCommunityIcons name="shield-check" size={20} color={COLORS.vegasGold} />
          <Text style={styles.authorityText}>
            Purchase Authority: ${purchaseAuthority.limit}
          </Text>
        </View>
      )}

      {/* Request Button */}
      <TouchableOpacity
        style={styles.requestButton}
        onPress={handleRequestEquipment}
      >
        <MaterialCommunityIcons name="plus-circle" size={24} color={COLORS.darkBg} />
        <Text style={styles.requestButtonText}>Request Equipment</Text>
      </TouchableOpacity>

      {/* Current Location Equipment */}
      {currentLocation && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Equipment at {currentLocation.name}</Text>
          {locationEquipment.length > 0 ? (
            locationEquipment.map(renderEquipmentItem)
          ) : (
            <Text style={styles.emptyText}>No equipment tracked at this location</Text>
          )}
        </View>
      )}

      {/* Active Requests */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Active Requests</Text>
        {activeRequests.length > 0 ? (
          activeRequests.map(renderRequestItem)
        ) : (
          <Text style={styles.emptyText}>No active equipment requests</Text>
        )}
      </View>

      {/* Quick Actions */}
      <View style={styles.quickActions}>
        <TouchableOpacity
          style={styles.quickActionButton}
          onPress={() => navigation.navigate('EquipmentInventory')}
        >
          <MaterialCommunityIcons name="archive" size={24} color={COLORS.vegasGold} />
          <Text style={styles.quickActionText}>Inventory</Text>
        </TouchableOpacity>
        
        <TouchableOpacity
          style={styles.quickActionButton}
          onPress={() => navigation.navigate('EquipmentHistory')}
        >
          <MaterialCommunityIcons name="history" size={24} color={COLORS.vegasGold} />
          <Text style={styles.quickActionText}>History</Text>
        </TouchableOpacity>
        
        {purchaseAuthority?.canApprove && (
          <TouchableOpacity
            style={styles.quickActionButton}
            onPress={() => navigation.navigate('EquipmentApprovals')}
          >
            <MaterialCommunityIcons name="check-circle" size={24} color={COLORS.vegasGold} />
            <Text style={styles.quickActionText}>Approvals</Text>
          </TouchableOpacity>
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.darkBg,
  },
  content: {
    padding: 16,
    paddingBottom: 32,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    color: COLORS.textSecondary,
    marginTop: 12,
  },
  header: {
    alignItems: 'center',
    marginBottom: 24,
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    color: COLORS.vegasGold,
  },
  locationText: {
    fontSize: 16,
    color: COLORS.textSecondary,
    marginTop: 4,
  },
  authorityCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.cardBackground,
    padding: 12,
    borderRadius: 8,
    marginBottom: 16,
  },
  authorityText: {
    color: COLORS.textPrimary,
    marginLeft: 8,
    fontSize: 14,
  },
  requestButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.vegasGold,
    padding: 16,
    borderRadius: 8,
    marginBottom: 24,
  },
  requestButtonText: {
    color: COLORS.darkBg,
    fontSize: 16,
    fontWeight: 'bold',
    marginLeft: 8,
  },
  section: {
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: COLORS.vegasGold,
    marginBottom: 16,
  },
  equipmentItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.cardBackground,
    padding: 16,
    borderRadius: 8,
    marginBottom: 8,
  },
  equipmentInfo: {
    flex: 1,
    marginLeft: 12,
  },
  equipmentName: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  equipmentDetails: {
    fontSize: 14,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  equipmentValue: {
    fontSize: 14,
    fontWeight: 'bold',
    color: COLORS.vegasGold,
  },
  requestCard: {
    backgroundColor: COLORS.cardBackground,
    padding: 16,
    borderRadius: 8,
    marginBottom: 12,
  },
  requestHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  requestTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.textPrimary,
    flex: 1,
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 4,
  },
  statusText: {
    color: COLORS.darkBg,
    fontSize: 10,
    fontWeight: 'bold',
  },
  requestDetails: {
    fontSize: 14,
    color: COLORS.textSecondary,
  },
  requestDate: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginTop: 4,
  },
  emptyText: {
    color: COLORS.textSecondary,
    fontSize: 14,
    textAlign: 'center',
    padding: 20,
  },
  quickActions: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginTop: 16,
  },
  quickActionButton: {
    alignItems: 'center',
    backgroundColor: COLORS.cardBackground,
    padding: 16,
    borderRadius: 8,
    flex: 1,
    marginHorizontal: 4,
  },
  quickActionText: {
    color: COLORS.textSecondary,
    fontSize: 12,
    marginTop: 8,
  },
});
