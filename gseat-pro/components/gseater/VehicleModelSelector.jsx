/**
 * VehicleModelSelector - Manual vehicle model selection with body type icons
 * Shows body type icons (sedan, SUV, coupe, etc.) and popular models for selected make
 */
import React, {useState, useEffect} from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  ActivityIndicator,
} from 'react-native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import VehicleModelsService from '../../services/VehicleModelsService';

const COLORS = {
  vegasGold: '#aea36d',
  dark: '#0a0a0a',
  cardBg: '#1a1a1a',
  border: '#2a2a2a',
  text: '#ffffff',
  textSecondary: '#888888',
};

// Body type icons mapping
const BODY_TYPE_ICONS = {
  sedan: 'car',
  suv: 'car-sport',
  coupe: 'flash',
  pickup: 'construct',
  minivan: 'bus',
  truck: 'cube',
  wagon: 'car-outline',
};

const VehicleModelSelector = ({make, onSelect, initialBodyType = null}) => {
  const [selectedBodyType, setSelectedBodyType] = useState(initialBodyType);
  const [bodyTypes, setBodyTypes] = useState([]);
  const [models, setModels] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadingModels, setLoadingModels] = useState(false);

  // Fetch body types on mount
  useEffect(() => {
    loadBodyTypes();
  }, []);

  // Fetch models when body type changes
  useEffect(() => {
    if (selectedBodyType && make) {
      loadModels();
    }
  }, [selectedBodyType, make]);

  const loadBodyTypes = async () => {
    setLoading(true);
    const types = await VehicleModelsService.getBodyStyles();
    setBodyTypes(types);
    setLoading(false);

    // Auto-select most common body type if none selected
    if (!selectedBodyType && types.length > 0) {
      setSelectedBodyType(types[0].style);
    }
  };

  const loadModels = async () => {
    if (!make || !selectedBodyType) return;

    setLoadingModels(true);
    const modelsList = await VehicleModelsService.getModelsForMake(
      make,
      selectedBodyType
    );
    setModels(modelsList);
    setLoadingModels(false);
  };

  const handleBodyTypeSelect = (bodyType) => {
    setSelectedBodyType(bodyType);
  };

  const handleModelSelect = (model) => {
    if (onSelect) {
      onSelect({
        make,
        model: model.model,
        bodyType: selectedBodyType,
      });
    }
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={COLORS.vegasGold} />
        <Text style={styles.loadingText}>Loading vehicle types...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Body Type Icons */}
      <Text style={styles.sectionTitle}>Select Vehicle Type</Text>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.bodyTypeScroll}
        contentContainerStyle={styles.bodyTypeContainer}>
        {bodyTypes.map((type) => {
          const isSelected = selectedBodyType === type.style;
          return (
            <TouchableOpacity
              key={type.style}
              style={[
                styles.bodyTypeButton,
                isSelected && styles.bodyTypeButtonSelected,
              ]}
              onPress={() => handleBodyTypeSelect(type.style)}>
              <View
                style={[
                  styles.iconCircle,
                  isSelected && styles.iconCircleSelected,
                ]}>
                <Ionicons
                  name={BODY_TYPE_ICONS[type.style] || 'car'}
                  size={28}
                  color={isSelected ? COLORS.dark : COLORS.vegasGold}
                />
              </View>
              <Text
                style={[
                  styles.bodyTypeLabel,
                  isSelected && styles.bodyTypeLabelSelected,
                ]}>
                {type.style.toUpperCase()}
              </Text>
              <Text style={styles.bodyTypeCount}>{type.count} models</Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      {/* Popular Models List */}
      {selectedBodyType && (
        <View style={styles.modelsSection}>
          <Text style={styles.sectionTitle}>
            Popular {make} {selectedBodyType.toUpperCase()}s
          </Text>

          {loadingModels ? (
            <ActivityIndicator
              size="small"
              color={COLORS.vegasGold}
              style={styles.modelsLoader}
            />
          ) : models.length === 0 ? (
            <Text style={styles.noModelsText}>
              No {selectedBodyType}s found for {make}
            </Text>
          ) : (
            <ScrollView style={styles.modelsList}>
              {models.map((model, index) => (
                <TouchableOpacity
                  key={`${model.model}-${index}`}
                  style={styles.modelButton}
                  onPress={() => handleModelSelect(model)}>
                  <View style={styles.modelInfo}>
                    <Text style={styles.modelName}>{model.model}</Text>
                    {model.rarity && (
                      <View
                        style={[
                          styles.rarityBadge,
                          styles[`rarity_${model.rarity}`],
                        ]}>
                        <Text style={styles.rarityText}>
                          {model.rarity.toUpperCase()}
                        </Text>
                      </View>
                    )}
                  </View>
                  <Ionicons
                    name="chevron-forward"
                    size={20}
                    color={COLORS.vegasGold}
                  />
                </TouchableOpacity>
              ))}
            </ScrollView>
          )}
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.dark,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: COLORS.dark,
    padding: 40,
  },
  loadingText: {
    color: COLORS.textSecondary,
    marginTop: 12,
    fontSize: 14,
  },
  sectionTitle: {
    color: COLORS.vegasGold,
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 16,
    paddingHorizontal: 16,
  },
  bodyTypeScroll: {
    maxHeight: 140,
  },
  bodyTypeContainer: {
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  bodyTypeButton: {
    alignItems: 'center',
    marginRight: 20,
    width: 90,
  },
  bodyTypeButtonSelected: {},
  iconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: COLORS.cardBg,
    borderWidth: 2,
    borderColor: COLORS.border,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8,
  },
  iconCircleSelected: {
    backgroundColor: COLORS.vegasGold,
    borderColor: COLORS.vegasGold,
  },
  bodyTypeLabel: {
    color: COLORS.text,
    fontSize: 12,
    fontWeight: '600',
    marginBottom: 4,
    textAlign: 'center',
  },
  bodyTypeLabelSelected: {
    color: COLORS.vegasGold,
  },
  bodyTypeCount: {
    color: COLORS.textSecondary,
    fontSize: 10,
  },
  modelsSection: {
    flex: 1,
    marginTop: 24,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  modelsLoader: {
    marginTop: 20,
  },
  noModelsText: {
    color: COLORS.textSecondary,
    textAlign: 'center',
    marginTop: 20,
    fontSize: 14,
  },
  modelsList: {
    flex: 1,
    paddingHorizontal: 16,
  },
  modelButton: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: COLORS.cardBg,
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  modelInfo: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
  },
  modelName: {
    color: COLORS.text,
    fontSize: 16,
    fontWeight: '500',
    flex: 1,
  },
  rarityBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    marginLeft: 12,
  },
  rarityText: {
    fontSize: 10,
    fontWeight: '700',
    color: COLORS.dark,
  },
  rarity_common: {
    backgroundColor: '#888888',
  },
  rarity_uncommon: {
    backgroundColor: '#4a9eff',
  },
  rarity_rare: {
    backgroundColor: '#9d4dff',
  },
  rarity_epic: {
    backgroundColor: '#ff6b00',
  },
  rarity_legendary: {
    backgroundColor: '#ffd700',
  },
});

export default VehicleModelSelector;
