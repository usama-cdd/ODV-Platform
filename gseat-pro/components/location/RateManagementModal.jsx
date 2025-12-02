// Rate Management Modal with Complex Pricing Rules
// Handles: Flat, Hourly, Capped, Combination, Complimentary rates

import React, {useState, useEffect} from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Alert,
  Switch,
} from 'react-native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import {COLORS} from '../../constants/colors';
import EnhancedRatesService from '../../services/EnhancedRatesService';

const RateManagementModal = ({visible, onClose, location, onRateSaved}) => {
  const [selectedRateType, setSelectedRateType] = useState('flat');
  const [rateName, setRateName] = useState('');
  const [rateConfig, setRateConfig] = useState({});
  const [existingRates, setExistingRates] = useState([]);
  const [activeRateId, setActiveRateId] = useState(null);
  const [showPreview, setShowPreview] = useState(false);

  const rateTypes = [
    {
      id: 'flat',
      name: 'Flat Rate',
      description: '$40 flat regardless of duration',
      icon: 'cash-outline',
    },
    {
      id: 'hourly',
      name: 'Hourly Rate',
      description: '$5/hour with grace period',
      icon: 'time-outline',
    },
    {
      id: 'capped',
      name: 'Capped Rate',
      description: '$20 first 3hrs, $5/hr after, max $45',
      icon: 'speedometer-outline',
    },
    {
      id: 'combination',
      name: 'Combination',
      description: 'Multi-stage pricing rules',
      icon: 'layers-outline',
    },
    {
      id: 'complimentary',
      name: 'Complimentary',
      description: 'Free service (tracked)',
      icon: 'gift-outline',
    },
  ];

  useEffect(() => {
    if (visible && location) {
      loadExistingRates();
      resetForm();
    }
  }, [visible, location]);

  const loadExistingRates = async () => {
    try {
      const rates = await EnhancedRatesService.getLocationRates(location.id);
      setExistingRates(rates);
    } catch (error) {
      console.error('Error loading rates:', error);
    }
  };

  const resetForm = () => {
    setSelectedRateType('flat');
    setRateName('');
    setRateConfig({});
    setShowPreview(false);
  };

  const updateConfig = (key, value) => {
    setRateConfig(prev => ({
      ...prev,
      [key]: value
    }));
  };

  const renderRateTypeSelector = () => (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>Rate Type</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false}>
        <View style={styles.rateTypeContainer}>
          {rateTypes.map(type => (
            <TouchableOpacity
              key={type.id}
              style={[
                styles.rateTypeCard,
                selectedRateType === type.id && styles.rateTypeCardActive
              ]}
              onPress={() => setSelectedRateType(type.id)}>
              <Ionicons 
                name={type.icon} 
                size={24} 
                color={selectedRateType === type.id ? '#000' : COLORS.vegasGold} 
              />
              <Text style={[
                styles.rateTypeName,
                selectedRateType === type.id && styles.rateTypeNameActive
              ]}>
                {type.name}
              </Text>
              <Text style={[
                styles.rateTypeDescription,
                selectedRateType === type.id && styles.rateTypeDescriptionActive
              ]}>
                {type.description}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </ScrollView>
    </View>
  );

  const renderConfigFields = () => {
    switch (selectedRateType) {
      case 'flat':
        return (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Flat Rate Configuration</Text>
            <TextInput
              style={styles.input}
              placeholder="Rate amount (e.g., 40.00)"
              value={rateConfig.amount?.toString() || ''}
              onChangeText={text => updateConfig('amount', parseFloat(text) || 0)}
              keyboardType="numeric"
              placeholderTextColor="#666"
            />
          </View>
        );

      case 'hourly':
        return (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Hourly Rate Configuration</Text>
            <TextInput
              style={styles.input}
              placeholder="Hourly rate (e.g., 5.00)"
              value={rateConfig.amount?.toString() || ''}
              onChangeText={text => updateConfig('amount', parseFloat(text) || 0)}
              keyboardType="numeric"
              placeholderTextColor="#666"
            />
            <TextInput
              style={styles.input}
              placeholder="Grace period in minutes (e.g., 15)"
              value={rateConfig.grace_period_minutes?.toString() || ''}
              onChangeText={text => updateConfig('grace_period_minutes', parseInt(text) || 0)}
              keyboardType="numeric"
              placeholderTextColor="#666"
            />
          </View>
        );

      case 'capped':
        return (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Capped Rate Configuration</Text>
            <TextInput
              style={styles.input}
              placeholder="Initial charge (e.g., 20.00)"
              value={rateConfig.initial_charge?.toString() || ''}
              onChangeText={text => updateConfig('initial_charge', parseFloat(text) || 0)}
              keyboardType="numeric"
              placeholderTextColor="#666"
            />
            <TextInput
              style={styles.input}
              placeholder="Initial hours (e.g., 3)"
              value={rateConfig.initial_hours?.toString() || ''}
              onChangeText={text => updateConfig('initial_hours', parseInt(text) || 0)}
              keyboardType="numeric"
              placeholderTextColor="#666"
            />
            <TextInput
              style={styles.input}
              placeholder="Hourly rate after (e.g., 5.00)"
              value={rateConfig.hourly_rate_after?.toString() || ''}
              onChangeText={text => updateConfig('hourly_rate_after', parseFloat(text) || 0)}
              keyboardType="numeric"
              placeholderTextColor="#666"
            />
            <TextInput
              style={styles.input}
              placeholder="Maximum charge (e.g., 45.00)"
              value={rateConfig.max_charge?.toString() || ''}
              onChangeText={text => updateConfig('max_charge', parseFloat(text) || 0)}
              keyboardType="numeric"
              placeholderTextColor="#666"
            />
          </View>
        );

      case 'combination':
        return (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Combination Rate Configuration</Text>
            <Text style={styles.helpText}>
              Example: $10 first 2 hours, then $20 flat rate
            </Text>
            <TouchableOpacity style={styles.addStageButton}>
              <Ionicons name="add-circle-outline" size={20} color={COLORS.vegasGold} />
              <Text style={styles.addStageText}>Add Pricing Stage</Text>
            </TouchableOpacity>
          </View>
        );

      case 'complimentary':
        return (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Complimentary Service</Text>
            <Text style={styles.helpText}>
              This rate will be $0.00 but tracked for reporting purposes.
            </Text>
          </View>
        );

      default:
        return null;
    }
  };

  const renderPreview = () => {
    if (!showPreview) return null;

    const testDurations = [30, 120, 240, 480]; // 30min, 2hr, 4hr, 8hr
    
    return (
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Rate Preview</Text>
        {testDurations.map(minutes => {
          const calculation = EnhancedRatesService.calculateRate(
            { type: selectedRateType, ...rateConfig },
            minutes
          );
          
          return (
            <View key={minutes} style={styles.previewRow}>
              <Text style={styles.previewDuration}>
                {minutes < 60 ? `${minutes}min` : `${minutes/60}hr`}
              </Text>
              <Text style={styles.previewAmount}>
                ${calculation.amount.toFixed(2)}
              </Text>
            </View>
          );
        })}
      </View>
    );
  };

  const renderExistingRates = () => (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>Current Rates</Text>
      {existingRates.map(rate => (
        <View key={rate.id} style={styles.existingRateRow}>
          <View style={styles.existingRateInfo}>
            <Text style={styles.existingRateName}>{rate.name}</Text>
            <Text style={styles.existingRateType}>{rate.type}</Text>
          </View>
          <TouchableOpacity
            style={[
              styles.activeButton,
              activeRateId === rate.id && styles.activeButtonSelected
            ]}
            onPress={() => setActiveRate(rate.id)}>
            <Text style={[
              styles.activeButtonText,
              activeRateId === rate.id && styles.activeButtonTextSelected
            ]}>
              {activeRateId === rate.id ? 'Active' : 'Set Active'}
            </Text>
          </TouchableOpacity>
        </View>
      ))}
    </View>
  );

  const setActiveRate = async (rateId) => {
    try {
      await EnhancedRatesService.setActiveRate(location.id, rateId);
      setActiveRateId(rateId);
      Alert.alert('Success', 'Active rate updated');
    } catch (error) {
      Alert.alert('Error', 'Failed to set active rate');
    }
  };

  const saveRate = async () => {
    if (!rateName.trim()) {
      Alert.alert('Error', 'Please enter a rate name');
      return;
    }

    try {
      const rateData = {
        name: rateName,
        type: selectedRateType,
        clientId: location.client_id,
        config: rateConfig,
        amount: rateConfig.amount || 0
      };

      await EnhancedRatesService.saveRate(location.id, rateData);
      Alert.alert('Success', 'Rate saved successfully');
      onRateSaved?.();
      loadExistingRates();
      resetForm();
    } catch (error) {
      Alert.alert('Error', 'Failed to save rate');
    }
  };

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet">
      <View style={styles.container}>
        <View style={styles.header}>
          <TouchableOpacity onPress={onClose}>
            <Ionicons name="close" size={24} color={COLORS.vegasGold} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Rate Management</Text>
          <TouchableOpacity onPress={() => setShowPreview(!showPreview)}>
            <Ionicons name="eye-outline" size={24} color={COLORS.vegasGold} />
          </TouchableOpacity>
        </View>

        <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
          {renderExistingRates()}
          
          <View style={styles.divider} />
          
          <Text style={styles.createTitle}>Create New Rate</Text>
          
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Rate Name</Text>
            <TextInput
              style={styles.input}
              placeholder="Enter rate name (e.g., Standard Valet)"
              value={rateName}
              onChangeText={setRateName}
              placeholderTextColor="#666"
            />
          </View>

          {renderRateTypeSelector()}
          {renderConfigFields()}
          {renderPreview()}

          <TouchableOpacity style={styles.saveButton} onPress={saveRate}>
            <Text style={styles.saveButtonText}>Save Rate</Text>
          </TouchableOpacity>
        </ScrollView>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 15,
    backgroundColor: '#111',
    borderBottomWidth: 1,
    borderBottomColor: '#333',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#FFF',
  },
  content: {
    flex: 1,
    paddingHorizontal: 20,
  },
  section: {
    marginTop: 20,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.vegasGold,
    marginBottom: 12,
  },
  createTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#FFF',
    marginTop: 20,
    marginBottom: 10,
  },
  divider: {
    height: 1,
    backgroundColor: '#333',
    marginTop: 20,
  },
  input: {
    backgroundColor: '#222',
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
    color: '#FFF',
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#333',
  },
  rateTypeContainer: {
    flexDirection: 'row',
    paddingVertical: 10,
  },
  rateTypeCard: {
    backgroundColor: '#222',
    borderRadius: 12,
    padding: 16,
    marginRight: 12,
    width: 140,
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#333',
  },
  rateTypeCardActive: {
    backgroundColor: COLORS.vegasGold,
    borderColor: COLORS.vegasGold,
  },
  rateTypeName: {
    fontSize: 14,
    fontWeight: '600',
    color: '#FFF',
    marginTop: 8,
    textAlign: 'center',
  },
  rateTypeNameActive: {
    color: '#000',
  },
  rateTypeDescription: {
    fontSize: 12,
    color: '#999',
    marginTop: 4,
    textAlign: 'center',
  },
  rateTypeDescriptionActive: {
    color: '#333',
  },
  helpText: {
    fontSize: 14,
    color: '#999',
    fontStyle: 'italic',
    marginBottom: 12,
  },
  addStageButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#222',
    borderRadius: 8,
    padding: 12,
    borderWidth: 1,
    borderColor: '#333',
    borderStyle: 'dashed',
  },
  addStageText: {
    fontSize: 16,
    color: COLORS.vegasGold,
    marginLeft: 8,
  },
  previewRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#333',
  },
  previewDuration: {
    fontSize: 14,
    color: '#999',
  },
  previewAmount: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.vegasGold,
  },
  existingRateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#222',
    borderRadius: 8,
    padding: 12,
    marginBottom: 8,
  },
  existingRateInfo: {
    flex: 1,
  },
  existingRateName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FFF',
  },
  existingRateType: {
    fontSize: 14,
    color: '#999',
    textTransform: 'capitalize',
  },
  activeButton: {
    backgroundColor: '#333',
    borderRadius: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  activeButtonSelected: {
    backgroundColor: COLORS.vegasGold,
  },
  activeButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#FFF',
  },
  activeButtonTextSelected: {
    color: '#000',
  },
  saveButton: {
    backgroundColor: COLORS.vegasGold,
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
    marginTop: 20,
    marginBottom: 40,
  },
  saveButtonText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#000',
  },
});

export default RateManagementModal;
