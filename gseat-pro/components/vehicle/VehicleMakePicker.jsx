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
import VehicleLogo from '../common/VehicleLogo';
import {supabase} from '../../utils/supabase';

/**
 * VehicleMakePicker - Intelligent vehicle make selector with logos
 *
 * Features:
 * - Displays vehicle makes with brand logos
 * - Search/filter functionality
 * - Loads from Supabase vehicle_makes table
 * - Touch-optimized for valet use
 *
 * @param {string} value - Currently selected make
 * @param {function} onChange - Callback when make changes
 * @param {object} style - Additional styles
 */
const VehicleMakePicker = ({value, onChange, style}) => {
  const [showPicker, setShowPicker] = useState(false);
  const [makes, setMakes] = useState([]);
  const [filteredMakes, setFilteredMakes] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    loadMakes();
  }, []);

  useEffect(() => {
    if (searchQuery.trim()) {
      const filtered = makes.filter(make =>
        make.make_name.toLowerCase().includes(searchQuery.toLowerCase())
      );
      setFilteredMakes(filtered);
    } else {
      setFilteredMakes(makes);
    }
  }, [searchQuery, makes]);

  const loadMakes = async () => {
    setLoading(true);
    try {
      const {data, error} = await supabase
        .from('vehicle_makes')
        .select('*')
        .eq('is_active', true)
        .order('make_name');

      if (error) throw error;

      setMakes(data || []);
      setFilteredMakes(data || []);
    } catch (error) {
      console.error('Error loading vehicle makes:', error);
      // Fallback to common makes if database fails
      const fallbackMakes = [
        'Toyota', 'Honda', 'Ford', 'Chevrolet', 'Nissan',
        'BMW', 'Mercedes-Benz', 'Audi', 'Tesla', 'Lexus',
      ].map(name => ({make_name: name, normalized_name: name.toLowerCase()}));
      setMakes(fallbackMakes);
      setFilteredMakes(fallbackMakes);
    } finally {
      setLoading(false);
    }
  };

  const handleSelectMake = (makeName) => {
    onChange(makeName);
    setShowPicker(false);
    setSearchQuery('');
  };

  return (
    <View style={[styles.container, style]}>
      <Text style={styles.label}>Vehicle Make</Text>

      {/* Selected Make Display */}
      <TouchableOpacity
        style={styles.selectedButton}
        onPress={() => setShowPicker(true)}
      >
        {value ? (
          <View style={styles.selectedContent}>
            <VehicleLogo makeName={value} size={32} />
            <Text style={styles.selectedText}>{value}</Text>
          </View>
        ) : (
          <Text style={styles.placeholderText}>Select make...</Text>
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
              <Text style={styles.modalTitle}>Select Vehicle Make</Text>
              <TouchableOpacity
                onPress={() => setShowPicker(false)}
                style={styles.closeButton}
              >
                <Ionicons name="close" size={24} color={COLORS.vegasGold} />
              </TouchableOpacity>
            </View>

            {/* Search Bar */}
            <View style={styles.searchContainer}>
              <Ionicons name="search" size={20} color={COLORS.textSecondary} />
              <TextInput
                style={styles.searchInput}
                value={searchQuery}
                onChangeText={setSearchQuery}
                placeholder="Search makes..."
                placeholderTextColor={COLORS.textSecondary}
                autoCapitalize="none"
              />
              {searchQuery.length > 0 && (
                <TouchableOpacity onPress={() => setSearchQuery('')}>
                  <Ionicons name="close-circle" size={20} color={COLORS.textSecondary} />
                </TouchableOpacity>
              )}
            </View>

            {/* Makes List */}
            {loading ? (
              <View style={styles.loadingContainer}>
                <ActivityIndicator size="large" color={COLORS.vegasGold} />
                <Text style={styles.loadingText}>Loading makes...</Text>
              </View>
            ) : (
              <ScrollView style={styles.makesList}>
                {filteredMakes.map((make) => (
                  <TouchableOpacity
                    key={make.make_name}
                    style={[
                      styles.makeItem,
                      value === make.make_name && styles.makeItemSelected,
                    ]}
                    onPress={() => handleSelectMake(make.make_name)}
                  >
                    <VehicleLogo makeName={make.make_name} size={40} />
                    <Text
                      style={[
                        styles.makeName,
                        value === make.make_name && styles.makeNameSelected,
                      ]}
                    >
                      {make.make_name}
                    </Text>
                    {value === make.make_name && (
                      <Ionicons name="checkmark-circle" size={24} color={COLORS.vegasGold} />
                    )}
                  </TouchableOpacity>
                ))}
                {filteredMakes.length === 0 && (
                  <View style={styles.emptyState}>
                    <Ionicons name="car-sport-outline" size={48} color={COLORS.textSecondary} />
                    <Text style={styles.emptyText}>No makes found</Text>
                    <Text style={styles.emptySubtext}>Try a different search term</Text>
                  </View>
                )}
              </ScrollView>
            )}
          </View>
        </View>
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
  selectedContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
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
    // Subtle gradient border effect
    backgroundColor: 'rgba(174, 163, 109, 0.05)',
  },
  modalTitle: {
    color: COLORS.vegasGold,
    fontSize: 20,
    fontWeight: 'bold',
    // Title glow
    textShadowColor: COLORS.vegasGold,
    textShadowOffset: {width: 0, height: 0},
    textShadowRadius: 8,
  },
  closeButton: {
    padding: 4,
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.cardBackground,
    borderRadius: 8,
    paddingHorizontal: 12,
    margin: 15,
    gap: 8,
    // Elevated search bar
    borderWidth: 1,
    borderColor: 'rgba(174, 163, 109, 0.3)',
    shadowColor: '#000',
    shadowOffset: {width: 0, height: 2},
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 3,
  },
  searchInput: {
    flex: 1,
    color: COLORS.textPrimary,
    fontSize: 16,
    paddingVertical: 10,
  },
  makesList: {
    flex: 1,
  },
  makeItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 15,
    gap: 12,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(174, 163, 109, 0.2)',
  },
  makeItemSelected: {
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
  makeName: {
    flex: 1,
    color: COLORS.textPrimary,
    fontSize: 16,
    fontWeight: '500',
  },
  makeNameSelected: {
    color: COLORS.vegasGold,
    fontWeight: 'bold',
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
  },
  emptySubtext: {
    color: COLORS.textSecondary,
    fontSize: 14,
    marginTop: 4,
  },
});

export default VehicleMakePicker;
