/**
 * EnhancedPhoneHomeScreen - Advanced phone interface with contact management
 * Features: Contact search, easy save, CRM integration, smart client association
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
  ScrollView,
  SafeAreaView,
  ActivityIndicator,
  Alert,
  Vibration,
} from 'react-native';
import { Ionicons } from '../../utils/VectorIcons';
import { COLORS } from '../../constants/colors';
import PhoneAccessService from '../../services/PhoneAccessService';
import TwilioVoiceService from '../../services/TwilioVoiceService';
import ContactSearchService from '../../services/ContactSearchService';
import ContactSaveService from '../../services/ContactSaveService';
import logger from '../../utils/logger/LoggerService';

const EnhancedPhoneHomeScreen = ({ navigation }) => {
  // Phone state
  const [selectedLine, setSelectedLine] = useState(null);
  const [availableLines, setAvailableLines] = useState([]);
  const [dialNumber, setDialNumber] = useState('');
  const [loading, setLoading] = useState(true);

  // Contact search state
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [showContactModal, setShowContactModal] = useState(false);
  const [selectedContact, setSelectedContact] = useState(null);

  // Contact save state
  const [showSaveModal, setShowSaveModal] = useState(false);
  const [newContactData, setNewContactData] = useState({
    name: '',
    phone: '',
    email: '',
    company: '',
    title: '',
    notes: ''
  });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    initializePhone();
  }, []);

  useEffect(() => {
    if (searchQuery.length >= 2) {
      performSearch();
    } else {
      setSearchResults([]);
    }
  }, [searchQuery]);

  const initializePhone = async () => {
    try {
      setLoading(true);
      
      // Check phone access
      const hasAccess = await PhoneAccessService.checkPhoneAccess();
      if (!hasAccess) {
        Alert.alert('Access Denied', 'You do not have permission to use the phone system.');
        return;
      }

      // Get available phone lines
      const lines = await PhoneAccessService.getAvailableLines();
      setAvailableLines(lines);
      
      if (lines.length > 0) {
        setSelectedLine(lines[0]);
      }

    } catch (error) {
      logger.error('Error initializing phone:', error);
      Alert.alert('Error', 'Failed to initialize phone system.');
    } finally {
      setLoading(false);
    }
  };

  const performSearch = async () => {
    try {
      setSearching(true);
      const results = await ContactSearchService.searchAll(searchQuery, { limit: 20 });
      setSearchResults(results);
    } catch (error) {
      logger.error('Error searching contacts:', error);
    } finally {
      setSearching(false);
    }
  };

  const handleContactSelect = (contact) => {
    setSelectedContact(contact);
    setDialNumber(contact.phone || '');
    setShowContactModal(true);
  };

  const handleCall = async (phoneNumber = dialNumber) => {
    try {
      if (!phoneNumber) {
        Alert.alert('Error', 'Please enter a phone number or select a contact.');
        return;
      }

      if (!selectedLine) {
        Alert.alert('Error', 'Please select a phone line.');
        return;
      }

      // Add haptic feedback for call initiation
      Vibration.vibrate(100);

      await TwilioVoiceService.makeCall(phoneNumber, selectedLine.id);

      // Log the call attempt
      logger.info('Call initiated:', { phoneNumber, lineId: selectedLine.id });

    } catch (error) {
      logger.error('Error making call:', error);
      Alert.alert('Call Failed', 'Unable to place call. Please try again.');
    }
  };

  const handleDialPad = (digit) => {
    // Add haptic feedback
    Vibration.vibrate(50);
    setDialNumber(prev => prev + digit);
  };

  const handleBackspace = () => {
    // Add haptic feedback for backspace
    Vibration.vibrate(30);
    setDialNumber(prev => prev.slice(0, -1));
  };

  const handleSaveContact = async () => {
    try {
      setSaving(true);

      // Validate required fields
      if (!newContactData.name && !newContactData.phone) {
        Alert.alert('Error', 'Please provide at least a name and phone number.');
        return;
      }

      // Determine association type based on company
      const options = {
        associationType: 'auto',
        createNewClient: false
      };

      if (newContactData.company) {
        // Ask user how to associate this contact
        const associationType = await showAssociationDialog(newContactData.company);
        options.associationType = associationType;
        
        if (associationType === 'new_client') {
          options.createNewClient = true;
          options.newClientData = {
            type: 'standard',
            phone: newContactData.phone,
            email: newContactData.email
          };
        }
      }

      const savedContact = await ContactSaveService.saveContact(newContactData, options);
      
      Alert.alert(
        'Contact Saved',
        `${savedContact.fullName} has been saved as a ${savedContact.type.replace('_', ' ')}.`,
        [{ text: 'OK' }]
      );

      // Reset form
      setNewContactData({
        name: '',
        phone: '',
        email: '',
        company: '',
        title: '',
        notes: ''
      });
      setShowSaveModal(false);

      // Refresh search if there's a query
      if (searchQuery) {
        performSearch();
      }

    } catch (error) {
      logger.error('Error saving contact:', error);
      Alert.alert('Error', 'Failed to save contact. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const showAssociationDialog = (companyName) => {
    return new Promise((resolve) => {
      Alert.alert(
        'Associate Contact',
        `How should we associate this contact with "${companyName}"?`,
        [
          { text: 'Existing Client', onPress: () => resolve('client') },
          { text: 'New Client', onPress: () => resolve('new_client') },
          { text: 'Prospect (CRM)', onPress: () => resolve('prospect') },
          { text: 'Individual Customer', onPress: () => resolve('customer') },
        ],
        { cancelable: false }
      );
    });
  };

  const renderContactItem = ({ item }) => (
    <TouchableOpacity
      style={styles.contactItem}
      onPress={() => handleContactSelect(item)}
    >
      <View style={styles.contactInfo}>
        <View style={styles.contactHeader}>
          <Text style={styles.contactName}>{item.name}</Text>
          <View style={[styles.contactTypeBadge, { backgroundColor: getContactTypeColor(item.type) }]}>
            <Text style={styles.contactTypeText}>{getContactTypeLabel(item.type)}</Text>
          </View>
        </View>
        
        {item.company && (
          <Text style={styles.contactCompany}>{item.company}</Text>
        )}
        
        {item.title && (
          <Text style={styles.contactTitle}>{item.title}</Text>
        )}
        
        <View style={styles.contactDetails}>
          {item.phone && (
            <Text style={styles.contactPhone}>📞 {item.phone}</Text>
          )}
          {item.email && (
            <Text style={styles.contactEmail}>✉️ {item.email}</Text>
          )}
        </View>
      </View>
      
      <TouchableOpacity
        style={styles.callButton}
        onPress={() => handleCall(item.phone)}
      >
        <Ionicons name="call" size={20} color={COLORS.vegasGold} />
      </TouchableOpacity>
    </TouchableOpacity>
  );

  const getContactTypeColor = (type) => {
    const colors = {
      'client_contact': COLORS.vegasGold,
      'crm_contact': '#3498DB',
      'customer': '#2ECC71',
      'client': '#9B59B6'
    };
    return colors[type] || '#95A5A6';
  };

  const getContactTypeLabel = (type) => {
    const labels = {
      'client_contact': 'Client',
      'crm_contact': 'Prospect',
      'customer': 'Customer',
      'client': 'Company'
    };
    return labels[type] || 'Contact';
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={COLORS.vegasGold} />
          <Text style={styles.loadingText}>Initializing phone system...</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>📞 ODV Phone Lines</Text>
        <TouchableOpacity
          style={styles.saveButton}
          onPress={() => setShowSaveModal(true)}
        >
          <Ionicons name="person-add" size={24} color={COLORS.vegasGold} />
        </TouchableOpacity>
      </View>

      {/* Phone Line Selector */}
      {availableLines.length > 0 && (
        <View style={styles.lineSelector}>
          <Text style={styles.sectionTitle}>Phone Line</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            {availableLines.map((line) => (
              <TouchableOpacity
                key={line.id}
                style={[
                  styles.lineButton,
                  selectedLine?.id === line.id && styles.selectedLineButton
                ]}
                onPress={() => setSelectedLine(line)}
              >
                <Text style={[
                  styles.lineButtonText,
                  selectedLine?.id === line.id && styles.selectedLineButtonText
                ]}>
                  {line.friendly_name || line.number}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>
      )}

      {/* Contact Search */}
      <View style={styles.searchSection}>
        <Text style={styles.sectionTitle}>Search Contacts & Clients</Text>
        <View style={styles.searchContainer}>
          <Ionicons name="search" size={20} color={COLORS.textSecondary} style={styles.searchIcon} />
          <TextInput
            style={styles.searchInput}
            placeholder="Search by name, phone, email, or company..."
            placeholderTextColor={COLORS.textSecondary}
            value={searchQuery}
            onChangeText={setSearchQuery}
          />
          {searching && (
            <ActivityIndicator size="small" color={COLORS.vegasGold} style={styles.searchSpinner} />
          )}
        </View>
      </View>

      {/* Search Results */}
      <FlatList
        data={searchResults}
        renderItem={renderContactItem}
        keyExtractor={(item) => `${item.type}_${item.id}`}
        style={styles.contactsList}
        showsVerticalScrollIndicator={false}
        ListEmptyComponent={
          searchQuery.length >= 2 ? (
            <View style={styles.emptyState}>
              <Text style={styles.emptyStateText}>
                No contacts found for "{searchQuery}"
              </Text>
              <TouchableOpacity
                style={styles.createContactButton}
                onPress={() => {
                  setNewContactData({ ...newContactData, phone: searchQuery });
                  setShowSaveModal(true);
                }}
              >
                <Text style={styles.createContactText}>Create New Contact</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <View style={styles.emptyState}>
              <Text style={styles.emptyStateText}>
                Search for contacts, clients, or customers
              </Text>
            </View>
          )
        }
      />

      {/* Dial Pad Section */}
      <View style={styles.dialPadSection}>
        {/* Number Display */}
        <View style={styles.numberDisplay}>
          <Text style={styles.dialNumber}>{dialNumber || 'Enter number'}</Text>
          {dialNumber.length > 0 && (
            <TouchableOpacity
              style={styles.backspaceButton}
              onPress={handleBackspace}
            >
              <Ionicons name="backspace" size={24} color={COLORS.vegasGold} />
            </TouchableOpacity>
          )}
        </View>

        {/* Dial Pad */}
        <View style={styles.dialPad}>
          {[
            ['1', '2', '3'],
            ['4', '5', '6'],
            ['7', '8', '9'],
            ['*', '0', '#'],
          ].map((row, rowIndex) => (
            <View key={rowIndex} style={styles.dialPadRow}>
              {row.map((digit) => (
                <TouchableOpacity
                  key={digit}
                  style={styles.dialPadButton}
                  onPress={() => handleDialPad(digit)}
                  activeOpacity={0.7}
                  delayPressIn={0}
                >
                  <Text style={styles.dialPadButtonText}>{digit}</Text>
                </TouchableOpacity>
              ))}
            </View>
          ))}
        </View>

        {/* Call Button */}
        <TouchableOpacity
          style={[styles.callButton, !dialNumber && styles.callButtonDisabled]}
          onPress={() => handleCall()}
          disabled={!dialNumber}
          activeOpacity={0.8}
        >
          <Ionicons name="call" size={36} color="white" />
        </TouchableOpacity>
      </View>

      {/* Contact Detail Modal */}
      <Modal
        visible={showContactModal}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setShowContactModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            {selectedContact && (
              <>
                <View style={styles.modalHeader}>
                  <Text style={styles.modalTitle}>{selectedContact.name}</Text>
                  <TouchableOpacity onPress={() => setShowContactModal(false)}>
                    <Ionicons name="close" size={24} color={COLORS.text} />
                  </TouchableOpacity>
                </View>
                
                <ScrollView style={styles.contactDetails}>
                  {selectedContact.company && (
                    <Text style={styles.detailItem}>🏢 {selectedContact.company}</Text>
                  )}
                  {selectedContact.title && (
                    <Text style={styles.detailItem}>💼 {selectedContact.title}</Text>
                  )}
                  {selectedContact.phone && (
                    <Text style={styles.detailItem}>📞 {selectedContact.phone}</Text>
                  )}
                  {selectedContact.email && (
                    <Text style={styles.detailItem}>✉️ {selectedContact.email}</Text>
                  )}
                  {selectedContact.notes && (
                    <Text style={styles.detailItem}>📝 {selectedContact.notes}</Text>
                  )}
                </ScrollView>

                <View style={styles.modalActions}>
                  <TouchableOpacity
                    style={styles.callActionButton}
                    onPress={() => {
                      handleCall(selectedContact.phone);
                      setShowContactModal(false);
                    }}
                  >
                    <Ionicons name="call" size={20} color="white" />
                    <Text style={styles.callActionText}>Call</Text>
                  </TouchableOpacity>
                </View>
              </>
            )}
          </View>
        </View>
      </Modal>

      {/* Save Contact Modal */}
      <Modal
        visible={showSaveModal}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setShowSaveModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Save New Contact</Text>
              <TouchableOpacity onPress={() => setShowSaveModal(false)}>
                <Ionicons name="close" size={24} color={COLORS.text} />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.saveForm}>
              <TextInput
                style={styles.formInput}
                placeholder="Full Name *"
                placeholderTextColor={COLORS.textSecondary}
                value={newContactData.name}
                onChangeText={(text) => setNewContactData({ ...newContactData, name: text })}
              />
              
              <TextInput
                style={styles.formInput}
                placeholder="Phone Number *"
                placeholderTextColor={COLORS.textSecondary}
                value={newContactData.phone}
                onChangeText={(text) => setNewContactData({ ...newContactData, phone: text })}
                keyboardType="phone-pad"
              />
              
              <TextInput
                style={styles.formInput}
                placeholder="Email"
                placeholderTextColor={COLORS.textSecondary}
                value={newContactData.email}
                onChangeText={(text) => setNewContactData({ ...newContactData, email: text })}
                keyboardType="email-address"
              />
              
              <TextInput
                style={styles.formInput}
                placeholder="Company"
                placeholderTextColor={COLORS.textSecondary}
                value={newContactData.company}
                onChangeText={(text) => setNewContactData({ ...newContactData, company: text })}
              />
              
              <TextInput
                style={styles.formInput}
                placeholder="Title/Position"
                placeholderTextColor={COLORS.textSecondary}
                value={newContactData.title}
                onChangeText={(text) => setNewContactData({ ...newContactData, title: text })}
              />
              
              <TextInput
                style={[styles.formInput, styles.notesInput]}
                placeholder="Notes"
                placeholderTextColor={COLORS.textSecondary}
                value={newContactData.notes}
                onChangeText={(text) => setNewContactData({ ...newContactData, notes: text })}
                multiline
                numberOfLines={3}
              />
            </ScrollView>

            <View style={styles.modalActions}>
              <TouchableOpacity
                style={styles.saveActionButton}
                onPress={handleSaveContact}
                disabled={saving}
              >
                {saving ? (
                  <ActivityIndicator size="small" color="white" />
                ) : (
                  <>
                    <Ionicons name="save" size={20} color="white" />
                    <Text style={styles.saveActionText}>Save Contact</Text>
                  </>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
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
  },
  loadingText: {
    marginTop: 10,
    color: COLORS.textSecondary,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 15,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: COLORS.text,
  },
  saveButton: {
    padding: 8,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: COLORS.text,
    marginBottom: 10,
  },
  lineSelector: {
    paddingHorizontal: 20,
    paddingVertical: 15,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  lineButton: {
    paddingHorizontal: 15,
    paddingVertical: 8,
    marginRight: 10,
    borderRadius: 20,
    backgroundColor: COLORS.inputBg,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  selectedLineButton: {
    backgroundColor: COLORS.vegasGold,
    borderColor: COLORS.vegasGold,
  },
  lineButtonText: {
    color: COLORS.text,
    fontSize: 14,
  },
  selectedLineButtonText: {
    color: COLORS.darkBg,
    fontWeight: 'bold',
  },
  searchSection: {
    paddingHorizontal: 20,
    paddingVertical: 15,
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
  searchIcon: {
    marginRight: 10,
  },
  searchInput: {
    flex: 1,
    height: 45,
    color: COLORS.text,
    fontSize: 16,
  },
  searchSpinner: {
    marginLeft: 10,
  },
  contactsList: {
    flex: 1,
    paddingHorizontal: 20,
  },
  contactItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.inputBg,
    borderRadius: 8,
    padding: 15,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  contactInfo: {
    flex: 1,
  },
  contactHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 5,
  },
  contactName: {
    fontSize: 16,
    fontWeight: 'bold',
    color: COLORS.text,
    flex: 1,
  },
  contactTypeBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 10,
  },
  contactTypeText: {
    fontSize: 10,
    fontWeight: 'bold',
    color: 'white',
  },
  contactCompany: {
    fontSize: 14,
    color: COLORS.vegasGold,
    marginBottom: 2,
  },
  contactTitle: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginBottom: 5,
  },
  contactDetails: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  contactPhone: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginRight: 15,
  },
  contactEmail: {
    fontSize: 12,
    color: COLORS.textSecondary,
  },
  callButton: {
    padding: 10,
    borderRadius: 20,
    backgroundColor: 'rgba(174, 163, 109, 0.2)',
  },
  emptyState: {
    alignItems: 'center',
    paddingVertical: 40,
  },
  emptyStateText: {
    fontSize: 16,
    color: COLORS.textSecondary,
    textAlign: 'center',
    marginBottom: 15,
  },
  createContactButton: {
    paddingHorizontal: 20,
    paddingVertical: 10,
    backgroundColor: COLORS.vegasGold,
    borderRadius: 6,
  },
  createContactText: {
    color: COLORS.darkBg,
    fontWeight: 'bold',
  },
  dialPadSection: {
    paddingHorizontal: 20,
    paddingVertical: 15,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  numberDisplay: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 15,
    marginBottom: 20,
  },
  dialNumber: {
    fontSize: 24,
    color: COLORS.text,
    fontWeight: '300',
    flex: 1,
    textAlign: 'center',
  },
  backspaceButton: {
    padding: 10,
  },
  dialPad: {
    paddingHorizontal: 20,
    marginBottom: 24,
  },
  dialPadRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  dialPadButton: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: COLORS.inputBg,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
    elevation: 5,
  },
  dialPadButtonText: {
    fontSize: 42,
    color: COLORS.text,
    fontWeight: '400',
  },
  callButton: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: '#34C759',
    justifyContent: 'center',
    alignItems: 'center',
    alignSelf: 'center',
    marginBottom: 24,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
  },
  callButtonDisabled: {
    backgroundColor: '#374151',
  },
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
  detailItem: {
    fontSize: 16,
    color: COLORS.text,
    marginBottom: 10,
    lineHeight: 24,
  },
  modalActions: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginTop: 20,
  },
  callActionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.vegasGold,
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 6,
  },
  callActionText: {
    color: 'white',
    fontWeight: 'bold',
    marginLeft: 8,
  },
  saveForm: {
    maxHeight: 300,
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
  notesInput: {
    height: 80,
    textAlignVertical: 'top',
    paddingTop: 15,
  },
  saveActionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.vegasGold,
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 6,
  },
  saveActionText: {
    color: 'white',
    fontWeight: 'bold',
    marginLeft: 8,
  },
});

export default EnhancedPhoneHomeScreen;
