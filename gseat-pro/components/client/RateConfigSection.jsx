/**
 * Rate Configuration Section Component
 * Handles different rate types: Flat, Hourly, Hotel, Capped
 */

import React from 'react';
import { View, Text, TextInput, TouchableOpacity, Switch, StyleSheet } from 'react-native';
import { COLORS } from '../../constants/colors';

const RateTypeButtons = ({ selectedType, onSelect }) => (
  <View style={styles.rateTypeButtons}>
    {['Flat', 'Hourly', 'Hotel', 'Capped', 'Combination'].map(type => (
      <TouchableOpacity
        key={type}
        style={[styles.rateTypeButton, selectedType === type && styles.rateTypeButtonActive]}
        onPress={() => onSelect(type)}
      >
        <Text style={[styles.rateTypeButtonText, selectedType === type && styles.rateTypeButtonTextActive]}>
          {type}
        </Text>
      </TouchableOpacity>
    ))}
  </View>
);

const RateInput = ({ label, value, onChangeText, keyboardType = 'numeric', placeholder }) => (
  <View style={styles.rateInput}>
    <Text style={styles.inputLabel}>{label}</Text>
    <TextInput
      style={styles.input}
      value={String(value || '')}
      onChangeText={onChangeText}
      keyboardType={keyboardType}
      placeholder={placeholder}
      placeholderTextColor={COLORS.textSecondary}
    />
  </View>
);

