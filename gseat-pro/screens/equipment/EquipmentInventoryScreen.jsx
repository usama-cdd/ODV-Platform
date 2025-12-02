/**
 * Equipment Inventory Screen
 * Displays equipment inventory and tracking
 */

import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  RefreshControl,
} from 'react-native';
import { Ionicons } from '../../utils/VectorIcons';
import { COLORS } from '../../constants/colors';
import EquipmentService from '../../services/SharedEquipmentService';
import logger from '../../utils/logger/LoggerService';

const EquipmentInventoryScreen = ({ navigation, route }) => {
  const [equipment, setEquipment] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [filters, setFilters] = useState({
    status: '',
    category: '',
  });

  useEffect(() => {
    loadEquipmentInventory();
  }, [filters]);

  const loadEquipmentInventory = async () => {
    try {
      setLoading(true);
      const { data, error } = await EquipmentService.getEquipmentInventory(filters);

      if (error) {
        throw new Error(error);
      }

      // Debug logging
      console.log('Equipment data received:', data);
      console.log('Equipment count:', data?.length);

      // Ensure data is always an array
      setEquipment(Array.isArray(data) ? data : []);
    } catch (error) {
      logger.error('Error loading equipment inventory:', error);
      console.error('Full error:', error);
      Alert.alert('Error', `Failed to load equipment inventory: ${error.message}`);
      // Set empty array on error
      setEquipment([]);
    } finally {
      setLoading(false);
    }
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    await loadEquipmentInventory();
    setRefreshing(false);
  };

  const handleAddEquipment = () => {
    navigation.navigate('EquipmentRequest', {
      onComplete: loadEquipmentInventory, // Refresh list after adding
    });
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'available':
        return COLORS.success;
      case 'in_use':
        return COLORS.warning;
      case 'maintenance':
        return COLORS.error;
      case 'lost':
        return COLORS.textSecondary;
      case 'retired':
        return COLORS.textSecondary;
      default:
        return COLORS.text;
    }
  };

  const renderEquipmentItem = (item) => (
    <TouchableOpacity
      key={item.id}
      style={styles.equipmentCard}
      onPress={() => navigation.navigate('EquipmentDetail', { equipmentId: item.id })}>
      <View style={styles.equipmentHeader}>
        <Text style={styles.equipmentName}>
          {item.name || 'Equipment Item'}
        </Text>
        <View style={[styles.statusBadge, { backgroundColor: getStatusColor(item.status) + '20' }]}>
          <Text style={[styles.statusText, { color: getStatusColor(item.status) }]}>
            {item.status?.toUpperCase()}
          </Text>
        </View>
      </View>

      <View style={styles.equipmentDetails}>
        <Text style={styles.equipmentType}>
          Type: {item.type || 'N/A'}
        </Text>
        <Text style={styles.equipmentLocation}>
          {item.location?.name || item.current_location || 'No location assigned'}
        </Text>
      </View>

      {item.metadata?.serial && (
        <Text style={styles.trackingId}>Serial: {item.metadata.serial}</Text>
      )}
    </TouchableOpacity>
  );

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={COLORS.vegasGold} />
        <Text style={styles.loadingText}>Loading inventory...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Filter Bar */}
      <View style={styles.filterBar}>
        <TouchableOpacity style={styles.filterButton}>
          <Ionicons name="filter" size={20} color={COLORS.vegasGold} />
          <Text style={styles.filterText}>Filter</Text>
        </TouchableOpacity>
        
        <TouchableOpacity style={styles.addButton} onPress={handleAddEquipment}>
          <Ionicons name="add" size={20} color={COLORS.vegasGold} />
          <Text style={styles.addText}>Add Equipment</Text>
        </TouchableOpacity>
      </View>

      <ScrollView
        style={styles.scrollView}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={handleRefresh} />
        }>
        {(!Array.isArray(equipment) || equipment.length === 0) ? (
          <View style={styles.emptyState}>
            <Ionicons name="cube-outline" size={64} color={COLORS.textSecondary} />
            <Text style={styles.emptyTitle}>No Equipment Found</Text>
            <Text style={styles.emptySubtitle}>
              No equipment items match your current filters
            </Text>
          </View>
        ) : (
          Array.isArray(equipment) ? equipment.map(renderEquipmentItem) : []
        )}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: COLORS.background,
  },
  loadingText: {
    marginTop: 16,
    fontSize: 16,
    color: COLORS.text,
    fontFamily: 'Poppins-Regular',
  },
  filterBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  filterButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  filterText: {
    fontSize: 16,
    color: COLORS.vegasGold,
    fontFamily: 'Poppins-Medium',
  },
  addButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  addText: {
    fontSize: 16,
    color: COLORS.vegasGold,
    fontFamily: 'Poppins-Medium',
  },
  scrollView: {
    flex: 1,
  },
  equipmentCard: {
    backgroundColor: COLORS.cardBg,
    margin: 16,
    marginBottom: 8,
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  equipmentHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  equipmentName: {
    fontSize: 18,
    fontFamily: 'Poppins-SemiBold',
    color: COLORS.text,
    flex: 1,
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  statusText: {
    fontSize: 12,
    fontFamily: 'Poppins-Medium',
  },
  equipmentDetails: {
    marginBottom: 8,
  },
  equipmentType: {
    fontSize: 14,
    fontFamily: 'Poppins-Medium',
    color: COLORS.text,
    marginBottom: 4,
  },
  equipmentLocation: {
    fontSize: 14,
    fontFamily: 'Poppins-Regular',
    color: COLORS.textSecondary,
  },
  trackingId: {
    fontSize: 12,
    fontFamily: 'Poppins-Regular',
    color: COLORS.textSecondary,
    fontStyle: 'italic',
  },
  emptyState: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 64,
  },
  emptyTitle: {
    fontSize: 20,
    fontFamily: 'Poppins-SemiBold',
    color: COLORS.text,
    marginTop: 16,
    marginBottom: 8,
  },
  emptySubtitle: {
    fontSize: 16,
    fontFamily: 'Poppins-Regular',
    color: COLORS.textSecondary,
    textAlign: 'center',
    paddingHorizontal: 32,
  },
});

export default EquipmentInventoryScreen;
