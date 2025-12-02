/**
 * ClientAssociationModal - Smart client association for new contacts
 * Helps users easily link contacts to existing clients or create new ones
 */

import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  FlatList,
  Modal,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { Ionicons } from '../../utils/VectorIcons';
import { COLORS } from '../../constants/colors';
import { supabase } from '../../utils/supabase';
import logger from '../../utils/logger/LoggerService';

const ClientAssociationModal = ({
  visible,
  onClose,
  onAssociate,
  contactData,
  suggestedCompany = ''
}) => {
  const [searchQuery, setSearchQuery] = useState(suggestedCompany);
  const [searchResults, setSearchResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [selectedAssociation, setSelectedAssociation] = useState(null);
  const [showNewClientForm, setShowNewClientForm] = useState(false);
  const [newClientData, setNewClientData] = useState({
    name: suggestedCompany,
    type: 'standard',
    phone: contactData?.phone || '',
    email: contactData?.email || '',
    location: '',
    serviceTypes: []
  });

  useEffect(() => {
    if (visible && searchQuery) {
      performSearch();
    }
  }, [visible, searchQuery]);

  const performSearch = async () => {
    if (!searchQuery || searchQuery.length < 2) {
      setSearchResults([]);
      return;
    }

    try {
      setSearching(true);

      // Search existing clients and prospects
      const [clientsResult, prospectsResult] = await Promise.all([
        supabase
          .from('clients')
          .select('id, name, display_name, type, location, active')
          .or(`name.ilike.%${searchQuery}%, display_name.ilike.%${searchQuery}%`)
          .eq('active', true)
          .limit(10),
        
        supabase
          .from('prospects')
          .select('id, company_name, industry, stage, estimated_value')
          .ilike('company_name', `%${searchQuery}%`)
          .limit(10)
      ]);

      const clients = (clientsResult.data || []).map(client => ({
        ...client,
        type: 'client',
        displayName: client.display_name || client.name,
        subtitle: `${client.type} client • ${client.location || 'No location'}`
      }));

      const prospects = (prospectsResult.data || []).map(prospect => ({
        ...prospect,
        type: 'prospect',
        displayName: prospect.company_name,
        subtitle: `${prospect.stage} prospect • ${prospect.industry || 'Unknown industry'}`
      }));

      setSearchResults([...clients, ...prospects]);

    } catch (error) {
      logger.error('Error searching for associations:', error);
    } finally {
      setSearching(false);
    }
  };

  const handleAssociationSelect = (association) => {
    setSelectedAssociation(association);
  };

  const handleConfirmAssociation = () => {
    if (!selectedAssociation) {
      Alert.alert('Error', 'Please select an association option.');
      return;
    }

    const associationData = {
      type: selectedAssociation.type === 'client' ? 'client_contact' : 'crm_contact',
      clientId: selectedAssociation.type === 'client' ? selectedAssociation.id : null,
      prospectId: selectedAssociation.type === 'prospect' ? selectedAssociation.id : null,
      associationName: selectedAssociation.displayName
    };

    onAssociate(associationData);
    onClose();
  };

  const handleCreateNewClient = async () => {
    try {
      if (!newClientData.name) {
        Alert.alert('Error', 'Company name is required.');
        return;
      }

      const associationData = {
        type: 'new_client',
        createNewClient: true,
        newClientData: newClientData,
        associationName: newClientData.name
      };

      onAssociate(associationData);
      onClose();

    } catch (error) {
      logger.error('Error creating new client:', error);
      Alert.alert('Error', 'Failed to create new client.');
    }
  };

  const handleSaveAsCustomer = () => {
    const associationData = {
      type: 'customer',
      associationName: 'Individual Customer'
    };

    onAssociate(associationData);
    onClose();
  };

  const renderAssociationItem = ({ item }) => (
    <TouchableOpacity
      style={[
        styles.associationItem,
        selectedAssociation?.id === item.id && styles.selectedAssociationItem
      ]}
      onPress={() => handleAssociationSelect(item)}
    >
      <View style={styles.associationIcon}>
        <Ionicons 
          name={item.type === 'client' ? 'business' : 'trending-up'} 
          size={20} 
          color={item.type === 'client' ? COLORS.vegasGold : '#3498DB'} 
        />
      </View>
      
      <View style={styles.associationInfo}>
        <Text style={styles.associationName}>{item.displayName}</Text>
        <Text style={styles.associationSubtitle}>{item.subtitle}</Text>
      </View>
      
      {selectedAssociation?.id === item.id && (
        <Ionicons name="checkmark-circle" size={20} color={COLORS.vegasGold} />
      )}
    </TouchableOpacity>
  );

  const renderNewClientForm = () => (
    <View style={styles.newClientForm}>
      <Text style={styles.formTitle}>Create New Client</Text>
      
      <TextInput
        style={styles.formInput}
        placeholder="Company Name *"
        placeholderTextColor={COLORS.textSecondary}
        value={newClientData.name}
        onChangeText={(text) => setNewClientData({ ...newClientData, name: text })}
      />
      
      <View style={styles.clientTypeSelector}>
        <Text style={styles.inputLabel}>Client Type</Text>
        <View style={styles.typeButtons}>
          {['standard', 'premium', 'enterprise'].map((type) => (
            <TouchableOpacity
              key={type}
              style={[
                styles.typeButton,
                newClientData.type === type && styles.selectedTypeButton
              ]}
              onPress={() => setNewClientData({ ...newClientData, type })}
            >
              <Text style={[
                styles.typeButtonText,
                newClientData.type === type && styles.selectedTypeButtonText
              ]}>
                {type.charAt(0).toUpperCase() + type.slice(1)}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>
      
      <TextInput
        style={styles.formInput}
        placeholder="Location"
        placeholderTextColor={COLORS.textSecondary}
        value={newClientData.location}
        onChangeText={(text) => setNewClientData({ ...newClientData, location: text })}
      />
      
      <View style={styles.formActions}>
        <TouchableOpacity
          style={styles.cancelButton}
          onPress={() => setShowNewClientForm(false)}
        >
          <Text style={styles.cancelButtonText}>Cancel</Text>
        </TouchableOpacity>
        
        <TouchableOpacity
          style={styles.createButton}
          onPress={handleCreateNewClient}
        >
          <Text style={styles.createButtonText}>Create Client</Text>
        </TouchableOpacity>
      </View>
    </View>
  );

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent={true}
      onRequestClose={onClose}
    >
      <View style={styles.modalOverlay}>
        <View style={styles.modalContent}>
          {/* Header */}
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Associate Contact</Text>
            <TouchableOpacity onPress={onClose}>
              <Ionicons name="close" size={24} color={COLORS.text} />
            </TouchableOpacity>
          </View>

          {showNewClientForm ? (
            renderNewClientForm()
          ) : (
            <>
              {/* Contact Info */}
              <View style={styles.contactInfo}>
                <Text style={styles.contactName}>{contactData?.name}</Text>
                {contactData?.phone && (
                  <Text style={styles.contactDetail}>📞 {contactData.phone}</Text>
                )}
                {contactData?.email && (
                  <Text style={styles.contactDetail}>✉️ {contactData.email}</Text>
                )}
              </View>

              {/* Search */}
              <View style={styles.searchSection}>
                <Text style={styles.sectionTitle}>Search Existing Clients & Prospects</Text>
                <View style={styles.searchContainer}>
                  <Ionicons name="search" size={20} color={COLORS.textSecondary} />
                  <TextInput
                    style={styles.searchInput}
                    placeholder="Search company name..."
                    placeholderTextColor={COLORS.textSecondary}
                    value={searchQuery}
                    onChangeText={setSearchQuery}
                  />
                  {searching && (
                    <ActivityIndicator size="small" color={COLORS.vegasGold} />
                  )}
                </View>
              </View>

              {/* Search Results */}
              {searchResults.length > 0 && (
                <View style={styles.resultsSection}>
                  <Text style={styles.sectionTitle}>Select Association</Text>
                  <FlatList
                    data={searchResults}
                    renderItem={renderAssociationItem}
                    keyExtractor={(item) => `${item.type}_${item.id}`}
                    style={styles.resultsList}
                    showsVerticalScrollIndicator={false}
                  />
                </View>
              )}

              {/* Quick Actions */}
              <View style={styles.quickActions}>
                <TouchableOpacity
                  style={styles.quickActionButton}
                  onPress={() => setShowNewClientForm(true)}
                >
                  <Ionicons name="add-circle" size={20} color={COLORS.vegasGold} />
                  <Text style={styles.quickActionText}>Create New Client</Text>
                </TouchableOpacity>
                
                <TouchableOpacity
                  style={styles.quickActionButton}
                  onPress={handleSaveAsCustomer}
                >
                  <Ionicons name="person" size={20} color="#2ECC71" />
                  <Text style={styles.quickActionText}>Save as Customer</Text>
                </TouchableOpacity>
              </View>

              {/* Actions */}
              {selectedAssociation && (
                <View style={styles.modalActions}>
                  <TouchableOpacity
                    style={styles.confirmButton}
                    onPress={handleConfirmAssociation}
                  >
                    <Text style={styles.confirmButtonText}>
                      Associate with {selectedAssociation.displayName}
                    </Text>
                  </TouchableOpacity>
                </View>
              )}
            </>
          )}
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContent: {
    backgroundColor: COLORS.background,
    borderRadius: 12,
    padding: 20,
    width: '90%',
    maxHeight: '80%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: COLORS.text,
  },
  contactInfo: {
    backgroundColor: COLORS.inputBg,
    borderRadius: 8,
    padding: 15,
    marginBottom: 20,
  },
  contactName: {
    fontSize: 16,
    fontWeight: 'bold',
    color: COLORS.text,
    marginBottom: 5,
  },
  contactDetail: {
    fontSize: 14,
    color: COLORS.textSecondary,
    marginBottom: 2,
  },
  searchSection: {
    marginBottom: 20,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: COLORS.text,
    marginBottom: 10,
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.inputBg,
    borderRadius: 8,
    paddingHorizontal: 15,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  searchInput: {
    flex: 1,
    height: 45,
    color: COLORS.text,
    fontSize: 16,
    marginLeft: 10,
  },
  resultsSection: {
    marginBottom: 20,
  },
  resultsList: {
    maxHeight: 200,
  },
  associationItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.inputBg,
    borderRadius: 8,
    padding: 15,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  selectedAssociationItem: {
    borderColor: COLORS.vegasGold,
    backgroundColor: 'rgba(174, 163, 109, 0.1)',
  },
  associationIcon: {
    marginRight: 15,
  },
  associationInfo: {
    flex: 1,
  },
  associationName: {
    fontSize: 16,
    fontWeight: 'bold',
    color: COLORS.text,
    marginBottom: 2,
  },
  associationSubtitle: {
    fontSize: 12,
    color: COLORS.textSecondary,
  },
  quickActions: {
    marginBottom: 20,
  },
  quickActionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.inputBg,
    borderRadius: 8,
    padding: 15,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  quickActionText: {
    fontSize: 16,
    color: COLORS.text,
    marginLeft: 10,
  },
  modalActions: {
    alignItems: 'center',
  },
  confirmButton: {
    backgroundColor: COLORS.vegasGold,
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 6,
    width: '100%',
  },
  confirmButtonText: {
    color: 'white',
    fontWeight: 'bold',
    textAlign: 'center',
    fontSize: 16,
  },
  newClientForm: {
    flex: 1,
  },
  formTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: COLORS.text,
    marginBottom: 20,
    textAlign: 'center',
  },
  formInput: {
    height: 45,
    backgroundColor: COLORS.inputBg,
    borderRadius: 8,
    paddingHorizontal: 15,
    color: COLORS.text,
    fontSize: 16,
    marginBottom: 15,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  inputLabel: {
    fontSize: 14,
    fontWeight: 'bold',
    color: COLORS.text,
    marginBottom: 8,
  },
  clientTypeSelector: {
    marginBottom: 15,
  },
  typeButtons: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  typeButton: {
    flex: 1,
    paddingVertical: 10,
    paddingHorizontal: 15,
    borderRadius: 6,
    backgroundColor: COLORS.inputBg,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginHorizontal: 2,
  },
  selectedTypeButton: {
    backgroundColor: COLORS.vegasGold,
    borderColor: COLORS.vegasGold,
  },
  typeButtonText: {
    textAlign: 'center',
    color: COLORS.text,
    fontSize: 14,
  },
  selectedTypeButtonText: {
    color: 'white',
    fontWeight: 'bold',
  },
  formActions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 20,
  },
  cancelButton: {
    flex: 1,
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 6,
    backgroundColor: COLORS.inputBg,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginRight: 10,
  },
  cancelButtonText: {
    textAlign: 'center',
    color: COLORS.text,
    fontSize: 16,
  },
  createButton: {
    flex: 1,
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 6,
    backgroundColor: COLORS.vegasGold,
    marginLeft: 10,
  },
  createButtonText: {
    textAlign: 'center',
    color: 'white',
    fontWeight: 'bold',
    fontSize: 16,
  },
});

export default ClientAssociationModal;
