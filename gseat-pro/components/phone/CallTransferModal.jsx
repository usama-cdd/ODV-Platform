import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  Modal,
  TouchableOpacity,
  ScrollView,
  TextInput,
  Alert,
  ActivityIndicator,
} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialIcons';
import supabaseService from '../../services/supabase/SupabaseService';
import logger from '../../utils/logger/LoggerService';

const VEGAS_GOLD = '#AEA36D';

const CallTransferModal = ({ visible, onClose, currentCall, onTransferComplete }) => {
  const [availableValets, setAvailableValets] = useState([]);
  const [selectedValet, setSelectedValet] = useState(null);
  const [transferType, setTransferType] = useState('warm');
  const [transferReason, setTransferReason] = useState('');
  const [loading, setLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    if (visible) {
      loadAvailableValets();
    }
  }, [visible]);

  const loadAvailableValets = async () => {
    try {
      setLoading(true);
      
      // Get available valets (excluding current user)
      const { data: valets, error } = await supabaseService.client
        .from('valets')
        .select(`
          id,
          first_name,
          last_name,
          phone_number,
          status,
          current_location,
          locations (name)
        `)
        .in('status', ['active', 'available', 'on-duty'])
        .order('first_name');

      if (error) throw error;

      setAvailableValets(valets || []);
    } catch (error) {
      logger.error('Error loading available valets:', error);
      Alert.alert('Error', 'Failed to load available valets');
    } finally {
      setLoading(false);
    }
  };

  const handleTransfer = async () => {
    if (!selectedValet) {
      Alert.alert('Error', 'Please select a valet to transfer to');
      return;
    }

    if (!transferReason.trim()) {
      Alert.alert('Error', 'Please provide a reason for the transfer');
      return;
    }

    try {
      setLoading(true);

      const response = await supabaseService.client.functions.invoke('phone-transfer-call', {
        body: {
          callId: currentCall.id,
          toValetId: selectedValet.id,
          transferType,
          transferReason: transferReason.trim()
        }
      });

      if (response.error) {
        throw new Error(response.error.message);
      }

      Alert.alert(
        'Transfer Initiated',
        `${transferType} transfer to ${selectedValet.first_name} ${selectedValet.last_name} has been initiated.`,
        [
          {
            text: 'OK',
            onPress: () => {
              onTransferComplete?.(response.data);
              onClose();
            }
          }
        ]
      );

    } catch (error) {
      logger.error('Error initiating transfer:', error);
      Alert.alert('Transfer Failed', error.message);
    } finally {
      setLoading(false);
    }
  };

  const filteredValets = availableValets.filter(valet =>
    `${valet.first_name} ${valet.last_name}`.toLowerCase().includes(searchQuery.toLowerCase()) ||
    valet.locations?.name?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const transferTypes = [
    {
      id: 'warm',
      name: 'Warm Transfer',
      description: 'Announce the transfer first',
      icon: 'record-voice-over'
    },
    {
      id: 'cold',
      name: 'Cold Transfer',
      description: 'Direct transfer without announcement',
      icon: 'call-made'
    },
    {
      id: 'conference',
      name: '3-Way Conference',
      description: 'Add valet to current call',
      icon: 'group-add'
    }
  ];

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      <View style={styles.container}>
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity onPress={onClose} style={styles.closeButton}>
            <Icon name="close" size={24} color="#666" />
          </TouchableOpacity>
          <Text style={styles.title}>Transfer Call</Text>
          <View style={styles.placeholder} />
        </View>

        <ScrollView style={styles.content}>
          {/* Current Call Info */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Current Call</Text>
            <View style={styles.callInfo}>
              <Icon name="phone" size={20} color={VEGAS_GOLD} />
              <Text style={styles.callText}>
                {currentCall?.from_number} → {currentCall?.to_number}
              </Text>
            </View>
          </View>

          {/* Transfer Type Selection */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Transfer Type</Text>
            {transferTypes.map(type => (
              <TouchableOpacity
                key={type.id}
                style={[
                  styles.transferTypeOption,
                  transferType === type.id && styles.selectedTransferType
                ]}
                onPress={() => setTransferType(type.id)}
              >
                <Icon 
                  name={type.icon} 
                  size={24} 
                  color={transferType === type.id ? '#000' : VEGAS_GOLD} 
                />
                <View style={styles.transferTypeText}>
                  <Text style={[
                    styles.transferTypeName,
                    transferType === type.id && styles.selectedTransferTypeName
                  ]}>
                    {type.name}
                  </Text>
                  <Text style={[
                    styles.transferTypeDescription,
                    transferType === type.id && styles.selectedTransferTypeDescription
                  ]}>
                    {type.description}
                  </Text>
                </View>
                {transferType === type.id && (
                  <Icon name="check-circle" size={20} color="#000" />
                )}
              </TouchableOpacity>
            ))}
          </View>

          {/* Valet Search */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Select Valet</Text>
            <View style={styles.searchContainer}>
              <Icon name="search" size={20} color="#666" />
              <TextInput
                style={styles.searchInput}
                placeholder="Search valets..."
                value={searchQuery}
                onChangeText={setSearchQuery}
                placeholderTextColor="#666"
              />
            </View>
          </View>

          {/* Available Valets */}
          <View style={styles.section}>
            {loading ? (
              <ActivityIndicator size="large" color={VEGAS_GOLD} />
            ) : (
              filteredValets.map(valet => (
                <TouchableOpacity
                  key={valet.id}
                  style={[
                    styles.valetOption,
                    selectedValet?.id === valet.id && styles.selectedValet
                  ]}
                  onPress={() => setSelectedValet(valet)}
                >
                  <View style={styles.valetInfo}>
                    <Text style={[
                      styles.valetName,
                      selectedValet?.id === valet.id && styles.selectedValetName
                    ]}>
                      {valet.first_name} {valet.last_name}
                    </Text>
                    <Text style={[
                      styles.valetDetails,
                      selectedValet?.id === valet.id && styles.selectedValetDetails
                    ]}>
                      {valet.locations?.name || 'No location'} • {valet.status}
                    </Text>
                    <Text style={[
                      styles.valetPhone,
                      selectedValet?.id === valet.id && styles.selectedValetPhone
                    ]}>
                      {valet.phone_number}
                    </Text>
                  </View>
                  {selectedValet?.id === valet.id && (
                    <Icon name="check-circle" size={24} color="#000" />
                  )}
                </TouchableOpacity>
              ))
            )}
          </View>

          {/* Transfer Reason */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Transfer Reason</Text>
            <TextInput
              style={styles.reasonInput}
              placeholder="Why are you transferring this call?"
              value={transferReason}
              onChangeText={setTransferReason}
              multiline
              numberOfLines={3}
              placeholderTextColor="#666"
            />
          </View>
        </ScrollView>

        {/* Transfer Button */}
        <View style={styles.footer}>
          <TouchableOpacity
            style={[
              styles.transferButton,
              (!selectedValet || !transferReason.trim() || loading) && styles.transferButtonDisabled
            ]}
            onPress={handleTransfer}
            disabled={!selectedValet || !transferReason.trim() || loading}
          >
            {loading ? (
              <ActivityIndicator size="small" color="#000" />
            ) : (
              <>
                <Icon name="call-made" size={20} color="#000" />
                <Text style={styles.transferButtonText}>
                  Initiate {transferTypes.find(t => t.id === transferType)?.name}
                </Text>
              </>
            )}
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
};

const styles = {
  container: {
    flex: 1,
    backgroundColor: '#000',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#333',
  },
  closeButton: {
    padding: 8,
  },
  title: {
    color: VEGAS_GOLD,
    fontSize: 18,
    fontWeight: '600',
  },
  placeholder: {
    width: 40,
  },
  content: {
    flex: 1,
    padding: 16,
  },
  section: {
    marginBottom: 24,
  },
  sectionTitle: {
    color: VEGAS_GOLD,
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 12,
  },
  callInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1a1a1a',
    padding: 12,
    borderRadius: 8,
  },
  callText: {
    color: '#fff',
    fontSize: 16,
    marginLeft: 8,
  },
  transferTypeOption: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1a1a1a',
    padding: 16,
    borderRadius: 8,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: '#333',
  },
  selectedTransferType: {
    backgroundColor: VEGAS_GOLD,
    borderColor: VEGAS_GOLD,
  },
  transferTypeText: {
    flex: 1,
    marginLeft: 12,
  },
  transferTypeName: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  selectedTransferTypeName: {
    color: '#000',
  },
  transferTypeDescription: {
    color: '#ccc',
    fontSize: 14,
    marginTop: 2,
  },
  selectedTransferTypeDescription: {
    color: '#333',
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1a1a1a',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  searchInput: {
    flex: 1,
    color: '#fff',
    fontSize: 16,
    marginLeft: 8,
  },
  valetOption: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1a1a1a',
    padding: 16,
    borderRadius: 8,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: '#333',
  },
  selectedValet: {
    backgroundColor: VEGAS_GOLD,
    borderColor: VEGAS_GOLD,
  },
  valetInfo: {
    flex: 1,
  },
  valetName: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  selectedValetName: {
    color: '#000',
  },
  valetDetails: {
    color: '#ccc',
    fontSize: 14,
    marginTop: 2,
  },
  selectedValetDetails: {
    color: '#333',
  },
  valetPhone: {
    color: '#999',
    fontSize: 12,
    marginTop: 2,
  },
  selectedValetPhone: {
    color: '#555',
  },
  reasonInput: {
    backgroundColor: '#1a1a1a',
    borderRadius: 8,
    padding: 12,
    color: '#fff',
    fontSize: 16,
    textAlignVertical: 'top',
    borderWidth: 1,
    borderColor: '#333',
  },
  footer: {
    padding: 16,
    borderTopWidth: 1,
    borderTopColor: '#333',
  },
  transferButton: {
    backgroundColor: VEGAS_GOLD,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
    borderRadius: 8,
  },
  transferButtonDisabled: {
    backgroundColor: '#333',
  },
  transferButtonText: {
    color: '#000',
    fontSize: 16,
    fontWeight: '600',
    marginLeft: 8,
  },
};

export default CallTransferModal;
