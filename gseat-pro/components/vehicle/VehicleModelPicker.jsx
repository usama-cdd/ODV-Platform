import React, {useState, useEffect} from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Modal,
  ScrollView,
  TextInput,
  ActivityIndicator,
} from 'react-native';
import {COLORS} from '../../constants/colors';
import {Ionicons} from '../../utils/VectorIcons';
import {supabase} from '../../utils/supabase';

/**
 * VehicleModelPicker - Dynamic model selector filtered by make
 *
 * Features:
 * - Loads models from Supabase based on selected make
 * - Search/filter functionality
 * - Custom model input option
 * - Rarity indicators (common, rare, epic, legendary)
 *
 * @param {string} make - Selected vehicle make (required)
 * @param {string} value - Currently selected model
 * @param {function} onChange - Callback when model changes
 * @param {object} style - Additional styles
 */
const VehicleModelPicker = ({make, value, onChange, style}) => {
  const [showPicker, setShowPicker] = useState(false);
  const [models, setModels] = useState([]);
  const [filteredModels, setFilteredModels] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [showCustomInput, setShowCustomInput] = useState(false);
  const [customModel, setCustomModel] = useState('');

  useEffect(() => {
    if (make && showPicker) {
      loadModels();
    }
  }, [make, showPicker]);

  useEffect(() => {
    if (searchQuery.trim()) {
      const filtered = models.filter(model =>
        model.model_name.toLowerCase().includes(searchQuery.toLowerCase())
      );
      setFilteredModels(filtered);
    } else {
      setFilteredModels(models);
    }
  }, [searchQuery, models]);

  const loadModels = async () => {
    if (!make) return;

    setLoading(true);
    try {
      const {data, error} = await supabase
        .from('vehicle_models')
        .select('*')
        .eq('make_name', make)
        .order('model_name');

      if (error) throw error;

      setModels(data || []);
      setFilteredModels(data || []);
    } catch (error) {
      console.error('Error loading vehicle models:', error);
      setModels([]);
      setFilteredModels([]);
    } finally {
      setLoading(false);
    }
  };

  const handleSelectModel = (modelName) => {
    onChange(modelName);
    setShowPicker(false);
    setSearchQuery('');
  };

  const handleCustomModelSubmit = () => {
    if (customModel.trim()) {
      onChange(customModel.trim());
      setCustomModel('');
      setShowCustomInput(false);
      setShowPicker(false);
    }
  };

  const getRarityColor = (tier) => {
    switch (tier) {
      case 'legendary':
        return '#FFD700'; // Gold
      case 'epic':
        return '#9C27B0'; // Purple
      case 'rare':
        return '#2196F3'; // Blue
      case 'uncommon':
        return '#4CAF50'; // Green
      default:
        return COLORS.textSecondary; // Gray for common
    }
  };

  return (
    <View style={[styles.container, style]}>
      <Text style={styles.label}>Vehicle Model</Text>

      {/* Selected Model Display */}
      <TouchableOpacity
        style={[styles.selectedButton]}
        onPress={() => setShowPicker(true)}
      >
        {value ? (
          <Text style={styles.selectedText}>{value}</Text>
        ) : (
          <Text style={styles.placeholderText}>
            {make ? 'Select model...' : 'Enter model manually or select make'}
          </Text>
        )}
        <Ionicons name="chevron-down" size={20} color={COLORS.vegasGold} />
      </TouchableOpacity>

      {/* Picker Modal */}
      <Modal
        visible={showPicker}
        transparent={true}
        animationType="slide"
        onRequestClose={() => setShowPicker(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            {/* Header */}
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Select Model</Text>
              <TouchableOpacity
                onPress={() => setShowPicker(false)}
                style={styles.closeButton}
              >
                <Ionicons name="close" size={24} color={COLORS.vegasGold} />
              </TouchableOpacity>
            </View>

            {make && (
              <Text style={styles.makeLabel}>{make}</Text>
            )}

            {!make && (
              <View style={styles.noMakeWarning}>
                <Ionicons name="information-circle" size={20} color={COLORS.vegasGold} />
                <Text style={styles.noMakeWarningText}>No make selected - enter model manually or select a make first</Text>
              </View>
            )}

            {/* Search Bar - only show if make is selected */}
            {make && (
              <View style={styles.searchContainer}>
                <Ionicons name="search" size={20} color={COLORS.textSecondary} />
                <TextInput
                  style={styles.searchInput}
                  value={searchQuery}
                  onChangeText={setSearchQuery}
                  placeholder="Search models..."
                  placeholderTextColor={COLORS.textSecondary}
                  autoCapitalize="none"
                />
                {searchQuery.length > 0 && (
                  <TouchableOpacity onPress={() => setSearchQuery('')}>
                    <Ionicons name="close-circle" size={20} color={COLORS.textSecondary} />
                  </TouchableOpacity>
                )}
              </View>
            )}

            {/* Models List */}
            {loading ? (
              <View style={styles.loadingContainer}>
                <ActivityIndicator size="large" color={COLORS.vegasGold} />
                <Text style={styles.loadingText}>Loading models...</Text>
              </View>
            ) : (
              <ScrollView style={styles.modelsList}>
                {/* Custom Model Input Option - Always Available */}
                <TouchableOpacity
                  style={[styles.customModelButton, !make && styles.customModelButtonProminent]}
                  onPress={() => setShowCustomInput(true)}
                >
                  <Ionicons name="add-circle" size={24} color={COLORS.vegasGold} />
                  <Text style={[styles.customModelText, !make && styles.customModelTextProminent]}>
                    {!make ? 'Enter Model Manually' : 'Enter Custom Model'}
                  </Text>
                </TouchableOpacity>

                {filteredModels.map((model) => (
                  <TouchableOpacity
                    key={model.id}
                    style={[
                      styles.modelItem,
                      value === model.model_name && styles.modelItemSelected,
                    ]}
                    onPress={() => handleSelectModel(model.model_name)}
                  >
                    <View style={styles.modelInfo}>
                      <Text
                        style={[
                          styles.modelName,
                          value === model.model_name && styles.modelNameSelected,
                        ]}
                      >
                        {model.model_name}
                      </Text>
                      {model.rarity_tier && model.rarity_tier !== 'common' && (
                        <View style={styles.rarityBadge}>
                          <Text
                            style={[
                              styles.rarityText,
                              {color: getRarityColor(model.rarity_tier)},
                            ]}
                          >
                            {model.emoji || '⭐'} {model.rarity_tier}
                          </Text>
                        </View>
                      )}
                    </View>
                    {value === model.model_name && (
                      <Ionicons name="checkmark-circle" size={24} color={COLORS.vegasGold} />
                    )}
                  </TouchableOpacity>
                ))}

                {filteredModels.length === 0 && !loading && (
                  <View style={styles.emptyState}>
                    <Ionicons name="car-outline" size={48} color={COLORS.textSecondary} />
                    <Text style={styles.emptyText}>No models found for {make}</Text>
                    <Text style={styles.emptySubtext}>Use custom input to add your own</Text>
                  </View>
                )}
              </ScrollView>
            )}
          </View>
        </View>
      </Modal>

      {/* Custom Model Input Modal */}
      <Modal
        visible={showCustomInput}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setShowCustomInput(false)}
      >
        <TouchableOpacity
          style={styles.customModalOverlay}
          activeOpacity={1}
          onPress={() => setShowCustomInput(false)}
        >
          <View style={styles.customModalContent}>
            <Text style={styles.customModalTitle}>Enter Model Name</Text>
            <TextInput
              style={styles.customInput}
              value={customModel}
              onChangeText={setCustomModel}
              placeholder="e.g., Camry, Accord, Model S"
              placeholderTextColor={COLORS.textSecondary}
              autoFocus
              autoCapitalize="words"
            />
            <View style={styles.customModalButtons}>
              <TouchableOpacity
                style={[styles.customModalButton, styles.customModalButtonCancel]}
                onPress={() => {
                  setShowCustomInput(false);
                  setCustomModel('');
                }}
              >
                <Text style={styles.customModalButtonTextCancel}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.customModalButton, styles.customModalButtonSubmit]}
                onPress={handleCustomModelSubmit}
              >
                <Text style={styles.customModalButtonText}>Select</Text>
              </TouchableOpacity>
            </View>
          </View>
        </TouchableOpacity>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginVertical: 10,
  },
  label: {
    color: COLORS.textSecondary,
    marginBottom: 8,
    fontSize: 14,
    fontWeight: '500',
  },
  selectedButton: {
    backgroundColor: COLORS.cardBackground,
    borderRadius: 8,
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1.5,
    borderColor: COLORS.vegasGold,
    // Elevated with glow
    shadowColor: COLORS.vegasGold,
    shadowOffset: {width: 0, height: 2},
    shadowOpacity: 0.3,
    shadowRadius: 6,
    elevation: 4,
  },
  selectedButtonDisabled: {
    opacity: 0.5,
    borderColor: COLORS.textSecondary,
  },
  selectedText: {
    color: COLORS.textPrimary,
    fontSize: 16,
    fontWeight: '500',
  },
  placeholderText: {
    color: COLORS.textSecondary,
    fontSize: 16,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.85)', // Darker for glassmorphism
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: 'rgba(26, 26, 26, 0.98)', // Glassmorphism
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: '80%',
    borderTopWidth: 2,
    borderLeftWidth: 2,
    borderRightWidth: 2,
    borderColor: COLORS.vegasGold,
    // Multi-layer shadow with glow
    shadowColor: COLORS.vegasGold,
    shadowOffset: {width: 0, height: -8},
    shadowOpacity: 0.4,
    shadowRadius: 16,
    elevation: 20,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.vegasGold,
  },
  modalTitle: {
    color: COLORS.vegasGold,
    fontSize: 20,
    fontWeight: 'bold',
  },
  closeButton: {
    padding: 4,
  },
  makeLabel: {
    color: COLORS.textSecondary,
    fontSize: 14,
    paddingHorizontal: 20,
    paddingTop: 10,
    fontStyle: 'italic',
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.cardBackground,
    borderRadius: 8,
    paddingHorizontal: 12,
    margin: 15,
    gap: 8,
  },
  searchInput: {
    flex: 1,
    color: COLORS.textPrimary,
    fontSize: 16,
    paddingVertical: 10,
  },
  modelsList: {
    flex: 1,
  },
  customModelButton: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 15,
    gap: 12,
    backgroundColor: 'rgba(174, 163, 109, 0.15)',
    borderBottomWidth: 2,
    borderBottomColor: COLORS.vegasGold,
    // Premium glow effect
    shadowColor: COLORS.vegasGold,
    shadowOffset: {width: 0, height: 2},
    shadowOpacity: 0.3,
    shadowRadius: 6,
    elevation: 4,
  },
  customModelText: {
    color: COLORS.vegasGold,
    fontSize: 16,
    fontWeight: 'bold',
    // Text glow
    textShadowColor: COLORS.vegasGold,
    textShadowOffset: {width: 0, height: 0},
    textShadowRadius: 4,
  },
  modelItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 15,
    gap: 12,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(174, 163, 109, 0.2)',
  },
  modelItemSelected: {
    backgroundColor: 'rgba(174, 163, 109, 0.2)',
    borderLeftWidth: 3,
    borderLeftColor: COLORS.vegasGold,
    // Glow effect on selected
    shadowColor: COLORS.vegasGold,
    shadowOffset: {width: 0, height: 0},
    shadowOpacity: 0.3,
    shadowRadius: 6,
    elevation: 4,
  },
  modelInfo: {
    flex: 1,
  },
  modelName: {
    color: COLORS.textPrimary,
    fontSize: 16,
    fontWeight: '500',
  },
  modelNameSelected: {
    color: COLORS.vegasGold,
    fontWeight: 'bold',
  },
  rarityBadge: {
    marginTop: 4,
  },
  rarityText: {
    fontSize: 12,
    fontWeight: '600',
    textTransform: 'uppercase',
  },
  loadingContainer: {
    padding: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingText: {
    color: COLORS.textSecondary,
    marginTop: 12,
    fontSize: 14,
  },
  emptyState: {
    padding: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyText: {
    color: COLORS.textPrimary,
    fontSize: 16,
    fontWeight: '500',
    marginTop: 12,
    textAlign: 'center',
  },
  emptySubtext: {
    color: COLORS.textSecondary,
    fontSize: 14,
    marginTop: 4,
    textAlign: 'center',
  },
  customModalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.85)', // Darker for glassmorphism
    justifyContent: 'center',
    alignItems: 'center',
  },
  customModalContent: {
    backgroundColor: 'rgba(42, 42, 42, 0.98)', // Glassmorphism
    borderRadius: 12,
    padding: 20,
    width: '85%',
    maxWidth: 400,
    borderWidth: 2,
    borderColor: COLORS.vegasGold,
    // Premium shadow with glow
    shadowColor: COLORS.vegasGold,
    shadowOffset: {width: 0, height: 8},
    shadowOpacity: 0.5,
    shadowRadius: 16,
    elevation: 15,
  },
  customModalTitle: {
    color: COLORS.vegasGold,
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 15,
    textAlign: 'center',
  },
  customInput: {
    backgroundColor: COLORS.darkBg,
    borderRadius: 8,
    padding: 12,
    color: COLORS.textPrimary,
    fontSize: 16,
    borderWidth: 1,
    borderColor: COLORS.vegasGold,
    marginBottom: 15,
  },
  customModalButtons: {
    flexDirection: 'row',
    gap: 10,
  },
  customModalButton: {
    flex: 1,
    padding: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  customModalButtonCancel: {
    backgroundColor: 'transparent',
    borderWidth: 1,
    borderColor: COLORS.textSecondary,
  },
  customModalButtonSubmit: {
    backgroundColor: COLORS.vegasGold,
  },
  customModalButtonText: {
    color: COLORS.darkBg,
    fontWeight: 'bold',
    fontSize: 16,
  },
  customModalButtonTextCancel: {
    color: COLORS.textSecondary,
    fontWeight: 'bold',
    fontSize: 16,
  },
  noMakeWarning: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(174, 163, 109, 0.15)',
    padding: 15,
    margin: 15,
    borderRadius: 8,
    borderLeftWidth: 3,
    borderLeftColor: COLORS.vegasGold,
    gap: 10,
  },
  noMakeWarningText: {
    flex: 1,
    color: COLORS.vegasGold,
    fontSize: 14,
    fontWeight: '500',
  },
  customModelButtonProminent: {
    borderTopLeftRadius: 0,
    borderTopRightRadius: 0,
    backgroundColor: 'rgba(174, 163, 109, 0.25)',
  },
  customModelTextProminent: {
    fontSize: 18,
    fontWeight: 'bold',
  },
});

export default VehicleModelPicker;
