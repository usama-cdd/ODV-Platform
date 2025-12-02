/**
 * Universal Search Bar Component
 * Provides search functionality with suggestions and history
 */

import React, {useState, useEffect, useRef} from 'react';
import {
  View,
  TextInput,
  TouchableOpacity,
  Text,
  FlatList,
  StyleSheet,
  Modal,
  Animated,
  Keyboard,
} from 'react-native';
import {Search, X, Clock, Filter} from 'lucide-react-native';
import SearchService from '../../services/SearchService';

const SearchBar = ({
  dataType,
  placeholder = 'Search...',
  onSearch,
  onFilterPress,
  showFilterButton = true,
  style,
  autoFocus = false,
}) => {
  const [query, setQuery] = useState('');
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [suggestions, setSuggestions] = useState([]);
  const [searchHistory, setSearchHistory] = useState([]);
  const [isFocused, setIsFocused] = useState(false);

  const inputRef = useRef(null);
  const suggestionOpacity = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    // Load search history when component mounts
    const history = SearchService.getSearchHistory(dataType);
    setSearchHistory(history);
  }, [dataType]);

  useEffect(() => {
    // Get suggestions when query changes
    if (query.trim().length > 0) {
      const newSuggestions = SearchService.getSearchSuggestions(
        dataType,
        query,
        5,
      );
      setSuggestions(newSuggestions);
    } else {
      setSuggestions([]);
    }
  }, [query, dataType]);

  useEffect(() => {
    // Animate suggestions
    if (
      showSuggestions &&
      (suggestions.length > 0 || searchHistory.length > 0)
    ) {
      Animated.timing(suggestionOpacity, {
        toValue: 1,
        duration: 200,
        useNativeDriver: true,
      }).start();
    } else {
      Animated.timing(suggestionOpacity, {
        toValue: 0,
        duration: 150,
        useNativeDriver: true,
      }).start();
    }
  }, [showSuggestions, suggestions, searchHistory]);

  const handleSearch = (searchQuery = query) => {
    if (searchQuery.trim()) {
      onSearch?.(searchQuery.trim());
      setShowSuggestions(false);
      Keyboard.dismiss();
    }
  };

  const handleFocus = () => {
    setIsFocused(true);
    setShowSuggestions(true);
  };

  const handleBlur = () => {
    setIsFocused(false);
    // Delay hiding suggestions to allow for suggestion tap
    setTimeout(() => setShowSuggestions(false), 150);
  };

  const handleSuggestionPress = suggestion => {
    setQuery(suggestion);
    handleSearch(suggestion);
  };

  const clearSearch = () => {
    setQuery('');
    onSearch?.('');
    inputRef.current?.focus();
  };

  const clearHistory = async () => {
    await SearchService.clearSearchHistory(dataType);
    setSearchHistory([]);
  };

  const renderSuggestionItem = ({item, index}) => {
    const isHistory = searchHistory.includes(item);

    return (
      <TouchableOpacity
        style={styles.suggestionItem}
        onPress={() => handleSuggestionPress(item)}>
        <View style={styles.suggestionContent}>
          {isHistory && (
            <Clock size={16} color="#666" style={styles.suggestionIcon} />
          )}
          <Text style={styles.suggestionText}>{item}</Text>
        </View>
      </TouchableOpacity>
    );
  };

  const getSuggestionData = () => {
    const data = [];

    // Add current suggestions first
    if (query.trim()) {
      suggestions.forEach(suggestion => {
        if (!data.includes(suggestion)) {
          data.push(suggestion);
        }
      });
    }

    // Add search history
    searchHistory.forEach(historyItem => {
      if (!data.includes(historyItem) && data.length < 8) {
        if (
          !query.trim() ||
          historyItem.toLowerCase().includes(query.toLowerCase())
        ) {
          data.push(historyItem);
        }
      }
    });

    return data;
  };

  return (
    <View style={[styles.container, style]}>
      <View
        style={[
          styles.searchContainer,
          isFocused && styles.searchContainerFocused,
        ]}>
        <Search size={20} color="#666" style={styles.searchIcon} />

        <TextInput
          ref={inputRef}
          style={styles.searchInput}
          placeholder={placeholder}
          placeholderTextColor="#666"
          value={query}
          onChangeText={setQuery}
          onSubmitEditing={() => handleSearch()}
          onFocus={handleFocus}
          onBlur={handleBlur}
          autoFocus={autoFocus}
          returnKeyType="search"
        />

        {query.length > 0 && (
          <TouchableOpacity onPress={clearSearch} style={styles.clearButton}>
            <X size={18} color="#666" />
          </TouchableOpacity>
        )}

        {showFilterButton && (
          <TouchableOpacity onPress={onFilterPress} style={styles.filterButton}>
            <Filter size={20} color="#AEA36D" />
          </TouchableOpacity>
        )}
      </View>

      {/* Suggestions Modal */}
      <Modal
        visible={showSuggestions && getSuggestionData().length > 0}
        transparent
        animationType="none"
        onRequestClose={() => setShowSuggestions(false)}>
        <TouchableOpacity
          style={styles.suggestionOverlay}
          activeOpacity={1}
          onPress={() => setShowSuggestions(false)}>
          <Animated.View
            style={[styles.suggestionContainer, {opacity: suggestionOpacity}]}>
            <View style={styles.suggestionHeader}>
              <Text style={styles.suggestionHeaderText}>
                {query.trim() ? 'Suggestions' : 'Recent Searches'}
              </Text>
              {searchHistory.length > 0 && !query.trim() && (
                <TouchableOpacity onPress={clearHistory}>
                  <Text style={styles.clearHistoryText}>Clear</Text>
                </TouchableOpacity>
              )}
            </View>

            <FlatList
              data={getSuggestionData()}
              renderItem={renderSuggestionItem}
              keyExtractor={(item, index) => `${item}_${index}`}
              style={styles.suggestionList}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            />
          </Animated.View>
        </TouchableOpacity>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    position: 'relative',
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1A1A1A',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: '#333',
  },
  searchContainerFocused: {
    borderColor: '#AEA36D',
  },
  searchIcon: {
    marginRight: 8,
  },
  searchInput: {
    flex: 1,
    color: '#FFFFFF',
    fontSize: 16,
    paddingVertical: 4,
  },
  clearButton: {
    padding: 4,
    marginLeft: 8,
  },
  filterButton: {
    padding: 4,
    marginLeft: 8,
  },
  suggestionOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.3)',
    justifyContent: 'flex-start',
    paddingTop: 100, // Adjust based on search bar position
  },
  suggestionContainer: {
    backgroundColor: '#1A1A1A',
    marginHorizontal: 16,
    borderRadius: 12,
    maxHeight: 300,
    borderWidth: 1,
    borderColor: '#333',
  },
  suggestionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#333',
  },
  suggestionHeaderText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
  },
  clearHistoryText: {
    color: '#AEA36D',
    fontSize: 14,
  },
  suggestionList: {
    maxHeight: 200,
  },
  suggestionItem: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#2A2A2A',
  },
  suggestionContent: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  suggestionIcon: {
    marginRight: 8,
  },
  suggestionText: {
    color: '#CCCCCC',
    fontSize: 16,
  },
});

export default SearchBar;
