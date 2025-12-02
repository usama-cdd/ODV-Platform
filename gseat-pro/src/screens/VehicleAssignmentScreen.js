/**
 * Vehicle Assignment Screen
 * Quick interface for assigning vehicles to groups
 * Auto-updates invoice in real-time
 */

import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Alert,
  KeyboardAvoidingView,
  Platform
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/MaterialIcons';
import GroupBillingService from '../services/GroupBillingService';

const VehicleAssignmentScreen = ({ navigation, route }) => {
  const { groupId, valetId, onAssigned } = route.params;
  
  const [groupInfo, setGroupInfo] = useState(null);
  const [vehicleData, setVehicleData] = useState({
    license_plate: '',
    customer_name: '',
    customer_phone: '',
    vehicle_make: '',
    vehicle_model: '',
    vehicle_color: '',
    parking_location: '',
    special_instructions: ''
  });
  const [loading, setLoading] = useState(false);
  const [recentAssignments, setRecentAssignments] = useState([]);

  const groupBillingService = new GroupBillingService();

  useEffect(() => {
    loadGroupInfo();
    loadRecentAssignments();
  }, []);

  const loadGroupInfo = async () => {
    try {
      const group = await groupBillingService.getGroupHost(groupId);
      setGroupInfo(group);
    } catch (error) {
      console.error('Failed to load group info:', error);
      Alert.alert('Error', 'Failed to load group information');
    }
  };

  const loadRecentAssignments = async () => {
    // This would load recent assignments for this group
    // For now, we'll simulate it
    setRecentAssignments([]);
  };

  const handleAssignVehicle = async () => {
    if (!vehicleData.license_plate.trim()) {
      Alert.alert('Error', 'License plate is required');
      return;
    }

    setLoading(true);
    try {
      const result = await groupBillingService.assignVehicleToGroup(
        vehicleData,
        groupId,
        valetId
      );

      if (result.success) {
        Alert.alert(
          'Success!',
          `Vehicle ${vehicleData.license_plate} assigned to ${result.group_info.host_name}\n\nRate: $${result.group_info.rate}\nTotal vehicles: ${result.group_info.total_vehicles}`,
          [
            {
              text: 'Add Another',
              onPress: () => {
                // Clear form for next vehicle
                setVehicleData({
                  license_plate: '',
                  customer_name: '',
                  customer_phone: '',
                  vehicle_make: '',
                  vehicle_model: '',
                  vehicle_color: '',
                  parking_location: '',
                  special_instructions: ''
                });
                loadRecentAssignments();
              }
            },
            {
              text: 'Done',
              onPress: () => {
                onAssigned && onAssigned();
                navigation.goBack();
              }
            }
          ]
        );
      } else {
        Alert.alert('Error', result.message);
      }
    } catch (error) {
      Alert.alert('Error', 'Failed to assign vehicle to group');
    } finally {
      setLoading(false);
    }
  };

  const handleQuickFill = (template) => {
    const templates = {
      vip: {
        special_instructions: 'VIP treatment, covered parking preferred',
        parking_location: 'VIP Section'
      },
      standard: {
        special_instructions: '',
        parking_location: 'Standard'
      },
      oversized: {
        special_instructions: 'Large vehicle, needs extra space',
        parking_location: 'Oversized'
      }
    };

    setVehicleData({
      ...vehicleData,
      ...templates[template]
    });
  };

  if (!groupInfo) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.loadingContainer}>
          <Text>Loading group information...</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView 
        style={styles.container} 
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <View style={styles.header}>
          <TouchableOpacity onPress={() => navigation.goBack()}>
            <Icon name="arrow-back" size={24} color="#333" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Add Vehicle</Text>
          <View style={{ width: 24 }} />
        </View>

        {/* Group Info Banner */}
        <View style={styles.groupBanner}>
          <View style={styles.groupBannerContent}>
            <Text style={styles.groupBannerTitle}>{groupInfo.host_name}</Text>
            <Text style={styles.groupBannerSubtitle}>
              ${groupInfo.group_rate}/vehicle • {groupInfo.current_vehicle_count || 0} cars assigned
            </Text>
          </View>
          <TouchableOpacity
            style={styles.viewInvoiceButton}
            onPress={() => navigation.navigate('GroupInvoice', { groupId })}
          >
            <Icon name="receipt" size={20} color="#007AFF" />
            <Text style={styles.viewInvoiceText}>Invoice</Text>
          </TouchableOpacity>
        </View>

        <ScrollView style={styles.content}>
          {/* Quick Fill Templates */}
          <View style={styles.quickFillSection}>
            <Text style={styles.sectionTitle}>Quick Fill</Text>
            <View style={styles.quickFillButtons}>
              <TouchableOpacity
                style={styles.quickFillButton}
                onPress={() => handleQuickFill('vip')}
              >
                <Icon name="star" size={20} color="#FF9500" />
                <Text style={styles.quickFillText}>VIP</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.quickFillButton}
                onPress={() => handleQuickFill('standard')}
              >
                <Icon name="local-parking" size={20} color="#007AFF" />
                <Text style={styles.quickFillText}>Standard</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.quickFillButton}
                onPress={() => handleQuickFill('oversized')}
              >
                <Icon name="rv-hookup" size={20} color="#34C759" />
                <Text style={styles.quickFillText}>Oversized</Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* Vehicle Information Form */}
          <View style={styles.formSection}>
            <Text style={styles.sectionTitle}>Vehicle Information</Text>
            
            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>License Plate *</Text>
              <TextInput
                style={styles.textInput}
                value={vehicleData.license_plate}
                onChangeText={(text) => setVehicleData({...vehicleData, license_plate: text.toUpperCase()})}
                placeholder="ABC-123"
                autoCapitalize="characters"
                autoCorrect={false}
              />
            </View>

            <View style={styles.inputRow}>
              <View style={[styles.inputGroup, { flex: 1, marginRight: 8 }]}>
                <Text style={styles.inputLabel}>Make</Text>
                <TextInput
                  style={styles.textInput}
                  value={vehicleData.vehicle_make}
                  onChangeText={(text) => setVehicleData({...vehicleData, vehicle_make: text})}
                  placeholder="Toyota"
                />
              </View>
              <View style={[styles.inputGroup, { flex: 1, marginLeft: 8 }]}>
                <Text style={styles.inputLabel}>Model</Text>
                <TextInput
                  style={styles.textInput}
                  value={vehicleData.vehicle_model}
                  onChangeText={(text) => setVehicleData({...vehicleData, vehicle_model: text})}
                  placeholder="Camry"
                />
              </View>
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>Color</Text>
              <TextInput
                style={styles.textInput}
                value={vehicleData.vehicle_color}
                onChangeText={(text) => setVehicleData({...vehicleData, vehicle_color: text})}
                placeholder="Silver"
              />
            </View>
          </View>

          {/* Customer Information */}
          <View style={styles.formSection}>
            <Text style={styles.sectionTitle}>Customer Information</Text>
            
            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>Customer Name</Text>
              <TextInput
                style={styles.textInput}
                value={vehicleData.customer_name}
                onChangeText={(text) => setVehicleData({...vehicleData, customer_name: text})}
                placeholder="John Smith"
              />
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>Phone Number</Text>
              <TextInput
                style={styles.textInput}
                value={vehicleData.customer_phone}
                onChangeText={(text) => setVehicleData({...vehicleData, customer_phone: text})}
                placeholder="(555) 123-4567"
                keyboardType="phone-pad"
              />
            </View>
          </View>

          {/* Service Details */}
          <View style={styles.formSection}>
            <Text style={styles.sectionTitle}>Service Details</Text>
            
            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>Parking Location</Text>
              <TextInput
                style={styles.textInput}
                value={vehicleData.parking_location}
                onChangeText={(text) => setVehicleData({...vehicleData, parking_location: text})}
                placeholder="Level 2, Spot A15"
              />
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>Special Instructions</Text>
              <TextInput
                style={[styles.textInput, styles.textArea]}
                value={vehicleData.special_instructions}
                onChangeText={(text) => setVehicleData({...vehicleData, special_instructions: text})}
                placeholder="Any special handling instructions..."
                multiline
                numberOfLines={3}
              />
            </View>
          </View>

          {/* Rate Display */}
          <View style={styles.rateDisplay}>
            <View style={styles.rateInfo}>
              <Text style={styles.rateLabel}>Group Rate</Text>
              <Text style={styles.rateAmount}>${groupInfo.group_rate.toFixed(2)}</Text>
            </View>
            <Text style={styles.rateNote}>
              This vehicle will be charged ${groupInfo.group_rate.toFixed(2)} and added to the group invoice
            </Text>
          </View>
        </ScrollView>

        {/* Assign Button */}
        <View style={styles.bottomSection}>
          <TouchableOpacity
            style={[styles.assignButton, loading && styles.assignButtonDisabled]}
            onPress={handleAssignVehicle}
            disabled={loading}
          >
            <Icon name="add-circle" size={24} color="#fff" />
            <Text style={styles.assignButtonText}>
              {loading ? 'Assigning...' : `Assign to ${groupInfo.host_name}`}
            </Text>
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8f9fa'
  },
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center'
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#e1e5e9'
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333'
  },
  groupBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#007AFF',
    paddingHorizontal: 16,
    paddingVertical: 12
  },
  groupBannerContent: {
    flex: 1
  },
  groupBannerTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#fff',
    marginBottom: 2
  },
  groupBannerSubtitle: {
    fontSize: 14,
    color: 'rgba(255, 255, 255, 0.8)'
  },
  viewInvoiceButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
    gap: 4
  },
  viewInvoiceText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '500'
  },
  content: {
    flex: 1,
    paddingHorizontal: 16
  },
  quickFillSection: {
    marginVertical: 16
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
    marginBottom: 12
  },
  quickFillButtons: {
    flexDirection: 'row',
    gap: 12
  },
  quickFillButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#fff',
    paddingVertical: 12,
    borderRadius: 8,
    gap: 6,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2
  },
  quickFillText: {
    fontSize: 14,
    fontWeight: '500',
    color: '#333'
  },
  formSection: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    marginVertical: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2
  },
  inputGroup: {
    marginBottom: 16
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'flex-end'
  },
  inputLabel: {
    fontSize: 14,
    fontWeight: '500',
    color: '#333',
    marginBottom: 8
  },
  textInput: {
    borderWidth: 1,
    borderColor: '#e1e5e9',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 16,
    backgroundColor: '#fff'
  },
  textArea: {
    height: 80,
    textAlignVertical: 'top'
  },
  rateDisplay: {
    backgroundColor: '#E8F5E8',
    borderRadius: 12,
    padding: 16,
    marginVertical: 8,
    borderWidth: 1,
    borderColor: '#34C759'
  },
  rateInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8
  },
  rateLabel: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333'
  },
  rateAmount: {
    fontSize: 24,
    fontWeight: '700',
    color: '#34C759'
  },
  rateNote: {
    fontSize: 14,
    color: '#666',
    textAlign: 'center'
  },
  bottomSection: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#fff',
    borderTopWidth: 1,
    borderTopColor: '#e1e5e9'
  },
  assignButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#007AFF',
    paddingVertical: 16,
    borderRadius: 12,
    gap: 8
  },
  assignButtonDisabled: {
    backgroundColor: '#ccc'
  },
  assignButtonText: {
    fontSize: 18,
    fontWeight: '600',
    color: '#fff'
  }
});

export default VehicleAssignmentScreen;
