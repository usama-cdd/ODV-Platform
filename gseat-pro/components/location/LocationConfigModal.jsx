/**
 * LocationConfigModal - Configuration screen for location-specific settings
 * Accessible by tapping the location header banner
 *
 * Features:
 * - Rate selection and management
 * - Add custom rates
 * - Host pay settings (compiled curbside, invoice capture)
 * - Group billing configuration
 * - Classifications (for counting without charging)
 */

import React, {useState, useEffect} from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  TextInput,
  Switch,
  Alert,
  ActivityIndicator,
} from 'react-native';
import {Ionicons} from '../../utils/VectorIcons';
import {COLORS} from '../../constants/colors';
import {supabase} from '../../utils/supabase';
import logger from '../../utils/logger/LoggerService';

const LocationConfigModal = ({visible, location, onClose}) => {
  const [activeTab, setActiveTab] = useState('rates');
  const [loading, setLoading] = useState(true);

  // Rate management state
  const [rates, setRates] = useState([]);
  const [selectedRate, setSelectedRate] = useState(null);
  const [showAddRate, setShowAddRate] = useState(false);
  const [newRate, setNewRate] = useState({
    name: '',
    amount: '',
    type: 'standard', // standard, valet, host_pay
    is_classification: false, // For counting without charging
    no_fee: true, // Most locations are complimentary valet
  });

  // Host pay settings
  const [hostPaySettings, setHostPaySettings] = useState({
    enabled: false,
    compiled_curbside: false,
    invoice_capture: false,
    group_billing: false,
  });

  // Classifications (same location, different counting)
  const [classifications, setClassifications] = useState([]);

  useEffect(() => {
    if (visible && location) {
      fetchLocationConfig();
    }
  }, [visible, location]);

  const fetchLocationConfig = async () => {
    try {
      setLoading(true);
      logger.debug('Fetching location config for:', location.name);

      // Fetch rates for this location
      const {data: ratesData, error: ratesError} = await supabase
        .from('rates')
        .select('*')
        .eq('location_id', location.id)
        .order('name');

      if (ratesError) throw ratesError;
      setRates(ratesData || []);

      // Fetch current active rate
      const {data: activeRate} = await supabase
        .from('location_settings')
        .select('active_rate_id')
        .eq('location_id', location.id)
        .single();

      if (activeRate) {
        setSelectedRate(activeRate.active_rate_id);
      }

      // Fetch host pay settings
      const {data: hostPay} = await supabase
        .from('location_settings')
        .select('host_pay_enabled, compiled_curbside, invoice_capture, group_billing')
        .eq('location_id', location.id)
        .single();

      if (hostPay) {
        setHostPaySettings({
          enabled: hostPay.host_pay_enabled || false,
          compiled_curbside: hostPay.compiled_curbside || false,
          invoice_capture: hostPay.invoice_capture || false,
          group_billing: hostPay.group_billing || false,
        });
      }

      // Fetch classifications (rates used for counting only)
      const {data: classificationsData} = await supabase
        .from('rates')
        .select('*')
        .eq('location_id', location.id)
        .eq('is_classification', true);

      setClassifications(classificationsData || []);

    } catch (error) {
      logger.error('Error fetching location config:', error);
      Alert.alert('Error', 'Failed to load configuration');
    } finally {
      setLoading(false);
    }
  };

  const handleAddRate = async () => {
    try {
      if (!newRate.name || (!newRate.is_classification && !newRate.no_fee && !newRate.amount)) {
        Alert.alert('Error', 'Please fill in all required fields');
        return;
      }

      // If no_fee or is_classification, amount is always $0
      const amount = newRate.no_fee || newRate.is_classification ? 0 : parseFloat(newRate.amount);

      const {data, error} = await supabase
        .from('rates')
        .insert({
          location_id: location.id,
          client_id: location.clientId,
          name: newRate.name,
          amount: amount,
          type: newRate.type,
          is_classification: newRate.is_classification,
          no_fee: newRate.no_fee,
        })
        .select()
        .single();

      if (error) throw error;

      setRates([...rates, data]);
      setNewRate({name: '', amount: '', type: 'standard', is_classification: false, no_fee: true});
      setShowAddRate(false);

      Alert.alert('Success', `Rate "${data.name}" added successfully`);
    } catch (error) {
      logger.error('Error adding rate:', error);
      Alert.alert('Error', 'Failed to add rate');
    }
  };

  const handleSelectRate = async (rateId) => {
    try {
      const {error} = await supabase
        .from('location_settings')
        .upsert({
          location_id: location.id,
          active_rate_id: rateId,
          updated_at: new Date().toISOString(),
        });

      if (error) throw error;

      setSelectedRate(rateId);
      Alert.alert('Success', 'Active rate updated');
    } catch (error) {
      logger.error('Error updating active rate:', error);
      Alert.alert('Error', 'Failed to update rate');
    }
  };

  const handleToggleHostPay = async (setting, value) => {
    try {
      const updatedSettings = {...hostPaySettings, [setting]: value};
      setHostPaySettings(updatedSettings);

      const {error} = await supabase
        .from('location_settings')
        .upsert({
          location_id: location.id,
          host_pay_enabled: updatedSettings.enabled,
          compiled_curbside: updatedSettings.compiled_curbside,
          invoice_capture: updatedSettings.invoice_capture,
          group_billing: updatedSettings.group_billing,
          updated_at: new Date().toISOString(),
        });

      if (error) throw error;
    } catch (error) {
      logger.error('Error updating host pay settings:', error);
      Alert.alert('Error', 'Failed to update settings');
    }
  };

  const renderRatesTab = () => (
    <View style={styles.tabContent}>
      <Text style={styles.sectionTitle}>Active Rates</Text>
      <Text style={styles.sectionSubtitle}>
        Select the rate to use for new tickets at this location
      </Text>

      {rates.filter(r => !r.is_classification).map((rate) => (
        <TouchableOpacity
          key={rate.id}
          style={[
            styles.rateCard,
            selectedRate === rate.id && styles.rateCardSelected,
          ]}
          onPress={() => handleSelectRate(rate.id)}>
          <View style={styles.rateCardContent}>
            <View style={styles.rateInfo}>
              <Text style={styles.rateName}>{rate.name}</Text>
              <View style={styles.rateMetaRow}>
                <Text style={styles.rateType}>{rate.type.replace('_', ' ').toUpperCase()}</Text>
                {rate.no_fee && (
                  <View style={styles.noFeeBadge}>
                    <Text style={styles.noFeeText}>COMPLIMENTARY</Text>
                  </View>
                )}
              </View>
            </View>
            <Text style={[
              styles.rateAmount,
              rate.no_fee && styles.rateAmountFree
            ]}>
              {rate.no_fee ? 'FREE' : `$${rate.amount.toFixed(2)}`}
            </Text>
          </View>
          {selectedRate === rate.id && (
            <View style={styles.rateCheckmark}>
              <Ionicons name="checkmark-circle" size={24} color={COLORS.vegasGold} />
            </View>
          )}
        </TouchableOpacity>
      ))}

      {showAddRate ? (
        <View style={styles.addRateForm}>
          <Text style={styles.formTitle}>Add New Rate</Text>

          <TextInput
            style={styles.input}
            placeholder="Rate Name (e.g., Complimentary Valet)"
            placeholderTextColor={COLORS.textSecondary}
            value={newRate.name}
            onChangeText={(text) => setNewRate({...newRate, name: text})}
          />

          {/* No Fee Toggle */}
          <View style={styles.settingRow}>
            <View style={styles.settingInfo}>
              <Text style={styles.settingLabel}>Complimentary (No Fee)</Text>
              <Text style={styles.settingDescription}>
                Guest does not pay - most locations
              </Text>
            </View>
            <Switch
              value={newRate.no_fee}
              onValueChange={(value) => setNewRate({...newRate, no_fee: value, amount: value ? '0' : newRate.amount})}
              trackColor={{false: '#767577', true: COLORS.vegasGold}}
              thumbColor={newRate.no_fee ? '#fff' : '#f4f3f4'}
            />
          </View>

          {/* Only show amount input if not no_fee */}
          {!newRate.no_fee && (
            <TextInput
              style={styles.input}
              placeholder="Amount (e.g., 15.00)"
              placeholderTextColor={COLORS.textSecondary}
              keyboardType="decimal-pad"
              value={newRate.amount}
              onChangeText={(text) => setNewRate({...newRate, amount: text})}
            />
          )}

          <View style={styles.rateTypeSelector}>
            {['standard', 'valet', 'host_pay'].map((type) => (
              <TouchableOpacity
                key={type}
                style={[
                  styles.typeButton,
                  newRate.type === type && styles.typeButtonSelected,
                ]}
                onPress={() => setNewRate({...newRate, type})}>
                <Text
                  style={[
                    styles.typeButtonText,
                    newRate.type === type && styles.typeButtonTextSelected,
                  ]}>
                  {type.replace('_', ' ').toUpperCase()}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          <View style={styles.formActions}>
            <TouchableOpacity
              style={styles.cancelButton}
              onPress={() => {
                setShowAddRate(false);
                setNewRate({name: '', amount: '', type: 'standard', is_classification: false, no_fee: true});
              }}>
              <Text style={styles.cancelButtonText}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.addButton} onPress={handleAddRate}>
              <Text style={styles.addButtonText}>Add Rate</Text>
            </TouchableOpacity>
          </View>
        </View>
      ) : (
        <TouchableOpacity
          style={styles.addRateButton}
          onPress={() => setShowAddRate(true)}>
          <Ionicons name="add-circle" size={24} color={COLORS.vegasGold} />
          <Text style={styles.addRateButtonText}>Add New Rate</Text>
        </TouchableOpacity>
      )}
    </View>
  );

  const renderHostPayTab = () => (
    <View style={styles.tabContent}>
      <Text style={styles.sectionTitle}>Host Pay Settings</Text>
      <Text style={styles.sectionSubtitle}>
        Configure how host-paid tickets are handled
      </Text>

      <View style={styles.settingRow}>
        <View style={styles.settingInfo}>
          <Text style={styles.settingLabel}>Enable Host Pay</Text>
          <Text style={styles.settingDescription}>
            Allow tickets to be paid by the host/location
          </Text>
        </View>
        <Switch
          value={hostPaySettings.enabled}
          onValueChange={(value) => handleToggleHostPay('enabled', value)}
          trackColor={{false: '#767577', true: COLORS.vegasGold}}
          thumbColor={hostPaySettings.enabled ? '#fff' : '#f4f3f4'}
        />
      </View>

      <View style={styles.settingRow}>
        <View style={styles.settingInfo}>
          <Text style={styles.settingLabel}>Compiled Curbside</Text>
          <Text style={styles.settingDescription}>
            Compile all curbside tickets for batch billing
          </Text>
        </View>
        <Switch
          value={hostPaySettings.compiled_curbside}
          onValueChange={(value) => handleToggleHostPay('compiled_curbside', value)}
          trackColor={{false: '#767577', true: COLORS.vegasGold}}
          thumbColor={hostPaySettings.compiled_curbside ? '#fff' : '#f4f3f4'}
          disabled={!hostPaySettings.enabled}
        />
      </View>

      <View style={styles.settingRow}>
        <View style={styles.settingInfo}>
          <Text style={styles.settingLabel}>Invoice Capture</Text>
          <Text style={styles.settingDescription}>
            Capture invoice details for specific guests
          </Text>
        </View>
        <Switch
          value={hostPaySettings.invoice_capture}
          onValueChange={(value) => handleToggleHostPay('invoice_capture', value)}
          trackColor={{false: '#767577', true: COLORS.vegasGold}}
          thumbColor={hostPaySettings.invoice_capture ? '#fff' : '#f4f3f4'}
          disabled={!hostPaySettings.enabled}
        />
      </View>

      <View style={styles.settingRow}>
        <View style={styles.settingInfo}>
          <Text style={styles.settingLabel}>Group Billing</Text>
          <Text style={styles.settingDescription}>
            Enable group billing for events and large parties
          </Text>
        </View>
        <Switch
          value={hostPaySettings.group_billing}
          onValueChange={(value) => handleToggleHostPay('group_billing', value)}
          trackColor={{false: '#767577', true: COLORS.vegasGold}}
          thumbColor={hostPaySettings.group_billing ? '#fff' : '#f4f3f4'}
          disabled={!hostPaySettings.enabled}
        />
      </View>
    </View>
  );

  const renderClassificationsTab = () => (
    <View style={styles.tabContent}>
      <Text style={styles.sectionTitle}>Classifications</Text>
      <Text style={styles.sectionSubtitle}>
        Track vehicle counts without charging (e.g., Firebirds vs La Grange at same location)
      </Text>

      {classifications.map((classification) => (
        <View key={classification.id} style={styles.classificationCard}>
          <Ionicons name="pricetag-outline" size={24} color={COLORS.vegasGold} />
          <View style={styles.classificationInfo}>
            <Text style={styles.classificationName}>{classification.name}</Text>
            <Text style={styles.classificationDescription}>
              Counting only - No charge
            </Text>
          </View>
        </View>
      ))}

      {showAddRate ? (
        <View style={styles.addRateForm}>
          <Text style={styles.formTitle}>Add New Classification</Text>

          <TextInput
            style={styles.input}
            placeholder="Classification Name (e.g., Firebirds)"
            placeholderTextColor={COLORS.textSecondary}
            value={newRate.name}
            onChangeText={(text) => setNewRate({...newRate, name: text, is_classification: true})}
          />

          <View style={styles.formActions}>
            <TouchableOpacity
              style={styles.cancelButton}
              onPress={() => {
                setShowAddRate(false);
                setNewRate({name: '', amount: '', type: 'standard', is_classification: false, no_fee: true});
              }}>
              <Text style={styles.cancelButtonText}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.addButton} onPress={handleAddRate}>
              <Text style={styles.addButtonText}>Add Classification</Text>
            </TouchableOpacity>
          </View>
        </View>
      ) : (
        <TouchableOpacity
          style={styles.addRateButton}
          onPress={() => setShowAddRate(true)}>
          <Ionicons name="add-circle" size={24} color={COLORS.vegasGold} />
          <Text style={styles.addRateButtonText}>Add New Classification</Text>
        </TouchableOpacity>
      )}
    </View>
  );

  if (!visible) return null;

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.headerTitle}>Location Configuration</Text>
          <Text style={styles.headerSubtitle}>{location?.name}</Text>
        </View>
        <TouchableOpacity onPress={onClose} style={styles.closeButton}>
          <Ionicons name="close" size={28} color={COLORS.vegasGold} />
        </TouchableOpacity>
      </View>

      {/* Tab Bar */}
      <View style={styles.tabBar}>
        <TouchableOpacity
          style={[styles.tab, activeTab === 'rates' && styles.tabActive]}
          onPress={() => setActiveTab('rates')}>
          <Ionicons
            name="pricetag"
            size={20}
            color={activeTab === 'rates' ? COLORS.vegasGold : COLORS.textSecondary}
          />
          <Text
            style={[styles.tabText, activeTab === 'rates' && styles.tabTextActive]}>
            Rates
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.tab, activeTab === 'hostpay' && styles.tabActive]}
          onPress={() => setActiveTab('hostpay')}>
          <Ionicons
            name="wallet"
            size={20}
            color={activeTab === 'hostpay' ? COLORS.vegasGold : COLORS.textSecondary}
          />
          <Text
            style={[styles.tabText, activeTab === 'hostpay' && styles.tabTextActive]}>
            Host Pay
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.tab, activeTab === 'classifications' && styles.tabActive]}
          onPress={() => setActiveTab('classifications')}>
          <Ionicons
            name="apps"
            size={20}
            color={activeTab === 'classifications' ? COLORS.vegasGold : COLORS.textSecondary}
          />
          <Text
            style={[
              styles.tabText,
              activeTab === 'classifications' && styles.tabTextActive,
            ]}>
            Classifications
          </Text>
        </TouchableOpacity>
      </View>

      {/* Content */}
      <ScrollView style={styles.content}>
        {loading ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color={COLORS.vegasGold} />
            <Text style={styles.loadingText}>Loading configuration...</Text>
          </View>
        ) : (
          <>
            {activeTab === 'rates' && renderRatesTab()}
            {activeTab === 'hostpay' && renderHostPayTab()}
            {activeTab === 'classifications' && renderClassificationsTab()}
          </>
        )}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.darkBg,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(174, 163, 109, 0.3)',
  },
  headerTitle: {
    fontSize: 22,
    fontWeight: 'bold',
    color: COLORS.vegasGold,
  },
  headerSubtitle: {
    fontSize: 14,
    color: COLORS.textSecondary,
    marginTop: 4,
  },
  closeButton: {
    padding: 8,
  },
  tabBar: {
    flexDirection: 'row',
    backgroundColor: COLORS.cardBackground,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(174, 163, 109, 0.3)',
  },
  tab: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    gap: 6,
  },
  tabActive: {
    borderBottomWidth: 3,
    borderBottomColor: COLORS.vegasGold,
  },
  tabText: {
    fontSize: 13,
    color: COLORS.textSecondary,
    fontWeight: '600',
  },
  tabTextActive: {
    color: COLORS.vegasGold,
    fontWeight: 'bold',
  },
  content: {
    flex: 1,
  },
  tabContent: {
    padding: 16,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: COLORS.vegasGold,
    marginBottom: 8,
  },
  sectionSubtitle: {
    fontSize: 14,
    color: COLORS.textSecondary,
    marginBottom: 20,
  },
  rateCard: {
    backgroundColor: 'rgba(174, 163, 109, 0.1)',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    borderWidth: 2,
    borderColor: 'rgba(174, 163, 109, 0.3)',
  },
  rateCardSelected: {
    borderColor: COLORS.vegasGold,
    backgroundColor: 'rgba(174, 163, 109, 0.2)',
  },
  rateCardContent: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  rateInfo: {
    flex: 1,
  },
  rateName: {
    fontSize: 18,
    fontWeight: 'bold',
    color: COLORS.textPrimary,
    marginBottom: 4,
  },
  rateMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  rateType: {
    fontSize: 12,
    color: COLORS.vegasGold,
    fontWeight: '600',
  },
  noFeeBadge: {
    backgroundColor: COLORS.vegasGold,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 4,
  },
  noFeeText: {
    fontSize: 10,
    fontWeight: 'bold',
    color: COLORS.darkBg,
    letterSpacing: 0.5,
  },
  rateAmount: {
    fontSize: 24,
    fontWeight: 'bold',
    color: COLORS.vegasGold,
  },
  rateAmountFree: {
    fontSize: 20,
    color: '#4CAF50', // Green for free
  },
  rateCheckmark: {
    position: 'absolute',
    top: 8,
    right: 8,
  },
  addRateButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: COLORS.vegasGold,
    borderRadius: 12,
    marginTop: 8,
  },
  addRateButtonText: {
    fontSize: 16,
    fontWeight: 'bold',
    color: COLORS.vegasGold,
    marginLeft: 8,
  },
  addRateForm: {
    backgroundColor: 'rgba(174, 163, 109, 0.1)',
    borderRadius: 12,
    padding: 16,
    marginTop: 16,
  },
  formTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: COLORS.vegasGold,
    marginBottom: 16,
  },
  input: {
    backgroundColor: COLORS.darkBg,
    borderWidth: 1,
    borderColor: 'rgba(174, 163, 109, 0.3)',
    borderRadius: 8,
    padding: 12,
    color: COLORS.textPrimary,
    fontSize: 16,
    marginBottom: 12,
  },
  rateTypeSelector: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 16,
  },
  typeButton: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(174, 163, 109, 0.3)',
    alignItems: 'center',
  },
  typeButtonSelected: {
    backgroundColor: COLORS.vegasGold,
    borderColor: COLORS.vegasGold,
  },
  typeButtonText: {
    fontSize: 12,
    color: COLORS.textSecondary,
    fontWeight: '600',
  },
  typeButtonTextSelected: {
    color: COLORS.darkBg,
    fontWeight: 'bold',
  },
  formActions: {
    flexDirection: 'row',
    gap: 12,
  },
  cancelButton: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: COLORS.vegasGold,
    alignItems: 'center',
  },
  cancelButtonText: {
    color: COLORS.vegasGold,
    fontSize: 16,
    fontWeight: 'bold',
  },
  addButton: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 8,
    backgroundColor: COLORS.vegasGold,
    alignItems: 'center',
  },
  addButtonText: {
    color: COLORS.darkBg,
    fontSize: 16,
    fontWeight: 'bold',
  },
  settingRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(174, 163, 109, 0.2)',
  },
  settingInfo: {
    flex: 1,
    marginRight: 16,
  },
  settingLabel: {
    fontSize: 16,
    fontWeight: 'bold',
    color: COLORS.textPrimary,
    marginBottom: 4,
  },
  settingDescription: {
    fontSize: 13,
    color: COLORS.textSecondary,
  },
  classificationCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(174, 163, 109, 0.1)',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: 'rgba(174, 163, 109, 0.3)',
  },
  classificationInfo: {
    marginLeft: 12,
    flex: 1,
  },
  classificationName: {
    fontSize: 16,
    fontWeight: 'bold',
    color: COLORS.textPrimary,
    marginBottom: 4,
  },
  classificationDescription: {
    fontSize: 13,
    color: COLORS.textSecondary,
    fontStyle: 'italic',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 40,
  },
  loadingText: {
    color: COLORS.textSecondary,
    fontSize: 16,
    marginTop: 12,
  },
});

export default LocationConfigModal;
