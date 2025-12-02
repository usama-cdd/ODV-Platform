import React, {useState, useEffect} from 'react';
import {
  View,
  TextInput,
  StyleSheet,
  Modal,
  ScrollView,
  TouchableOpacity,
  Text,
  ActivityIndicator,
} from 'react-native';
import {COLORS} from '../../constants/colors';
import {Ionicons} from '../../utils/VectorIcons';
import {supabase} from '../../utils/supabase';
import SearchResultCard from './SearchResultCard';

/**
 * UniversalSearchBar - The One Search Bar™
 *
 * Searches ALL ticket statuses simultaneously:
 * - Intake (just checked in)
 * - Parked (waiting in lot)
 * - Requested (customer wants car)
 * - Ready (at stand)
 * - Delivered (already returned)
 *
 * Accepts:
 * - License plate (ABC, ABC123)
 * - Phone last 4 (*5678)
 * - Hook number (#42, 42)
 * - Ticket number
 * - Vehicle (Tesla, Model S, Blue)
 * - Customer name
 */
const UniversalSearchBar = ({serviceId, locationId, onResultSelect}) => {
  const [query, setQuery] = useState('');
  const [showResults, setShowResults] = useState(false);
  const [results, setResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [searchHistory, setSearchHistory] = useState([]);

  useEffect(() => {
    if (query.length >= 2) {
      const debounce = setTimeout(() => {
        performSearch(query);
      }, 300); // Debounce for 300ms

      return () => clearTimeout(debounce);
    } else {
      setResults([]);
      setShowResults(false);
    }
  }, [query]);

  const detectSearchType = (q) => {
    const clean = q.trim();

    if (clean.startsWith('*')) return 'PHONE_LAST_4';
    if (clean.startsWith('#')) return 'HOOK_NUMBER';
    if (/^\d+$/.test(clean)) return 'TICKET_OR_HOOK';
    if (/^[A-Z0-9]{2,8}$/i.test(clean)) return 'LICENSE_PLATE';

    return 'GENERAL'; // Make/model/color/name
  };

  const performSearch = async (searchQuery) => {
    setSearching(true);

    try {
      const searchType = detectSearchType(searchQuery);
      const cleanQuery = searchQuery.replace(/[^a-zA-Z0-9]/g, '').toLowerCase();

      let supabaseQuery = supabase
        .from('tickets')
        .select('*');

      // Filter by current service/location if provided
      if (serviceId) {
        supabaseQuery = supabaseQuery.eq('service_id', serviceId);
      } else if (locationId) {
        supabaseQuery = supabaseQuery.eq('location_id', locationId);
      }

      // Build search conditions based on type
      let searchConditions = [];

      switch (searchType) {
        case 'PHONE_LAST_4':
          const last4 = cleanQuery.slice(-4);
          searchConditions.push(`customer_phone.ilike.%${last4}`);
          break;

        case 'HOOK_NUMBER':
          const hookNum = cleanQuery;
          searchConditions.push(`hook_number.eq.${hookNum}`);
          searchConditions.push(`ticket_number.eq.${hookNum}`);
          break;

        case 'TICKET_OR_HOOK':
          searchConditions.push(`ticket_number.eq.${cleanQuery}`);
          searchConditions.push(`hook_number.eq.${cleanQuery}`);
          break;

        case 'LICENSE_PLATE':
          searchConditions.push(`license_plate.ilike.%${cleanQuery}%`);
          break;

        case 'GENERAL':
          // Search across multiple fields
          searchConditions.push(`vehicle.ilike.%${searchQuery}%`);
          searchConditions.push(`customer_name.ilike.%${searchQuery}%`);
          searchConditions.push(`license_plate.ilike.%${cleanQuery}%`);
          break;
      }

      // Execute search with OR conditions
      if (searchConditions.length > 0) {
        supabaseQuery = supabaseQuery.or(searchConditions.join(','));
      }

      const {data, error} = await supabaseQuery
        .order('created_at', {ascending: false})
        .limit(20);

      if (error) throw error;

      setResults(data || []);
      setShowResults(true);

      // Add to search history
      if (data && data.length > 0) {
        addToSearchHistory(searchQuery, searchType);
      }
    } catch (error) {
      console.error('Search error:', error);
      setResults([]);
    } finally {
      setSearching(false);
    }
  };

  const addToSearchHistory = (query, type) => {
    const newHistory = [
      {query, type, timestamp: Date.now()},
      ...searchHistory.filter(h => h.query !== query).slice(0, 4)
    ];
    setSearchHistory(newHistory);
  };

  const handleResultSelect = (ticket) => {
    setShowResults(false);
    setQuery('');
    if (onResultSelect) {
      onResultSelect(ticket);
    }
  };

  const handleClearSearch = () => {
    setQuery('');
    setResults([]);
    setShowResults(false);
  };

  const getPlaceholderText = () => {
    return 'Search: plate, *5678, #42, vehicle...';
  };

  return (
    <View style={styles.container}>
      {/* Search Input */}
      <View style={styles.searchInputContainer}>
        <Ionicons name="search" size={20} color={COLORS.vegasGold} />
        <TextInput
          style={styles.searchInput}
          value={query}
          onChangeText={setQuery}
          placeholder={getPlaceholderText()}
          placeholderTextColor={COLORS.textSecondary}
          autoCapitalize="characters"
          autoCorrect={false}
        />
        {searching && (
          <ActivityIndicator size="small" color={COLORS.vegasGold} />
        )}
        {query.length > 0 && !searching && (
          <TouchableOpacity onPress={handleClearSearch}>
            <Ionicons name="close-circle" size={20} color={COLORS.textSecondary} />
          </TouchableOpacity>
        )}
      </View>

      {/* Search Results Modal */}
      <Modal
        visible={showResults}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setShowResults(false)}
      >
        <TouchableOpacity
          style={styles.modalOverlay}
          activeOpacity={1}
          onPress={() => setShowResults(false)}
        >
          <View style={styles.modalContent}>
            {/* Header */}
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                Search Results {results.length > 0 && `(${results.length})`}
              </Text>
              <TouchableOpacity onPress={() => setShowResults(false)}>
                <Ionicons name="close" size={24} color={COLORS.vegasGold} />
              </TouchableOpacity>
            </View>

            {/* Results List */}
            <ScrollView style={styles.resultsList}>
              {results.length === 0 ? (
                <View style={styles.emptyState}>
                  <Ionicons name="search-outline" size={48} color={COLORS.textSecondary} />
                  <Text style={styles.emptyText}>No tickets found</Text>
                  <Text style={styles.emptySubtext}>
                    Try searching by plate, phone, or hook number
                  </Text>
                </View>
              ) : (
                results.map((ticket) => (
                  <SearchResultCard
                    key={ticket.id}
                    ticket={ticket}
                    onPress={() => handleResultSelect(ticket)}
                  />
                ))
              )}
            </ScrollView>

            {/* Search History */}
            {searchHistory.length > 0 && results.length === 0 && (
              <View style={styles.historySection}>
                <Text style={styles.historyTitle}>Recent Searches</Text>
                {searchHistory.map((item, index) => (
                  <TouchableOpacity
                    key={index}
                    style={styles.historyItem}
                    onPress={() => {
                      setQuery(item.query);
                      setShowResults(false);
                    }}
                  >
                    <Ionicons name="time-outline" size={16} color={COLORS.textSecondary} />
                    <Text style={styles.historyText}>{item.query}</Text>
                    <Text style={styles.historyType}>{item.type}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            )}
          </View>
        </TouchableOpacity>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    zIndex: 1000,
  },
  searchInputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.cardBackground,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 8,
    borderWidth: 2,
    borderColor: COLORS.vegasGold,
    shadowColor: '#000',
    shadowOffset: {width: 0, height: 2},
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
    elevation: 5,
  },
  searchInput: {
    flex: 1,
    color: COLORS.textPrimary,
    fontSize: 16,
    fontWeight: '500',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.8)',
    justifyContent: 'flex-start',
    paddingTop: 100,
  },
  modalContent: {
    backgroundColor: COLORS.darkBg,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    flex: 1,
    borderTopWidth: 2,
    borderLeftWidth: 2,
    borderRightWidth: 2,
    borderColor: COLORS.vegasGold,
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
  resultsList: {
    flex: 1,
  },
  emptyState: {
    padding: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyText: {
    color: COLORS.textPrimary,
    fontSize: 18,
    fontWeight: '600',
    marginTop: 12,
  },
  emptySubtext: {
    color: COLORS.textSecondary,
    fontSize: 14,
    marginTop: 8,
    textAlign: 'center',
  },
  historySection: {
    borderTopWidth: 1,
    borderTopColor: COLORS.vegasGold,
    padding: 15,
  },
  historyTitle: {
    color: COLORS.textSecondary,
    fontSize: 12,
    fontWeight: 'bold',
    textTransform: 'uppercase',
    marginBottom: 10,
  },
  historyItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 10,
    gap: 8,
    backgroundColor: COLORS.cardBackground,
    borderRadius: 8,
    marginBottom: 8,
  },
  historyText: {
    flex: 1,
    color: COLORS.textPrimary,
    fontSize: 14,
  },
  historyType: {
    color: COLORS.vegasGold,
    fontSize: 11,
    fontWeight: '600',
  },
});

export default UniversalSearchBar;