const RateConfigSection = ({ attributes, updateAttribute }) => {
  if (!attributes.curbsideSales) return null;

  const renderRateFields = () => {
    switch (attributes.rateType) {
      case 'Flat':
        return (
          <RateInput
            label="Flat Rate ($)"
            value={attributes.rate}
            onChangeText={val => updateAttribute('rate', parseFloat(val) || 0)}
            placeholder="20.00"
          />
        );

      case 'Hourly':
        return (
          <>
            <RateInput
              label="Hourly Rate ($)"
              value={attributes.hourlyRate}
              onChangeText={val => updateAttribute('hourlyRate', parseFloat(val) || 0)}
              placeholder="5.00"
            />
            <RateInput
              label="Grace Period (minutes)"
              value={attributes.gracePeriodMinutes}
              onChangeText={val => updateAttribute('gracePeriodMinutes', parseInt(val) || 0)}
              placeholder="15"
            />
          </>
        );

      case 'Hotel':
        return (
          <>
            <RateInput
              label="Per Night Rate ($)"
              value={attributes.hotelNightlyRate}
              onChangeText={val => updateAttribute('hotelNightlyRate', parseFloat(val) || 0)}
              placeholder="30.00"
            />
            <RateInput
              label="Check-in Time"
              value={attributes.hotelCheckInTime}
              onChangeText={val => updateAttribute('hotelCheckInTime', val)}
              keyboardType="default"
              placeholder="3:00 PM"
            />
            <RateInput
              label="Check-out Time"
              value={attributes.hotelCheckOutTime}
              onChangeText={val => updateAttribute('hotelCheckOutTime', val)}
              keyboardType="default"
              placeholder="11:00 AM"
            />
            <View style={styles.settingRow}>
              <View style={styles.settingInfo}>
                <Text style={styles.settingLabel}>Allow Out & Returning</Text>
                <Text style={styles.settingDescription}>
                  Guest can request vehicle delivery during stay without re-charge
                </Text>
              </View>
              <Switch
                value={attributes.allowOutAndReturning === true}
                onValueChange={val => updateAttribute('allowOutAndReturning', val)}
                trackColor={{ false: '#767577', true: COLORS.vegasGold }}
                thumbColor={attributes.allowOutAndReturning ? COLORS.darkBg : '#f4f3f4'}
              />
            </View>
          </>
        );

      case 'Capped':
        return (
          <>
            <RateInput
              label="Initial Charge ($)"
              value={attributes.cappedInitialCharge}
              onChangeText={val => updateAttribute('cappedInitialCharge', parseFloat(val) || 0)}
              placeholder="20.00"
            />
            <RateInput
              label="Initial Hours"
              value={attributes.cappedInitialHours}
              onChangeText={val => updateAttribute('cappedInitialHours', parseInt(val) || 0)}
              placeholder="3"
            />
            <RateInput
              label="Hourly Rate After ($)"
              value={attributes.cappedHourlyRate}
              onChangeText={val => updateAttribute('cappedHourlyRate', parseFloat(val) || 0)}
              placeholder="5.00"
            />
            <RateInput
              label="Maximum Charge ($)"
              value={attributes.cappedMaxCharge}
              onChangeText={val => updateAttribute('cappedMaxCharge', parseFloat(val) || 0)}
              placeholder="45.00"
            />
          </>
        );

      case 'Combination':
        return (
          <>
            <Text style={styles.helpText}>
              Example: "$10 public parking up to 3 hours, then switches to $20 flat"
            </Text>
            <RateInput
              label="Initial Rate ($)"
              value={attributes.comboInitialRate}
              onChangeText={val => updateAttribute('comboInitialRate', parseFloat(val) || 0)}
              placeholder="10.00"
            />
            <RateInput
              label="Initial Duration (hours)"
              value={attributes.comboInitialHours}
              onChangeText={val => updateAttribute('comboInitialHours', parseInt(val) || 0)}
              placeholder="3"
            />
            <View style={styles.rateInput}>
              <Text style={styles.inputLabel}>Then Switch To:</Text>
              <View style={styles.rateTypeButtons}>
                {['Flat', 'Hourly'].map(type => (
                  <TouchableOpacity
                    key={type}
                    style={[
                      styles.rateTypeButton,
                      attributes.comboSecondaryType === type && styles.rateTypeButtonActive,
                    ]}
                    onPress={() => updateAttribute('comboSecondaryType', type)}
                  >
                    <Text
                      style={[
                        styles.rateTypeButtonText,
                        attributes.comboSecondaryType === type && styles.rateTypeButtonTextActive,
                      ]}
                    >
                      {type}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
            {attributes.comboSecondaryType === 'Flat' && (
              <RateInput
                label="Flat Rate After Transition ($)"
                value={attributes.comboSecondaryRate}
                onChangeText={val => updateAttribute('comboSecondaryRate', parseFloat(val) || 0)}
                placeholder="20.00"
              />
            )}
            {attributes.comboSecondaryType === 'Hourly' && (
              <>
                <RateInput
                  label="Hourly Rate After Transition ($)"
                  value={attributes.comboSecondaryRate}
                  onChangeText={val => updateAttribute('comboSecondaryRate', parseFloat(val) || 0)}
                  placeholder="5.00"
                />
                <RateInput
                  label="Maximum Total ($) - Optional"
                  value={attributes.comboMaxCharge}
                  onChangeText={val => updateAttribute('comboMaxCharge', parseFloat(val) || 0)}
                  placeholder="50.00"
                />
              </>
            )}
          </>
        );

      default:
        return null;
    }
  };

  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>Rate Configuration</Text>
      <View style={styles.settingRow}>
        <Text style={styles.settingLabel}>Rate Type</Text>
      </View>
      <RateTypeButtons
        selectedType={attributes.rateType}
        onSelect={type => updateAttribute('rateType', type)}
      />
      {renderRateFields()}
    </View>
  );
};

const styles = StyleSheet.create({
  section: {
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.1)',
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: COLORS.vegasGold,
    marginBottom: 16,
  },
  settingRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
    paddingVertical: 8,
  },
  settingInfo: {
    flex: 1,
    marginRight: 16,
  },
  settingLabel: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.textPrimary,
    marginBottom: 4,
  },
  settingDescription: {
    fontSize: 13,
    color: COLORS.textSecondary,
    lineHeight: 18,
  },
  rateTypeButtons: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 8,
  },
  rateTypeButton: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: COLORS.textSecondary,
    backgroundColor: 'transparent',
  },
  rateTypeButtonActive: {
    backgroundColor: COLORS.vegasGold,
    borderColor: COLORS.vegasGold,
  },
  rateTypeButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  rateTypeButtonTextActive: {
    color: COLORS.darkBg,
  },
  rateInput: {
    marginTop: 12,
  },
  inputLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.textSecondary,
    marginBottom: 6,
  },
  input: {
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.2)',
    borderRadius: 8,
    padding: 12,
    color: COLORS.textPrimary,
    fontSize: 16,
  },
  helpText: {
    fontSize: 13,
    color: COLORS.textSecondary,
    fontStyle: 'italic',
    marginBottom: 12,
    lineHeight: 18,
  },
});

export default RateConfigSection;
