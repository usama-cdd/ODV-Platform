/**
 * Advanced Filter Component
 * Provides comprehensive filtering options with presets and custom filters
 */

import React, {useState, useEffect} from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  Modal,
  TextInput,
  Switch,
  StyleSheet,
  Alert,
} from 'react-native';
import {
  Filter,
  X,
  Plus,
  Save,
  Trash2,
  Calendar,
  ChevronDown,
  Check,
} from 'lucide-react-native';
import SearchService from '../../services/SearchService';

const AdvancedFilter = ({
  visible,
  onClose,
  onApplyFilters,
  dataType,
  filterConfig = {},
  currentFilters = {},
}) => {
  const [filters, setFilters] = useState(currentFilters);
  const [savedFilters, setSavedFilters] = useState([]);
  const [showSaveDialog, setShowSaveDialog] = useState(false);
  const [presetName, setPresetName] = useState('');

  useEffect(() => {
    if (visible) {
      loadSavedFilters();
    }
  }, [visible, dataType]);

  const loadSavedFilters = async () => {
    const saved = SearchService.getSavedFilters(dataType);
    setSavedFilters(saved);
  };

  const handleFilterChange = (field, value) => {
    setFilters(prev => ({
      ...prev,
      [field]: value,
    }));
  };

  const handleApplyFilters = () => {
    onApplyFilters?.(filters);
    onClose?.();
  };

  const handleClearFilters = () => {
    setFilters({});
  };

  const handleSavePreset = async () => {
    if (!presetName.trim()) {
      Alert.alert('Error', 'Please enter a name for the filter preset');
      return;
    }

    await SearchService.saveFilterPreset(dataType, presetName.trim(), filters);
    setPresetName('');
    setShowSaveDialog(false);
    loadSavedFilters();

    Alert.alert('Success', 'Filter preset saved successfully');
  };

  const handleLoadPreset = preset => {
    setFilters(preset.filters);
  };

  const handleDeletePreset = async preset => {
    Alert.alert(
      'Delete Preset',
      `Are you sure you want to delete "${preset.name}"?`,
      [
        {text: 'Cancel', style: 'cancel'},
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            await SearchService.deleteFilterPreset(dataType, preset.name);
            loadSavedFilters();
          },
        },
      ],
    );
  };

  const renderFilterField = (field, config) => {
    const value = filters[field];

    switch (config.type) {
      case 'text':
        return (
          <TextInput
            style={styles.textInput}
            placeholder={config.placeholder || `Enter ${config.label}`}
            placeholderTextColor="#666"
            value={value || ''}
            onChangeText={text => handleFilterChange(field, text)}
          />
        );

      case 'select':
        return (
          <View style={styles.selectContainer}>
            {config.options.map(option => (
              <TouchableOpacity
                key={option.value}
                style={[
                  styles.selectOption,
                  value === option.value && styles.selectOptionSelected,
                ]}
                onPress={() => handleFilterChange(field, option.value)}>
                <Text
                  style={[
                    styles.selectOptionText,
                    value === option.value && styles.selectOptionTextSelected,
                  ]}>
                  {option.label}
                </Text>
                {value === option.value && <Check size={16} color="#AEA36D" />}
              </TouchableOpacity>
            ))}
          </View>
        );

      case 'multiselect':
        const selectedValues = Array.isArray(value) ? value : [];
        return (
          <View style={styles.selectContainer}>
            {config.options.map(option => {
              const isSelected = selectedValues.includes(option.value);
              return (
                <TouchableOpacity
                  key={option.value}
                  style={[
                    styles.selectOption,
                    isSelected && styles.selectOptionSelected,
                  ]}
                  onPress={() => {
                    const newValues = isSelected
                      ? selectedValues.filter(v => v !== option.value)
                      : [...selectedValues, option.value];
                    handleFilterChange(field, newValues);
                  }}>
                  <Text
                    style={[
                      styles.selectOptionText,
                      isSelected && styles.selectOptionTextSelected,
                    ]}>
                    {option.label}
                  </Text>
                  {isSelected && <Check size={16} color="#AEA36D" />}
                </TouchableOpacity>
              );
            })}
          </View>
        );

      case 'boolean':
        return (
          <View style={styles.switchContainer}>
            <Switch
              value={value || false}
              onValueChange={newValue => handleFilterChange(field, newValue)}
              trackColor={{false: '#333', true: '#AEA36D'}}
              thumbColor={value ? '#FFFFFF' : '#666'}
            />
            <Text style={styles.switchLabel}>{value ? 'Yes' : 'No'}</Text>
          </View>
        );

      case 'range':
        return (
          <View style={styles.rangeContainer}>
            <TextInput
              style={[styles.textInput, styles.rangeInput]}
              placeholder="Min"
              placeholderTextColor="#666"
              value={value?.min?.toString() || ''}
              onChangeText={text =>
                handleFilterChange(field, {
                  ...value,
                  min: text ? parseFloat(text) : undefined,
                })
              }
              keyboardType="numeric"
            />
            <Text style={styles.rangeText}>to</Text>
            <TextInput
              style={[styles.textInput, styles.rangeInput]}
              placeholder="Max"
              placeholderTextColor="#666"
              value={value?.max?.toString() || ''}
              onChangeText={text =>
                handleFilterChange(field, {
                  ...value,
                  max: text ? parseFloat(text) : undefined,
                })
              }
              keyboardType="numeric"
            />
          </View>
        );

      default:
        return null;
    }
  };

  const activeFilterCount = Object.keys(filters).filter(key => {
    const value = filters[key];
    return (
      value !== null &&
      value !== undefined &&
      value !== '' &&
      !(Array.isArray(value) && value.length === 0)
    );
  }).length;

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}>
      <View style={styles.container}>
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity onPress={onClose}>
            <X size={24} color="#FFFFFF" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Advanced Filters</Text>
          <TouchableOpacity onPress={() => setShowSaveDialog(true)}>
            <Save size={24} color="#AEA36D" />
          </TouchableOpacity>
        </View>

        <ScrollView style={styles.content}>
          {/* Saved Filter Presets */}
          {savedFilters.length > 0 && (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Saved Filters</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                <View style={styles.presetContainer}>
                  {savedFilters.map((preset, index) => (
                    <View key={index} style={styles.presetItem}>
                      <TouchableOpacity
                        style={styles.presetButton}
                        onPress={() => handleLoadPreset(preset)}>
                        <Text style={styles.presetText}>{preset.name}</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={styles.presetDeleteButton}
                        onPress={() => handleDeletePreset(preset)}>
                        <Trash2 size={14} color="#F44336" />
                      </TouchableOpacity>
                    </View>
                  ))}
                </View>
              </ScrollView>
            </View>
          )}

          {/* Filter Fields */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Filters</Text>
            {Object.entries(filterConfig).map(([field, config]) => (
              <View key={field} style={styles.filterField}>
                <Text style={styles.filterLabel}>{config.label}</Text>
                {renderFilterField(field, config)}
              </View>
            ))}
          </View>
        </ScrollView>

        {/* Footer */}
        <View style={styles.footer}>
          <TouchableOpacity
            style={styles.clearButton}
            onPress={handleClearFilters}>
            <Text style={styles.clearButtonText}>Clear All</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.applyButton}
            onPress={handleApplyFilters}>
            <Text style={styles.applyButtonText}>
              Apply {activeFilterCount > 0 && `(${activeFilterCount})`}
            </Text>
          </TouchableOpacity>
        </View>

        {/* Save Preset Dialog */}
        <Modal
          visible={showSaveDialog}
          transparent
          animationType="fade"
          onRequestClose={() => setShowSaveDialog(false)}>
          <View style={styles.dialogOverlay}>
            <View style={styles.dialogContainer}>
              <Text style={styles.dialogTitle}>Save Filter Preset</Text>
              <TextInput
                style={styles.dialogInput}
                placeholder="Enter preset name"
                placeholderTextColor="#666"
                value={presetName}
                onChangeText={setPresetName}
                autoFocus
              />
              <View style={styles.dialogButtons}>
                <TouchableOpacity
                  style={styles.dialogCancelButton}
                  onPress={() => setShowSaveDialog(false)}>
                  <Text style={styles.dialogCancelText}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.dialogSaveButton}
                  onPress={handleSavePreset}>
                  <Text style={styles.dialogSaveText}>Save</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>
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
    paddingHorizontal: 16,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#333',
  },
  headerTitle: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: 'bold',
  },
  content: {
    flex: 1,
    padding: 16,
  },
  section: {
    marginBottom: 24,
  },
  sectionTitle: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 12,
  },
  presetContainer: {
    flexDirection: 'row',
  },
  presetItem: {
    marginRight: 12,
  },
  presetButton: {
    backgroundColor: '#1A1A1A',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#333',
  },
  presetText: {
    color: '#CCCCCC',
    fontSize: 14,
  },
  presetDeleteButton: {
    position: 'absolute',
    top: -6,
    right: -6,
    backgroundColor: '#2A2A2A',
    borderRadius: 10,
    width: 20,
    height: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterField: {
    marginBottom: 16,
  },
  filterLabel: {
    color: '#CCCCCC',
    fontSize: 14,
    marginBottom: 8,
  },
  textInput: {
    backgroundColor: '#1A1A1A',
    borderWidth: 1,
    borderColor: '#333',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: '#FFFFFF',
    fontSize: 16,
  },
  selectContainer: {
    gap: 8,
  },
  selectOption: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#1A1A1A',
    borderWidth: 1,
    borderColor: '#333',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  selectOptionSelected: {
    borderColor: '#AEA36D',
    backgroundColor: '#2A2A1A',
  },
  selectOptionText: {
    color: '#CCCCCC',
    fontSize: 16,
  },
  selectOptionTextSelected: {
    color: '#AEA36D',
  },
  switchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  switchLabel: {
    color: '#CCCCCC',
    fontSize: 16,
    marginLeft: 12,
  },
  rangeContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  rangeInput: {
    flex: 1,
  },
  rangeText: {
    color: '#CCCCCC',
    fontSize: 16,
  },
  footer: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingVertical: 16,
    borderTopWidth: 1,
    borderTopColor: '#333',
    gap: 12,
  },
  clearButton: {
    flex: 1,
    backgroundColor: '#333',
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  clearButtonText: {
    color: '#CCCCCC',
    fontSize: 16,
    fontWeight: '600',
  },
  applyButton: {
    flex: 2,
    backgroundColor: '#AEA36D',
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  applyButtonText: {
    color: '#000',
    fontSize: 16,
    fontWeight: '600',
  },
  dialogOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  dialogContainer: {
    backgroundColor: '#1A1A1A',
    borderRadius: 12,
    padding: 20,
    width: '80%',
    maxWidth: 300,
  },
  dialogTitle: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 16,
    textAlign: 'center',
  },
  dialogInput: {
    backgroundColor: '#2A2A2A',
    borderWidth: 1,
    borderColor: '#333',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: '#FFFFFF',
    fontSize: 16,
    marginBottom: 16,
  },
  dialogButtons: {
    flexDirection: 'row',
    gap: 12,
  },
  dialogCancelButton: {
    flex: 1,
    backgroundColor: '#333',
    paddingVertical: 10,
    borderRadius: 8,
    alignItems: 'center',
  },
  dialogCancelText: {
    color: '#CCCCCC',
    fontSize: 16,
  },
  dialogSaveButton: {
    flex: 1,
    backgroundColor: '#AEA36D',
    paddingVertical: 10,
    borderRadius: 8,
    alignItems: 'center',
  },
  dialogSaveText: {
    color: '#000',
    fontSize: 16,
    fontWeight: '600',
  },
});

export default AdvancedFilter;
