/**
 * Group Billing Screen - Field-Ready Interface
 * Allows valets to quickly set up groups and assign vehicles
 * Auto-generates invoices in real-time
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
  Modal,
  FlatList,
  Switch
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/MaterialIcons';
import GroupBillingService from '../services/GroupBillingService';
import BadgeAuthService from '../services/BadgeAuthService';

const GroupBillingScreen = ({ navigation, route }) => {
  const [activeGroups, setActiveGroups] = useState([]);
  const [showCreateGroup, setShowCreateGroup] = useState(false);
  const [showQuickSetup, setShowQuickSetup] = useState(false);
  const [loading, setLoading] = useState(false);
  const [authorized, setAuthorized] = useState(false);
  const [authLoading, setAuthLoading] = useState(true);

  const groupBillingService = new GroupBillingService();
  const valetId = route.params?.valetId || 'current_valet';
  const locationId = route.params?.locationId || 'current_location';

  useEffect(() => {
    checkAuthorization();
  }, []);

  useEffect(() => {
    if (authorized) {
      loadActiveGroups();
    }
  }, [authorized]);

  const checkAuthorization = async () => {
    setAuthLoading(true);
    try {
      // Check if user has kot/captain/council badges or group billing permissions
      const hasPermission = await BadgeAuthService.hasPermission(valetId, 'group_billing');

      if (!hasPermission) {
        Alert.alert(
          'Access Restricted',
          'Group billing is only available to KOT, Captain, and Council badged personnel.',
          [
            {
              text: 'Go Back',
              onPress: () => navigation.goBack(),
              style: 'cancel'
            }
          ]
        );
        return;
      }

      setAuthorized(true);
    } catch (error) {
      console.error('Authorization check failed:', error);
      Alert.alert(
        'Authorization Error',
        'Unable to verify permissions. Please try again.',
        [
          {
            text: 'Go Back',
            onPress: () => navigation.goBack(),
            style: 'cancel'
          }
        ]
      );
    } finally {
      setAuthLoading(false);
    }
  };

  const loadActiveGroups = async () => {
    setLoading(true);
    try {
      const result = await groupBillingService.getActiveGroups(locationId);
      if (result.success) {
        setActiveGroups(result.groups);
      }
    } catch (error) {
      console.error('Failed to load groups:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleCreateGroup = (groupData) => {
    setShowCreateGroup(false);
    setShowQuickSetup(false);
    loadActiveGroups(); // Refresh list
  };

  const handleAssignVehicle = (groupId) => {
    navigation.navigate('VehicleAssignment', {
      groupId,
      valetId,
      onAssigned: loadActiveGroups
    });
  };

  const handleProcessInvoice = async (groupId) => {
    Alert.alert(
      'Process Invoice',
      'This will finalize the invoice and process payment. Continue?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Process',
          onPress: async () => {
            setLoading(true);
            try {
              const result = await groupBillingService.processGroupInvoice(groupId, valetId);
              if (result.success) {
                Alert.alert('Success', result.message);
                loadActiveGroups();
              } else {
                Alert.alert('Error', result.message);
              }
            } catch (error) {
              Alert.alert('Error', 'Failed to process invoice');
            } finally {
              setLoading(false);
            }
          }
        }
      ]
    );
  };

  const renderGroupCard = ({ item: group }) => (
    <View style={styles.groupCard}>
      <View style={styles.groupHeader}>
        <View style={styles.groupInfo}>
          <Text style={styles.groupName}>{group.host_name}</Text>
          <Text style={styles.groupType}>{group.host_type.toUpperCase()}</Text>
        </View>
        <View style={styles.groupStats}>
          <Text style={styles.vehicleCount}>{group.current_vehicle_count} cars</Text>
          <Text style={styles.currentTotal}>${group.current_total.toFixed(2)}</Text>
        </View>
      </View>
      
      <View style={styles.groupDetails}>
        <Text style={styles.rateText}>Rate: ${group.group_rate}/vehicle</Text>
        <Text style={styles.contactText}>{group.contact_person}</Text>
        {group.special_instructions && (
          <Text style={styles.instructionsText}>📝 {group.special_instructions}</Text>
        )}
      </View>

      <View style={styles.groupActions}>
        <TouchableOpacity
          style={[styles.actionButton, styles.assignButton]}
          onPress={() => handleAssignVehicle(group.id)}
        >
          <Icon name="add-circle" size={20} color="#fff" />
          <Text style={styles.actionButtonText}>Add Vehicle</Text>
        </TouchableOpacity>
        
        <TouchableOpacity
          style={[styles.actionButton, styles.viewButton]}
          onPress={() => navigation.navigate('GroupInvoice', { groupId: group.id })}
        >
          <Icon name="receipt" size={20} color="#007AFF" />
          <Text style={[styles.actionButtonText, { color: '#007AFF' }]}>View Invoice</Text>
        </TouchableOpacity>
        
        {group.current_vehicle_count > 0 && (
          <TouchableOpacity
            style={[styles.actionButton, styles.processButton]}
            onPress={() => handleProcessInvoice(group.id)}
          >
            <Icon name="payment" size={20} color="#fff" />
            <Text style={styles.actionButtonText}>Process</Text>
          </TouchableOpacity>
        )}
      </View>
    </View>
  );

  // Show loading screen while checking authorization
  if (authLoading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.loadingContainer}>
          <Text style={styles.loadingText}>Checking permissions...</Text>
        </View>
      </SafeAreaView>
    );
  }

  // Don't render anything if not authorized (user will be redirected)
  if (!authorized) {
    return null;
  }

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <Icon name="arrow-back" size={24} color="#333" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Group Billing</Text>
        <TouchableOpacity onPress={loadActiveGroups}>
          <Icon name="refresh" size={24} color="#007AFF" />
        </TouchableOpacity>
      </View>

      <View style={styles.quickActions}>
        <TouchableOpacity
          style={[styles.quickActionButton, styles.createButton]}
          onPress={() => setShowCreateGroup(true)}
        >
          <Icon name="add" size={24} color="#fff" />
          <Text style={styles.quickActionText}>Create Group</Text>
        </TouchableOpacity>
        
        <TouchableOpacity
          style={[styles.quickActionButton, styles.quickSetupButton]}
          onPress={() => setShowQuickSetup(true)}
        >
          <Icon name="flash-on" size={24} color="#fff" />
          <Text style={styles.quickActionText}>Quick Setup</Text>
        </TouchableOpacity>
      </View>

      <ScrollView style={styles.content}>
        {activeGroups.length === 0 ? (
          <View style={styles.emptyState}>
            <Icon name="group" size={64} color="#ccc" />
            <Text style={styles.emptyTitle}>No Active Groups</Text>
            <Text style={styles.emptySubtitle}>Create a group to start billing multiple vehicles together</Text>
          </View>
        ) : (
          <FlatList
            data={activeGroups}
            renderItem={renderGroupCard}
            keyExtractor={(item) => item.id}
            showsVerticalScrollIndicator={false}
          />
        )}
      </ScrollView>

      {/* Create Group Modal */}
      <CreateGroupModal
        visible={showCreateGroup}
        onClose={() => setShowCreateGroup(false)}
        onCreated={handleCreateGroup}
        valetId={valetId}
        locationId={locationId}
      />

      {/* Quick Setup Modal */}
      <QuickSetupModal
        visible={showQuickSetup}
        onClose={() => setShowQuickSetup(false)}
        onCreated={handleCreateGroup}
        valetId={valetId}
        locationId={locationId}
      />
    </SafeAreaView>
  );
};

