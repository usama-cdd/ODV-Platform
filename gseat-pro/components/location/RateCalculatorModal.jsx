// Rate Calculator Modal - Test rate calculations with different scenarios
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
} from 'react-native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import {COLORS} from '../../constants/colors';
import EnhancedRatesService from '../../services/EnhancedRatesService';

const RateCalculatorModal = ({visible, onClose, rates, activeRate}) => {
  const [selectedRate, setSelectedRate] = useState(null);
  const [testDuration, setTestDuration] = useState('120'); // 2 hours default
  const [calculations, setCalculations] = useState([]);
  const [presetDurations] = useState([
    {label: '30 min', minutes: 30},
    {label: '1 hour', minutes: 60},
    {label: '2 hours', minutes: 120},
    {label: '4 hours', minutes: 240},
    {label: '8 hours', minutes: 480},
    {label: '12 hours', minutes: 720},
    {label: '24 hours', minutes: 1440},
  ]);

  useEffect(() => {
    if (visible && activeRate) {
      setSelectedRate(activeRate);
      calculateForAllPresets(activeRate);
    }
  }, [visible, activeRate]);

  const calculateForAllPresets = (rate) => {
    if (!rate) return;
    
    const results = presetDurations.map(preset => {
      const calculation = EnhancedRatesService.calculateRate(rate, preset.minutes);
      return {
        duration: preset.label,
        minutes: preset.minutes,
        ...calculation
      };
    });
    
    setCalculations(results);
  };

  const calculateCustomDuration = async () => {
    const minutes = parseInt(testDuration);
    if (isNaN(minutes) || minutes <= 0) {
      Alert.alert('Invalid Duration', 'Please enter a valid number of minutes.');
      return;
    }

    if (!selectedRate) {
      Alert.alert('No Rate Selected', 'Please select a rate to calculate.');
      return;
    }

    try {
      const calculation = EnhancedRatesService.calculateRate(selectedRate, minutes);

      // Log the calculation as a test calculation
      if (selectedRate.id) {
        await EnhancedRatesService.logCalculation(
          selectedRate.id,
          selectedRate.location_id,
          minutes,
          selectedRate.rate_config || selectedRate,
          calculation,
          {
            calculationType: 'test',
            calculatedBy: null // Could add user ID here
          }
        );
      }

      // Add to calculations list
      const customResult = {
        duration: `${minutes} min (custom)`,
        minutes: minutes,
        ...calculation,
        isCustom: true
      };

      setCalculations(prev => [customResult, ...prev.filter(c => !c.isCustom)]);
    } catch (error) {
      console.error('Error calculating rate:', error);
      Alert.alert('Error', 'Failed to calculate rate');
    }
  };

  const renderRateSelector = () => (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>Select Rate to Test</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false}>
        <View style={styles.rateContainer}>
          {rates.map(rate => (
            <TouchableOpacity
              key={rate.id}
              style={[
                styles.rateCard,
                selectedRate?.id === rate.id && styles.rateCardActive
              ]}
              onPress={() => {
                setSelectedRate(rate);
                calculateForAllPresets(rate);
              }}>
              <Text style={[
                styles.rateName,
                selectedRate?.id === rate.id && styles.rateNameActive
              ]}>
                {rate.name}
              </Text>
              <Text style={[
                styles.rateType,
                selectedRate?.id === rate.id && styles.rateTypeActive
              ]}>
                {rate.type}
              </Text>
              {rate.amount > 0 && (
                <Text style={[
                  styles.rateAmount,
                  selectedRate?.id === rate.id && styles.rateAmountActive
                ]}>
                  ${rate.amount}
                </Text>
              )}
            </TouchableOpacity>
          ))}
        </View>
      </ScrollView>
    </View>
  );

  const renderCustomCalculator = () => (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>Custom Duration Test</Text>
      <View style={styles.customCalculatorRow}>
        <TextInput
          style={styles.durationInput}
          placeholder="Minutes"
          value={testDuration}
          onChangeText={setTestDuration}
          keyboardType="numeric"
          placeholderTextColor="#666"
        />
        <TouchableOpacity 
          style={styles.calculateButton}
          onPress={calculateCustomDuration}>
          <Text style={styles.calculateButtonText}>Calculate</Text>
        </TouchableOpacity>
      </View>
    </View>
  );

  const renderCalculationResults = () => (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>Calculation Results</Text>
      {calculations.length === 0 ? (
        <Text style={styles.noResults}>Select a rate to see calculations</Text>
      ) : (
        calculations.map((calc, index) => (
          <View key={index} style={[
            styles.resultCard,
            calc.isCustom && styles.resultCardCustom
          ]}>
            <View style={styles.resultHeader}>
              <Text style={styles.resultDuration}>{calc.duration}</Text>
              <Text style={styles.resultAmount}>${calc.amount.toFixed(2)}</Text>
            </View>
            
            {calc.breakdown && calc.breakdown.length > 0 && (
              <View style={styles.breakdown}>
                {calc.breakdown.map((item, idx) => (
                  <View key={idx} style={styles.breakdownItem}>
                    <Text style={styles.breakdownDescription}>
                      {item.description}
                    </Text>
                    <Text style={styles.breakdownAmount}>
                      ${item.amount.toFixed(2)}
                    </Text>
                  </View>
                ))}
              </View>
            )}
          </View>
        ))
      )}
    </View>
  );

  const renderRateDetails = () => {
    if (!selectedRate) return null;

    return (
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Rate Configuration</Text>
        <View style={styles.rateDetailsCard}>
          <Text style={styles.rateDetailsName}>{selectedRate.name}</Text>
          <Text style={styles.rateDetailsType}>Type: {selectedRate.type}</Text>
          
          {selectedRate.type === 'flat' && (
            <Text style={styles.rateDetailsConfig}>
              Flat rate: ${selectedRate.amount}
            </Text>
          )}
          
          {selectedRate.type === 'hourly' && (
            <View>
              <Text style={styles.rateDetailsConfig}>
                Hourly rate: ${selectedRate.hourly_rate || selectedRate.amount}/hour
              </Text>
              {selectedRate.grace_period_minutes > 0 && (
                <Text style={styles.rateDetailsConfig}>
                  Grace period: {selectedRate.grace_period_minutes} minutes
                </Text>
              )}
            </View>
          )}
          
          {selectedRate.type === 'capped' && (
            <View>
              <Text style={styles.rateDetailsConfig}>
                Initial: ${selectedRate.initial_charge} for {selectedRate.initial_hours} hours
              </Text>
              <Text style={styles.rateDetailsConfig}>
                Then: ${selectedRate.hourly_rate_after}/hour
              </Text>
              <Text style={styles.rateDetailsConfig}>
                Maximum: ${selectedRate.max_charge}
              </Text>
            </View>
          )}
          
          {selectedRate.type === 'complimentary' && (
            <Text style={styles.rateDetailsConfig}>
              Free service (tracked for reporting)
            </Text>
          )}
        </View>
      </View>
    );
  };

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet">
      <View style={styles.container}>
        <View style={styles.header}>
          <TouchableOpacity onPress={onClose}>
            <Ionicons name="close" size={24} color={COLORS.vegasGold} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Rate Calculator</Text>
          <View style={{width: 24}} />
        </View>

        <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
          {renderRateSelector()}
          {renderRateDetails()}
          {renderCustomCalculator()}
          {renderCalculationResults()}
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
  rateContainer: {
    flexDirection: 'row',
    paddingVertical: 10,
  },
  rateCard: {
    backgroundColor: '#222',
    borderRadius: 12,
    padding: 16,
    marginRight: 12,
    width: 120,
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#333',
  },
  rateCardActive: {
    backgroundColor: COLORS.vegasGold,
    borderColor: COLORS.vegasGold,
  },
  rateName: {
    fontSize: 14,
    fontWeight: '600',
    color: '#FFF',
    textAlign: 'center',
    marginBottom: 4,
  },
  rateNameActive: {
    color: '#000',
  },
  rateType: {
    fontSize: 12,
    color: '#999',
    textTransform: 'capitalize',
  },
  rateTypeActive: {
    color: '#333',
  },
  rateAmount: {
    fontSize: 12,
    color: COLORS.vegasGold,
    marginTop: 4,
  },
  rateAmountActive: {
    color: '#000',
  },
  customCalculatorRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  durationInput: {
    flex: 1,
    backgroundColor: '#222',
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
    color: '#FFF',
    marginRight: 12,
    borderWidth: 1,
    borderColor: '#333',
  },
  calculateButton: {
    backgroundColor: COLORS.vegasGold,
    borderRadius: 8,
    paddingHorizontal: 20,
    paddingVertical: 12,
  },
  calculateButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#000',
  },
  noResults: {
    fontSize: 14,
    color: '#999',
    textAlign: 'center',
    padding: 20,
  },
  resultCard: {
    backgroundColor: '#222',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#333',
  },
  resultCardCustom: {
    borderColor: COLORS.vegasGold,
    backgroundColor: 'rgba(174, 163, 109, 0.1)',
  },
  resultHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  resultDuration: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FFF',
  },
  resultAmount: {
    fontSize: 18,
    fontWeight: '700',
    color: COLORS.vegasGold,
  },
  breakdown: {
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#333',
  },
  breakdownItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  breakdownDescription: {
    fontSize: 14,
    color: '#999',
    flex: 1,
  },
  breakdownAmount: {
    fontSize: 14,
    color: '#FFF',
  },
  rateDetailsCard: {
    backgroundColor: '#222',
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: '#333',
  },
  rateDetailsName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FFF',
    marginBottom: 4,
  },
  rateDetailsType: {
    fontSize: 14,
    color: COLORS.vegasGold,
    marginBottom: 8,
    textTransform: 'capitalize',
  },
  rateDetailsConfig: {
    fontSize: 14,
    color: '#999',
    marginBottom: 2,
  },
});

export default RateCalculatorModal;
