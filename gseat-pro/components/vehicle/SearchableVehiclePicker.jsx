import React, {useState, useEffect} from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  TextInput,
  ScrollView,
  ActivityIndicator,
  Image,
} from 'react-native';
import {Ionicons} from '../../utils/VectorIcons';
import {COLORS} from '../../constants/colors';

/**
 * SearchableVehiclePicker - Beautiful vehicle make/model picker with logos
 *
 * Features:
 * - Real-time search/filter
 * - Clearbit logo display (high-quality PNGs)
 * - Smooth animations
 * - Luxury brands highlighted
 */
const SearchableVehiclePicker = ({
  visible,
  onClose,
  onSelect,
  items, // Array of {id, name, logo_url, is_luxury}
  selectedValue,
  title = 'Select Vehicle Make',
  placeholder = 'Search...',
  allowManualEntry = false, // Enable manual text entry for models
  emptyMessage = 'No results found',
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [filteredItems, setFilteredItems] = useState(items);

  useEffect(() => {
    if (!searchQuery.trim()) {
      setFilteredItems(items || []);
    } else {
      const query = searchQuery.toLowerCase();
      const filtered = (items || []).filter(item =>
        item.name.toLowerCase().includes(query)
      );
      setFilteredItems(filtered);
    }
  }, [searchQuery, items]);

  const handleSelect = (item) => {
    onSelect(item);
    setSearchQuery('');
    onClose();
  };

  const handleManualEntry = () => {
    if (allowManualEntry && searchQuery.trim()) {
      // Allow user to manually enter value not in list
      onSelect({ name: searchQuery.trim(), id: null });
      setSearchQuery('');
      onClose();
    }
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent={true}
      onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={styles.container}>
          {/* Header */}
          <View style={styles.header}>
            <Text style={styles.title}>{title}</Text>
            <TouchableOpacity onPress={onClose} style={styles.closeButton}>
              <Ionicons name="close" size={28} color="#fff" />
            </TouchableOpacity>
          </View>

          {/* Search Bar */}
          <View style={styles.searchContainer}>
            <Ionicons name="search" size={20} color="#888" />
            <TextInput
              style={styles.searchInput}
              placeholder={placeholder}
              placeholderTextColor="#888"
              value={searchQuery}
              onChangeText={setSearchQuery}
              autoFocus
              autoCapitalize="none"
              autoCorrect={false}
            />
            {searchQuery.length > 0 && (
              <TouchableOpacity onPress={() => setSearchQuery('')}>
                <Ionicons name="close-circle" size={20} color="#888" />
              </TouchableOpacity>
            )}
          </View>

          {/* Results Count */}
          <Text style={styles.resultCount}>
            {filteredItems.length} {filteredItems.length === 1 ? 'result' : 'results'}
          </Text>

          {/* Items List */}
          <ScrollView
            style={styles.scrollView}
            contentContainerStyle={styles.scrollContent}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={true}>
            {filteredItems.length === 0 ? (
              <View style={styles.emptyState}>
                <Ionicons name="car-outline" size={48} color="#666" />
                <Text style={styles.emptyText}>{emptyMessage}</Text>
                {allowManualEntry && searchQuery.trim() ? (
                  <TouchableOpacity
                    style={styles.manualEntryButton}
                    onPress={handleManualEntry}
                  >
                    <Ionicons name="add-circle" size={20} color="#fff" />
                    <Text style={styles.manualEntryText}>
                      Use "{searchQuery.trim()}"
                    </Text>
                  </TouchableOpacity>
                ) : (
                  <Text style={styles.emptySubtext}>Try a different search term</Text>
                )}
              </View>
            ) : (
              filteredItems.map((item, index) => (
                  <TouchableOpacity
                    key={item.id || index}
                    style={[
                      styles.item,
                      selectedValue === item.name && styles.itemSelected,
                      item.is_luxury && styles.luxuryItem,
                    ]}
                    onPress={() => handleSelect(item)}>

                    {/* Logo Background Watermark */}
                    {item.logo_url && (
                      <Image
                        source={{uri: item.logo_url}}
                        style={styles.logoBackground}
                        resizeMode="contain"
                      />
                    )}

                    {/* Logo - Prominent Circle */}
                    {item.logo_url ? (
                      <View style={[
                        styles.logoContainer,
                        selectedValue === item.name && styles.logoContainerSelected
                      ]}>
                        <Image
                          source={{uri: item.logo_url}}
                          style={styles.logoImage}
                          resizeMode="contain"
                        />
                      </View>
                    ) : (
                      <View style={[styles.logoContainer, styles.logoPlaceholder]}>
                        <Ionicons name="car" size={28} color="#666" />
                      </View>
                    )}

                    {/* Name - Hidden, logo speaks for itself */}
                    {/* Logo-only design for cleaner, more visual selection */}

                    {/* Luxury Badge - Small indicator only */}
                    {item.is_luxury && (
                      <View style={styles.luxuryBadgeSmall}>
                        <Ionicons name="star" size={10} color={COLORS.vegasGold} />
                      </View>
                    )}

                    {/* Selected Checkmark */}
                    {selectedValue === item.name && (
                      <Ionicons name="checkmark-circle" size={24} color={COLORS.vegasGold} />
                    )}
                  </TouchableOpacity>
              ))
            )}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.8)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  container: {
    backgroundColor: '#1A1A1A',
    borderRadius: 20,
    width: '100%',
    maxWidth: 500,
    height: '80%',
    maxHeight: 600,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#333',
  },
  title: {
    fontSize: 20,
    fontWeight: 'bold',
    color: COLORS.vegasGold,
  },
  closeButton: {
    padding: 4,
  },

  // Search
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#2A2A2A',
    marginHorizontal: 16,
    marginTop: 16,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 12,
    gap: 12,
  },
  searchInput: {
    flex: 1,
    color: '#fff',
    fontSize: 16,
  },
  resultCount: {
    color: '#888',
    fontSize: 12,
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 8,
  },

  // List
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 20,
    minHeight: 400, // Force minimum height to ensure items are visible
  },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center', // Center logo since no text
    paddingVertical: 16,
    paddingHorizontal: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#2A2A2A',
    gap: 12,
    minHeight: 70, // Larger for prominent logos
    backgroundColor: '#1A1A1A',
    position: 'relative', // For absolute positioned background
    overflow: 'hidden', // Clip background watermark
  },
  itemSelected: {
    backgroundColor: 'rgba(174, 163, 109, 0.15)',
    borderLeftWidth: 4,
    borderLeftColor: COLORS.vegasGold,
  },
  luxuryItem: {
    borderBottomColor: 'rgba(174, 163, 109, 0.3)',
  },
  // Background watermark logo
  logoBackground: {
    position: 'absolute',
    right: -20,
    top: '50%',
    marginTop: -50,
    width: 140,
    height: 140,
    opacity: 0.08, // Very subtle watermark
    tintColor: '#FFFFFF', // White tint for dark background
  },
  // Prominent logo circle
  logoContainer: {
    width: 64, // Larger
    height: 64,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#FFFFFF', // Bright white background
    borderRadius: 32,
    padding: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 5,
    zIndex: 1, // Above watermark
  },
  logoContainerSelected: {
    backgroundColor: '#FFFFFF',
    borderWidth: 3,
    borderColor: COLORS.vegasGold,
    shadowColor: COLORS.vegasGold,
    shadowOpacity: 0.5,
    shadowRadius: 8,
    elevation: 8,
  },
  logoImage: {
    width: 48, // Larger logo
    height: 48,
    alignSelf: 'center',
  },
  logoPlaceholder: {
    backgroundColor: '#2A2A2A',
    borderRadius: 32,
  },
  itemText: {
    flex: 1,
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '500',
  },
  itemTextSelected: {
    fontWeight: 'bold',
    color: COLORS.vegasGold,
  },
  luxuryText: {
    fontWeight: '600',
  },
  luxuryBadge: {
    backgroundColor: 'rgba(174, 163, 109, 0.2)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: COLORS.vegasGold,
  },
  luxuryBadgeSmall: {
    position: 'absolute',
    top: 8,
    right: 8,
    backgroundColor: 'rgba(174, 163, 109, 0.3)',
    paddingHorizontal: 6,
    paddingVertical: 3,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.vegasGold,
  },

  // Empty State
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
    gap: 8,
  },
  emptyText: {
    color: '#fff',
    fontSize: 18,
    fontWeight: 'bold',
    marginTop: 16,
  },
  emptySubtext: {
    color: '#888',
    fontSize: 14,
  },
  manualEntryButton: {
    backgroundColor: COLORS.vegasGold,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 8,
    marginTop: 16,
  },
  manualEntryText: {
    color: '#000',
    fontSize: 16,
    fontWeight: '600',
  },
});

export default SearchableVehiclePicker;