// Create Group Modal Component
const CreateGroupModal = ({ visible, onClose, onCreated, valetId, locationId }) => {
  const [formData, setFormData] = useState({
    host_name: '',
    host_type: 'corporate',
    contact_person: '',
    email: '',
    phone: '',
    group_rate: '25.00',
    billing_method: 'card_on_file',
    special_instructions: ''
  });
  const [loading, setLoading] = useState(false);

  const groupBillingService = new GroupBillingService();

  const handleCreate = async () => {
    if (!formData.host_name || !formData.contact_person) {
      Alert.alert('Error', 'Please fill in required fields');
      return;
    }

    setLoading(true);
    try {
      const result = await groupBillingService.createGroupHost({
        ...formData,
        location_id: locationId,
        group_rate: parseFloat(formData.group_rate)
      }, valetId);

      if (result.success) {
        Alert.alert('Success', result.message);
        onCreated(result.group_host);
        setFormData({
          host_name: '',
          host_type: 'corporate',
          contact_person: '',
          email: '',
          phone: '',
          group_rate: '25.00',
          billing_method: 'card_on_file',
          special_instructions: ''
        });
      } else {
        Alert.alert('Error', result.message);
      }
    } catch (error) {
      Alert.alert('Error', 'Failed to create group');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet">
      <SafeAreaView style={styles.modalContainer}>
        <View style={styles.modalHeader}>
          <TouchableOpacity onPress={onClose}>
            <Text style={styles.cancelButton}>Cancel</Text>
          </TouchableOpacity>
          <Text style={styles.modalTitle}>Create Group</Text>
          <TouchableOpacity onPress={handleCreate} disabled={loading}>
            <Text style={[styles.saveButton, loading && styles.disabledButton]}>
              {loading ? 'Creating...' : 'Create'}
            </Text>
          </TouchableOpacity>
        </View>

        <ScrollView style={styles.modalContent}>
          <View style={styles.formSection}>
            <Text style={styles.sectionTitle}>Group Information</Text>
            
            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>Group Name *</Text>
              <TextInput
                style={styles.textInput}
                value={formData.host_name}
                onChangeText={(text) => setFormData({...formData, host_name: text})}
                placeholder="Johnson & Johnson Corporate"
              />
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>Contact Person *</Text>
              <TextInput
                style={styles.textInput}
                value={formData.contact_person}
                onChangeText={(text) => setFormData({...formData, contact_person: text})}
                placeholder="Sarah Johnson"
              />
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>Email</Text>
              <TextInput
                style={styles.textInput}
                value={formData.email}
                onChangeText={(text) => setFormData({...formData, email: text})}
                placeholder="sarah@company.com"
                keyboardType="email-address"
              />
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>Phone</Text>
              <TextInput
                style={styles.textInput}
                value={formData.phone}
                onChangeText={(text) => setFormData({...formData, phone: text})}
                placeholder="(555) 123-4567"
                keyboardType="phone-pad"
              />
            </View>
          </View>

          <View style={styles.formSection}>
            <Text style={styles.sectionTitle}>Billing Settings</Text>
            
            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>Rate per Vehicle</Text>
              <TextInput
                style={styles.textInput}
                value={formData.group_rate}
                onChangeText={(text) => setFormData({...formData, group_rate: text})}
                placeholder="25.00"
                keyboardType="decimal-pad"
              />
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>Billing Method</Text>
              <View style={styles.segmentedControl}>
                <TouchableOpacity
                  style={[
                    styles.segmentButton,
                    formData.billing_method === 'card_on_file' && styles.segmentButtonActive
                  ]}
                  onPress={() => setFormData({...formData, billing_method: 'card_on_file'})}
                >
                  <Text style={[
                    styles.segmentButtonText,
                    formData.billing_method === 'card_on_file' && styles.segmentButtonTextActive
                  ]}>Card on File</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[
                    styles.segmentButton,
                    formData.billing_method === 'invoice_later' && styles.segmentButtonActive
                  ]}
                  onPress={() => setFormData({...formData, billing_method: 'invoice_later'})}
                >
                  <Text style={[
                    styles.segmentButtonText,
                    formData.billing_method === 'invoice_later' && styles.segmentButtonTextActive
                  ]}>Invoice Later</Text>
                </TouchableOpacity>
              </View>
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>Special Instructions</Text>
              <TextInput
                style={[styles.textInput, styles.textArea]}
                value={formData.special_instructions}
                onChangeText={(text) => setFormData({...formData, special_instructions: text})}
                placeholder="VIP treatment, covered parking, etc."
                multiline
                numberOfLines={3}
              />
            </View>
          </View>
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
};

// Quick Setup Modal Component
const QuickSetupModal = ({ visible, onClose, onCreated, valetId, locationId }) => {
  const [selectedTemplate, setSelectedTemplate] = useState(null);
  const [groupName, setGroupName] = useState('');
  const [contactPerson, setContactPerson] = useState('');
  const [loading, setLoading] = useState(false);

  const groupBillingService = new GroupBillingService();

  const templates = [
    {
      id: 'corporate_event',
      title: 'Corporate Event',
      description: '$25/car • Card on file • End of event billing',
      icon: 'business',
      color: '#007AFF'
    },
    {
      id: 'wedding_party',
      title: 'Wedding Party',
      description: '$20/car • Card on file • End of event billing',
      icon: 'favorite',
      color: '#FF69B4'
    },
    {
      id: 'hotel_group',
      title: 'Hotel Group',
      description: '$30/car • Invoice later • Daily billing',
      icon: 'hotel',
      color: '#FF9500'
    },
    {
      id: 'conference',
      title: 'Conference',
      description: '$22/car • Card on file • Daily billing',
      icon: 'event',
      color: '#34C759'
    }
  ];

  const handleQuickCreate = async () => {
    if (!selectedTemplate || !groupName || !contactPerson) {
      Alert.alert('Error', 'Please fill in all fields and select a template');
      return;
    }

    setLoading(true);
    try {
      const result = await groupBillingService.quickGroupSetup(
        selectedTemplate,
        {
          host_name: groupName,
          contact_person: contactPerson,
          location_id: locationId
        },
        valetId
      );

      if (result.success) {
        Alert.alert('Success', result.message);
        onCreated(result.group_host);
        setSelectedTemplate(null);
        setGroupName('');
        setContactPerson('');
      } else {
        Alert.alert('Error', result.message);
      }
    } catch (error) {
      Alert.alert('Error', 'Failed to create group');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet">
      <SafeAreaView style={styles.modalContainer}>
        <View style={styles.modalHeader}>
          <TouchableOpacity onPress={onClose}>
            <Text style={styles.cancelButton}>Cancel</Text>
          </TouchableOpacity>
          <Text style={styles.modalTitle}>Quick Setup</Text>
          <TouchableOpacity onPress={handleQuickCreate} disabled={loading || !selectedTemplate}>
            <Text style={[styles.saveButton, (!selectedTemplate || loading) && styles.disabledButton]}>
              {loading ? 'Creating...' : 'Create'}
            </Text>
          </TouchableOpacity>
        </View>

        <ScrollView style={styles.modalContent}>
          <Text style={styles.sectionTitle}>Choose Template</Text>
          
          {templates.map((template) => (
            <TouchableOpacity
              key={template.id}
              style={[
                styles.templateCard,
                selectedTemplate === template.id && styles.templateCardSelected
              ]}
              onPress={() => setSelectedTemplate(template.id)}
            >
              <View style={styles.templateIcon}>
                <Icon name={template.icon} size={24} color={template.color} />
              </View>
              <View style={styles.templateInfo}>
                <Text style={styles.templateTitle}>{template.title}</Text>
                <Text style={styles.templateDescription}>{template.description}</Text>
              </View>
              {selectedTemplate === template.id && (
                <Icon name="check-circle" size={24} color="#34C759" />
              )}
            </TouchableOpacity>
          ))}

          <View style={styles.formSection}>
            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>Group Name *</Text>
              <TextInput
                style={styles.textInput}
                value={groupName}
                onChangeText={setGroupName}
                placeholder="Johnson & Johnson Corporate"
              />
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>Contact Person *</Text>
              <TextInput
                style={styles.textInput}
                value={contactPerson}
                onChangeText={setContactPerson}
                placeholder="Sarah Johnson"
              />
            </View>
          </View>
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8f9fa'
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
  quickActions: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 12
  },
  quickActionButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    borderRadius: 8,
    gap: 8
  },
  createButton: {
    backgroundColor: '#007AFF'
  },
  quickSetupButton: {
    backgroundColor: '#34C759'
  },
  quickActionText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600'
  },
  content: {
    flex: 1,
    paddingHorizontal: 16
  },
  groupCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    marginVertical: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3
  },
  groupHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 12
  },
  groupInfo: {
    flex: 1
  },
  groupName: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
    marginBottom: 4
  },
  groupType: {
    fontSize: 12,
    fontWeight: '500',
    color: '#007AFF',
    backgroundColor: '#E3F2FD',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 4,
    alignSelf: 'flex-start'
  },
  groupStats: {
    alignItems: 'flex-end'
  },
  vehicleCount: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333'
  },
  currentTotal: {
    fontSize: 20,
    fontWeight: '700',
    color: '#34C759'
  },
  groupDetails: {
    marginBottom: 16
  },
  rateText: {
    fontSize: 14,
    color: '#666',
    marginBottom: 4
  },
  contactText: {
    fontSize: 14,
    color: '#666',
    marginBottom: 4
  },
  instructionsText: {
    fontSize: 14,
    color: '#666',
    fontStyle: 'italic'
  },
  groupActions: {
    flexDirection: 'row',
    gap: 8
  },
  actionButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    borderRadius: 8,
    gap: 4
  },
  assignButton: {
    backgroundColor: '#007AFF'
  },
  viewButton: {
    backgroundColor: '#f0f0f0',
    borderWidth: 1,
    borderColor: '#007AFF'
  },
  processButton: {
    backgroundColor: '#34C759'
  },
  actionButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#fff'
  },
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60
  },
  emptyTitle: {
    fontSize: 20,
    fontWeight: '600',
    color: '#333',
    marginTop: 16,
    marginBottom: 8
  },
  emptySubtitle: {
    fontSize: 16,
    color: '#666',
    textAlign: 'center',
    paddingHorizontal: 32
  },
  modalContainer: {
    flex: 1,
    backgroundColor: '#f8f9fa'
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#e1e5e9'
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333'
  },
  cancelButton: {
    fontSize: 16,
    color: '#666'
  },
  saveButton: {
    fontSize: 16,
    fontWeight: '600',
    color: '#007AFF'
  },
  disabledButton: {
    color: '#ccc'
  },
  modalContent: {
    flex: 1,
    paddingHorizontal: 16
  },
  formSection: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    marginVertical: 8
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
    marginBottom: 16
  },
  inputGroup: {
    marginBottom: 16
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
  segmentedControl: {
    flexDirection: 'row',
    borderRadius: 8,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#e1e5e9'
  },
  segmentButton: {
    flex: 1,
    paddingVertical: 10,
    alignItems: 'center',
    backgroundColor: '#fff'
  },
  segmentButtonActive: {
    backgroundColor: '#007AFF'
  },
  segmentButtonText: {
    fontSize: 14,
    fontWeight: '500',
    color: '#333'
  },
  segmentButtonTextActive: {
    color: '#fff'
  },
  templateCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    marginVertical: 4,
    borderWidth: 2,
    borderColor: 'transparent'
  },
  templateCardSelected: {
    borderColor: '#34C759'
  },
  templateIcon: {
    marginRight: 12
  },
  templateInfo: {
    flex: 1
  },
  templateTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
    marginBottom: 4
  },
  templateDescription: {
    fontSize: 14,
    color: '#666'
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f5f5f5'
  },
  loadingText: {
    fontSize: 16,
    color: '#666',
    marginTop: 16
  }
});

export default GroupBillingScreen;
